---
title: Certificat de l'API
description: Remplacer le certificat de l'API avec Cert-Manager.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster OpenShift ou [OKD](https://github.com/okd-project/okd) (sa version communautaire) avec un [ClusterIssuer](/docs/openshift/configurer-certificats-acme/).

L'API est le point d'entrée du cluster : `oc`, `kubectl` et les outils d'automatisation lui parlent. Par défaut, son certificat est signé par une CA interne. Avec `namedCertificates`, l'API présente le nôtre quand on l'appelle par ce nom.

## Certificat via Cert-Manager

On génère un certificat avec [Cert-Manager](https://github.com/cert-manager/cert-manager) :

```yaml
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: api-certificate
  namespace: openshift-config
spec:
  commonName: api.okd.lab.example.internal
  dnsNames:
    - api.okd.lab.example.internal
  issuerRef:
    kind: ClusterIssuer
    name: ipa
  privateKey:
    algorithm: RSA
    encoding: PKCS1
    size: 4096
  secretName: api-tls
```

On patch ensuite la ressource **apiserver** pour inclure notre Secret :

```bash
oc patch apiserver cluster \
     --type=merge -p \
     '{"spec":{"servingCerts": {"namedCertificates":
     [{"names": ["api.okd.lab.example.internal"], 
     "servingCertificate": {"name": "api-tls"}}]}}}' 
```
