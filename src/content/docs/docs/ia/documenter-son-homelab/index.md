---
title: Documenter son homelab avec l'IA
description: Des notes et des sessions de travail à des pages publiques, sans publier de secret.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: Présentation
  order: 1
---

**Pour qui :** celles et ceux qui veulent documenter leur homelab sans y passer des soirées, et qui utilisent Claude Code.

À force de tester, on oublie. Ici, l'IA aide à transformer des notes ou une session de travail en pages propres, qu'on relit avant de les publier.

## Quel skill pour quoi

| La matière | Ce qu'on lance |
|---|---|
| On vient de le faire avec Claude Code | `/doc-homelab`, depuis n'importe quel projet |
| On l'a noté dans Obsidian | `/obsidian-vers-doc`, depuis le dépôt du site |

Ensuite, c'est le même chemin : relire, retirer `draft: true`, commiter, pousser.

## La série

1. [Ajouter une page avec Obsidian et un skill](/docs/ia/documenter-son-homelab/ecrire-depuis-une-note/)
2. [Rédiger une doc depuis une conversation](/docs/ia/documenter-son-homelab/rediger-une-doc/)

## Ce qu'on peut reprendre chez soi

| Réutilisable | Propre à ce site |
|---|---|
| Chercher les secrets avec un script, avant que l'IA lise la note | Les skills `obsidian-vers-doc` et `doc-homelab` |
| Remplacer les vraies valeurs par des exemples, avec une table gardée hors du dépôt | Les catégories et les règles d'écriture |
| Produire un brouillon, jamais un commit | Le site [Astro](https://github.com/withastro/astro) [Starlight](https://github.com/withastro/starlight) et sa CI [Forgejo](https://codeberg.org/forgejo/forgejo) |

Les pages qui suivent décrivent les skills de ce site : ils ne sont pas à installer tels quels, c'est la méthode qui se réutilise.
