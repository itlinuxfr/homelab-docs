---
title: "oc-upkit : savoir si le cluster est prêt avant la mise à jour"
date: 2026-12-28
excerpt: Un plugin oc pour contrôler un cluster OpenShift avant de le mettre à jour, et encadrer la maintenance.
tags:
  - openshift
  - outils
---

Avant de mettre à jour un cluster OpenShift, il y a toujours la même liste à passer : les opérateurs vont-ils bien, etcd est-il en forme, est-ce qu'un PodDisruptionBudget va bloquer un drain, est-ce qu'il reste une alerte que personne n'a regardée ?

J'ai rassemblé tout ça dans [oc-upkit](https://github.com/itlinuxfr/oc-upkit), un plugin pour [`oc`](https://github.com/openshift/oc), écrit en [Go](https://github.com/golang/go) et publié sous licence Apache 2.0.

## Ce qu'il fait

Une seule commande pour avoir un avis sur le cluster :

```bash
oc upkit --target-version 5.0.6
```

Chaque contrôle répond par un statut, et le résumé dit clairement s'il ne faut pas lancer la mise à jour en l'état. Autour de ça, l'outil sait poser un silence sur les alertes, afficher un bandeau dans la console, défragmenter etcd un membre à la fois et drainer une salle entière.

## Les choix que j'ai faits

- **Lire avant d'agir.** Les contrôles ne modifient rien. Les actions demandent confirmation et acceptent `--dry-run`.
- **Ne pas lancer la mise à jour.** L'outil prépare et surveille, la décision reste à la personne aux commandes.
- **Des barrières entre les étapes.** Un scénario s'arrête dès qu'un résultat est critique, même avec `--yes`.
- **Des règles ajustables.** Un pool en pause peut être voulu : on change la gravité de la règle au lieu d'ignorer le rapport.
- **Pas de shell dans les scénarios.** Ils n'enchaînent que les opérations de l'outil.

## Ce que ça donne sur un vrai cluster

Je l'ai passé sur un OpenShift 5.0.5 à trois nœuds. Tout est ressorti en `PASS`, sauf le contrôle des HostedClusters, sans objet. Et pourtant, le même rapport comptait 69 pods en échec, restés là après un manque de disque sur un nœud. Le statut ne dispense pas de lire les chiffres.

La version 0.6.0 ajoute une réponse à une autre question : est-ce que mes opérateurs acceptent la version que je vise ? En demandant la 5.2.0, deux opérateurs du cluster sortent en `CRIT`, parce qu'ils s'arrêtent à la 5.1.

## Où il en est

Le projet est jeune. Les tests automatiques tournent sur des clients simulés, et sur un vrai cluster je n'ai joué que la lecture et les simulations. Si tu l'essaies, un [retour sur GitHub](https://github.com/itlinuxfr/oc-upkit/issues) m'intéresse, surtout quand l'outil dit « tout va bien » et que ce n'est pas vrai.

L'installation et les commandes sont dans la doc : [préparer une mise à jour OpenShift](/docs/openshift/preparer-mise-a-jour/).
