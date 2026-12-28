---
title: Une PKI maison avec FreeIPA
description: Une autorité de certification interne, des certificats automatiques avec ACME, sur Proxmox et OpenShift.
lastUpdated: 2026-12-25
sidebar:
  label: Présentation
  order: 1
---

**Pour qui :** un lab qui a déjà FreeIPA, ou veut l'installer, et en a assez des avertissements de certificat. FreeIPA est un annuaire avec sa propre autorité de certification.

L'idée : utiliser la PKI interne de FreeIPA, signée par sa propre racine, pour que les services du lab obtiennent et renouvellent leurs certificats automatiquement.

## La série

1. [Signer la CA de FreeIPA avec une CA externe](/docs/securite/pki-freeipa/ca-externe/)
2. [Activer ACME sur FreeIPA](/docs/securite/pki-freeipa/acme/)
3. [Certificats wildcard avec un champ SAN](/docs/securite/pki-freeipa/wildcard/)
4. [Certificats automatiques sur Proxmox](/docs/securite/pki-freeipa/proxmox/)
5. [cert-manager et ACME FreeIPA sur OpenShift](/docs/securite/pki-freeipa/cert-manager/)

## Valeurs d'exemple

Les noms et adresses de ces pages sont fictifs : à remplacer par les vraies valeurs.

| Élément | Exemple |
|---|---|
| Domaine du lab | `lab.example.internal` |
| Realm Kerberos | `LAB.EXAMPLE.INTERNAL` |
| Serveur FreeIPA | `ipa01.lab.example.internal` (`192.0.2.10`) |
| Zone du cluster OpenShift | `okd.lab.example.internal` |
| Nœud Proxmox | `pve-01.lab.example.internal` |
