# ITLinux | Homelab

[English](README.md) · **Français**

[![CI](https://github.com/itlinuxfr/homelab-docs/actions/workflows/ci.yml/badge.svg)](https://github.com/itlinuxfr/homelab-docs/actions/workflows/ci.yml)

**Le site :** <https://homelab.it-linux.fr>

![La page d'accueil du site ITLinux](assets/homelab.png)

La documentation et le blog d'un homelab : un endroit pour tester, casser et recommencer.

## Pourquoi ce site

À force de tester, on oublie. Une configuration qui a marché une fois, on est persuadé de s'en souvenir… et quelques mois après, il manque une commande. D'où ce site : un aide-mémoire avant tout. Et s'il évite à un autre homelabber de galérer sur le même point, tant mieux.

> **Un homelab, pas une production.** Certains choix sont faits pour aller vite, dans le code comme dans les réglages, et sont à revoir avant toute reprise ailleurs. Les noms et les adresses des exemples sont fictifs.

## Ce qu'on y trouve

- De la **documentation** rangée par sujet : OpenShift, Kubernetes et Talos Linux, CI/CD, virtualisation, sécurité, IA.
- Un **blog** pour les retours d'expérience.

## Lancer le site en local

Il faut [Node.js](https://nodejs.org/) 26.

```bash
npm ci
npm run dev
```

Le site répond sur <http://localhost:4321>, brouillons compris.

| Commande | Rôle |
| --- | --- |
| `npm run build` | construit le site dans `dist/` |
| `npm run preview` | affiche le site construit, sans les brouillons |
| `npm test` | teste le détecteur de secrets |
| `npm run check` | cherche des secrets et des informations internes dans le dépôt |

## Organisation

```text
src/content/docs/docs/   la documentation, un dossier par sujet
src/content/docs/blog/   les articles
src/components/          les personnalisations de Starlight
scripts/                 le contrôle des secrets
```

Une page avec `draft: true` dans son en-tête n'apparaît pas dans le site construit.

## Construit avec

[Astro](https://github.com/withastro/astro), [Starlight](https://github.com/withastro/starlight) et [starlight-blog](https://github.com/HiDeoo/starlight-blog). Une partie du contenu et du code a été réalisée avec l'aide de l'IA.

## Licences

Code sous licence MIT, textes et schémas sous CC BY-SA 4.0. Le nom et le logo ITLinux sont réservés. Détails dans [LICENSE-CONTENT.md](LICENSE-CONTENT.md).
