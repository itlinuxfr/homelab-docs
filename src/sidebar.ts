// Dans une catégorie, le menu se limite à ses pages.
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { series, topics } from './topics.mjs';

type Entry = StarlightRouteData['sidebar'][number];
type Link = Extract<Entry, { type: 'link' }>;

const link = (label: string, href: string, isCurrent = false, attrs = {}): Link => ({
	type: 'link',
	label,
	href,
	isCurrent,
	attrs,
	badge: undefined,
});

// Nomme les séries, et les laisse dépliées.
function prepare(entries: Entry[]) {
	for (const entry of entries) {
		if (entry.type !== 'group') continue;
		const name = series[entry.label as keyof typeof series];
		if (name) {
			entry.label = name;
			// Repliée, sauf sur ses propres pages : Starlight ouvre alors le groupe tout seul.
			entry.collapsed = true;
		}
		prepare(entry.entries);
	}
}

// Un dossier qui ne contient que des brouillons n'a rien à montrer.
const filled = (entries: Entry[]): Entry[] =>
	entries.filter((entry) => {
		if (entry.type === 'link') return true;
		entry.entries = filled(entry.entries);
		return entry.entries.length > 0;
	});

const links = (entries: Entry[]): Link[] =>
	entries.flatMap((entry) => (entry.type === 'link' ? [entry] : links(entry.entries)));

export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	route.sidebar = filled(route.sidebar);
	prepare(route.sidebar);

	const [root, topic, page] = context.url.pathname.split('/').filter(Boolean);
	if (root !== 'docs' || !topic) return;
	const name = topics[topic as keyof typeof topics]?.name ?? topic;
	const group = route.sidebar.find((entry) => entry.type === 'group' && entry.label === name);
	if (group?.type !== 'group') return;

	const overview = link("Vue d'ensemble", `/docs/${topic}/`, !page);
	group.collapsed = false;
	group.entries = [overview, ...group.entries];
	route.sidebar = [link('← Toutes les catégories', '/#documentation', false, { class: 'back-link' }), group];

	// Précédent / suivant sans sortir de la catégorie.
	const pages = links(group.entries);
	const current = pages.findIndex((entry) => entry.isCurrent);
	route.pagination = page
		? { prev: pages[current - 1], next: current >= 0 ? pages[current + 1] : undefined }
		: { prev: undefined, next: undefined };
});
