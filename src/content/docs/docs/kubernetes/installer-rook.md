---
title: Installer Rook Ceph sur Talos
description: Préparer les workers Talos, installer Rook avec Helm, puis créer un cluster Ceph et l'essayer.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster [Talos Linux](https://github.com/siderolabs/talos) avec un disque libre sur chaque worker. [Rook](https://github.com/rook/rook) y installe et gère le stockage [Ceph](https://github.com/ceph/ceph).

:::caution[Version de Talos]
Testé avec Talos 1.11 – 1.12. La gestion de la configuration machine évolue dans les versions suivantes : à partir de la 1.14, elle passe à plusieurs documents YAML, et d'anciens réglages peuvent être refusés. Avant d'appliquer le patch, vérifier la [documentation de sa version](https://docs.siderolabs.com/talos/).
:::

## C'est quoi, Ceph et Rook ?

Ceph est un stockage distribué : il répartit et recopie les données sur les disques de plusieurs machines, pour survivre à la perte de l'une d'elles. Rook est un opérateur Kubernetes qui installe et gère Ceph à partir de fichiers YAML.

## Préparer les workers

Talos n'a ni shell ni gestionnaire de paquets : tout se déclare dans la configuration de la machine. Le patch charge les modules noyau `rbd` et `ceph`, qui servent à monter les volumes, donne au kubelet l'accès à `/var/lib/rook`, où Rook garde ses données, et agrandit les tampons réseau.

Appliquer un patch :

```yaml
machine:
  kernel:
    modules:
      - name: rbd
      - name: ceph
  kubelet:
    extraMounts:
      - destination: /var/lib/rook
        type: bind
        source: /var/lib/rook
        options:
          - bind
          - rshared
  sysctls:
    net.core.rmem_max: "8388608"
    net.core.wmem_max: "8388608"
```

Appliquer le patch sur les workers :

```bash
talosctl -n 192.0.2.59 patch mc -p @rook-patch.yaml --mode=reboot
talosctl -n 192.0.2.58 patch mc -p @rook-patch.yaml --mode=reboot
talosctl -n 192.0.2.57 patch mc -p @rook-patch.yaml --mode=reboot
```

## Installer l'opérateur

La chart installe l'opérateur, pas encore le stockage. Le label `privileged` est nécessaire parce que les pods Ceph accèdent directement aux disques, ce que les règles de sécurité par défaut refusent.

Installer via [Helm](https://github.com/helm/helm)
```bash
helm repo add rook-release https://charts.rook.io/release
helm install --create-namespace --namespace rook-ceph rook-ceph rook-release/rook-ceph
kubectl label namespace rook-ceph pod-security.kubernetes.io/enforce=privileged
```

Ensuite les étapes sont pour installer un cluster ceph manuellement sans chart

## Ceph Cluster

C'est le cluster lui-même. Les `mon` tiennent l'état du cluster et doivent rester majoritaires, d'où leur nombre impair. Les `mgr` fournissent le tableau de bord et les métriques. Un `OSD` par disque stocke les données. La section `storage` désigne les machines et les disques que Ceph a le droit d'utiliser.

```yaml
# ceph-cluster.yaml
apiVersion: ceph.rook.io/v1
kind: CephCluster
metadata:
  name: rook-ceph
  namespace: rook-ceph
spec:
  cephVersion:
    image: quay.io/ceph/ceph:v19.2
    allowUnsupported: false

  dataDirHostPath: /var/lib/rook

  # Monitor configuration
  mon:
    count: 3
    allowMultiplePerNode: false

  # Manager configuration
  mgr:
    count: 2
    allowMultiplePerNode: false
    modules:
      - name: dashboard
        enabled: true
      - name: prometheus
        enabled: true

  # Dashboard
  dashboard:
    enabled: true
    ssl: true

  # Network configuration
  network:
    provider: host  # Recommended for Talos - better performance

  # Crash collector
  crashCollector:
    disable: false

  # Storage configuration
  storage:
    useAllNodes: false
    useAllDevices: false
    nodes:
      - name: "talos-lab-worker-1"
        devices:
          - name: "sdb"
      - name: "talos-lab-worker-2"
        devices:
          - name: "sdb"
      - name: "talos-lab-worker-3"
        devices:
          - name: "sdb"
    config:
      osdsPerDevice: "1"
      # Bluestore tuning
      databaseSizeMB: "1024"
      journalSizeMB: "1024"

  # Resource limits for Ceph daemons
  resources:
    mon:
      requests:
        cpu: "500m"
        memory: "1Gi"
      limits:
        cpu: "2000m"
        memory: "2Gi"
    osd:
      requests:
        cpu: "500m"
        memory: "2Gi"
      limits:
        cpu: "2000m"
        memory: "4Gi"
    mgr:
      requests:
        cpu: "250m"
        memory: "512Mi"
      limits:
        cpu: "1000m"
        memory: "1Gi"

  # Placement constraints
  placement:
    mon:
      tolerations:
        - key: node-role.kubernetes.io/control-plane
          operator: Exists
    osd:
      nodeAffinity:
        requiredDuringSchedulingIgnoredDuringExecution:
          nodeSelectorTerms:
            - matchExpressions:
                - key: node-role.kubernetes.io/worker
                  operator: Exists

  # Health check intervals
  healthCheck:
    daemonHealth:
      mon:
        interval: 45s
      osd:
        interval: 60s
      status:
        interval: 60s
```

## Ceph Pool

Le pool est l'espace où vont les données. Ici, chaque donnée existe en 3 copies (`size: 3`), sur 3 machines différentes (`failureDomain: host`).

```yaml
# block-pool.yaml
apiVersion: ceph.rook.io/v1
kind: CephBlockPool
metadata:
  name: replicapool
  namespace: rook-ceph
spec:
  failureDomain: host
  replicated:
    size: 3
    requireSafeReplicaSize: true
  parameters:
    compression_mode: none  # Enable for capacity savings: "aggressive"
```

## Ceph Storage Class

La StorageClass est le nom qu'une application cite pour obtenir un volume Ceph automatiquement. Elle indique dans quel pool le créer et quoi en faire à la suppression (`reclaimPolicy: Delete` l'efface).

```yaml
# block-storageclass.yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: ceph-block
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"
provisioner: rook-ceph.rbd.csi.ceph.com
parameters:
  clusterID: rook-ceph
  pool: replicapool
  imageFormat: "2"
  imageFeatures: layering,fast-diff,object-map,deep-flatten,exclusive-lock
  csi.storage.k8s.io/provisioner-secret-name: rook-csi-rbd-provisioner
  csi.storage.k8s.io/provisioner-secret-namespace: rook-ceph
  csi.storage.k8s.io/controller-expand-secret-name: rook-csi-rbd-provisioner
  csi.storage.k8s.io/controller-expand-secret-namespace: rook-ceph
  csi.storage.k8s.io/node-stage-secret-name: rook-csi-rbd-node
  csi.storage.k8s.io/node-stage-secret-namespace: rook-ceph
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Delete
allowVolumeExpansion: true
mountOptions:
  - discard
```

## Essai Pod + PVC

Un PVC (PersistentVolumeClaim) est une demande de volume : ici 5 Gio dans la classe `ceph-block`. Le pod monte ce volume et y écrit un fichier, pour vérifier que toute la chaîne fonctionne.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: demo-ceph-block-pvc
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: ceph-block
  resources:
    requests:
      storage: 5Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: demo-ceph-block-pod
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: ["/bin/sh", "-c"]
      args:
        - |
          echo "hello from ceph-block" > /data/hello.txt;
          sleep 3600
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: demo-ceph-block-pvc
```
