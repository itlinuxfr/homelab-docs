---
title: Ajouter une page avec Obsidian et un skill
description: Du brouillon Obsidian à la page de doc ou à l'article, sans publier de secret.
lastUpdated: 2026-12-25
sidebar:
  order: 2
---

On écrit dans **Obsidian**, le brouillon privé. Quand une note est mûre, le skill `obsidian-vers-doc` de Claude Code en fait une version publique, qu'on relit avant de l'enregistrer.

Pas encore de note ? On peut aussi [rédiger la page depuis une conversation](/docs/ia/documenter-son-homelab/rediger-une-doc/).

La note peut s'écrire n'importe où, par exemple sur un PC portable pendant un test. Il suffit qu'elle soit sur le PC du site au moment de lancer le skill.

## Le parcours

```mermaid
flowchart TB
    subgraph ecrire[1. Écrire]
        direction LR
        note[Note Obsidian] --> scan[Contrôle des secrets]
        scan -- secret trouvé --> note
    end
    subgraph preparer[2. Préparer]
        direction LR
        skill[Skill obsidian-vers-doc] --> draft[Brouillon] --> review[Relecture]
        review -- à corriger --> draft
    end
    subgraph publier[3. Publier]
        direction LR
        git[Commit] --> forgejo[Test Forgejo] --> github[GitHub Pages]
    end
    ecrire --> preparer --> publier
```

## 1. Écrire la note

Une note par sujet, dans Obsidian. Pour l'écrire vite, on peut s'aider d'une IA, avec une règle : **aucun secret dans la note**. Mettre `<mot de passe>` à la place de la valeur.

Deux formats :

| Format | Pour quoi | Exemple |
|---|---|---|
| Doc | La référence, tenue à jour | Installer Cilium sur Talos |
| Article | Une expérience datée | Comment j'ai monté ma PKI |

## 2. Lancer le skill

Dans Claude Code, ouvert dans le dossier du projet.

Pour une page de doc, on indique la catégorie :

```text
/obsidian-vers-doc <chemin de la note> Kubernetes
```

Pour un article :

```text
/obsidian-vers-doc <chemin de la note> blog
```

Le skill :

1. cherche les secrets avec un script local, **avant de lire la note**, et s'arrête s'il en trouve ;
2. remplace domaines, adresses et noms par des exemples, à partir d'une table rangée hors du dépôt ;
3. met la page en forme, avec `draft: true` et la date du jour ;
4. contrôle le résultat et liste ce qui reste à vérifier.

Il ne fait **aucun commit**.

## Les règles d'écriture

| Sujet | Règle |
|---|---|
| Ton d'une doc | « on », sans tutoiement ni « je » (sauf pour un piège vécu, dans un encadré) |
| Ton d'un article | « je » |
| Nom de fichier | minuscules, sans accent, avec des tirets, sans numéro ni date |
| Date | `lastUpdated` sur une doc, `date` sur un article |
| Liens vers les sources | à la première mention dans une page, le nom d'un outil open source mène à son dépôt |
| Schémas [Mermaid](https://github.com/mermaid-js/mermaid) | le texte se lit en entier dans chaque case ; on vérifie à l'écran |
| Mention de l'IA | `ia: true` affiche « Réalisé dans mon lab, avec l'aide de l'IA. » ; ajoutée à la demande pour une note |

Le nom du fichier devient l'adresse de la page : un verbe et un objet pour une procédure (`installer-cilium`), le sujet seul dans une série (`pki-freeipa/acme`).

Le contrôle seul, sans IA :

```bash
npm run secrets -- "<chemin de la note>"
```

## 3. Relire

Les brouillons ne s'affichent qu'avec le serveur de développement :

```bash
npm run dev
```

À contrôler : les points « À vérifier », les commandes, et qu'aucune information interne ne reste.

## 4. Publier

Retirer la ligne `draft: true`, puis :

```bash
git add <la page>
git commit -m "Ajoute la page …"
```

Puis `git push` : la CI de [Forgejo](https://codeberg.org/forgejo/forgejo) contrôle le site et publie une image de test. Pour une version numérotée, on crée un tag `v0.1.0`.

:::note[En préparation]
La mise en ligne sur GitHub Pages n'est pas encore en place.
:::

## Modifier ou supprimer une page

Chaque page est un fichier Markdown : on le modifie ou on le supprime, puis on commite. Le menu, les pages de catégorie et l'accueil se mettent à jour seuls.
