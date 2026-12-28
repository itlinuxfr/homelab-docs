---
title: Surveiller et sauvegarder
description: Métriques, journaux, alertes par mail et sauvegardes hors de la maison.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 6. Supervision et sauvegardes
  order: 7
---

Deux questions : est-ce que ça marche, et que se passe-t-il si tout casse ?

## Les briques

**[Prometheus](https://github.com/prometheus/prometheus)** collecte des mesures (processeur, mémoire, erreurs). Ici, il suit le cluster et les applications.

**[Grafana](https://github.com/grafana/grafana)** affiche ces mesures en tableaux de bord, dont certains faits pour le lab : Minecraft, sauvegardes, connexions.

**[Loki](https://github.com/grafana/loki)** garde les journaux, et **[Alloy](https://github.com/grafana/alloy)** les lui envoie. Ici, on cherche dans les journaux de tous les pods depuis Grafana, sur 30 jours.

**[Alertmanager](https://github.com/prometheus/alertmanager)** envoie un mail quand quelque chose ne va pas.

**[Velero](https://github.com/velero-io/velero)** sauvegarde des ressources [Kubernetes](https://github.com/kubernetes/kubernetes) et le contenu des volumes. Ici, vers un stockage S3 en ligne, donc hors de la maison.

## Le circuit

```mermaid
flowchart LR
    cluster[Cluster et applications] -- métriques --> prom[Prometheus]
    cluster -- journaux --> alloy[Alloy] --> loki[Loki]
    prom --> grafana[Grafana]
    loki --> grafana
    prom -- alerte --> am[Alertmanager] -- mail --> moi([Admin])
    velero[Velero] -- volumes --> s3[(Stockage S3)]
```

## Les alertes utiles

Peu d'alertes, mais qui demandent une action :

- une sauvegarde échoue ou devient trop ancienne ;
- le stockage de sauvegarde ne répond plus ;
- le serveur Minecraft ne répond plus ;
- un agent réseau du cluster disparaît.

:::note[À vérifier]
La réception d'un mail d'alerte reste à tester.
:::

## La sauvegarde

Aujourd'hui, Velero sauvegarde le namespace de Minecraft toutes les 4 heures et garde 7 jours.

:::caution
Les disques créés par le [Proxmox CSI](https://github.com/sergelogvinov/proxmox-csi-plugin) ne sont pas inclus dans les sauvegardes de VM de [Proxmox](https://git.proxmox.com/). Il faut les sauvegarder depuis Kubernetes.
:::

:::note[À vérifier]
La restauration depuis une sauvegarde reste à tester. Tant que ce n'est pas fait, on ne sait pas si la sauvegarde est utilisable.
:::

Suite : [les applications](/docs/kubernetes/cluster-talos-maison/applications/).
