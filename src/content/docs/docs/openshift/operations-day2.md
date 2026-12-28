---
title: Opérations Day 2 sur OpenShift
description: URL de la console, stockage Ceph Rook et authentification LDAP.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster OpenShift ou OKD (sa version communautaire) fraîchement installé.

## C'est quoi, le « Day 2 » ?

Le Day 1, c'est l'installation du cluster. Le Day 2, c'est tout ce qu'on fait ensuite pour le rendre utilisable : ici les URL, le stockage et les comptes.

## Modification de la route pour l'accès à la console.

On modifie l'objet ingress avec le bloc de code contenant *hostname* :
```bash
oc get ingress.config.openshift.io cluster -oyaml
```

```yaml
apiVersion: config.openshift.io/v1
kind: Ingress
metadata:
  name: cluster
spec:
  componentRoutes:
  - hostname: console.apps.okd.lab.example.internal
    name: console
    namespace: openshift-console
  - hostname: download.apps.okd.lab.example.internal
    name: downloads
    namespace: openshift-console
  domain: apps.okd.lab.example.internal
  loadBalancer:
    platform:
      type: ""
```

Les pods vont alors redémarrer et l'url de la console sera accessible.
On peut faire la même chose avec l'URL *downloads*.

## Installation Stockage Ceph Rook

Ceph est un stockage distribué, qui recopie les données sur plusieurs machines. Rook est l'opérateur qui l'installe et le gère. La première chart installe cet opérateur, la seconde crée le cluster Ceph avec ses pools et ses classes de stockage. Les disques sont désignés par `/dev/disk/by-path`, qui reste stable d'un redémarrage à l'autre, contrairement à `/dev/sdb`.

Ajout des labels sur les nœuds qui porteront le stockage :

```bash
oc label node worker-01 worker-02 worker-03 node-role.kubernetes.io/storage-node=
oc label node worker-01 worker-02 worker-03 storage-node=
 ```
 
Installation de la Chart Helm pour [Ceph](https://github.com/ceph/ceph) [Rook](https://github.com/rook/rook) et du dépôt Git pour récupérer les fichiers de values :

```bash
git clone --single-branch --branch v1.16.0 https://github.com/rook/rook.git
helm repo add rook-release https://charts.rook.io/release
```

Installation de l'opérateur via [Helm](https://github.com/helm/helm) :

```bash
helm install --create-namespace --namespace rook-ceph rook-ceph rook-release/rook-ceph -f values.yaml
```
La chart détecte automatiquement si nous sommes sur K8S ou [OKD](https://github.com/okd-project/okd) (OpenShift), cela a un impact sur les UID/GID

Si vous avez des modifications à faire, il faut utiliser le fichier cloné du dépôt git dans **rook/deploy/charts/rook-ceph/values.yaml**

Installation de Ceph:

```bash
helm install --create-namespace --namespace rook-ceph rook-ceph-cluster    --set operatorNamespace=rook-ceph rook-release/rook-ceph-cluster -f values.yaml
```

Idem que pour l'opérateur, on prend soin de modifier le fichier *values.yaml* afin d'adapter à nos besoins.

Pour ma part, j'indique les nœuds et les disques à utiliser :

```yaml
  storage: # cluster level storage configuration and selection
    useAllNodes: false
    useAllDevices: false
    nodes:
       - name: "worker-01"
         devices:
           - name: "/dev/disk/by-path/pci-0000:01:06.0-scsi-0:0:0:5"
       - name: "worker-02"
         devices:
           - name: "/dev/disk/by-path/pci-0000:01:06.0-scsi-0:0:0:5"
       - name: "worker-03"
         devices:
           - name: "/dev/disk/by-path/pci-0000:01:06.0-scsi-0:0:0:5"
```

Je réduis aussi les CPUs et j'ajoute une affinité sur les nœuds avec le label storage-node.
Normalement, au bout de 10 min, l'ensemble du Cluster Ceph est prêt :

```bash
[root@toolbox rook-ceph-cluster]# oc get pods -n rook-ceph
NAME                                                  READY   STATUS      RESTARTS      AGE
csi-cephfsplugin-68k29                                2/2     Running     3 (15h ago)   15h
csi-cephfsplugin-provisioner-6857678cc8-hh9pc         5/5     Running     5             15h
csi-cephfsplugin-provisioner-6857678cc8-n4xrj         5/5     Running     5             15h
csi-cephfsplugin-rz92p                                2/2     Running     2             15h
csi-cephfsplugin-wzfvz                                2/2     Running     5 (15h ago)   15h
csi-rbdplugin-g7z24                                   2/2     Running     3 (15h ago)   15h
csi-rbdplugin-gszjp                                   2/2     Running     3 (15h ago)   15h
csi-rbdplugin-provisioner-5dcd849cfd-grgcs            5/5     Running     5             15h
csi-rbdplugin-provisioner-5dcd849cfd-xrq2w            5/5     Running     5             15h
csi-rbdplugin-wk86b                                   2/2     Running     2             15h
rook-ceph-crashcollector-worker-01-7b9845c4f6-c8w86   1/1     Running     0             15h
rook-ceph-crashcollector-worker-02-767dd784d7-6vxnd   1/1     Running     0             15h
rook-ceph-crashcollector-worker-03-5fccf85b4-ssgkk    1/1     Running     0             15h
rook-ceph-mds-ceph-filesystem-a-5ddfbf67f5-2qf7d      1/1     Running     0             15h
rook-ceph-mds-ceph-filesystem-b-5b666cfcf6-9vcm2      1/1     Running     0             15h
rook-ceph-mgr-a-7b7887dbb5-bfntb                      2/2     Running     0             15h
rook-ceph-mgr-b-5f58767589-bkbqf                      2/2     Running     0             15h
rook-ceph-mon-a-5d869b9d9f-9jzw6                      1/1     Running     1             15h
rook-ceph-mon-b-84f8c79578-6rq4r                      1/1     Running     1             15h
rook-ceph-mon-c-6bc99d59bd-qgr54                      1/1     Running     1             15h
rook-ceph-operator-79d8668456-jzssp                   1/1     Running     0             15h
rook-ceph-osd-0-57495d6b99-flnct                      1/1     Running     0             15h
rook-ceph-osd-1-7b4898c58c-z4tsd                      1/1     Running     0             15h
rook-ceph-osd-2-6d99dfdc76-944rm                      1/1     Running     0             15h
rook-ceph-osd-prepare-worker-01-khcl8                 0/1     Completed   0             15h
rook-ceph-osd-prepare-worker-02-pgfjc                 0/1     Completed   0             15h
rook-ceph-osd-prepare-worker-03-w5dcl                 0/1     Completed   0             15h
rook-ceph-rgw-ceph-objectstore-a-594d8d8575-hfdl2     1/1     Running     0             15h
rook-ceph-tools-8567f6f4d9-l57nz                      1/1     Running     0             15h
```
Si vous devez réinstaller Ceph, pensez à supprimer le contenu du dossier **/var/lib/rook** sur les storage-nodes.
## Configuration Authentication LDAP

Le serveur OAuth d'OpenShift ne stocke pas les comptes : il les demande à un fournisseur d'identité, ici l'annuaire LDAP.
J'utilise [FreeIPA](https://github.com/freeipa/freeipa) pour l'authentification :

On crée une configmap et un secret afin de contenir le mot de passe et la racine pour le LDAPS :

```bash
oc create secret generic ldap-secret --from-literal=bindPassword= -n openshift-config
oc create configmap ca-config-map --from-file=ca.crt=/root/ca.crt -n openshift-config
```

On définit une configuration pour LDAP avec nos informations :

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
        id:
        - dn
        email:
        - mail
        name: 
        - cn
        preferredUsername: 
        - uid
      bindDN: "uid=admin,cn=users,cn=accounts,dc=lab,dc=example,dc=internal"
      bindPassword: 
        name: ldap-secret
      ca:
        name: ca-config-map
      insecure: false
      url: "ldaps://ipa01.lab.example.internal/cn=users,cn=accounts,dc=lab,dc=example,dc=internal?uid?sub?(uid=*)"
```

:::danger[Attention !]
Il n'est pas recommandé d'utiliser le compte admin du LDAP afin de s'authentifier. Il est préférable d'utiliser un compte en lecture seule sur le domaine
:::
