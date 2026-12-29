// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightBlog from 'starlight-blog';
import mermaid from 'astro-mermaid';
import { satteri } from '@astrojs/markdown-satteri';
import { successAside } from './src/plugins/success-aside.mjs';
import { readdirSync } from 'node:fs';
import { topics } from './src/topics.mjs';

// Un groupe replié par sous-dossier, dans l'ordre de topics.mjs.
const folders = readdirSync('./src/content/docs/docs', { withFileTypes: true })
	.filter((entry) => entry.isDirectory())
	.map((entry) => entry.name);
const order = Object.keys(topics);
const rank = (name) => (order.includes(name) ? order.indexOf(name) : order.length);
const groups = folders
	.sort((a, b) => rank(a) - rank(b))
	.map((name) => ({
		label: topics[name]?.name ?? name,
		collapsed: true,
		items: [{ autogenerate: { directory: `docs/${name}` } }],
	}));

export default defineConfig({
	site: 'https://homelab.it-linux.fr',
	markdown: { processor: satteri({ mdastPlugins: [successAside] }) },
	integrations: [
		// Schémas ```mermaid ; doit rester avant starlight. Couleurs dans theme.css.
		mermaid({
			enableLog: false,
			// Police système : une police web qui arrive après le rendu coupe le texte des cases.
			mermaidConfig: { flowchart: { curve: 'linear' }, fontFamily: "'Segoe UI', system-ui, Arial, sans-serif" },
		}),
		starlight({
			title: 'ITLinux',
			logo: { src: './src/assets/logo.svg' },
			social: [
				{ icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/bmartineau/' },
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/itlinuxfr' },
				{ icon: 'x.com', label: 'X', href: 'https://x.com/itlinuxfr' },
			],
			components: {
				ThemeSelect: './src/components/ThemeSelect.astro',
				SocialIcons: './src/components/SocialIcons.astro',
				Footer: './src/components/Footer.astro',
				LastUpdated: './src/components/LastUpdated.astro',
			},
			defaultLocale: 'root',
			locales: { root: { label: 'Français', lang: 'fr' } },
			plugins: [starlightBlog({ title: 'Blog', navigation: 'none', metrics: { readingTime: true } })],
			customCss: ['@fontsource-variable/manrope', './src/styles/theme.css'],
			head: [
				// Thème sombre à la première visite ; le choix du visiteur reste prioritaire.
				{
					tag: 'script',
					content:
						"if (localStorage.getItem('starlight-theme') === null) localStorage.setItem('starlight-theme', 'dark');",
				},
			],
			// Dans une catégorie, src/sidebar.ts réduit le menu à ses pages.
			routeMiddleware: './src/sidebar.ts',
			sidebar: groups,
		}),
	],
});
