---
title: Les comptes et les droits
description: Un seul compte pour ArgoCD, Grafana, Headlamp et kubectl, grâce à FreeIPA et Dex.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 5. Comptes et droits
  order: 6
---

Sans rien faire, chaque outil a son propre compte administrateur et son propre mot de passe. Ici, on se connecte partout avec le même compte, et les droits viennent des groupes.

## Les briques

**[FreeIPA](https://codeberg.org/freeipa/freeipa)** est l'annuaire de la maison : les personnes et les groupes y sont définis une seule fois.

**[Dex](https://github.com/dexidp/dex)** fait le traducteur. Les outils modernes parlent OIDC, l'annuaire parle LDAP : Dex relie les deux.

**[Headlamp](https://github.com/kubernetes-sigs/headlamp)** est une interface web pour [Kubernetes](https://github.com/kubernetes/kubernetes). Ici, il permet de regarder le cluster sans terminal, avec les droits de la personne connectée.

## Le parcours d'une connexion

```mermaid
sequenceDiagram
    actor U as Utilisateur
    participant O as Outil
    participant D as Dex
    participant F as FreeIPA
    U->>O: ouvre ArgoCD, Grafana ou Headlamp
    O->>D: qui est-ce ?
    D->>U: page de connexion
    U->>D: identifiant et mot de passe
    D->>F: vérifie et lit les groupes (LDAPS)
    D-->>O: identité et groupes
    O-->>U: accès selon les groupes
```

## Deux groupes suffisent

| Groupe | Kubernetes et Headlamp | [ArgoCD](https://github.com/argoproj/argo-cd) |
| --- | --- | --- |
| administrateurs | tous les droits | administrateur |
| lecteurs | lecture, sans les secrets | lecture seule |

Un compte sans aucun de ces groupes n'a aucun droit dans Kubernetes ni dans ArgoCD.

L'API Kubernetes fait aussi confiance à Dex : `kubectl` utilise le même compte, avec l'extension [`kubelogin`](https://github.com/int128/kubelogin).

```yaml
kind: ClusterRoleBinding
roleRef:
  kind: ClusterRole
  name: cluster-admin
subjects:
  - kind: Group
    name: oidc:grp-talos-admin # le groupe FreeIPA, préfixé
```

Les comptes locaux restent en secours, pour le jour où l'annuaire ne répond pas.

:::note[À vérifier]
Le parcours complet, dans le navigateur puis avec `kubelogin`, reste à rejouer.
:::

Suite : [surveiller et sauvegarder](/docs/kubernetes/cluster-talos-maison/supervision/).
