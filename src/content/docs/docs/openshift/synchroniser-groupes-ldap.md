---
title: Synchroniser les groupes LDAP
description: Comment synchroniser un annuaire LDAP avec OpenShift.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster OpenShift ou [OKD](https://github.com/okd-project/okd) (sa version communautaire) et un annuaire [FreeIPA](https://github.com/freeipa/freeipa).

## Besoin

Afin de gérer des utilisateurs dans une Plateforme OpenShift, nous allons utiliser un annuaire LDAP qui fournira l'identité.
Nous baserons nos droits OpenShift sur des groupes depuis cet annuaire.
Nous utiliserons l'annuaire LDAP FreeIPA, déjà utilisé dans les autres sections.

OpenShift ne lit pas les groupes de l'annuaire au moment de la connexion. La synchronisation crée dans le cluster des objets `Group` à l'image des groupes LDAP, et c'est à eux qu'on donne les droits.

## Configuration préalable

Nous avons besoin d'un certain nombre d'éléments afin de synchroniser notre LDAP :

- Un ServiceAccount
- Un Role
- Un RoleBinding
- ConfigMap pour la synchronisation LDAP
- Secret LDAP pour la connexion

### ServiceAccount

C'est l'identité sous laquelle la tâche tourne dans le cluster.

```yaml
kind: ServiceAccount
apiVersion: v1
metadata:
  name: ldap-group-syncer
  namespace: ldap-sync
```

### ClusterRole

La liste de ce que la tâche a le droit de faire : lire, créer et mettre à jour les groupes. Les groupes concernent tout le cluster, d'où un `ClusterRole`.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: ldap-group-syncer
rules:
  - apiGroups:
      - user.openshift.io
    resources:
      - groups
    verbs:
      - get
      - list
      - create
      - update
```

### ClusterRoleBinding

Il attribue le ClusterRole au ServiceAccount.

```yaml
kind: ClusterRoleBinding
apiVersion: rbac.authorization.k8s.io/v1
metadata:
  name: ldap-group-syncer
subjects:
  - kind: ServiceAccount
    name: ldap-group-syncer
    namespace: ldap-sync
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: ldap-group-syncer
```

### ConfigMap

`groupsQuery` dit où chercher les groupes et `usersQuery` où chercher leurs membres. `rfc2307` désigne un annuaire où chaque groupe liste ses membres, ce que fait FreeIPA.

```yaml
---
kind: ConfigMap
apiVersion: v1
metadata:
  name: ldap-group-syncer
  namespace: ldap-sync
data:
  sync.yaml: |
    kind: LDAPSyncConfig
    apiVersion: v1
    url: ldaps://ipa01.lab.example.internal:636
    insecure: false
    bindDN: uid=admin,cn=users,cn=accounts,dc=lab,dc=example,dc=internal
    bindPassword:
      file: "/etc/secrets/bindPassword"
    ca: /etc/ldap-ca/ca.crt
    rfc2307:
      groupsQuery:
        baseDN: "cn=groups,cn=accounts,dc=lab,dc=example,dc=internal"
        scope: sub
        derefAliases: never
        pageSize: 0
        filter: '(|(cn=itlinux-grp-openshift*)(dc=ipa)(dc=lab)(dc=example.internal)(dc=internal))'
      groupUIDAttribute: dn
      groupNameAttributes: [ cn ]
      groupMembershipAttributes: [ member ]
      usersQuery:
        baseDN: "cn=users,cn=accounts,dc=lab,dc=example,dc=internal"
        scope: sub
        derefAliases: never
        pageSize: 0
      userUIDAttribute: dn
      userNameAttributes: [ uid ]
      tolerateMemberNotFoundErrors: false
      tolerateMemberOutOfScopeErrors: false
```

La config map sera montée dans le conteneur et le binaire **oc** utilisera le fichier **sync.yaml** pour effectuer la tâche de synchronisation.
Il faut donc adapter cette ConfigMap avec nos propres paramètres.

### CronJob

Une CronJob lance un Job selon un horaire. `concurrencyPolicy: Forbid` empêche deux synchronisations en même temps.

La tâche de synchronisation est faite depuis une image **origin-cli** qui contient le binaire **oc**. Celle-ci sera planifiée au travers d'une tâche planifiée *CronJob* et ceci toutes les 30 minutes.

```yaml
kind: CronJob
apiVersion: batch/v1
metadata:
  name: ldap-group-syncer
  namespace: ldap-sync
spec:
  schedule: '*/30 * * * *'
  concurrencyPolicy: Forbid
  suspend: false
  jobTemplate:
    metadata:
      creationTimestamp: null
    spec:
      backoffLimit: 0
      template:
        metadata:
          creationTimestamp: null
        spec:
          restartPolicy: Never
          activeDeadlineSeconds: 500
          serviceAccountName: ldap-group-syncer
          schedulerName: default-scheduler
          terminationGracePeriodSeconds: 30
          securityContext: {}
          containers:
            - name: ldap-group-sync
              image: 'quay.io/openshift/origin-cli:4.17.0'
              command:
                - /bin/bash
                - '-c'
                - oc adm groups sync --sync-config=/etc/config/sync.yaml --confirm
              resources: {}
              volumeMounts:
                - name: ldap-sync-volume
                  mountPath: /etc/config
                - name: ldap-bind-password
                  mountPath: /etc/secrets
                - name: ldap-ca
                  mountPath: /etc/ldap-ca
              terminationMessagePath: /dev/termination-log
              terminationMessagePolicy: File
              imagePullPolicy: Always
          serviceAccount: ldap-group-syncer
          volumes:
            - name: ldap-sync-volume
              configMap:
                name: ldap-group-syncer
                defaultMode: 420
            - name: ldap-bind-password
              secret:
                secretName: ldap-bind-password
                defaultMode: 420
            - name: ldap-ca
              configMap:
                name: ldap-ca
                defaultMode: 420
          dnsPolicy: ClusterFirst
      ttlSecondsAfterFinished: 1800
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
```

On pensera aussi à créer :

- **ldap-bind-password** avec comme clé **bindPassword** en tant que **Secret**
- **ldap-ca** avec comme clé **ca.crt** en tant que ConfigMap

## Lancement manuel d'un Job Sync

On peut lancer la tâche planifiée via la commande :

```bash
oc create job --from=cronjob/ldap-group-syncer test-sync -n ldap-sync
```

## Vérification de la récupération des groupes LDAP

Depuis la ligne de commande :

```bash
[root@toolbox ~]# oc get groups
NAME                                   USERS
itlinux-grp-openshift-admin-internal   admin, jdupont
```

## Affecter des droits à un groupe

Maintenant que nous avons des groupes LDAP sur notre plateforme, il ne reste plus qu'à donner des droits.

Par exemple, le groupe **itlinux-grp-openshift-admin-internal** doit être **cluster-admin** afin de gérer l'ensemble de la plateforme.

Pour ce faire :

```bash
oc adm policy add-cluster-role-to-group cluster-admin itlinux-grp-openshift-admin-internal
```

Ensuite, il ne reste plus qu'à nous connecter :

```bash
 [root@toolbox ~]# oc login --username jdupont --server https://api.okd.lab.example.internal:6443
Logged into "https://api.okd.lab.example.internal:6443" as "jdupont" using existing credentials.

You have access to 77 projects, the list has been suppressed. You can list all projects with 'oc projects'

Using project "default".
```
