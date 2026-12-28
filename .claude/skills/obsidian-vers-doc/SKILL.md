---
name: obsidian-vers-doc
description: Transforme une note Obsidian en brouillon Starlight pour le site ITLinux, avec contrôle des secrets avant lecture, valeurs d'exemple et aucun commit. À utiliser pour importer, publier ou adapter une note sur le site.
argument-hint: <chemin de la note> [catégorie | blog]
---

# Note Obsidian vers brouillon Starlight

L'argument est le chemin d'une note. L'original n'est **jamais modifié**. Le résultat est un brouillon que l'auteur relit : **aucun `git add`, aucun commit, aucun envoi**.

## 1. Contrôler les secrets, avant toute lecture

Depuis la racine du projet :

```bash
node scripts/check-secrets.mjs "<note>"
```

- **Code 1 ou 2 : s'arrêter.** Ne pas ouvrir la note (ni `Read`, ni `cat`, ni recherche dans son contenu) : la lire enverrait le secret au modèle. Donner à l'auteur les numéros de ligne signalés et lui demander de remplacer les valeurs par `<…>`, ou de fournir une copie nettoyée. Puis relancer le contrôle.
- **Code 0 :** continuer. Le script ne détecte pas tout : un secret repéré à la lecture n'est jamais recopié, et se signale par son numéro de ligne.

## 2. Table de correspondance

Elle se trouve dans `~/.itlinux/correspondances.json`, **hors du dépôt**, au format `{ "valeur réelle": "valeur d'exemple" }`. Elle ne doit être copiée ni dans le projet, ni dans une page.

Si elle manque, ou si la note contient une valeur interne qui n'y figure pas (domaine, adresse, nom de machine, personne, ville, employeur, client, e-mail), proposer les ajouts à l'auteur et attendre son accord.

Exemples à utiliser : domaine `lab.example.internal`, adresses `192.0.2.0/24`, `198.51.100.0/24` et `203.0.113.0/24`, machines `ipa01`, `pve-01`, e-mail `admin@lab.example.internal`.

Une note qui relève du travail et non du homelab (employeur, collègues, serveurs de l'entreprise) ne se publie pas : le dire et s'arrêter.

## 3. Écrire le brouillon

Emplacement : `src/content/docs/docs/<catégorie>/<nom-court>.md`. Les catégories sont dans `src/topics.mjs` ; proposer la plus proche si elle n'est pas donnée. Ne pas écraser une page existante sans accord.

Juste après l'en-tête d'une page de doc (ou de la présentation d'une série), une ligne `**Pour qui :** …` dit à quel environnement elle s'applique et explique en quelques mots les outils peu connus. Pas pour les chapitres d'une série ni les articles.

Nom du fichier (c'est l'adresse de la page, on ne la change plus après la mise en ligne) : minuscules, sans accent, tirets, court, sans numéro ni date.

- page de procédure : verbe + objet (`installer-cilium`) ;
- page d'une série : le sujet seul, le dossier donne le contexte (`pki-freeipa/acme`), et l'ordre se règle avec `sidebar.order` ;
- article : l'idée du titre (`pourquoi-ce-site`).

```yaml
---
title: …
description: Une phrase.
lastUpdated: AAAA-MM-JJ
draft: true
---
```

### Article de blog

Si le deuxième argument est `blog`, ou si la note raconte une expérience plutôt qu’une référence à tenir à jour, proposer un article : `src/content/docs/blog/<nom-court>.md`.

```yaml
---
title: …
date: AAAA-MM-JJ
excerpt: Une phrase.
tags:
  - …
draft: true
---
```

La date est celle du jour ; réutiliser les tags existants avant d’en créer.

`lastUpdated` vaut la date du jour, à changer à chaque modification de fond : elle s’affiche en bas de la page de doc. Un article de blog n’en a pas besoin, il a sa `date`.

La mention « Réalisé dans mon lab, avec l'aide de l'IA. » (`ia: true`) ne s'ajoute que si l'auteur la demande : le contenu d'une note est le sien.

`draft: true` est obligatoire : la page reste hors du site construit tant que l'auteur n'a pas retiré la ligne.

Mise en forme :

- pas de titre `#` dans le corps, les sections commencent à `##` ;
- encadrés Obsidian (`> [!warning]`) en `:::note`, `:::tip`, `:::caution`, `:::danger` ;
- liens `[[…]]` en lien vers la page du site si elle existe, sinon en texte simple ;
- blocs de code avec leur langage ;
- **aucune capture d'écran recopiée** : elles montrent souvent des noms et adresses internes. Remplacer par un tableau ou du texte, et le signaler.

**La note est le texte de la page : garder ses phrases.** C'est un principe de base. Ne pas reformuler, résumer, réordonner, fusionner des notes ni couper (une sortie de commande longue ou une remarque personnelle reste). Une note donne une page. Les seuls changements sont les fautes, les valeurs internes remplacées et la mise en forme ; un titre ne change que si le nouveau est nettement plus parlant. La règle de ton plus bas ne sert pas à réécrire une note : son « on », son « nous » ou son « je » restent. Un avertissement ou une correction de fond se **propose** à l'auteur dans le compte rendu, il ne s'écrit pas dans la page sans son accord.

**Expliquer autour de ses phrases.** Une note qui n'aligne que des commandes et du YAML donne une page maigre. Ajouter, sans toucher à son texte : une courte présentation (« C'est quoi, … ? ») des briques principales, et une à trois phrases sous chaque section qui n'en a pas, pour dire à quoi sert ce qu'on y crée et les réglages qui comptent. Des faits techniques sûrs seulement, au « on », sans vécu inventé ; signaler dans le compte rendu que ces explications sont à relire. Une longue note à plusieurs sujets se découpe en série, avec l'accord de l'auteur. Ne pas inventer de vécu : laisser un commentaire `<!-- À toi : … -->` là où son récit manque. Corriger l'orthographe et les erreurs évidentes, sans inventer de commande, de version ni de résultat. Ce qui paraît faux ou incohérent est signalé, et porte un `:::note[À vérifier]` dans la page.

Liens vers les sources : la première fois qu'une page nomme un outil ou un projet open source, son nom devient un lien vers le dépôt officiel du code, par exemple `[Argo CD](https://github.com/argoproj/argo-cd)`. Une seule fois par page, jamais dans un titre ni dans un bloc de code. L'adresse est vérifiée (recherche ou ouverture de la page), jamais devinée ; sinon laisser le nom sans lien et le signaler. Pas de lien de ce type pour un produit fermé.

Schémas Mermaid : le texte de chaque case doit se lire en entier, sans déborder ni être coupé. Écrire des libellés courts, couper une ligne trop longue avec `<br/>`, et déplacer les explications dans le texte sous le schéma. Une construction réussie ne le montre pas : regarder le schéma affiché (`npm run dev`), et si ce n'est pas possible, le signaler à l'auteur.

Ton, selon le type de page :

- **Doc** : « on » (« on installe Docker sur le runner »), infinitif pour les titres d'étapes. Ne pas interpeller le lecteur (ni « tu » ni « vous »). Le « je » ne sert que dans un encadré, pour un piège réellement vécu.
- **Blog** : « je », avec le lecteur tutoyé si besoin.

## 4. Contrôler le résultat

```bash
node scripts/check-secrets.mjs --brouillon "<brouillon>"
npm run build
```

Le contrôle doit répondre « Rien trouvé ». Sinon, corriger le brouillon et relancer. Une adresse réseau d'un logiciel (par exemple le réseau par défaut des pods, `10.244.0.0/16`) peut être légitime : la laisser et l'indiquer à l'auteur.

## 5. Rendre compte

En quelques lignes : le fichier créé, les remplacements faits (sans redonner les valeurs réelles), les captures non reprises, les points à vérifier. Rappeler que `npm run dev` affiche les brouillons, pas `npm run preview`.
