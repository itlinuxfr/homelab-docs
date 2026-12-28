---
title: Pourquoi ce site
date: 2026-12-25
excerpt: Un aide-mémoire pour mon homelab, et si ça peut servir à d'autres, tant mieux.
tags:
  - homelab
---

Un homelab, pour moi, c'est simple : un endroit où je peux tester, casser et recommencer sans que personne ne m'attende au tournant.

:::note[Un homelab, pas une production]
Tout ce qui est présenté sur ce site vient d'un homelab : un terrain de test, pas un environnement de production. Certains choix sont faits pour aller vite, dans le code comme dans les réglages, et sont à revoir avant toute reprise ailleurs.
:::

## Comment ça a commencé

C'est parti en 2018, sur un vieux PC où j'ai monté un Proxmox pour faire tourner des VM Linux et expérimenter. J'avais pas mal appris Linux pendant un stage : le patron avait du Proxmox, du pfSense, des VM Debian… J'ai commencé à reproduire un peu la même chose à la maison, et j'ai acheté un premier switch, un HP 24 ports, pour faire mes premières configurations.

Peu de temps après, j'ai racheté à un copain mon premier vrai serveur, un HP DL360. Premières configurations RAID, Proxmox, pfSense pour la partie firewall. C'est aussi le moment où je suis devenu administrateur système, donc je retestais chez moi ce que je voyais au boulot : Red Hat Satellite, Foreman et Katello, des templates, des dépôts RPM.

## Step up

Ensuite sont arrivés trois Dell R710, et j'ai vite fait un cluster Proxmox avec. Puis j'ai basculé sur oVirt, la version upstream de Red Hat Virtualization à l'époque, que j'avais pu tester au travail. Je trouvais l'écosystème intéressant : GlusterFS, Ansible… J'ai aussi fait des petits projets sur GitHub pour créer des VM avec Terraform et Ansible, sur Proxmox et sur oVirt. Vraiment à passer mes week-ends et mes nuits à comprendre le système.

Après un Dell R720, où j'ai essayé de tout mutualiser sur une seule machine, je suis passé sur des HP DL360 Gen9, beaucoup plus performants. C'est là, entre 2019 et 2020, que j'ai fait mes premiers pas sur OpenShift 3 puis 4, et ensuite sur Kubernetes.

J'ai eu pas mal de périodes où j'arrête, je reprends, selon les envies et les technos du boulot.

## Pourquoi un homelab

Au-delà d'avoir du matériel, l'idée, c'est de prendre une technologie que je vois au travail et d'aller plus loin à la maison, sans les restrictions du contexte pro. Et de prendre un peu d'avance (rien de péjoratif) : pouvoir me dire « ça, je l'ai fait à la maison, je peux le refaire au boulot ».

C'était aussi des serveurs partagés avec les copains (Minecraft, Counter-Strike: Source, CS:GO), du self-hosting, des blogs, des wikis… Des trucs qui ont duré six mois ou un an, puis que j'ai écrasés, refaits, tout pétés.

Et aujourd'hui, avec l'IA, on défriche un sujet et on apprend encore plus vite.

## Un aide-mémoire avant tout

Le souci, c'est qu'à force de tester, on oublie. Une config qui a marché une fois, on est persuadé de s'en souvenir… et quelques mois après, il manque une commande, ou on ne sait plus pourquoi on avait mis ce paramètre. Du coup, je documente.

J'écris d'abord pour moi. Mais tant qu'à faire, autant l'écrire proprement : si ça peut éviter à un autre homelabber de galérer sur le même point, tant mieux.

## Ce qui tourne dans le lab

Côté matériel : deux HP DL360 Gen9 (DDR4, SSD et HDD) et un Cisco UCS C240 M5 avec 24 cœurs (48 threads), 400 Go de RAM, 2 To de SSD et 4 To de HDD.

Dessus :

- **Proxmox** pour la virtualisation ;
- un cluster **Talos Linux** pour Kubernetes ;
- un cluster **OpenShift**, avec la virtualisation et les control planes hébergés (HCP) ;
- **FreeIPA** sur deux nœuds, pour l'annuaire et la PKI ;
- **Forgejo** et ses runners, plus une petite machine **Ansible** ;
- **UniFi** pour le réseau.

## Ce que tu vas trouver ici

Il y a la **doc**, rangée par sujet, que je tiens à jour. Par exemple ma [PKI maison avec FreeIPA](/docs/securite/pki-freeipa/).

Et il y a le **blog**, pour les retours d'expérience, quand j'ai quelque chose à raconter. Pas de rythme imposé.

## Comment j'écris

Je prends mes notes dans Obsidian, puis un skill m'aide à en faire une version publique, sans secrets ni infos internes. Et je relis avant de publier. Si ça t'intéresse, j'explique [comment je m'y prends](/docs/ia/documenter-son-homelab/ecrire-depuis-une-note/).

Dernier point : les noms et les adresses des exemples sont fictifs, pense à mettre les tiens.
