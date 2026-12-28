---
title: Configurer des VLAN avec le SDN Proxmox
description: Un lien actif/passif, un bridge qui porte les VLAN, le management à part et un VNet par VLAN.
lastUpdated: 2026-12-27
ia: true
draft: false
---

**Pour qui :** un serveur [Proxmox VE](https://git.proxmox.com/) relié à un switch par des ports en trunk. Le SDN (*Software-Defined Networking*) est la partie de Proxmox qui déclare les réseaux virtuels auxquels les VM se branchent.

## Ce qu'on obtient

```mermaid
flowchart TB
    SW["Switch<br/>trunk"] --- E0["eno0<br/>actif"]
    SW --- E2["eno2<br/>secours"]
    E0 --- BOND["bond0"]
    E2 --- BOND
    BOND --- BR["vmbr0"]
    BR --- MGMT["vmbr0.110<br/>management"]
    BR --- VNET["VNet du SDN<br/>VLAN120…"]
    VNET --- VM["VM"]
```

- `bond0` réunit deux cartes : une seule transmet, l'autre prend le relais si le lien tombe.
- `vmbr0` est le bridge qui porte tous les VLAN.
- `vmbr0.110` donne à l'hôte son adresse d'administration, dans le VLAN 110. Elle ne passe pas par le SDN.
- Chaque VLAN destiné aux VM a son VNet.

## Prérequis

- Deux cartes réseau libres pour le bond.
- Sur le switch, les deux ports n'ont **aucun VLAN natif** : tout arrive étiqueté. La liste autorisée contient le VLAN de management et ceux des VM, ici 110, 120, 130, 150, 702 et 900.
- Des trames de 9000 octets (`mtu 9000`) acceptées sur tout le chemin. Sinon, garder 1500.
- Un accès à la console du serveur (iLO, CIMC, écran) : une erreur dans ce fichier coupe le réseau.

## Configurer l'hôte

Le fichier `/etc/network/interfaces` ci-dessous utilise des adresses d'exemple. Les noms des cartes changent d'un serveur à l'autre : les vérifier avec `ip link`.

```text
auto lo
iface lo inet loopback

auto eno0
iface eno0 inet manual
        mtu 9000

auto eno2
iface eno2 inet manual

auto bond0
iface bond0 inet manual
        bond-slaves eno0 eno2
        bond-miimon 100
        bond-mode active-backup
        bond-primary eno0
        mtu 9000
#PVE UPLINK TRUNK

auto vmbr0
iface vmbr0 inet manual
        bridge-ports bond0
        bridge-stp off
        bridge-fd 0
        bridge-vlan-aware yes
        bridge-vids 2-4094
        mtu 9000

auto vmbr0.110
iface vmbr0.110 inet static
        address 192.0.2.250/24
        gateway 192.0.2.254
        mtu 1500
#PVE VLAN MGMT

source /etc/network/interfaces.d/*
```

Les réglages qui comptent :

| Réglage | Rôle |
| --- | --- |
| `bond-mode active-backup` | un seul lien actif, sans rien configurer de particulier sur le switch |
| `bond-miimon 100` | l'état du lien est vérifié toutes les 100 ms |
| `bond-primary eno0` | `eno0` reprend la main dès qu'il revient |
| `bridge-vlan-aware yes` | le bridge lit et filtre les étiquettes VLAN |
| `bridge-vids 2-4094` | tous les VLAN sont autorisés sur le bridge |
| `source /etc/network/interfaces.d/*` | charge la configuration que le SDN génère |

Le management reste en `mtu 1500` : le reste du réseau n'a pas à gérer les grandes trames pour administrer l'hôte.

## Créer la zone

Dans **Datacenter > SDN > Zones**, ajouter une zone de type **VLAN**, attachée à `vmbr0`. On obtient dans `/etc/pve/sdn/zones.cfg` :

```text
vlan: LAB
        bridge vmbr0
        ipam pve
        mtu 9000
```

## Créer les VNet

Dans **Datacenter > SDN > VNets**, créer un VNet par VLAN, avec son numéro dans **Tag**. Extrait de `/etc/pve/sdn/vnets.cfg` :

```text
vnet: VLAN120
        zone LAB
        tag 120
        vlanaware 1

vnet: VLAN702
        zone LAB
        alias k8s-talos
        tag 702
        vlanaware 1
```

Nommer le VNet d'après son numéro évite les erreurs au moment de choisir une carte réseau. L'alias dit à quoi il sert. L'option **VLAN Aware** (`vlanaware 1`) laisse en plus une VM gérer ses propres étiquettes VLAN.

## Appliquer

Rien n'est actif tant qu'on n'a pas cliqué sur **Datacenter > SDN > Apply**.

## Brancher une VM

Dans la carte réseau de la VM, choisir le VNet comme **Bridge**, sans remplir **VLAN Tag** : le VNet l'ajoute.

## Vérifier

Les interfaces et l'adresse de management se contrôlent avec :

```bash
ip -br address
```

Extrait de la sortie, sans les interfaces des VM et des conteneurs ni les adresses `fe80::` :

```text
eno0             UP
eno2             UP
bond0            UP
vmbr0            UP
vmbr0.110@vmbr0  UP    192.0.2.250/24
vmbr0.120@vmbr0  UP
VLAN120          UP
vmbr0.702@vmbr0  UP
VLAN702          UP
```

Pour chaque VNet, on retrouve un bridge à son nom (`VLAN120`) et la sous-interface `vmbr0.120` qui le relie à `vmbr0`.

Pour la carte active du bond et les VLAN portés par le lien :

```bash
cat /proc/net/bonding/bond0                 # carte active et état des liens
bridge -compressvlans vlan show dev bond0   # VLAN regroupés en plages
```

Extrait de la première :

```text
Bonding Mode: fault-tolerance (active-backup)
Primary Slave: eno0 (primary_reselect always)
Currently Active Slave: eno0
MII Status: up
```

La suite détaille chaque carte. La ligne `Speed` mérite un coup d'œil : un lien de secours négocié trop bas passe inaperçu tant qu'il ne sert pas.

La seconde commande affiche :

```text
port              vlan-id
bond0             1 PVID Egress Untagged
                  2-4094
```

Le bridge accepte les VLAN 2 à 4094. Le VLAN 1 est celui des trames sans étiquette, et le switch n'en envoie pas puisque les ports n'ont aucun VLAN natif.
