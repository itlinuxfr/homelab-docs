---
title: Signer la CA de FreeIPA avec une CA externe
description: Installer FreeIPA avec une autorité intermédiaire signée par sa propre racine.
lastUpdated: 2026-12-25
sidebar:
  label: 1. CA externe
  order: 2
---

Testé avec **Rocky Linux 9** et **FreeIPA 4.12.2**.

L'idée est d'utiliser la PKI interne de FreeIPA avec une racine signée par une autorité externe (auto-signée ou publique). Au moment d'installer FreeIPA, on signe sa CA avec la nôtre et on choisit son CN et son DN.

## Générer la racine

Source : [Deliciousbrains, créer sa propre autorité de certification](https://deliciousbrains.com/ssl-certificate-authority-for-local-https-development/)

```bash
mkdir -p /root/CA-ROOT && cd /root/CA-ROOT

# Génération de la clé, protégée par une phrase de passe
openssl genrsa -des3 -out CA-ROOT.key 2048

# Certificat racine, valable 10 ans
openssl req -x509 -new -nodes -key CA-ROOT.key -sha256 -days 3650 -out CA-ROOT.pem
```

OpenSSL demande ensuite les champs du DN :

```text
Country Name (2 letter code) [AU]:FR
State or Province Name (full name) [Some-State]:Ma-Region
Locality Name (eg, city) []:Ma-Ville
Organization Name (eg, company) [Internet Widgits Pty Ltd]:Example
Organizational Unit Name (eg, section) []:LAB
Common Name (e.g. server FQDN or YOUR name) []:CA-ROOT
Email Address []:
```

On laisse le champ *Email Address* vide.

## Lancer l'installation de FreeIPA

Une fois les paquets installés, on lance l'installation avec `--external-ca`, et deux options pour définir le sujet :

```bash
ipa-server-install --setup-dns --external-ca \
  --realm LAB.EXAMPLE.INTERNAL --domain lab.example.internal \
  --ca-subject="CN=CA-IPA,O=Example,OU=LAB,L=Ma-Ville,ST=Ma-Region,C=FR" \
  --subject-base="O=Example,OU=LAB,L=Ma-Ville,ST=Ma-Region,C=FR"
```

L'installation s'arrête en demandant de faire signer la demande de certificat `/root/ipa.csr`.

## Signer la CA de FreeIPA

Fichier `/root/subca_ext.cnf` :

```ini
[v3_subca]
basicConstraints = critical, CA:true, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always,issuer
```

```bash
openssl x509 -req \
  -in /root/ipa.csr \
  -CA /root/CA-ROOT/CA-ROOT.pem \
  -CAkey /root/CA-ROOT/CA-ROOT.key \
  -CAcreateserial \
  -out /root/ipa-ca-signed.crt \
  -days 1825 \
  -sha512 \
  -extfile /root/subca_ext.cnf \
  -extensions v3_subca
```

La validité de cette CA intermédiaire (ici 5 ans) s'ajuste comme celle de la racine.

## Terminer l'installation

On relance l'installation en fournissant le certificat signé et la racine :

```bash
ipa-server-install --setup-dns --external-ca \
  --realm LAB.EXAMPLE.INTERNAL --domain lab.example.internal \
  --ca-subject="CN=CA-IPA,O=Example,OU=LAB,L=Ma-Ville,ST=Ma-Region,C=FR" \
  --subject-base="O=Example,OU=LAB,L=Ma-Ville,ST=Ma-Region,C=FR" \
  --external-cert-file /root/ipa-ca-signed.crt \
  --external-cert-file /root/CA-ROOT/CA-ROOT.pem
```

Le reste est une installation FreeIPA classique.

Suite : [activer ACME](/docs/securite/pki-freeipa/acme/).
