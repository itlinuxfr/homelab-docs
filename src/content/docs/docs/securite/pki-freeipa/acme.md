---
title: Activer ACME sur FreeIPA
description: Activer le service ACME, autoriser les mises à jour DNS et créer une clé TSIG.
lastUpdated: 2026-12-25
sidebar:
  label: 2. ACME
  order: 3
---

Testé avec **Rocky Linux 9.5** et **FreeIPA 4.12.2**.

Le service ACME inclus dans FreeIPA permet de générer des certificats automatiquement, avec certbot ou avec cert-manager dans Kubernetes.

## ACME en deux mots

**ACME** (*Automated Certificate Management Environment*) est un protocole qui vérifie automatiquement une identité et émet le certificat correspondant. Les certificats peuvent ainsi avoir une durée de vie plus courte, et leur renouvellement n'est plus une tâche manuelle.

FreeIPA s'appuie sur le serveur ACME de **Dogtag PKI**. Source : [FreeIPA, ACME](https://www.freeipa.org/page/V4/ACME)

## Activation

Sur l'un des serveurs du cluster FreeIPA :

```bash
ipa-acme-manage enable
```

Pour vérifier :

```bash
ipa-acme-manage status
```

```text
ACME is enabled
The ipa-acme-manage command was successful
```

## Autoriser la mise à jour de la zone DNS

Avec le DNS intégré à FreeIPA, on peut autoriser la mise à jour dynamique d'une zone donnée. Ici, `okd.lab.example.internal` est la zone réservée à Kubernetes.

```bash
ipa dnszone-mod okd.lab.example.internal --dynamic-update=True \
  --update-policy='grant acme-update wildcard * ANY;'
```

:::caution
`--update-policy` remplace toute la politique existante de la zone.
:::

## Signer les mises à jour avec TSIG

**TSIG** sécurise les transactions DNS avec une clé secrète partagée entre les deux parties. Source : [documentation BIND, TSIG](https://bind9.readthedocs.io/en/v9.16.21/advanced.html#tsig)

```bash
tsig-keygen -a hmac-sha512 acme-update >> /etc/named/ipa-ext.conf
systemctl restart named
```

La clé secrète se retrouve dans `ipa-ext.conf` :

```bash
grep secret /etc/named/ipa-ext.conf
```

```text
secret "<clé TSIG en base64>";
```

:::danger
Cette clé permet de modifier la zone DNS. Ne pas la copier dans une note ou un dépôt Git.
:::

Suite : [certificats wildcard](/docs/securite/pki-freeipa/wildcard/).
