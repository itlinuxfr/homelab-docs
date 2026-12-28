---
title: Rédiger une doc depuis une conversation
description: Avec le skill doc-homelab, transformer une session de travail avec l'IA en brouillon de page.
lastUpdated: 2026-12-25
sidebar:
  order: 3
ia: true
---

On vient de monter quelque chose dans le lab avec Claude Code : la conversation contient déjà les commandes, les erreurs et les correctifs. Le skill `doc-homelab` en tire un brouillon, sans repasser par une note.

| Point de départ | Skill |
|---|---|
| Une note Obsidian existante | [`obsidian-vers-doc`](/docs/ia/documenter-son-homelab/ecrire-depuis-une-note/) |
| Une conversation de travail | `doc-homelab` |

## Un skill personnel

Il est rangé dans `~/.claude/skills/doc-homelab/SKILL.md`, et non dans le dépôt du site : on peut donc l'appeler depuis n'importe quel projet, dans Claude Code.

:::note
Il ne fonctionne pas dans les discussions classiques de Claude, seulement dans Claude Code.
:::

## Lancer le skill

Dans la conversation où le travail a été fait, avec le sujet en argument :

```text
/doc-homelab runners Forgejo dans des LXC
```

Le skill :

1. reprend ce qui a **réellement été fait**, et marque « À vérifier » ce qui n'a pas été essayé ;
2. remplace noms, adresses et domaine par des exemples, sans recopier de secret ;
3. écrit un brouillon (`draft: true`) dans la bonne catégorie du site ;
4. lance le contrôle des secrets et construit le site.

Il ne fait **aucun commit** et ne touche à rien d'autre.

:::tip
Mieux vaut le lancer juste après le travail : dans une très longue conversation, le début finit résumé et des commandes exactes peuvent manquer.
:::

## Pour un gros chantier

Un appel du skill produit **une seule page**. Pour une infrastructure complète, on procède en deux temps.

D'abord, demander le plan :

```text
/doc-homelab <sujet>. N'écris rien pour l'instant : propose un découpage en série de pages courtes. Relis le code du projet, pas seulement la conversation. Pour chaque page, dis ce qui a été testé et ce qui reste à vérifier.
```

Puis, une fois le plan ajusté, les pages **une par une** :

```text
/doc-homelab Écris la page 1 du plan.
```

Les règles d'écriture sont les mêmes que [pour une note](/docs/ia/documenter-son-homelab/ecrire-depuis-une-note/#les-règles-décriture), liens vers les sources et schémas lisibles compris.

## Relire et publier

```bash
npm run dev
```

On vérifie les commandes, les points « À vérifier » et l'absence d'information interne. La suite est la même que pour [une note](/docs/ia/documenter-son-homelab/ecrire-depuis-une-note/#4-publier) : retirer `draft: true`, puis commiter.
