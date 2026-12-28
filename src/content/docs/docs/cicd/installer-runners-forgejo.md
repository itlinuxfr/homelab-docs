---
title: Des runners Forgejo dans des conteneurs LXC
description: Installer avec Ansible deux runners Forgejo Actions, avec Docker, dans des LXC Proxmox non privilégiés.
lastUpdated: 2026-12-25
ia: true
sidebar:
  order: 1
---

**Pour qui :** une forge Forgejo auto-hébergée et un hyperviseur Proxmox. Les runners exécutent la CI ; avec une autre virtualisation, seule la préparation des conteneurs change.

## À quoi ça sert

Forgejo Actions a besoin d'au moins un runner pour exécuter les jobs. Ici, deux runners tournent chacun dans un conteneur LXC Debian 13, et lancent les jobs dans Docker. Un troisième conteneur, avec Ansible, les installe.

| Machine | Rôle | Adresse |
|---|---|---|
| `forge.lab.example.internal` | Forgejo 16.0.5 | `192.0.2.10` |
| `run01` | runner | `192.0.2.11` |
| `run02` | runner | `192.0.2.12` |

Version du runner : 13.3.0.

## Prérequis

- Deux LXC Debian 13 **non privilégiés** (ici 4 cœurs, 4 Go de RAM, 20 Go de disque).
- La clé publique du compte `ansible` pour `root` sur chaque conteneur.
- L'autorité de certification interne (ici FreeIPA), en deux fichiers `.crt` : racine et intermédiaire.

## Préparer les conteneurs

Docker a besoin de `nesting` et de `keyctl`. Sur le nœud Proxmox, pour chaque conteneur :

```bash
pct set <ID> --features nesting=1,keyctl=1 && pct reboot <ID>
```

Depuis le compte `ansible`, on accepte une fois l'empreinte SSH de chaque runner :

```bash
ssh root@192.0.2.11 true
```

:::note[À vérifier]
Si la clé SSH a une phrase de passe, il faut la charger dans un agent avant de lancer Ansible : `eval "$(ssh-agent)" && ssh-add`.
:::

## Créer les runners dans Forgejo

Dans **Administration du site → Actions → Exécuteurs**, on crée un runner par conteneur. Forgejo donne un UUID et un jeton.

:::caution
Il faut les créer depuis l'administration du site. Un runner créé dans les paramètres personnels ne prend que les jobs des dépôts personnels, pas ceux d'une organisation.
:::

## Le projet Ansible

```text
forgejo-runners/
├── ansible.cfg
├── site.yml
├── inventory/
│   ├── hosts.yml
│   ├── group_vars/forgejo_runners/vars.yaml
│   └── host_vars/<runner>/vault.yml
└── roles/forgejo_runner/
    ├── defaults/main.yml
    ├── files/            # les certificats de l'autorité
    ├── handlers/main.yml
    ├── tasks/
    └── templates/
```

### Inventaire et playbook

```ini
# ansible.cfg
[defaults]
inventory = inventory/hosts.yml
roles_path = roles
```

```yaml
# inventory/hosts.yml
---
all:
  children:
    forgejo_runners:
      vars:
        ansible_user: root
      hosts:
        run01.lab.example.internal:
          ansible_host: 192.0.2.11
        run02.lab.example.internal:
          ansible_host: 192.0.2.12
```

```yaml
# site.yml
---
- name: Deploy Forgejo runners
  hosts: forgejo_runners
  roles:
    - forgejo_runner
```

### Un coffre par runner

```bash
mkdir -p inventory/host_vars/run01.lab.example.internal
ansible-vault create inventory/host_vars/run01.lab.example.internal/vault.yml
```

```yaml
vault_forgejo_runner_uuid: "<uuid>"
vault_forgejo_runner_token: "<jeton>"
```

### Variables par défaut

```yaml
# roles/forgejo_runner/defaults/main.yml
---
forgejo_runner_instance_url: https://forge.lab.example.internal/
forgejo_runner_version: 13.3.0
forgejo_runner_gpg_key: EB114F5E6C0DC2BCDD183550A4B61A2DC5923710
forgejo_runner_capacity: 1
# "automount" donne le socket Docker aux jobs
forgejo_runner_docker_host: ""
forgejo_runner_labels:
  - docker:docker://data.forgejo.org/oci/node:24-bookworm
forgejo_runner_uuid: "{{ vault_forgejo_runner_uuid }}"
forgejo_runner_token: "{{ vault_forgejo_runner_token }}"
```

### Les tâches

`tasks/main.yml` vérifie que l'UUID et le jeton sont là, puis importe les quatre fichiers ci-dessous dans cet ordre.

```yaml
# tasks/docker.yml
---
- name: Install Docker and the download tools
  ansible.builtin.apt:
    name: [ca-certificates, docker.io, docker-cli, git, gnupg]
    update_cache: true
    cache_valid_time: 3600

- name: Start Docker
  ansible.builtin.systemd_service:
    name: docker
    enabled: true
    state: started

- name: Check that Docker can run a container
  ansible.builtin.command: docker run --rm data.forgejo.org/oci/alpine:3.20 true
  changed_when: false
```

```yaml
# tasks/ca.yml
---
- name: Copy the CA certificates
  ansible.builtin.copy:
    src: "{{ item }}"
    dest: "/usr/local/share/ca-certificates/{{ item }}"
    mode: "0644"
  loop:
    - freeipa-ca-1.crt
    - freeipa-ca-2.crt
  notify: Update the CA store

- name: Update the CA store before anything uses it
  ansible.builtin.meta: flush_handlers
```

La signature du binaire est vérifiée avant l'installation.

```yaml
# tasks/binary.yml
---
- name: Download the runner and its signature
  ansible.builtin.get_url:
    url: >-
      https://code.forgejo.org/forgejo/runner/releases/download/v{{ forgejo_runner_version }}/forgejo-runner-{{ forgejo_runner_version }}-linux-amd64{{ item }}
    dest: "/usr/local/src/forgejo-runner-{{ forgejo_runner_version }}{{ item }}"
    mode: "0644"
  loop: ["", ".asc"]

- name: Import the Forgejo release key
  ansible.builtin.command: gpg --keyserver hkps://keys.openpgp.org --recv-keys {{ forgejo_runner_gpg_key }}
  changed_when: false

- name: Verify the signature
  ansible.builtin.command: >-
    gpg --status-fd 1 --verify
    /usr/local/src/forgejo-runner-{{ forgejo_runner_version }}.asc
    /usr/local/src/forgejo-runner-{{ forgejo_runner_version }}
  register: forgejo_runner_signature
  changed_when: false
  failed_when: >-
    forgejo_runner_signature.rc != 0 or
    forgejo_runner_gpg_key not in forgejo_runner_signature.stdout

- name: Install the binary
  ansible.builtin.copy:
    src: "/usr/local/src/forgejo-runner-{{ forgejo_runner_version }}"
    dest: /usr/local/bin/forgejo-runner
    remote_src: true
    mode: "0755"
  notify: Restart the runner
```

```yaml
# tasks/service.yml
---
- name: Create the runner user
  ansible.builtin.user:
    name: runner
    groups: docker
    append: true

- name: Create the configuration directory
  ansible.builtin.file:
    path: /etc/forgejo-runner
    state: directory
    group: runner
    mode: "0750"

- name: Write the configuration
  ansible.builtin.template:
    src: config.yml.j2
    dest: /etc/forgejo-runner/config.yml
    group: runner
    mode: "0640"
  no_log: true
  notify: Restart the runner

- name: Install the systemd unit
  ansible.builtin.template:
    src: forgejo-runner.service.j2
    dest: /etc/systemd/system/forgejo-runner.service
    mode: "0644"
  notify: Restart the runner

- name: Apply pending restarts
  ansible.builtin.meta: flush_handlers

- name: Enable and start the runner
  ansible.builtin.systemd_service:
    name: forgejo-runner
    enabled: true
    state: started
    daemon_reload: true

- name: Collect the service states
  ansible.builtin.service_facts:

- name: Check that the runner is running
  ansible.builtin.assert:
    that: ansible_facts.services['forgejo-runner.service'].state == 'running'
    quiet: true
```

```yaml
# handlers/main.yml
---
- name: Update the CA store
  ansible.builtin.command: update-ca-certificates
  changed_when: true
  notify: Restart Docker

- name: Restart Docker
  ansible.builtin.systemd_service:
    name: docker
    state: restarted

- name: Restart the runner
  ansible.builtin.systemd_service:
    name: forgejo-runner
    state: restarted
    daemon_reload: true
```

### Les modèles

La configuration monte le magasin de certificats du runner dans les conteneurs des jobs. Sans ça, les jobs ne font pas confiance à Forgejo pour cloner le dépôt.

```yaml
# templates/config.yml.j2
runner:
  capacity: {{ forgejo_runner_capacity }}
  labels: {{ forgejo_runner_labels | to_json }}
  envs:
    NODE_EXTRA_CA_CERTS: /etc/ssl/certs/ca-certificates.crt
container:
{% if forgejo_runner_docker_host %}
  docker_host: {{ forgejo_runner_docker_host | to_json }}
{% endif %}
  options: -v /etc/ssl/certs/ca-certificates.crt:/etc/ssl/certs/ca-certificates.crt:ro
  valid_volumes:
    - /etc/ssl/certs/ca-certificates.crt
server:
  connections:
    forgejo:
      url: {{ forgejo_runner_instance_url }}
      uuid: {{ forgejo_runner_uuid | to_json }}
      token: {{ forgejo_runner_token | to_json }}
```

```ini
# templates/forgejo-runner.service.j2
[Unit]
Description=Forgejo Runner
After=network-online.target docker.service
Wants=network-online.target
Requires=docker.service

[Service]
User=runner
WorkingDirectory=/home/runner
ExecStart=/usr/local/bin/forgejo-runner daemon -c /etc/forgejo-runner/config.yml
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

## Lancer

```bash
ansible-playbook site.yml --ask-vault-pass
```

## Vérifier

Les deux runners apparaissent actifs dans la liste des exécuteurs. Sur un runner :

```bash
systemctl status forgejo-runner
journalctl -u forgejo-runner -n 20
```

## Construire des images dans un job

Par défaut, un job n'a pas accès à Docker et `docker build` répond `Cannot connect to the Docker daemon`. La variable `forgejo_runner_docker_host` règle ça. On l'active pour les deux runners : comme ils ont la même étiquette, un job peut partir sur l'un ou l'autre.

```yaml
# inventory/group_vars/forgejo_runners/vars.yaml
---
forgejo_runner_docker_host: automount
```

On relance ensuite le playbook, qui réécrit la configuration et redémarre le service.

:::danger
Avec `automount`, n'importe quel workflow exécuté sur ce runner peut prendre la main sur la machine.
:::

## Ce qui a coincé

- **Le job attend un exécuteur avec l'étiquette `docker`** alors que les runners sont actifs : ils avaient été créés au niveau d'un utilisateur, et le dépôt appartenait à une organisation. Recréés dans l'administration du site, les jobs sont partis.
