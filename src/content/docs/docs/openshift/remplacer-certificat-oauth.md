---
title: Certificat OAuth
description: Remplacer le certificat de la route OAuth avec Cert-Manager.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster OpenShift ou [OKD](https://github.com/okd-project/okd) (sa version communautaire) avec un [ClusterIssuer](/docs/openshift/configurer-certificats-acme/).

Le serveur OAuth affiche la page de connexion d'OpenShift. Son certificat est donc le premier que voit le navigateur : par défaut, il est signé par une CA interne au cluster, d'où l'avertissement.

## Certificat via Cert-Manager

On génère un certificat avec [Cert-Manager](https://github.com/cert-manager/cert-manager) :

```yaml
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: oauth-certificate
  namespace: openshift-config
spec:
  commonName: oauth.apps.okd.lab.example.internal
  dnsNames:
    - oauth.apps.okd.lab.example.internal
  issuerRef:
    kind: ClusterIssuer
    name: ipa
  privateKey:
    algorithm: RSA
    encoding: PKCS1
    size: 4096
  secretName: oauth-tls
```

On modifie ensuite la route dans la ressource **ingress/cluster** :

```yaml
...
    - hostname: oauth.apps.okd.lab.example.internal
      name: oauth-openshift
      namespace: openshift-authentication
      servingCertKeyPairSecret:
        name: oauth-tls
...
```

Au passage on change la route de base **oauth-openshift** vers **oauth**.
Il faut attendre 5/6 minutes le temps que l'opérateur reconfigure la partie OAuth.
