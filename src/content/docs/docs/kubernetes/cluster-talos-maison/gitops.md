---
title: "GitOps : ArgoCD et les dépôts"
description: Le modèle « app of apps », l'organisation des dépôts GitHub et la gestion des secrets.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 3. GitOps
  order: 4
---

## ArgoCD

**[ArgoCD](https://github.com/argoproj/argo-cd)** surveille un dépôt Git et applique son contenu dans le cluster. Ici, c'est la seule porte d'entrée pour les applications : ce qui est dans Git est ce qui tourne, et une modification faite à la main est corrigée.

## Les dépôts

| Dépôt | Contenu |
| --- | --- |
| modules `terraform-*` (publics) | la logique réutilisable |
| `homelab-clusters` (privé) | les valeurs de chaque cluster |
| `homelab-platform` (privé) | ce qu'ArgoCD déploie |
| le dépôt de l'application | ses propres manifestes |

Une application « maison » garde ses manifestes chez elle. La plateforme ne contient que le lien vers elle.

## App of apps

Terraform crée une seule application, la **racine**. Elle lit un dossier qui contient les autres applications. Ajouter un composant, c'est ajouter un fichier.

```mermaid
flowchart TB
    root["Application<br/>racine"] --> infra
    root --> outils
    root --> apps
    subgraph infra[Socle]
        cilium[Cilium] ~~~ argocd[ArgoCD] ~~~ metallb[MetalLB] ~~~ csi[Proxmox CSI]
    end
    subgraph outils[Services]
        certs[cert-manager] ~~~ dns[ExternalDNS] ~~~ dex[Dex] ~~~ obs[Supervision]
    end
    subgraph apps[Applications]
        mc[Minecraft] ~~~ galerie[Galerie]
    end
```

Terraform installe [Cilium](https://github.com/cilium/cilium) et ArgoCD la toute première fois, puis ArgoCD les **adopte** : ensuite ils se mettent à jour depuis Git, ArgoCD compris.

## L'organisation

```text
homelab-platform/
├── apps/               # réglages partagés entre clusters
│   └── cert-manager/
└── clusters/
    └── talos-01/       # ce que lit la racine de ce cluster
        ├── cert-manager.yaml
        ├── cert-manager/   # secrets et objets propres au cluster
        └── values/         # différences avec les réglages partagés
```

Chaque composant combine trois sources : le chart officiel **à une version fixée**, les valeurs du dépôt, et les objets propres au cluster.

```yaml
sources:
  - repoURL: https://charts.jetstack.io
    chart: cert-manager
    targetRevision: v1.21.3 # version épinglée
```

## Les secrets

**[Sealed Secrets](https://github.com/bitnami/sealed-secrets)** chiffre un secret pour qu'il puisse être rangé dans Git : seul le contrôleur du cluster sait le déchiffrer. Ici, aucun secret en clair n'entre dans un dépôt, et chaque cluster a sa propre clé.

:::caution
Sauvegarder la clé du contrôleur hors du cluster. Sans elle, un cluster reconstruit ne peut plus lire les secrets du dépôt.
:::

Suite : [exposer un service](/docs/kubernetes/cluster-talos-maison/exposer-un-service/).
