---
title: Se connecter à OpenShift avec FreeIPA
description: OAuth avec les comptes de l'annuaire et URL de la console.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster OpenShift ou [OKD](https://github.com/okd-project/okd) (sa version communautaire) et un annuaire [FreeIPA](https://github.com/freeipa/freeipa).

## C'est quoi, OAuth et LDAP ?

OpenShift intègre un serveur OAuth : c'est lui qui affiche la page de connexion et délivre les jetons. Il ne stocke pas les comptes, il les demande à un fournisseur d'identité. Ici, c'est l'annuaire LDAP de FreeIPA, interrogé en LDAPS, c'est-à-dire chiffré.

## Pourquoi

- Se connecter avec les comptes de l'annuaire plutôt qu'avec `kubeadmin`.
- Gérer les droits par groupes LDAP.
- Avoir des URL courtes (`console.apps…`, `oauth.apps…`) avec des certificats de notre CA, renouvelés automatiquement.

Variables : `<domaine>` (domaine de base), `<apps>` (domaine apps du cluster), `<ipa>` (serveur FreeIPA), `<basedn>`.

Prérequis : [cert-manager](https://github.com/cert-manager/cert-manager) avec un `ClusterIssuer` ACME. Voir [Cert-Manager et ACME FreeIPA](/docs/openshift/configurer-certificats-acme/).

## DNS : autoriser le challenge

**Pourquoi :** cert-manager prouve qu'il contrôle le nom en créant un enregistrement TXT (DNS-01). La zone du cluster peut être distincte de la zone parente, avec sa propre politique.

```bash
ipa dnszone-show <zone> --all | grep -i update
ipa dnszone-mod <zone> --dynamic-update=True --update-policy='<règles existantes> grant <clé-tsig> wildcard * TXT;'
```

Il faut les **deux** : la règle ET `Dynamic update: True`. `--update-policy` remplace toute la politique.

## Certificats

**Pourquoi :** les certificats des routes personnalisées se lisent dans des secrets de `openshift-config`.

```yaml
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: console-certificate
  namespace: openshift-config
spec:
  commonName: console.<apps>
  dnsNames: [console.<apps>]
  issuerRef:
    kind: ClusterIssuer
    name: <issuer>
  secretName: console-tls
```

Idem pour OAuth (`oauth.<apps>`, secret `oauth-tls`). Attendre `Ready=True` avant la suite.

## URL

Les adresses de la console et d'OAuth se changent dans la configuration Ingress du cluster, avec `componentRoutes` : un nom et le secret qui contient son certificat.

```yaml
# oc patch ingress.config.openshift.io cluster --type=merge --patch-file ingress.yaml
spec:
  componentRoutes:
    - name: console
      namespace: openshift-console
      hostname: console.<apps>
      servingCertKeyPairSecret:
        name: console-tls
    - name: oauth-openshift
      namespace: openshift-authentication
      hostname: oauth.<apps>
      servingCertKeyPairSecret:
        name: oauth-tls
```

La bascule prend plusieurs minutes (OAuth, puis `kube-apiserver`, puis console). Entre-temps, « Application is not available » peut apparaître.

## Secret et CA LDAP

Le secret contient le mot de passe du compte qui interroge l'annuaire. La ConfigMap contient la CA, pour vérifier le certificat du serveur LDAPS. Ils sont créés deux fois : pour la connexion et pour la synchronisation des groupes.

```bash
oc create namespace ldap-sync
read -rsp "Mot de passe LDAP : " P; echo
for ns in openshift-config ldap-sync; do
  oc create secret generic ldap-bind-password --from-literal=bindPassword="$P" -n $ns
  oc create configmap ldap-ca --from-file=ca.crt=<ca.crt> -n $ns
done
unset P
```

## Fournisseur d'identité

La ressource `OAuth` du cluster déclare où chercher les comptes. `attributes` indique quels champs de l'annuaire donnent l'identifiant, le nom et l'e-mail. Avec `mappingMethod: claim`, l'utilisateur est créé à sa première connexion, et un identifiant déjà pris par un autre fournisseur est refusé.

```yaml
apiVersion: config.openshift.io/v1
kind: OAuth
metadata:
  name: cluster
spec:
  identityProviders:
    - name: FreeIPA
      mappingMethod: claim
      type: LDAP
      ldap:
        attributes:
          id: [dn]
          email: [mail]
          name: [cn]
          preferredUsername: [uid]
        bindDN: "uid=<compte>,cn=users,cn=accounts,<basedn>"
        bindPassword:
          name: ldap-bind-password
        ca:
          name: ldap-ca
        insecure: false
        url: "ldaps://<ipa>/cn=users,cn=accounts,<basedn>?uid?sub?(uid=*)"
```

Préférer un compte de liaison en lecture seule à `admin`.

## Synchronisation des groupes

**Pourquoi un namespace dédié :** `openshift-authentication` peut avoir une NetworkPolicy `default-deny-all` qui bloque la sortie du job, DNS compris (`lookup … i/o timeout`).

Les manifestes sont ceux de [Synchronisation des groupes LDAP](/docs/openshift/synchroniser-groupes-ldap/), avec `namespace: ldap-sync`. Pour l'image, prendre le client de la version du cluster : `oc adm release info --image-for=cli`.

```bash
oc create job --from=cronjob/ldap-group-syncer test-sync -n ldap-sync
oc logs -f job/test-sync -n ldap-sync
oc get groups
```

## Droits

Se connecter ne donne aucun droit particulier. On les attribue à un groupe, avec un rôle : `cluster-admin` donne tous les droits sur le cluster.

Relever le nom **exact** du groupe remonté avant de lui donner des droits.

```bash
oc adm policy add-cluster-role-to-group cluster-admin <groupe>
```

## Retour arrière

Garder un kubeconfig admin : il ne dépend pas d'OAuth.

```bash
oc patch ingress.config.openshift.io cluster --type=json -p '[{"op":"remove","path":"/spec/componentRoutes"}]'
oc patch oauth cluster --type=json -p '[{"op":"remove","path":"/spec/identityProviders"}]'
```
