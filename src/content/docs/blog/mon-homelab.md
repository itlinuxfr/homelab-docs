---
title: Mon homelab en 2026
description: Le réseau, les serveurs, le stockage et les clusters de mon lab, et ce qu'il coûte.
date: 2026-12-27
excerpt: Trois serveurs, du UniFi, du Talos, de l'OpenShift, et les raisons de ces choix.
tags:
  - homelab
  - unifi
  - proxmox
  - zfs
  - talos
  - openshift
lastUpdated: 2026-12-29
ia: true
draft: false
---

Voici le matériel de mon homelab, et surtout le pourquoi de mes choix.

## Le réseau

```mermaid
flowchart TB
    NET(("Internet")) --- BOX["Freebox Delta<br/>en bridge"]
    BOX ===|"10G SFP"| GW["UniFi<br/>UDM Pro"]
    GW ===|"10G SFP"| AGG["UniFi<br/>8 ports 10G"]
    SW["UniFi 1G<br/>24 ports"] ===|"2 x 10G SFP"| AGG
    POE["Cisco PoE 1G<br/>24 ports"] ---|"1G SFP"| SW
    POE ---|"RJ45"| SW
    POE -.->|"PoE"| AP(("UniFi<br/>U7"))

    SW ---|"2 x 1G"| MAIN["Proxmox pve-lab<br/>principal"]
    AGG ===|"10G"| T1["Proxmox pve-03<br/>test"]
    AGG ===|"10G"| T2["Proxmox pve-01<br/>test"]
    SW ---|"2 x 1G"| T1
    SW ---|"2 x 1G"| T2

    classDef box stroke:#ff8787,stroke-width:2px
    classDef unifi stroke:#4dabf7,stroke-width:2px
    classDef cisco stroke:#40c057,stroke-width:2px
    classDef pve stroke:#e8890c,stroke-width:2px
    class BOX box
    class GW,AGG,SW,AP unifi
    class POE cisco
    class MAIN,T1,T2 pve
```

Trait épais : 10G. Trait fin : 1G ou RJ45. Pointillés : alimentation PoE. Vers les serveurs, les liens fins sont en actif/passif : ils portent tous les VLAN du lab pour le serveur principal, et l'administration pour les serveurs de test.

La Freebox est en mode bridge : c'est l'UDM Pro qui fait office de passerelle et de « box ». La maison est câblée en CAT7. Les appareils du quotidien restent sur le VLAN par défaut, pour que le lab ne les perturbe jamais.

### Pourquoi UniFi

Passer à UniFi, un système propriétaire et, disons-le, assez cher, n'est pas un choix sans conséquence.

Au début de mes homelabs, j'étais sur [pfSense](https://github.com/pfsense/pfsense). Son changement de philosophie m'a fait passer à [OPNsense](https://github.com/opnsense/core). Ça marchait très bien, mais il me fallait au minimum une VM, ou un matériel dédié allumé 24 h/24. C'était mon premier point faible : le modèle tenait pour un lab isolé, mais le homelab grandissait et je voulais un équipement qui fédère tout.

Et même si mes études m'ont amené au réseau, la gestion d'un firewall n'a jamais été mon fort. Mettre ma box en bridge derrière un pfSense ou un OPNsense me bloquait.

J'ai donc franchi le pas, en connaissant le prix du matériel, parce que j'étais plus confiant avec UniFi. Aujourd'hui, l'UDM Pro a pris dans mon armoire la place qu'occupait la box. Mon minimum : retrouver ce qu'on peut personnaliser sur une Freebox ou un pfSense, en particulier la redirection de ports pour exposer quelques services.

Mon seul regret est d'avoir quitté le monde de l'open source, où l'on ne paie rien pour acquérir ou installer le service, pour entrer dans un écosystème entièrement propriétaire. Mais à l'inverse, j'adore l'univers UniFi. La preuve…

## Les serveurs

Les trois tournent sous [Proxmox VE](https://git.proxmox.com/?p=pve-manager.git).

| Serveur | Modèle | CPU | Cœurs / threads | RAM |
| --- | --- | --- | --- | --- |
| `pve-lab` (principal) | Cisco UCS C240 M5 | 2 × Xeon Gold 6126 | 24 / 48 | 384 Go |
| `pve-01` (test) | HP ProLiant DL360 Gen9 | 2 × Xeon E5-2640 v3 | 16 / 32 | 320 Go |
| `pve-03` (test) | HP ProLiant DL360 Gen9 | 2 × Xeon E5-2620 v3 | 12 / 24 | 320 Go |

Les deux DL360 démarrent en UEFI. `pve-01`, encore en BIOS hérité, y est passé sans réinstallation.

## La baie et le bruit

Pour le moment, c'est simple : tout est dans mon garage, relié à la maison par une porte de service. Pratique. Dans une pièce de vie, ce serait impossible sans isolation phonique.

Côté baie, j'ai une 42U Dell de récupération, des années 2008-2010. Elle fait le taf.

## Le stockage : la redondance d'abord

J'adore la redondance. En devenant administrateur système, j'ai découvert cette partie du métier, la construction de systèmes hautement disponibles, et j'aime l'appliquer à certains composants du homelab. Pour moi, le stockage, et donc la donnée, est l'élément crucial qui doit survivre à une panne.

Soyons honnêtes : mon homelab a un nombre énorme de SPOF, ces points uniques de défaillance. Et c'est normal, c'est un lab ! Il n'a pas vocation à être résilient à 100 %, sauf si on est riche.

Le reste est affaire d'espace et de matériel. Mon serveur principal n'a pas de carte RAID : [ZFS](https://github.com/openzfs/zfs) s'impose naturellement, ici en miroirs. Les deux autres serveurs gardent leur RAID matériel, avec LVM-Thin par-dessus.

:::note
Un miroir protège contre la panne d'un disque, pas contre un effacement ou la perte du serveur. Pour cela, il faut une sauvegarde ailleurs.
:::

## Talos et OpenShift : deux rôles différents

[Talos Linux](https://github.com/siderolabs/talos), un système d'exploitation minimal conçu pour [Kubernetes](https://github.com/kubernetes/kubernetes), est mon alternative à OpenShift. C'est un choix de premier ordre pour pratiquer Kubernetes dans un lab. Pourquoi ? Parce qu'il est très léger, même s'il est un peu plus « complexe » à configurer la première fois.

C'est ma distribution principale. Elle porte mes services principaux : une galerie pour mes photos et un serveur Minecraft. Les outils qui les accompagnent feront l'objet d'un autre article.

OpenShift, lui, c'est un peu la grosse Bertha de Kubernetes. En entreprise, c'est très bien : on a généralement des machines taillées pour, ou du cloud. Dans un lab, à part en mono-nœud, peu de personnes peuvent se permettre trois nœuds pour un control plane hautement disponible. Si j'en fais tourner un, c'est purement pour tester et étendre les fonctionnalités du produit, et reproduire des stacks.

### Et ça demande quoi ?

Quand on voit toujours plus grand, comme moi, avec ACM, HCP et [KubeVirt](https://github.com/kubevirt/kubevirt), il faut des VM de la taille d'un bare metal : 16 CPU et 128 Go de RAM ! :D

[ACM](https://github.com/open-cluster-management-io/ocm) pilote plusieurs clusters, [HCP](https://github.com/openshift/hypershift) héberge les control planes d'autres clusters sous forme de pods, et KubeVirt fait tourner des machines virtuelles dans Kubernetes.

Les trois control planes de ce cluster sont répartis sur mes trois serveurs, pour des raisons de capacité : de telles VM ne tiendraient pas ensemble sur un seul.

## Et la facture ?

Chaque serveur consomme environ 180 à 250 W selon la charge, sans compter les équipements autour. Je suis au tarif bleu, heures pleines / heures creuses : la nuit coûte moins cher, mais cela ne change pas vraiment la donne.

Un homelab, c'est d'abord un espace privé pour expérimenter. Il coûte de l'électricité, mais la même puissance dans un cloud facturé à l'heure coûterait beaucoup plus cher. Je le vois comme un loisir au prix d'un bon abonnement premium, de 20 à 50 € par mois.

En temps normal, seul mon serveur principal tourne. Les deux autres s'allument pour des tests, comme en ce moment avec OpenShift, et la facture monte alors nettement. Et il y a des périodes, l'été à cause de la chaleur, où je n'allume aucun serveur.

## La suite

- Remplacer le switch PoE 1G, le seul qui bride le réseau, par un PoE 10G.
- Passer le serveur principal en 10G : il a les ports RJ45, mais mon agrégation est en SFP, il est donc pour l'instant sur le switch 1G.

## Pour finir

Le homelab apporte énormément, et il n'a pas forcément besoin d'être aussi « gros » que celui-ci. Mes serveurs viennent d'un revendeur anglais de matériel d'occasion, Bargain Hardware. C'est un « investissement » pour affûter ses compétences, ou en développer de nouvelles.
