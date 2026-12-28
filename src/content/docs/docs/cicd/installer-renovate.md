---
title: Installer Renovate sur Forgejo
description: Lancer Renovate depuis Forgejo Actions pour proposer les mises à jour de tous les dépôts d'une organisation.
lastUpdated: 2026-12-28
ia: true
sidebar:
  order: 4
---

**Pour qui :** une forge [Forgejo](https://codeberg.org/forgejo/forgejo) auto-hébergée avec au moins un runner Actions, et une autorité de certification interne (ici [FreeIPA](https://codeberg.org/freeipa/freeipa)).

## À quoi ça sert

[Renovate](https://github.com/renovatebot/renovate) repère les versions en retard (images, actions, paquets npm) et ouvre des PR. Ce n'est pas un service à installer : un workflow le lance régulièrement sur un runner.

```mermaid
flowchart TB
    CRON["Planification<br/>ou lancement manuel"] --> BOT["Renovate<br/>sur le runner"]
    BOT -->|"lit"| REPOS["Dépôts<br/>de l'organisation"]
    BOT -->|"compare"| SRC["Versions publiées<br/>npm, images, GitHub"]
    BOT -->|"ouvre"| PR["Pull request"]
    PR --> CI{"CI"}
    CI -->|"réussie"| MERGE["Relecture<br/>et fusion"]
    CI -->|"échec"| FIX["Lire le journal"]
```

## Prérequis

- Un runner Forgejo, avec un accès sortant vers les registres et GitHub.
- Un compte `renovate` sur la forge.
- Un jeton GitHub à granularité fine, limité à la lecture des dépôts publics.

## Préparer le compte

On crée dans l'organisation une équipe pour le bot, sans droit d'administration.

| Unité | Droit |
|---|---|
| Code, pull requests, issues | Écriture |
| Packages, releases | Lecture |

Le jeton du compte a les portées `write:repository`, `write:issue`, `read:user`, `read:organization` et `read:package`.

## Le dépôt renovate-config

| Fichier | Rôle | Qui le lit |
|---|---|---|
| `config.js` | Réglages du bot : quelle forge, quels dépôts | Renovate au démarrage |
| `default.json` | Règles communes à tous les dépôts | Les dépôts qui l'étendent |
| `renovate.json` | Règles d'un dépôt donné | Renovate, en traitant ce dépôt |
| `.forgejo/workflows/renovate.yml` | Quand et comment lancer le bot | Forgejo Actions |

### config.js : les réglages du bot

```js
// config.js
module.exports = {
  // Type de forge : détermine l'API utilisée
  platform: 'forgejo',
  // Adresse de l'API
  endpoint: 'https://forge.lab.example.internal/api/v1/',
  // Cherche les dépôts accessibles au compte du bot, sans les lister à la main
  autodiscover: true,
  // Se limite à cette organisation
  autodiscoverFilter: ['mon-orga/*'],
};
```

Le jeton n'y figure pas : il arrive par la variable `RENOVATE_TOKEN`.

### default.json : les règles communes

:::note[Propre à ce cas]
Les règles `node` et `astro` viennent du site de ce lab, un projet Node construit avec Astro. Le minimum commun est `"extends": ["config:recommended"]`. On n'ajoute des `packageRules` que si un besoin apparaît.
:::

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "packageRules": [
    { "matchDepNames": ["node"], "groupName": "node" },
    {
      "matchPackageNames": ["astro", "astro-mermaid", "@astrojs/**", "starlight-*"],
      "groupName": "astro"
    }
  ]
}
```

| Clé | Effet |
|---|---|
| `$schema` | Complétion et validation dans l'éditeur |
| `extends` | Part d'un ensemble de règles existant, ici celui conseillé par Renovate |
| `packageRules` | Liste de règles qui ne visent que certaines dépendances |
| `matchDepNames`, `matchPackageNames` | Quelles dépendances la règle vise |
| `groupName` | Réunit ces mises à jour dans une seule PR |

La règle `node` évite de monter la version dans la CI sans la monter dans le `Dockerfile`.

### renovate.json : dans chaque dépôt

```json
{
  "extends": ["local>mon-orga/renovate-config"]
}
```

`local>` veut dire « sur la même forge que celle où tourne Renovate », suivi de `organisation/dépôt`. Sans nom de fichier, c'est `default.json` qui est lu. Aucune adresse à écrire : le réglage reste valable si le domaine de la forge change.

Un dépôt peut ajouter ses propres règles après le `extends`.

### Un exemple plus complet

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "labels": ["dependances"],
  "prConcurrentLimit": 5,
  "minimumReleaseAge": "3 days",
  "packageRules": [
    { "matchDepNames": ["node"], "groupName": "node" },
    { "matchUpdateTypes": ["major"], "addLabels": ["majeure"] }
  ]
}
```

| Clé | Effet |
|---|---|
| `labels` | Étiquette posée sur les PR |
| `prConcurrentLimit` | Pas plus de cinq PR ouvertes à la fois par dépôt |
| `minimumReleaseAge` | Attend trois jours avant de retenir une nouvelle version |
| `matchUpdateTypes` | Vise un type de mise à jour, ici les versions majeures |
| `addLabels` | Ajoute une étiquette à celles déjà posées |

## Le workflow

:::note[Propre à ce cas]
`ca.crt` et les trois lignes avant `renovate` ne servent qu'avec une autorité de certification interne. Si la forge a un certificat public, on les retire.
:::

On ajoute `ca.crt`, le certificat **public** de l'autorité (`/etc/ipa/ca.crt` sur une machine jointe à IPA).

```yaml
# .forgejo/workflows/renovate.yml
name: Renovate
on:
  schedule:
    - cron: '0 3 * * *'
  workflow_dispatch:

jobs:
  renovate:
    runs-on: docker
    container:
      image: ghcr.io/renovatebot/renovate:44
    steps:
      - uses: actions/checkout@v4
      - name: Lancer Renovate
        env:
          RENOVATE_TOKEN: ${{ secrets.RENOVATE_TOKEN }}
          RENOVATE_GITHUB_COM_TOKEN: ${{ secrets.GH_COM_TOKEN }}
        run: |
          cat /etc/ssl/certs/ca-certificates.crt ca.crt > /tmp/ca.pem
          export NODE_EXTRA_CA_CERTS=$PWD/ca.crt
          export GIT_SSL_CAINFO=/tmp/ca.pem
          renovate
```

| Partie | Rôle |
|---|---|
| `schedule` | Lancement chaque nuit (heure du serveur Forgejo, souvent UTC) |
| `workflow_dispatch` | Bouton de lancement manuel |
| `runs-on` | Étiquette du runner qui prend le job |
| `container.image` | Le job tourne dans l'image officielle de Renovate, version majeure 44 |
| `actions/checkout` | Récupère `config.js` et `ca.crt` |
| `RENOVATE_TOKEN` | Jeton du compte `renovate` sur la forge |
| `RENOVATE_GITHUB_COM_TOKEN` | Jeton GitHub : versions et notes de version |
| `cat … > /tmp/ca.pem` | Ajoute la CA interne aux CA publiques |
| `NODE_EXTRA_CA_CERTS` | Fait accepter la CA interne par Node (appels à l'API) |
| `GIT_SSL_CAINFO` | Fait accepter la CA interne par git (clonage) |
| `renovate` | Lance le bot, qui lit `config.js` dans le dossier courant |

Les deux secrets se créent dans les paramètres Actions du dépôt ou de l'organisation.

:::tip
Pour un premier essai, ajouter `RENOVATE_DRY_RUN: full` et `LOG_LEVEL: debug` dans `env`, puis les retirer.
:::

## Déclarer la version de npm

:::note[Propre à ce cas]
Cette étape n'est utile que parce que la CI et le `Dockerfile` du site imposent une version de npm. Sans version écrite à la main, il n'y a rien à faire.
:::

Une version écrite dans un script n'est pas détectée. On la déclare dans `package.json` :

```json
"packageManager": "npm@11.21.3"
```

La CI et le `Dockerfile` la lisent, et Renovate la met à jour à un seul endroit :

```bash
npx --yes "$(node -p 'require("./package.json").packageManager')" ci
```

## Suivre les images citées dans un workflow

Renovate ne devine pas qu'une variable d'environnement contient une image. On ajoute un commentaire au-dessus :

```yaml
env:
  # renovate: image
  HADOLINT_IMAGE: hadolint/hadolint:v2.17.0
```

Puis, dans le `renovate.json` du dépôt qui porte ce workflow, une règle qui lit ce commentaire :

```json
"customManagers": [
  {
    "customType": "regex",
    "managerFilePatterns": ["/^\\.forgejo/workflows/.+\\.yml$/"],
    "matchStrings": [
      "# renovate: image\\s+\\w+_IMAGE: (?<depName>[^:\\s]+):(?<currentValue>[^@\\s]+)(@(?<currentDigest>sha256:[a-f0-9]+))?"
    ],
    "datasourceTemplate": "docker"
  }
]
```

La page [Partager une CI entre dépôts](/docs/cicd/partager-une-ci/) montre où ces images sont déclarées.

## Vérifier

Après un lancement manuel, le journal liste les dépôts découverts, puis les PR créées. Sur une PR npm, `package-lock.json` doit faire partie des fichiers modifiés.

## Points d'attention

- **Jeton GitHub** : sans lui, la limite de l'API est vite atteinte (`Rate limit exceeded`), et la mise à jour de `package-lock.json` échoue (`artifactErrors`).
- **Relancer une PR en échec** : cocher **rebase/retry** dans sa description, puis relancer le workflow. La fermer reviendrait à refuser la mise à jour.
