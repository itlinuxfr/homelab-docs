---
title: Réseau, Proxmox et permissions
description: Un VLAN par cluster, un pare-feu qui n'ouvre que le nécessaire et des jetons aux droits limités.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 1. Réseau et permissions
  order: 2
---

Avant la première VM, deux questions : à qui le cluster a-t-il le droit de parler, et qui a le droit de le construire ?

## Un VLAN par cluster

Chaque cluster a son propre `/27`, sa zone de pare-feu et son VNet dans le SDN de [Proxmox](https://git.proxmox.com/) (le réseau virtuel auquel les VM se branchent). Deux clusters peuvent ainsi tourner côte à côte, par exemple pour reconstruire sans toucher à l'existant.

| Adresses | Usage |
| --- | --- |
| `.1` | passerelle UniFi |
| `.2` | adresse virtuelle de l'API [Kubernetes](https://github.com/kubernetes/kubernetes) |
| `.3` à `.5` | control planes |
| `.6` à `.9` | workers |
| `.10` à `.19` | services exposés |
| `.20` à `.30` | réserve |

Le numéro d'un nœud donne son adresse : aucune n'est choisie à la main.

## Le pare-feu

Terraform crée les règles sur la passerelle UniFi. Chaque règle a une description, et il n'y a pas de règle large « pour tester ».

```mermaid
flowchart LR
    admin["Poste<br/>admin"] -- "API, HTTPS" --> cluster
    maison[Maison] -- "galerie, Minecraft" --> cluster
    internet["Internet<br/>(France)"] -- "galerie, Minecraft" --> cluster
    cluster[VLAN du cluster] -- services --> ipa[FreeIPA]
    cluster -- volumes --> pve[API Proxmox]
```

Vers FreeIPA, le cluster utilise le DNS, les certificats et l’annuaire. Vers Proxmox, il crée les volumes. Depuis le poste d’administration, on atteint les API de Kubernetes et de Talos, et les interfaces web.

Depuis Internet, seuls deux ports sont redirigés, chacun vers une adresse précise. Les interfaces d'administration ([ArgoCD](https://github.com/argoproj/argo-cd), [Grafana](https://github.com/grafana/grafana), [Headlamp](https://github.com/kubernetes-sigs/headlamp)) ne sont pas exposées.

## Des droits au plus juste

Chaque outil a son propre identifiant, limité à ce qu'il fait.

| Qui | Identifiant | Droits |
| --- | --- | --- |
| Terraform sur Proxmox | jeton d'API | le pool du cluster, les numéros de ses VM, la zone SDN |
| Le pilote de stockage | un second jeton | les disques du pool |
| Terraform sur UniFi | compte local dédié | l'administration réseau seulement |
| ArgoCD sur GitHub | jeton à droits fins | la lecture des dépôts utiles |

Le **pool** Proxmox est la clôture : un jeton limité au pool d'un cluster ne peut pas toucher aux autres VM.

:::tip[À savoir]
- Avec la séparation des privilèges, un jeton Proxmox a besoin des ACL sur l'utilisateur **et** sur le jeton. Détruire une VM supprime aussi ses ACL.
- Le jeton n'a pas le droit d'appliquer le SDN : ce clic reste manuel, dans **Datacenter > SDN > Apply**.
- Les jetons GitHub expirent. Noter les dates : à l'échéance, ArgoCD ne lit plus rien.
:::

Les identifiants sont dans un fichier `.env` hors de Git, chargé au lancement de Terraform.

Suite : [construire le cluster](/docs/kubernetes/cluster-talos-maison/terraform-talos/).
