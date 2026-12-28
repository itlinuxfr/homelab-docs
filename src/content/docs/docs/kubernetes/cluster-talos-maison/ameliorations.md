---
title: Pistes d'amélioration
description: Automatiser les mises à jour avec Renovate et étendre les sauvegardes.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: Annexe. Pistes
  order: 9
---

Le cluster fonctionne, mais le projet n'est pas fini. Deux chantiers sont à mener.

## Des mises à jour proposées par Renovate

Toutes les versions sont épinglées : charts, modules Terraform, providers. C'est voulu, mais suivre les nouveautés à la main devient vite une corvée.

**[Renovate](https://github.com/renovatebot/renovate)** surveille les dépôts et ouvre une **pull request** quand une nouvelle version sort.

```mermaid
flowchart LR
    sortie[Nouvelle version] --> renovate[Renovate] --> pr[Pull request] --> relecture{Relecture}
    relecture -- fusion --> argocd[ArgoCD déploie]
    relecture -- à revoir --> attente[La PR attend]
```

Les règles à prévoir :

- **pas de fusion automatique** : ce qui est fusionné est aussitôt déployé par [ArgoCD](https://github.com/argoproj/argo-cd) ;
- lire les notes de version pour le réseau, les certificats, le stockage et les secrets ;
- traiter les versions majeures à part ;
- garder les mêmes versions de [Cilium](https://github.com/cilium/cilium) et d'ArgoCD dans Terraform et dans Git ;
- un module Terraform ne change le cluster qu'après un `plan` relu et un `apply`.

## Des sauvegardes complètes

Aujourd'hui, seul Minecraft est sauvegardé par [Velero](https://github.com/velero-io/velero). L'objectif est de pouvoir tout reconstruire après la perte de l'hôte.

| À sauvegarder | Pourquoi |
| --- | --- |
| les volumes de toutes les applications | ce sont les données |
| la clé [Sealed Secrets](https://github.com/bitnami/sealed-secrets) | sans elle, les secrets du dépôt sont illisibles |
| l'état Terraform | il contient les clés du cluster |
| etcd | l'état de [Kubernetes](https://github.com/kubernetes/kubernetes) |

Tout cela doit sortir de la machine, chiffré. Et une sauvegarde ne compte qu'une fois sa **restauration testée**.
