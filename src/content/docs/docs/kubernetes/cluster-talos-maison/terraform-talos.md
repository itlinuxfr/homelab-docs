---
title: Construire le cluster avec Terraform
description: Des modules réutilisables, un cluster Talos chiffré et une construction en trois temps.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 2. Terraform et Talos
  order: 3
---

## Les deux outils

**Terraform** décrit l'infrastructure dans des fichiers et l'applique. Ici, il évite de cliquer dans UniFi et [Proxmox](https://git.proxmox.com/), et permet de reconstruire à l'identique.

**[Talos Linux](https://github.com/siderolabs/talos)** est un système d'exploitation fait uniquement pour [Kubernetes](https://github.com/kubernetes/kubernetes) : pas de SSH, pas de paquets, tout passe par une API. Ici, les six nœuds sont identiques et rien ne dérive avec le temps.

## Des modules, puis un assemblage

La logique est dans des **modules** publics, un par sujet. Un dépôt privé les assemble avec les valeurs du lab : il ne contient que des réglages.

| Module | Rôle |
| --- | --- |
| [terraform-unifi-network](https://github.com/itlinuxfr/terraform-unifi-network) | le VLAN et sa zone |
| [terraform-unifi-firewall](https://github.com/itlinuxfr/terraform-unifi-firewall) | les règles et redirections |
| [terraform-talos-image](https://github.com/itlinuxfr/terraform-talos-image) | l'image Talos sur mesure |
| [terraform-proxmox-download-file](https://github.com/itlinuxfr/terraform-proxmox-download-file) | l'ISO sur Proxmox |
| [terraform-proxmox-talos-vm](https://github.com/itlinuxfr/terraform-proxmox-talos-vm) | une VM par nœud |
| [terraform-talos-cluster](https://github.com/itlinuxfr/terraform-talos-cluster) | la configuration et le démarrage du cluster |
| [terraform-kubernetes-argocd-bootstrap](https://github.com/itlinuxfr/terraform-kubernetes-argocd-bootstrap) | [Cilium](https://github.com/cilium/cilium), [ArgoCD](https://github.com/argoproj/argo-cd) et la première application |

Chaque module est appelé **par son étiquette de version**. Une correction passe par une nouvelle version du module, puis on change l'étiquette. Rien ne change sans qu'on l'ait demandé.

```hcl
module "cluster" {
  source = "git::https://github.com/itlinuxfr/terraform-talos-cluster.git?ref=v1.0.0"
  # ...
}
```

## Trois temps

```mermaid
flowchart LR
    a["1. Réseau"] --> m(["SDN<br/>à la main"])
    m --> b["2. VM et<br/>Talos"]
    b --> c["3. Cilium<br/>et ArgoCD"]
    c --> d(["GitOps"])
```

La première étape crée le VLAN, le VNet et le pare-feu. La deuxième télécharge l’image, crée les VM et démarre Talos. La troisième installe Cilium, ArgoCD et l’application racine.

La troisième étape a son propre état Terraform : on ne peut pas configurer un outil Kubernetes avant que Kubernetes existe.

Règle du projet : on lit le `plan` avant chaque `apply`.

## Le cluster obtenu

| Rôle | Nombre | Ressources par nœud | Disque système |
| --- | --- | --- | --- |
| Control plane | 3 | 6 vCPU, 24 Go | 50 Go sur SSD |
| Worker | 3 | 8 vCPU, 32 Go | 100 Go sur disques durs |

Avec Talos 1.14.6 et Kubernetes 1.37.2. Côté sécurité :

- **SecureBoot** : seule une image signée démarre ;
- **disques chiffrés**, avec la clé scellée dans un TPM virtuel ;
- **connexion à l'API** avec les comptes de la maison.

## Le stockage

Le **[Proxmox CSI](https://github.com/sergelogvinov/proxmox-csi-plugin)** permet à Kubernetes de demander un disque à Proxmox et de le brancher à la VM qui en a besoin. Ici, deux classes : disques durs par défaut pour les gros volumes, SSD sur demande. Un volume supprimé par erreur est conservé côté Proxmox.

Pas de [Ceph](https://github.com/ceph/ceph) ni de [Longhorn](https://github.com/longhorn/longhorn) : sur un seul hôte, répliquer les données entre VM n'apporte rien.

:::tip[À savoir]
Placer l'état du TPM sur SSD, même quand le disque système est sur disques durs. Sur ce lab, les démarrages échouaient souvent dans l'autre cas.
:::

Suite : [GitOps](/docs/kubernetes/cluster-talos-maison/gitops/).
