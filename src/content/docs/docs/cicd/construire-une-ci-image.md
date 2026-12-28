---
title: Construire une CI pour une image de conteneur
description: Les étapes d'une CI qui construit, vérifie et publie une image avec Forgejo Actions, et les raisons de chacune.
lastUpdated: 2026-12-28
ia: true
sidebar:
  order: 2
---

**Pour qui :** une forge [Forgejo](https://codeberg.org/forgejo/forgejo) auto-hébergée avec un runner Actions et Docker. L'exemple est un site statique, mais les étapes valent pour toute application livrée en image.

:::note[Le contexte]
C'est un essai de homelab, mené avec une IA. Tout n'est pas forcément fait dans les règles de l'art, et je ne retiendrai pas tout. Mais pratiquer permet de comprendre comment ça marche, et de mesurer le travail que demande une CI.
:::

## Le principe

Une CI d'image répond à une question à chaque changement : est-ce que ce qu'on va publier est sain ? On construit une fois, on vérifie cette image, puis on publie celle-là.

```mermaid
flowchart TB
    PR["Pull request"] --> TEST["Tests<br/>du projet"]
    TEST --> LINT["Lint"]
    LINT --> BUILD["Build"]
    BUILD --> SMOKE["Test de<br/>démarrage"]
    SMOKE --> SCAN["Scan"]
    SCAN --> PUSH["Push"]
```

## Les étapes et leur raison d'être

| Étape | Outil | Pourquoi |
|---|---|---|
| Tests du projet | ceux du langage | Arrêter tôt un code cassé |
| Détection de secrets | script du dépôt | Un secret publié est à considérer comme perdu |
| Lint du `Dockerfile` | [hadolint](https://github.com/hadolint/hadolint) | Repérer les mauvaises pratiques |
| Lint des workflows | [actionlint](https://github.com/rhysd/actionlint) | Trouver les erreurs avant de lancer la CI |
| Construction | Docker | Produire l'image |
| Test de démarrage | `wget` | Une image qui se construit peut ne pas démarrer |
| Scan | [Trivy](https://github.com/aquasecurity/trivy) | Bloquer les failles connues qui ont un correctif |
| Publication | registre de la forge | Rendre l'image disponible |

D'autres étapes existent (SBOM, signature, provenance, nouveau scan planifié des images publiées). Elles ne sont pas en place ici.

## Jobs ou étapes

Un **job** est isolé : il repart d'un environnement neuf. Une **étape** (step) partage le disque et les images avec les autres étapes du job.

La construction, le test, le scan et la publication restent donc dans un même job, car ils manipulent la même image. Les tests et le lint sont des jobs à part.

## Tester une branche

| Besoin | Moyen | Image publiée |
|---|---|---|
| Voir une modification de contenu | `npm run dev` | non |
| Vérifier le `Dockerfile` | `docker build` puis `docker run` | non |
| Essayer sur l'infrastructure avant fusion | la CI publie `pr-<numéro>` | oui, temporaire |

## Les tags d'image

| Déclencheur | Tags publiés |
|---|---|
| Pull request | `pr-<numéro>` |
| Fusion dans `main` | `main`, `sha-<commit>` |
| Tag Git `v*` | la version, `latest` |

Attention aux numéros du type « snapshot » : en versionnage sémantique, `1.0.0-0` est **antérieur** à `1.0.0`.

## Tags, releases et changelog

Un tag Git est un repère sur un commit. Une release est une page de la forge posée sur un tag, avec des notes. L'image produite est la même.

La liste des changements entre deux tags sert de changelog :

```bash
git log v1.0.3..v1.0.4 --oneline --no-merges
```

Des préfixes dans les messages de commit (`feat:`, `fix:`, `ci:`) permettraient de l'automatiser plus tard.

## Protéger la branche principale

Sans protection, un envoi direct sur `main` contourne toute la CI. Dans les paramètres du dépôt, partie branches, on ajoute une règle sur `main` :

- envoi direct désactivé ;
- vérifications de la CI obligatoires ;
- aucune approbation requise quand on travaille seul ;
- règle appliquée aussi aux administrateurs du dépôt.

## Points d'attention

- **Épingler Trivy** par son empreinte : des versions ont été compromises en mars 2026.
- **Failles de l'image de base** : `apk upgrade` dans le `Dockerfile` applique les correctifs disponibles.
- **Nom de l'image nginx** : les versions à jour sont sous `nginx/nginx-unprivileged`, et non plus sous `nginxinc/nginx-unprivileged`.

:::caution
Une CI verte prouve seulement ce qu'elle vérifie. Un test de démarrage qui contrôle qu'une page répond ne dit pas que c'est la bonne page.
:::
