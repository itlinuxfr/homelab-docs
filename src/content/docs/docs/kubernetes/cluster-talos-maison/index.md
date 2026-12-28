---
title: Un cluster Talos « comme en production » à la maison
description: Un cluster Kubernetes construit par Terraform et géré en GitOps, avec de vraies applications dessus.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: Présentation
  order: 1
---

**Pour qui :** celles et ceux qui ont un homelab et veulent monter un cluster [Kubernetes](https://github.com/kubernetes/kubernetes) proprement, pas seulement « qui démarre ». Ici : un hôte [Proxmox](https://git.proxmox.com/), un routeur UniFi et un serveur [FreeIPA](https://codeberg.org/freeipa/freeipa) (annuaire, DNS et autorité de certification).

Le but de ce projet est d'apprendre sur le tas et de tester vite les idées qui trottent dans la tête, mais avec les habitudes d'une production : tout est décrit dans du code, les versions sont épinglées, les accès sont limités. Et le cluster sert vraiment : il héberge une galerie photo privée et un serveur Minecraft.

## Vue d'ensemble

```mermaid
flowchart TB
    subgraph code[Code sur GitHub]
        tf["Modules<br/>Terraform"]
        git[Dépôt GitOps]
    end
    subgraph maison[La maison]
        unifi[Routeur UniFi]
        ipa[FreeIPA]
        subgraph pve[Hôte Proxmox]
            talos["Cluster Talos<br/>3 + 3 nœuds"]
        end
    end
    tf -- réseau --> unifi
    tf -- VM --> pve
    git -- ArgoCD --> talos
    talos -- services --> ipa
```

Le cluster compte 3 control planes et 3 workers. Il s’appuie sur FreeIPA pour les comptes, le DNS et les certificats.

Deux idées portent l'ensemble :

- **Terraform construit le socle** : le réseau, les machines, le cluster.
- **[ArgoCD](https://github.com/argoproj/argo-cd) fait vivre le reste** : on modifie Git, le cluster suit.

## Les grandes briques

| Besoin | Brique |
| --- | --- |
| Créer l'infrastructure | Terraform |
| Faire tourner Kubernetes | [Talos Linux](https://github.com/siderolabs/talos) |
| Déployer depuis Git | ArgoCD |
| Réseau du cluster | [Cilium](https://github.com/cilium/cilium) |
| Exposer un service | [MetalLB](https://github.com/metallb/metallb), [Gateway API](https://github.com/kubernetes-sigs/gateway-api) |
| Nom et certificat | [ExternalDNS](https://github.com/kubernetes-sigs/external-dns), [cert-manager](https://github.com/cert-manager/cert-manager) |
| Se connecter | FreeIPA, [Dex](https://github.com/dexidp/dex), [Headlamp](https://github.com/kubernetes-sigs/headlamp) |
| Garder des données | [Proxmox CSI](https://github.com/sergelogvinov/proxmox-csi-plugin) |
| Surveiller | [Prometheus](https://github.com/prometheus/prometheus), [Grafana](https://github.com/grafana/grafana), [Loki](https://github.com/grafana/loki) |
| Sauvegarder | [Velero](https://github.com/velero-io/velero) |

## La série

1. [Réseau, Proxmox et permissions](/docs/kubernetes/cluster-talos-maison/reseau-proxmox/)
2. [Construire le cluster avec Terraform](/docs/kubernetes/cluster-talos-maison/terraform-talos/)
3. [GitOps : ArgoCD et les dépôts](/docs/kubernetes/cluster-talos-maison/gitops/)
4. [Exposer un service](/docs/kubernetes/cluster-talos-maison/exposer-un-service/)
5. [Les comptes et les droits](/docs/kubernetes/cluster-talos-maison/identite/)
6. [Surveiller et sauvegarder](/docs/kubernetes/cluster-talos-maison/supervision/)
7. [Les applications](/docs/kubernetes/cluster-talos-maison/applications/)

En annexe : [les pistes d'amélioration](/docs/kubernetes/cluster-talos-maison/ameliorations/).

## La limite assumée

Tout tourne sur **un seul hôte**. Trois control planes protègent d'une VM en panne ou d'une mise à jour, pas d'une panne du serveur. C'est un choix de homelab, et la raison pour laquelle les sauvegardes doivent sortir de la machine.
