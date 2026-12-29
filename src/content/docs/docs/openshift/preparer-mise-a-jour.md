---
title: Préparer une mise à jour OpenShift avec oc-upkit
description: Contrôler l'état du cluster, préparer la maintenance et suivre la mise à jour avec un plugin oc.
lastUpdated: 2026-12-29
ia: true
---

**Pour qui :** un cluster OpenShift 4.12 ou plus récent (ou OKD, sa version communautaire). `oc-upkit` est un plugin de [`oc`](https://github.com/openshift/oc), la ligne de commande d'OpenShift.

:::note[Ce qui a été essayé]
Version 0.6.0 sur OpenShift 5.0.5 (trois nœuds, chacun à la fois control plane et worker) : les contrôles, une règle maison et les `--dry-run`. Les deux contrôles ajoutés par la 0.7.0 (ManagedClusters et machines virtuelles) ont été essayés sur le même cluster. Rien de ce qui modifie le cluster n'a été joué : silence, bandeau, défragmentation, drain réel et mise à jour. Le projet annonce OpenShift 4.12 et plus, la 5.0 n'est pas citée.
:::

## À quoi ça sert

[oc-upkit](https://github.com/itlinuxfr/oc-upkit) dit si un cluster est prêt à être mis à jour, puis aide à faire les opérations autour : silence des alertes, bandeau dans la console, défragmentation d'[etcd](https://github.com/etcd-io/etcd) (la base de données du cluster), drain d'une salle.

Les contrôles sont en lecture seule. L'outil ne lance jamais la mise à jour lui-même.

## Prérequis

- `oc` installé et connecté au cluster ;
- un compte avec les droits de lecture sur le cluster ;
- pour les alertes, les silences et etcd : le droit `pods/exec` dans `openshift-monitoring` et `openshift-etcd`.

Le dépôt fournit deux ClusterRoles, `oc-upkit-reader` (lecture) et `oc-upkit-operator` (tout, y compris le drain) :

```bash
oc apply -f https://raw.githubusercontent.com/itlinuxfr/oc-upkit/v0.7.0/examples/rbac.yaml
oc adm policy add-cluster-role-to-user oc-upkit-reader <utilisateur>
```

:::note[À vérifier]
Ces rôles n'ont pas été essayés : les exemples de cette page ont été joués avec un compte administrateur.
:::

:::caution
`oc-upkit-operator` donne `pods/exec` sur tout le cluster quand il est lié avec un ClusterRoleBinding. À réserver aux personnes qui font les maintenances.
:::

## Installer le plugin

```bash
VERSION=v0.7.0
OS=linux ARCH=amd64
BASE=https://github.com/itlinuxfr/oc-upkit/releases/download/${VERSION}
curl -sSLO "${BASE}/oc-upkit_${VERSION#v}_${OS}_${ARCH}.tar.gz"
curl -sSLO "${BASE}/checksums.txt"
sha256sum --ignore-missing -c checksums.txt
tar xzf "oc-upkit_${VERSION#v}_${OS}_${ARCH}.tar.gz" oc-upkit
install -m 0755 oc-upkit ~/.local/bin/oc-upkit
```

:::note[À vérifier]
L'essai a été fait sous Windows, avec l'archive `windows_amd64.zip` et `oc-upkit.exe` copié dans un dossier du `PATH`. Les commandes Linux ci-dessus n'ont pas été rejouées.
:::

`oc` reconnaît tout exécutable nommé `oc-<nom>` présent dans le `PATH` :

```bash
oc plugin list
oc upkit version
```

## Contrôler le cluster

```bash
oc upkit --target-version 5.0.6
```

`--target-version` vérifie en plus le chemin de mise à jour :

```text
[PASS ] ClusterVersion and update path
        Version 5.0.5 — channel "stable-5.0"
   • 1 recommended update(s), 0 conditional

   Updates offered by the update service
   Version  Type         Risks
   5.0.6    recommended  -
```

Sont contrôlés, entre autres : les alertes en cours, etcd, les ClusterOperators, les opérateurs OLM (le gestionnaire d'opérateurs), les MachineConfigPools (les groupes de nœuds mis à jour ensemble), les PodDisruptionBudgets (le nombre de pods qu'une application accepte de perdre) qui bloqueront un drain, les pods en mauvais état et les CSR en attente. Depuis la 0.7.0, s'y ajoutent les machines virtuelles et les clusters rattachés à un hub.

### Les opérateurs qui bloquent la version visée

Un opérateur peut déclarer la dernière version d'OpenShift qu'il accepte (`olm.maxOpenShiftVersion`). Depuis la 0.6.0, avec `--target-version`, le contrôle `olm` signale en `CRIT` ceux dont le maximum est sous la version mineure visée :

```bash
oc upkit --checks olm --target-version 5.2.0
```

```text
Operators blocking the target version
Namespace                CSV                                 Max OpenShift version  Target
multicluster-engine      multicluster-engine.v5.0.2          5.1                    5.2.0
open-cluster-management  advanced-cluster-management.v5.0.2  5.1                    5.2.0
```

Ici, il faut d'abord mettre ces deux opérateurs à jour. Avec une cible en 5.1, ils ne sont pas signalés. Un opérateur qui ne déclare rien n'est pas signalé non plus : la vérification de compatibilité reste à faire.

Sur ce cluster, la 5.2.0 n'est pas encore proposée : le contrôle `clusterversion` la refuse aussi.

On peut se limiter à quelques contrôles :

```bash
oc upkit --checks etcd,mcp,pdb --verbose
```

## Lire le résultat

Chaque contrôle affiche un statut, puis un résumé les reprend tous :

| Statut | Sens |
|---|---|
| `PASS` | Rien à signaler |
| `WARN` | À regarder avant de lancer la mise à jour |
| `CRIT` | Ne pas lancer en l'état |
| `SKIP` | Sans objet sur ce cluster |
| `ERROR` | Le contrôle n'a pas pu se faire, le résultat est incomplet |

Résumé obtenu sur le cluster d'essai :

```text
  [PASS ] ClusterVersion and update path
  [PASS ] Firing alerts (Alertmanager)
  [PASS ] Alertmanager silences
  [PASS ] etcd: health, leader, fragmentation
  [PASS ] ClusterOperators
  [PASS ] OLM operators (CSVs, Subscriptions, CatalogSources)
  [SKIP ] HostedClusters and NodePools (hub)
  [PASS ] ManagedClusters and add-ons (ACM / MCE hub)
  [SKIP ] Virtual machines (KubeVirt)
  [PASS ] MachineConfigPools
  [PASS ] PodDisruptionBudgets
  [PASS ] Nodes and pod distribution
  [PASS ] Unhealthy pods
  [PASS ] Running Jobs
  [PASS ] Quotas used at ≥ 90%
  [PASS ] Pending CertificateSigningRequests
```

| Code de sortie | Sens |
|---|---|
| 0 | Rien de bloquant |
| 1 | Avertissements (avec `--fail-on warn`) |
| 2 | Problèmes critiques |
| 3 | Erreur d'usage ou de configuration |
| 4 | Erreur d'exécution |

### Lire les chiffres même en `PASS`

Sur ce même cluster, le contrôle des pods est en `PASS` alors qu'il compte `69 Failed, 17 with high restarts`. Ces pods sont comptés mais pas listés. `--verbose` les montre :

```bash
oc upkit --checks pods --verbose --max-rows 8
```

```text
Namespace            Pod                             Status                  Detail
forgejo              helm-runner-1-c984dcc87-wfsxf   ContainerStatusUnknown  Evicted — The node was low on resource: ephemeral-storage.
multicluster-engine  cluster-proxy-755998cdfd-2mmx7  Evicted                 Evicted — Pod was rejected: The node had condition: [DiskPressure].
```

Ici, un nœud avait manqué de disque. La pression était retombée, mais les pods expulsés restaient là.

### Abaisser les seuils

En abaissant les seuils, le même cluster passe en `WARN` :

```bash
oc upkit --checks etcd,nodes --etcd-frag-threshold 25 --node-pod-capacity 80 --fail-on warn
```

```text
[WARN ] etcd: health, leader, fragmentation
   ! Defragmentation recommended (≥ 25% reclaimable): cp-01 (29%), cp-03 (30%), cp-02 (27%)
[WARN ] Nodes and pod distribution
   ! Node cp-02 uses 88% of its pod capacity
```

La fragmentation est la place que la base etcd occupe sur le disque sans s'en servir. Par défaut, l'outil avertit à partir de 45 %. La capacité en pods est le nombre de pods qu'un nœud accepte (250 ici), avec une alerte à 90 % par défaut.

## Les machines virtuelles

Avec [KubeVirt](https://github.com/kubevirt/kubevirt) (OpenShift Virtualization), un drain déplace les VM d'un nœud à l'autre par migration à chaud. Toutes ne le peuvent pas. Depuis la 0.7.0, le contrôle `virtualmachines` regarde les VM démarrées :

```bash
oc upkit --checks virtualmachines --verbose
```

Avec deux VM d'essai sur le même nœud, l'une sans disque persistant, l'autre avec un volume `ReadWriteOnce` :

```text
[CRIT ] Virtual machines (KubeVirt)
        2 running VM(s): 1 block drains, 0 would be stopped or left waiting
   ✗ [default/test-vm] not live-migratable: cannot migrate VMI: PVC test-vm-volume is not shared, live migration requires that all PVCs must be shared (using ReadWriteMany access mode)

   Virtual machines
   Namespace  VM             Node   Eviction strategy  Live-migratable  Effect of a drain
   default    test-migrable  cp-02  LiveMigrate        True             live-migrated
   default    test-vm        cp-02  LiveMigrate        False            BLOCKS the drain
```

| Situation | Statut |
|---|---|
| VM non migrable avec la stratégie d'éviction `LiveMigrate` : le drain reste bloqué | `CRIT` |
| VM que le drain arrêtera, faute de migration à chaud | `WARN` |
| VM non migrable, éviction confiée à un contrôleur externe (`External`) | `WARN` |
| Dernière migration en échec, ou pas terminée après 15 minutes | `WARN` |

Pour débloquer le premier cas : mettre les disques sur un stockage partagé (`ReadWriteMany`), ou arrêter la VM avant la maintenance. Une VM encore en préparation n'est pas regardée : le contrôle répond `SKIP` s'il n'y a qu'elle.

:::note[À vérifier]
Sur le cluster d'essai, seuls le cas bloquant et la VM migrable ont été observés. Aucun drain ni aucune migration n'a été lancé.
:::

## Adapter les règles

```bash
oc upkit config default > upkit.yaml
oc upkit config validate --config upkit.yaml
oc upkit --config upkit.yaml
```

Chaque règle a un identifiant, listé par `oc upkit rules`. On peut changer sa gravité, exclure des objets, ou écrire ses propres règles en [CEL](https://github.com/cel-expr/cel-spec) (un petit langage d'expressions utilisé par Kubernetes) :

```yaml
severities:
  etcd.fragmentation: info
customRules:
  - id: lab.olm-approbation-automatique
    apiVersion: operators.coreos.com/v1alpha1
    resource: subscriptions
    expr: 'has(object.spec.installPlanApproval) && object.spec.installPlanApproval == "Manual"'
    messageExpression: '"Subscription " + object.spec.name + " est en approbation automatique"'
```

`expr` décrit l'état **attendu** : la règle signale les objets pour lesquels il est faux. Celle-ci liste les opérateurs qui se mettent à jour tout seuls.

```bash
oc upkit --config upkit.yaml --checks custom
```

```text
[WARN ] Custom rules
        1 rule(s), 16 violation(s)
```

:::caution
Sans le `has()`, la règle tombe en `ERROR` avec `no such key: installPlanApproval` : le champ est facultatif, et deux Subscriptions du cluster d'essai ne l'avaient pas.
:::

## Dérouler une mise à jour

Un scénario enchaîne les contrôles et les actions, avec une barrière après chaque étape : un résultat critique arrête tout, un avertissement demande confirmation.

### Préparer

```bash
oc upkit run pre-upgrade --dry-run
oc upkit run pre-upgrade --target-version 5.0.6
```

Le `--dry-run` affiche le plan sans rien exécuter :

```text
Scenario pre-upgrade  (built-in)
  1. Run all checks  read-only
  2. Silence every alert for 4h  changes the cluster
  3. Show the console banner "OpenShift upgrade in progress"  changes the cluster
  4. Defragment etcd, member by member, leader last  changes the cluster
  5. Run checks: etcd, pods  read-only
```

Pour voir le détail des actions, on les demande à la commande de contrôle avec `--dry-run` :

```bash
oc upkit --checks etcd --silence --banner "Maintenance en cours" --defrag --dry-run
```

La sortie donne la durée du silence, le nom du bandeau et l'ordre de défragmentation des membres, leader en dernier. Appelé ainsi, le silence dure 3 h, contre 4 h dans le scénario.

:::caution
Par défaut, le silence coupe **toutes** les alertes dans [Alertmanager](https://github.com/prometheus/alertmanager). Il faut penser à le retirer après la maintenance.
:::

Ce scénario ne sauvegarde pas etcd. La sauvegarde reste à faire avant, et à garder hors du cluster :

```bash
oc debug node/<control-plane> -- chroot /host /usr/local/bin/cluster-backup.sh /home/core/backup
```

### Lancer et suivre

La mise à jour se lance à la main :

```bash
oc adm upgrade --to=5.0.6
oc upkit watch
```

`watch` montre l'avancement, les MachineConfigPools et l'état de chaque nœud. `--problems` n'affiche que les nœuds qui posent problème.

### Terminer

```bash
oc upkit run post-upgrade
```

`post-upgrade` recontrôle le cluster, puis retire le bandeau et les silences créés par l'outil. Tant qu'un point est critique, ils restent en place.

### Écrire son propre scénario

```bash
oc upkit run pre-upgrade --print > mon-pre-upgrade.yaml
oc upkit run mon-pre-upgrade.yaml --dry-run
```

## Drainer une salle

Pour une maintenance matérielle, on vide tous les nœuds qui portent un même label. L'analyse montre les pods à déplacer, les pods bloquants, les PodDisruptionBudgets concernés et la place restante par zone :

```bash
oc upkit drain -l topology.kubernetes.io/zone=salle-2 --dry-run
```

Si la sélection contient un control plane, le drain est refusé d'emblée. Avec `--include-control-plane`, l'analyse va au bout :

```bash
oc upkit drain -l topology.kubernetes.io/zone=salle-2 --include-control-plane --dry-run
```

```text
[CRIT ] Drain: pre-flight analysis
        Selector "topology.kubernetes.io/zone=salle-2": 1 node(s), 115 pod(s) to evict, 69 blocking
   ✗ 69 blocking pod(s): the drain is refused until they are handled (or use --force / --delete-emptydir-data)
   ✗ No worker node left to host the evicted pods
   ✗ Not enough pod slots: 115 to move, 0 available
```

La place restante n'est comptée que sur les nœuds qui ne sont pas control plane. Sur un cluster à trois nœuds, elle est donc toujours à zéro.

Sur un cluster avec des workers, le drain puis la remise en service :

```bash
oc upkit drain -l topology.kubernetes.io/zone=salle-2 --delete-emptydir-data --parallel 2
oc upkit uncordon -l topology.kubernetes.io/zone=salle-2
```

:::note[À vérifier]
Ces deux commandes n'ont pas été jouées.
:::

`--delete-emptydir-data` efface les données des volumes `emptyDir`.

:::caution
Les affinités, anti-affinités, contraintes de répartition et `nodeSelector` ne sont pas simulés. Une charge attachée à la zone vidée est à vérifier à la main.
:::

## Sur un hub HyperShift

Avec [HyperShift](https://github.com/openshift/hypershift), les control planes de plusieurs clusters tournent comme des pods sur un cluster de gestion. Depuis ce hub :

```bash
oc upkit --checks hostedclusters
oc upkit watch --hcp-filter 'prod-*'
```

:::note[À vérifier]
Le cluster d'essai n'avait aucun HostedCluster.
:::

## Sur un hub ACM / MCE

Sur un hub [Open Cluster Management](https://github.com/open-cluster-management-io/ocm) (ACM ou MCE chez Red Hat), le contrôle `managedclusters` signale en `WARN` les clusters rattachés qui ne sont pas acceptés, pas joints ou pas disponibles, et les add-ons indisponibles ou dégradés :

```bash
oc upkit --checks managedclusters --verbose
```

```text
[PASS ] ManagedClusters and add-ons (ACM / MCE hub)
        1 ManagedCluster(s) (0 need attention), 11 add-on(s) (0 need attention)
```

:::note[À vérifier]
Le hub d'essai était sain : aucun cas d'alerte n'a été observé.
:::

## Ce qui peut coincer

- Sous Windows, lancé par `oc upkit`, l'outil perd ses codes de sortie : le même drain refusé rend `4` avec `oc-upkit` et `1` avec `oc upkit`. Dans un script, appeler `oc-upkit` directement. Sous Linux, ce n'est pas vérifié.
- Sans `pods/exec`, les contrôles d'alertes, de silences et d'etcd répondent `ERROR`. Les autres tournent quand même.
- Dans une tâche sans terminal (CI, cron), un scénario s'arrête à la première confirmation. Il faut `--yes`, qui ne passe jamais outre un résultat critique.
