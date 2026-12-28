---
title: Les applications
description: Un serveur Minecraft et une galerie photo, pour que le cluster serve à quelque chose.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 7. Applications
  order: 8
---

Un cluster sans application ne prouve rien. Deux s'en servent, et elles exercent presque toutes les briques.

## Le serveur Minecraft

Il est installé par [ArgoCD](https://github.com/argoproj/argo-cd) avec le chart [itzg/minecraft-server-charts](https://github.com/itzg/minecraft-server-charts), comme n'importe quel autre composant.

```mermaid
flowchart TB
    joueur([Joueur]) -- "TCP 25565" --> fw["Pare-feu<br/>UniFi"] --> ip["Adresse<br/>MetalLB"] --> mc["Serveur<br/>Minecraft"]
    mc --> disque[(Volume)]
    exporter[mc-monitor] --> mc
    exporter --> prom[Prometheus]
    disque --> velero[Velero] --> s3[(S3)]
```

Ce qui le protège, puisqu'il est joignable depuis Internet :

- seuls les comptes Mojang vérifiés entrent ;
- une **liste blanche** désigne les joueurs autorisés ;
- le pare-feu n'accepte que certains pays.

```yaml
minecraftServer:
  type: "VANILLA"
  onlineMode: true # comptes vérifiés
extraEnv:
  ENABLE_WHITELIST: "TRUE"
  ENFORCE_WHITELIST: "TRUE"
```

:::note[À vérifier]
La connexion depuis l'extérieur de la maison reste à tester.
:::

## La galerie photo

Une petite application web permet d'exposer une galerie photo privée sur Internet, protégée par un code d'accès. Elle a son propre dépôt, et ArgoCD la déploie comme le reste.

## Et ensuite ?

Reprendre ce montage chez soi demande surtout de remplacer les valeurs : réseau, noms, jetons. Les [modules Terraform](/docs/kubernetes/cluster-talos-maison/terraform-talos/) sont déjà publics. Ce qu'il reste à faire est dans les [pistes d'amélioration](/docs/kubernetes/cluster-talos-maison/ameliorations/).
