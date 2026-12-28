---
title: Installer Cilium sur Talos
description: Remplacer Flannel et kube-proxy par Cilium, et annoncer des adresses LoadBalancer en L2.
lastUpdated: 2026-12-25
---

**Pour qui :** un cluster Talos Linux, un système minimal dédié à Kubernetes. Avec un autre Kubernetes, les étapes propres à Talos ne s'appliquent pas.

:::caution[Version de Talos]
Testé avec Talos 1.11 – 1.12. La gestion de la configuration machine évolue dans les versions suivantes : à partir de la 1.14, elle passe à plusieurs documents YAML, et d'anciens réglages peuvent être refusés. Le patch JSON de cette page, en particulier, peut ne plus s'appliquer. Avant d'appliquer le patch, vérifier la [documentation de sa version](https://docs.siderolabs.com/talos/).
:::

## C'est quoi, Cilium ?

[Cilium](https://github.com/cilium/cilium) est un plugin réseau (CNI) : il fait communiquer les pods entre eux et avec l'extérieur, en s'appuyant sur eBPF, une technologie du noyau Linux. Ici, il remplace [Flannel](https://github.com/flannel-io/flannel), le réseau installé par défaut avec Talos, et `kube-proxy`, qui répartit le trafic des services.

## Prérequis

- Le binaire `cilium` dans la version souhaitée.
- Les CRD Gateway API déjà installées, puisque l'installation active `gatewayAPI`.

## Préparer Talos

Ce patch désactive Flannel et kube-proxy, que Cilium remplace. À enregistrer dans `cilium-patch.json` :

```json
[
  {
    "op": "replace",
    "path": "/cluster/network/cni/name",
    "value": "none"
  },
  {
    "op": "add",
    "path": "/cluster/proxy",
    "value": {
      "disabled": true
    }
  }
]
```

Appliquer le patch :

```bash
talosctl -n 192.0.2.60 patch mc --patch @cilium-patch.json
talosctl -n 192.0.2.61 patch mc --patch @cilium-patch.json
talosctl -n 192.0.2.62 patch mc --patch @cilium-patch.json
```

:::note[À vérifier]
Dans la note d'origine, ce patch venait après l'installation de Cilium. Il est placé avant : l'ordre reste à rejouer.
:::

## Installer Cilium

La chart active le remplacement de `kube-proxy`, les annonces L2, la Gateway API et Hubble, qui permet d'observer le trafic. `k8sServiceHost=localhost` et le port `7445` pointent vers KubePrism, le relais local de Talos vers l'API Kubernetes.

```bash
helm repo add cilium https://helm.cilium.io/
helm install cilium cilium/cilium --version 1.19.1 \
   --namespace kube-system \
   --set ipam.mode=kubernetes \
   --set kubeProxyReplacement=true \
   --set securityContext.capabilities.ciliumAgent="{CHOWN,KILL,NET_ADMIN,NET_RAW,IPC_LOCK,SYS_ADMIN,SYS_RESOURCE,DAC_OVERRIDE,FOWNER,SETGID,SETUID}" \
   --set securityContext.capabilities.cleanCiliumState="{NET_ADMIN,SYS_ADMIN,SYS_RESOURCE}" \
   --set cgroup.autoMount.enabled=false \
   --set cgroup.hostRoot=/sys/fs/cgroup \
   --set k8sServiceHost=localhost \
   --set k8sServicePort=7445 \
   --set l2announcements.enabled=true \
   --set gatewayAPI.enabled=true \
   --set gatewayAPI.enableAlpn=true \
   --set gatewayAPI.enableAppProtocol=true \
   --set hubble.enabled=true \
   --set externalIPs.enabled=true \
   --set devices=""
```

## Plage d'adresses (L2Pool)

Les adresses que Cilium peut attribuer aux services `LoadBalancer`.

```yaml
# lb-ip-pool.yaml
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata:
  name: cilium-pool-lab
spec:
  blocks:
    - start: "192.0.2.150"
      stop: "192.0.2.155"
```

## Annonce L2 (L2Policy)

Sans répartiteur de charge matériel, il faut que quelqu'un réponde pour les adresses `LoadBalancer` sur le réseau local. Avec l'annonce L2, un des nœuds autorisés répond aux requêtes ARP et reçoit le trafic.

```yaml
# l2-announcement.yaml
apiVersion: cilium.io/v2alpha1
kind: CiliumL2AnnouncementPolicy
metadata:
  name: default-l2-policy
spec:
  # Nœuds autorisés à annoncer les adresses LoadBalancer
  nodeSelector:
    matchExpressions:
      - key: node-role.kubernetes.io/control-plane
        operator: DoesNotExist
  # Interfaces utilisées pour les annonces ARP
  interfaces:
    - ^eth[0-9]+
  externalIPs: true
  loadBalancerIPs: true
```
