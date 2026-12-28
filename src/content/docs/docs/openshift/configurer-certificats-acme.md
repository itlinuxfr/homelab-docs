---
title: Cert-Manager et ACME FreeIPA
description: Des certificats signés par FreeIPA pour un cluster OKD, avec Cert-Manager.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster OpenShift ou [OKD](https://github.com/okd-project/okd) (sa version communautaire) et un annuaire [FreeIPA](https://github.com/freeipa/freeipa).

## C'est quoi, Cert Manager ?

**[Cert-manager](https://github.com/cert-manager/cert-manager)** est un contrôleur de certificats X.509 puissant et extensible conçu pour les charges de travail sur Kubernetes et OpenShift. Il permet d'obtenir des certificats à partir de différents émetteurs, qu'il s'agisse d'émetteurs publics populaires ou d'émetteurs privés. Il garantit que les certificats sont valides et à jour, et tente de les renouveler à un moment configuré avant leur expiration.

## C'est quoi, ACME ?

ACME est le protocole qui automatise la demande de certificats, popularisé par Let's Encrypt. Le client demande un certificat, puis prouve qu'il contrôle le nom avant de le recevoir. Ici, la preuve passe par le DNS (challenge DNS-01) : un enregistrement TXT est créé dans la zone, et FreeIPA le vérifie.

## Contexte Kubernetes/OpenShift

### ClusterIssuer vs Issuer

Dans notre contexte sous OKD (OpenShift), nous avons besoin de définir un ClusterIssuer, c'est à dire mettre à disposition un émetteur de certificat pour le domaine de base du Cluster.

Notre cluster possède le domaine **okd.lab.example.internal**, nous voulons donc mettre à disposition des certificats automatiquement signés par la racine du domaine qui sera gérée par ACME et par FreeIPA.

La racine du domaine doit être propagée localement ou *trustée* par les navigateurs afin que le signalement "certificat autosigné" disparaisse.

Dans mon cas, la racine CA du domaine global **lab.example.internal** est active sur mes environnements de travail.

Un **Issuer** classique est un émetteur de certificat mais qui ne sera pas mis à disposition pour l'ensemble du Cluster. C'est à dire que chaque projet peut gérer son émetteur de certificat avec ses propres informations d'identification.

## Configurer CertManager

### Installation de l'Opérateur

Ici rien de plus simple, sur OKD, il suffit de se rendre sur l'OperatorHub et installer Cert-Manager dans son propre espace.

Pour les utilisateurs K8S ou autre, il faut se référer à la documentation officielle, la procédure via Helm y est indiquée : https://cert-manager.io/docs/installation/helm/

## Création d'un ClusterIssuer avec ACME FreeIPA

### Requis

Nous avons besoin de quelques prérequis dans le contexte avec FreeIPA :

- Cluster FreeIPA ou Node Standalone
- Activation de la CA sur FreeIPA
- Activation de ACME sur FreeIPA
- Génération d'une clé TSIG pour la signature des requêtes DNS

La documentation pour FreeIPA ACME : [Activation ACME FreeIPA](/docs/securite/pki-freeipa/acme/)

### Création du secret TSIG

Une clé TSIG est un secret partagé avec le serveur DNS. Elle autorise cert-manager à créer les enregistrements du challenge.

Avec la clé secrète générée, on crée un secret :

```bash
oc -n cert-manager create secret generic ipa-tsig-secret --from-literal=tsig-secret-key="<clé-tsig>"
```

### Création du ClusterIssuer

Dans ce fichier, `server` est l'adresse ACME de FreeIPA, `privateKeySecretRef` le secret où est rangée la clé du compte ACME, et `rfc2136` la mise à jour dynamique du DNS avec la clé TSIG.

La **CR** ClusterIssuer se compose comme ceci dans notre contexte :

```yaml
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: ipa
spec:
  acme:
    email: admin@ipa01.lab.example.internal
    privateKeySecretRef:
      name: ipa-issuer-account-key
    server: 'https://ipa01.lab.example.internal/acme/directory'
    skipTLSVerify: true
    solvers:
      - dns01:
          rfc2136:
            nameserver: 192.0.2.53
            tsigAlgorithm: HMACSHA512
            tsigKeyName: acme-update
            tsigSecretSecretRef:
              key: tsig-secret-key
              name: ipa-tsig-secret
        selector:
          dnsZones:
            - okd.lab.example.internal
```

On indique son nom, puis les informations concernant la partie ACME de FreeIPA.

Ici je précise la zone DNS cible afin de ne pas donner *accès* aux autres zones DNS :

```yaml
selector:
  dnsZones:
    - okd.lab.example.internal
```

Dans cette configuration, le **nameserver** semble ne prendre qu'une seule valeur, l'idéal étant d'avoir un DNS redondant afin de gérer la perte d'un serveur ou plusieurs.

On remarquera la même limitation pour **server**, il ne semble pas possible d'indiquer plusieurs serveurs, l'idéal serait d'avoir une VIP à disposition afin de rendre le service **/acme/directory** hautement disponible.

Normalement, une fois le ClusterIssuer créé, le bloc **status** doit être OK !

```yaml
status:
  acme:
    lastPrivateKeyHash: <empreinte>
    lastRegisteredEmail: admin@lab.example.internal
    uri: 'https://ipa01.lab.example.internal/acme/rest/acct/<identifiant>'
  conditions:
    - lastTransitionTime: '2024-12-24T15:37:08Z'
      message: The ACME account was registered with the ACME server
      observedGeneration: 5
      reason: ACMEAccountRegistered
      status: 'True'
      type: Ready
```

## Génération d'un certificat

Une ressource `Certificate` décrit le certificat voulu : ses noms, l'émetteur et le secret où ranger le certificat et sa clé. cert-manager le renouvelle ensuite tout seul.

Afin de générer un certificat, il suffit de créer une **CR** comme ci-dessous :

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

Exemple ici avec le remplacement du certificat de la Console OpenShift par défaut.

Nous avons quelques paramètres à indiquer, notamment le champ **dnsNames**, **commonName** et le **IssuerRef**.

Une fois la **CR** créée, une **CSR** est créée et en attente de validation.

Au bout de quelques minutes :

```yaml
apiVersion: cert-manager.io/v1
kind: CertificateRequest
metadata:
  annotations:
    cert-manager.io/certificate-name: console-certificate
    cert-manager.io/certificate-revision: "1"
    cert-manager.io/private-key-secret-name: console-certificate-tx7tf
  creationTimestamp: "2024-12-24T16:00:04Z"
  generation: 1
  name: console-certificate-1
  namespace: openshift-config
  ownerReferences:
  - apiVersion: cert-manager.io/v1
    blockOwnerDeletion: true
    controller: true
    kind: Certificate
    name: console-certificate
    uid: 01ab16a9-4bec-44da-ac36-12e9a55fdc6d
  resourceVersion: "988383"
  uid: 59324864-7045-4ab5-887e-e891ef003cf2
spec:
  extra:
    authentication.kubernetes.io/credential-id:
    - JTI=dbca999b-2de8-4e37-baeb-dd36e5873d9d
    authentication.kubernetes.io/node-name:
    - worker-03
    authentication.kubernetes.io/node-uid:
    - 467d15fb-cfdd-403a-8225-09af82546fae
    authentication.kubernetes.io/pod-name:
    - cert-manager-74b4f658d6-tdm57
    authentication.kubernetes.io/pod-uid:
    - e135b3ad-066b-49ca-86c0-e78262fb3a88
  groups:
  - system:serviceaccounts
  - system:serviceaccounts:cert-manager
  - system:authenticated
  issuerRef:
    kind: ClusterIssuer
    name: ipa
  request: ...
  uid: 51a3227a-30f7-4ade-87ed-c113c9954fb8
  username: system:serviceaccount:cert-manager:cert-manager
status:
  certificate: ...
  conditions:
  - lastTransitionTime: "2024-12-24T16:00:04Z"
    message: Certificate request has been approved by cert-manager.io
    reason: cert-manager.io
    status: "True"
    type: Approved
  - lastTransitionTime: "2024-12-24T16:01:16Z"
    message: Certificate fetched from issuer successfully
    reason: Issued
    status: "True"
    type: Ready
```

Une fois le certificat validé, un secret est alors créé avec le nom **console-tls** et peut être utilisé afin de remplacer celui par défaut.

Exemple :

```yaml
# oc get ingresses.config.openshift.io -n openshift-config cluster -o yaml
apiVersion: config.openshift.io/v1
kind: Ingress
metadata:
  creationTimestamp: "2024-12-22T17:09:00Z"
  generation: 5
  name: cluster
  resourceVersion: "993216"
  uid: 05f9bf14-80f3-4580-9a03-29d6310fc247
spec:
  componentRoutes:
  - hostname: console.apps.okd.lab.example.internal
    name: console
    namespace: openshift-console
    servingCertKeyPairSecret:
      name: console-tls
  - hostname: download.apps.okd.lab.example.internal
    name: downloads
    namespace: openshift-console
  domain: apps.okd.lab.example.internal
  loadBalancer:
    platform:
      type: ""
```

On remplace la valeur de la clé **servingCertKeyPairSecret** avec notre nouveau secret et le Cluster va remplacer le certificat.

Le certificat est valide 3 mois.

## Aperçu des certificats depuis FreeIPA

On se connecte à un noeud IPA :

```bash
[root@ipa01 ~]# ipa cert-show 536674309
  Issuing CA: ipa
  Certificate: ...
  Subject: CN=console.apps.okd.lab.example.internal
  Subject DNS name: console.apps.okd.lab.example.internal
  Issuer: CN=Certificate Authority,O=LAB.EXAMPLE.INTERNAL
  Not Before: Tue Dec 24 16:01:16 2024 UTC
  Not After: Mon Mar 24 16:01:16 2025 UTC
  Serial number: 536674309
  Serial number (hex): 0x1FFD0005
  Revoked: False
```
