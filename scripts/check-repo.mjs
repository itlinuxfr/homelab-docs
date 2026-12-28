#!/usr/bin/env node
// Contrôle ce qui va partir dans le dépôt : secrets partout, informations internes dans les pages.
//   node scripts/check-repo.mjs            tous les fichiers suivis (CI)
//   node scripts/check-repo.mjs --staged   ce qui va être commité (hook pre-commit)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { scanText, TABLE } from './check-secrets.mjs';

const staged = process.argv.includes('--staged');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Ces fichiers contiennent les motifs de détection ou des empreintes de paquets.
const SKIP = /^(?:scripts\/check-secrets(?:\.test)?\.mjs|package-lock\.json)$/;
const BINARY = /\.(?:png|jpe?g|gif|webp|ico|woff2?|pdf)$/i;

const list = staged ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] : ['ls-files', '-z'];
const files = git(...list).split('\0').filter((file) => file && !SKIP.test(file) && !BINARY.test(file));
const terms = existsSync(TABLE) ? Object.keys(JSON.parse(readFileSync(TABLE, 'utf8'))) : [];

let total = 0;
for (const file of files) {
	// Avec --staged, on lit la version indexée : c'est elle qui sera commitée.
	const text = staged ? git('show', `:${file}`) : readFileSync(file, 'utf8');
	const draft = file.startsWith('src/content/');
	// Dépôt public : la source d'un brouillon se lirait, même s'il n'est pas sur le site.
	if (draft && /^draft:\s*true\s*$/m.test(text.split(/^---\s*$/m)[1] ?? '')) {
		total += 1;
		console.log(`${file}  page en brouillon`);
	}
	for (const { line, label } of scanText(text, { draft, terms })) {
		total += 1;
		console.log(`${file}:${line}  ${label}`);
	}
}
console.log(total ? `BLOQUÉ : ${total} signalement(s).` : `Rien trouvé dans ${files.length} fichier(s).`);
process.exitCode = total ? 1 : 0;
