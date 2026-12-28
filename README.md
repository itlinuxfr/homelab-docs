# ITLinux | Homelab

**English** · [Français](README.fr.md)

[![CI](https://github.com/itlinuxfr/homelab-docs/actions/workflows/ci.yml/badge.svg)](https://github.com/itlinuxfr/homelab-docs/actions/workflows/ci.yml)

**Website:** <https://homelab.it-linux.fr>

![ITLinux home page](assets/homelab.png)

Documentation and blog of a homelab: a place to test, break and start over.

> **The site itself is written in French.**

## Why this site

The more you test, the more you forget. A configuration that worked once, you are sure you will remember it… and a few months later, one command is missing. Hence this site: first of all a memory aid. And if it saves another homelabber from struggling on the same point, even better.

> **A homelab, not production.** Some choices are made to move fast, in the code as in the settings, and need a second look before being reused elsewhere. Names and addresses in the examples are fictitious.

## What you will find

- **Documentation** sorted by topic: OpenShift, Kubernetes and Talos Linux, CI/CD, virtualisation, security, AI.
- A **blog** for field reports.

## Run the site locally

You need [Node.js](https://nodejs.org/) 26.

```bash
npm ci
npm run dev
```

The site is served on <http://localhost:4321>, drafts included.

| Command | Purpose |
| --- | --- |
| `npm run build` | builds the site into `dist/` |
| `npm run preview` | serves the built site, without drafts |
| `npm test` | tests the secret detector |
| `npm run check` | looks for secrets and internal information in the repository |

## Layout

```text
src/content/docs/docs/   the documentation, one folder per topic
src/content/docs/blog/   the articles
src/components/          the Starlight customisations
scripts/                 the secret check
```

A page with `draft: true` in its front matter does not appear in the built site.

## Built with

[Astro](https://github.com/withastro/astro), [Starlight](https://github.com/withastro/starlight) and [starlight-blog](https://github.com/HiDeoo/starlight-blog). Part of the content and code was made with the help of AI.

## Licences

Code under the MIT licence, texts and diagrams under CC BY-SA 4.0. The ITLinux name and logo are reserved. Details in [LICENSE-CONTENT.md](LICENSE-CONTENT.md) (in French).
