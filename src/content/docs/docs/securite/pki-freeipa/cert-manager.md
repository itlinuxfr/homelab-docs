---
title: cert-manager et ACME FreeIPA sur OpenShift
description: Un ClusterIssuer ACME adossé à FreeIPA pour les certificats du cluster.
lastUpdated: 2026-12-25
sidebar:
  label: 5. cert-manager
  order: 6
---

**cert-manager** gère les certificats X.509 dans Kubernetes et OpenShift : il les obtient auprès d'émetteurs publics ou privés, et les renouvelle avant leur expiration.

## ClusterIssuer ou Issuer ?

Un **Issuer** est limité à son projet : chaque projet gère alors son émetteur et ses identifiants. Un **ClusterIssuer** est disponible pour tout le cluster, et c'est ce qu'il nous faut ici, sous OKD, pour le domaine `okd.lab.example.internal`.

La racine de la CA doit être approuvée sur les postes de travail, sinon les navigateurs continuent d'afficher un avertissement.

## Installer l'opérateur

Sous OKD, depuis l'OperatorHub. Sur un autre Kubernetes, suivre l'[installation avec Helm](https://cert-manager.io/docs/installation/helm/).

## Créer le ClusterIssuer

Prérequis :

- un serveur ou un cluster FreeIPA, avec sa CA ;
- [ACME activé et une clé TSIG](/docs/securite/pki-freeipa/acme/).

Le secret qui contient la clé TSIG, saisie sans apparaître dans l'historique du shell :

```bash
read -rsp "Clé TSIG : " TSIG; echo
oc -n cert-manager create secret generic ipa-tsig-secret \
  --from-literal=tsig-secret-key="$TSIG"
unset TSIG
```

```yaml
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: ipa
spec:
  acme:
    email: admin@lab.example.internal
    server: https://ipa01.lab.example.internal/acme/directory
    skipTLSVerify: true
    privateKeySecretRef:
      name: ipa-issuer-account-key
    solvers:
      - dns01:
          rfc2136:
            nameserver: 192.0.2.10
            tsigAlgorithm: HMACSHA512
            tsigKeyName: acme-update
            tsigSecretSecretRef:
              name: ipa-tsig-secret
              key: tsig-secret-key
        selector:
          dnsZones:
            - okd.lab.example.internal
```

Le `selector` limite l'émetteur à la zone du cluster, sans lui donner accès aux autres zones.

:::tip
`skipTLSVerify: true` désactive la vérification du serveur ACME. Mieux vaut fournir la CA avec le champ `caBundle`.
:::

`nameserver` et `server` n'acceptent qu'une seule valeur. Pour la haute disponibilité, l'idéal serait une VIP devant les serveurs FreeIPA.

Une fois créé, le ClusterIssuer doit avoir une condition `Ready` à `True` avec la raison `ACMEAccountRegistered`.

## Demander un certificat

Exemple avec le certificat de la console OpenShift :

```yaml
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: console-certificate
  namespace: openshift-config
spec:
  commonName: console.apps.okd.lab.example.internal
  dnsNames:
    - console.apps.okd.lab.example.internal
  issuerRef:
    kind: ClusterIssuer
    name: ipa
  privateKey:
    algorithm: RSA
    encoding: PKCS1
    size: 4096
  secretName: console-tls
```

cert-manager crée une `CertificateRequest`. Au bout de quelques minutes, elle passe à `Approved` puis `Ready`, et le secret `console-tls` contient le certificat.

## Remplacer le certificat de la console

Dans l'objet `Ingress` du cluster (`oc edit ingresses.config.openshift.io cluster`) :

```yaml
spec:
  componentRoutes:
    - name: console
      namespace: openshift-console
      hostname: console.apps.okd.lab.example.internal
      servingCertKeyPairSecret:
        name: console-tls
```

Le cluster remplace alors le certificat. Celui émis par ACME est valable 3 mois.

## Vérifier depuis FreeIPA

```bash
ipa cert-find --subject=console.apps.okd.lab.example.internal
ipa cert-show <numéro de série>
```
