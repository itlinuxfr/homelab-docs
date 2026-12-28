---
title: Certificats wildcard avec un champ SAN
description: Créer un profil FreeIPA pour émettre des certificats wildcard.
lastUpdated: 2026-12-25
sidebar:
  label: 3. Wildcard
  order: 4
---

Certains contextes demandent un certificat wildcard avec un champ SAN. Sur OpenShift, par exemple, la zone Ingress `apps` doit être couverte par un tel certificat.

:::note[À revérifier]
La note d'origine mélangeait deux noms pour le profil et pour l'ACL. Ils ont été harmonisés (`caWildcardCert` et `wildcard-hosts`) : la procédure reste à rejouer.
:::

## Préparer le profil

On part du profil de certificat existant :

```bash
ipa certprofile-show caIPAserviceCert --out wildcard.cfg
```

Dans `wildcard.cfg`, on change l'identifiant du profil et le nom généré, avec le wildcard :

```ini
profileId=caWildcardCert
policyset.serverCertSet.1.default.params.name=CN=*.$request.req_subject_name.cn$, O=LAB.EXAMPLE.INTERNAL
```

Puis on ajoute la politique qui remplit le champ SAN :

```ini
policyset.serverCertSet.12.constraint.class_id=noConstraintImpl
policyset.serverCertSet.12.constraint.name=No Constraint
policyset.serverCertSet.12.default.class_id=subjectAltNameExtDefaultImpl
policyset.serverCertSet.12.default.name=Subject Alternative Name Extension Default
policyset.serverCertSet.12.default.params.subjAltNameNumGNs=2
policyset.serverCertSet.12.default.params.subjAltExtGNEnable_0=true
policyset.serverCertSet.12.default.params.subjAltExtType_0=DNSName
policyset.serverCertSet.12.default.params.subjAltExtPattern_0=*.$request.req_subject_name.cn$
policyset.serverCertSet.12.default.params.subjAltExtGNEnable_1=true
policyset.serverCertSet.12.default.params.subjAltExtType_1=DNSName
policyset.serverCertSet.12.default.params.subjAltExtPattern_1=$request.req_subject_name.cn$
```

La politique `12` doit figurer dans la liste :

```ini
policyset.serverCertSet.list=1,2,3,4,5,6,7,8,9,10,11,12
```

## Importer le profil et créer l'ACL

```bash
ipa certprofile-import caWildcardCert --file wildcard.cfg \
  --desc 'Wildcard certificates' --store 1
```

L'ACL de CA définit quels hôtes peuvent demander ces certificats, avec quel profil et auprès de quelle CA :

```bash
ipa caacl-add wildcard-hosts
ipa caacl-add-profile wildcard-hosts --certprofiles caWildcardCert
ipa caacl-add-host wildcard-hosts --hosts apps.okd.lab.example.internal
ipa caacl-add-ca wildcard-hosts --cas ipa
```

## Demander un certificat

Génération de la clé et de la demande (CSR) :

```bash
openssl req -new -newkey rsa:2048 -nodes -keyout apps.key -out apps.csr \
  -subj "/CN=apps.okd.lab.example.internal"
```

Signature par FreeIPA :

```bash
ipa cert-request apps.csr \
  --principal host/apps.okd.lab.example.internal \
  --profile-id caWildcardCert
```

Résultat attendu :

```text
Issuing CA: ipa
Subject: CN=*.apps.okd.lab.example.internal,O=LAB.EXAMPLE.INTERNAL
Subject DNS name: *.apps.okd.lab.example.internal, apps.okd.lab.example.internal
Issuer: CN=Certificate Authority,O=LAB.EXAMPLE.INTERNAL
```

Suite : [Proxmox](/docs/securite/pki-freeipa/proxmox/).
