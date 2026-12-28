// Nom affiché et phrase de chaque sujet (un sous-dossier de src/content/docs/docs/).
export const topics = {
	openshift: { name: 'OpenShift', text: 'HCP, virtualisation et réseau.', color: '#ee0000' },
	kubernetes: { name: 'Kubernetes', text: 'Clusters Talos Linux.', color: '#326ce5' },
	cicd: { name: 'CI/CD', text: 'Forgejo Actions, runners et Renovate.', color: '#fb923c' },
	gitops: { name: 'GitOps & IaC', text: 'ArgoCD, Terraform, Ansible et Helm.', color: '#ef7b4d' },
	reseau: { name: 'Réseau', text: 'UniFi, F5 et répartition de charge.', color: '#0559c9' },
	virtualisation: { name: 'Virtualisation', text: 'Proxmox, KubeVirt et machines virtuelles.', color: '#e57000' },
	supervision: { name: 'Observabilité', text: 'Prometheus, Grafana et ELK.', color: '#f46800' },
	securite: { name: 'Sécurité', text: 'PKI, certificats et accès.', color: 'var(--sl-color-accent)' },
	ia: { name: 'IA', text: 'Modèles et agents à la maison.' },
};

// Nom affiché dans le menu pour les séries (sous-dossiers d'une catégorie).
export const series = {
	'pki-freeipa': 'PKI FreeIPA',
	'documenter-son-homelab': 'Documenter son homelab',
	'cluster-talos-maison': 'Cluster Talos à la maison',
};
