---
title: Exposer un service
description: Une adresse, un nom DNS et un certificat, obtenus automatiquement.
lastUpdated: 2026-12-25
ia: true
sidebar:
  label: 4. Exposer un service
  order: 5
---

Une application dans un cluster n'est pas joignable. Il lui faut une adresse, un nom et un certificat. Le but : les obtenir sans aucune action manuelle.

## Les briques

**[Cilium](https://github.com/cilium/cilium)** est le réseau du cluster. Ici, il remplace aussi `kube-proxy` et fournit la **[Gateway API](https://github.com/kubernetes-sigs/gateway-api)**, la façon moderne de dire « ce nom mène à ce service ».

**[MetalLB](https://github.com/metallb/metallb)** donne une adresse du réseau local aux services exposés, comme le ferait un répartiteur de charge chez un hébergeur. Ici, chaque service demande son adresse précise, ce qui permet au pare-feu de n'ouvrir que celle-là.

**[ExternalDNS](https://github.com/kubernetes-sigs/external-dns)** crée les enregistrements DNS à partir de ce qui est déclaré dans le cluster. Ici, il les écrit dans [FreeIPA](https://codeberg.org/freeipa/freeipa), et il a le droit d'ajouter, pas de supprimer.

**[cert-manager](https://github.com/cert-manager/cert-manager)** demande et renouvelle les certificats. Ici, il les obtient de l'autorité de certification de FreeIPA par ACME, le protocole de Let's Encrypt.

## Ce qui se passe quand on publie un service

```mermaid
sequenceDiagram
    participant Git
    participant A as ArgoCD
    participant M as MetalLB
    participant E as ExternalDNS
    participant C as cert-manager
    participant I as FreeIPA
    Git->>A: certificat, Gateway, route
    A->>M: nouvelle Gateway
    M-->>A: adresse attribuée
    E->>I: nom = adresse
    C->>I: demande de certificat
    I-->>C: défi à poser dans le DNS
    C->>I: pose le défi
    I-->>C: certificat
```

Côté dépôt, publier un service tient en trois objets : un `Certificate`, une `Gateway` et une `HTTPRoute`.

```yaml
kind: Gateway
spec:
  gatewayClassName: cilium
  infrastructure:
    annotations:
      metallb.io/loadBalancerIPs: 192.0.2.10
  listeners:
    - name: https
      port: 443
      protocol: HTTPS
      hostname: argocd.lab.example.internal
```

Pour la mise en place côté FreeIPA, voir [ACME avec FreeIPA](/docs/securite/pki-freeipa/acme/).

:::tip[À savoir]
- La zone interne est invisible des DNS publics : cert-manager doit interroger FreeIPA directement.
- Comme ExternalDNS ne supprime rien, un nom déjà pris reçoit une seconde adresse. Chaque cluster a donc ses propres noms.
:::

## Et pour Internet ?

La galerie utilise un nom public, avec un certificat Let's Encrypt validé par le DNS de l'hébergeur du domaine. Le routeur ne redirige que le port nécessaire, et filtre par pays.

Suite : [les comptes et les droits](/docs/kubernetes/cluster-talos-maison/identite/).
