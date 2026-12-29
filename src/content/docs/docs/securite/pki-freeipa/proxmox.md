---
title: Certificats automatiques sur Proxmox avec FreeIPA
description: Configurer ACME sur Proxmox pour le certificat de l'interface web.
lastUpdated: 2026-12-25
sidebar:
  label: 4. Proxmox
  order: 5
---

Testé avec **Proxmox 9.1.4** et **FreeIPA 4.12.2**.

Le but : générer le certificat de l'interface web de Proxmox à partir de la PKI de FreeIPA, via ACME.

Il faut au préalable la clé TSIG créée dans [Activer ACME](/docs/securite/pki-freeipa/acme/), et une mise à jour dynamique autorisée sur la zone du nœud.

## Ajouter le plugin ACME

Dans **Datacenter → ACME → Challenge Plugins** :

| Champ | Valeur d'exemple |
|---|---|
| Plugin ID | `freeipa` |
| DNS API | `nsupdate (RFC 2136)` |
| NSUPDATE_KEY | `/etc/proxmox-acme/freeipa-acme-tsig.key` |
| NSUPDATE_SERVER | `192.0.2.10` |
| NSUPDATE_ZONE | `lab.example.internal` |

Le champ `NSUPDATE_KEY` attend un **fichier**, au format suivant (à protéger avec `chmod 600`) :

```text
key "acme-update" {
        algorithm hmac-sha512;
        secret "<clé TSIG en base64>";
};
```

## Enregistrer le compte ACME

Prérequis : ajouter la CA racine sur le nœud, dans `/usr/local/share/ca-certificates`, puis lancer `update-ca-certificates`.

Dans **nœud → System → Certificates**, ajouter un compte ACME :

| Champ | Valeur d'exemple |
|---|---|
| Account Name | `freeipa-lab` |
| E-Mail | `admin@lab.example.internal` |
| ACME Directory | `Custom` |
| URL | `https://ipa01.lab.example.internal/acme/directory` |

Après **Register** :

```text
Generating ACME account key..
Registering ACME account..
Registration successful
TASK OK
```

## Corriger la lecture de la chaîne de certificats

:::tip
Depuis Proxmox 9.3.X, il n'est plus nécessaire d'appliquer la modification ci-dessous.
:::

Avec ce montage (RFC 2136 et FreeIPA), le script Proxmox ne sait pas lire une réponse qui contient le certificat **et** sa chaîne. Il faut modifier `/usr/share/perl5/PVE/ACME.pm` (vers la ligne 531) :

```perl
if (my @matches = ($res =~ /(-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----)/sg)) { # untaint
    return join("\n", @matches);
```

:::caution
Cette modification d'un fichier du système est écrasée par les mises à jour du paquet : à revérifier après chaque mise à jour.
:::

## Générer le certificat

Prérequis : un enregistrement DNS valide pour le nom du nœud.

Dans **nœud → System → Certificates**, ajouter un domaine : type de challenge `DNS`, plugin `freeipa`, domaine `pve-01.lab.example.internal`.

La commande en ligne :

```bash
pvenode acme cert order -f
```

```text
Loading ACME account details
Placing ACME order
The validation for pve-01.lab.example.internal is pending!
Add TXT record: _acme-challenge.pve-01.lab.example.internal
Sleeping 30 seconds to wait for TXT record propagation
Triggering validation
Status is 'valid', domain 'pve-01.lab.example.internal' OK!
Remove TXT record: _acme-challenge.pve-01.lab.example.internal

All domains validated!
Order is ready, finalizing order
Downloading certificate
Setting pveproxy certificate and key
Restarting pveproxy
Task OK
```

Suite : [cert-manager sur OpenShift](/docs/securite/pki-freeipa/cert-manager/).
