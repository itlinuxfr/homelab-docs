#!/usr/bin/env node
// Cherche les secrets dans des notes, en local et sans IA. N'affiche jamais les valeurs.
//
//   node scripts/check-secrets.mjs <fichier|dossier>...
//   node scripts/check-secrets.mjs --brouillon <fichier|dossier>...
//
// --brouillon ajoute les informations internes (adresses privées, domaines internes,
// valeurs de la table de correspondance) qui ne doivent pas rester dans une page publique.
// Code de sortie : 0 rien trouvé, 1 bloqué, 2 erreur d'utilisation ou de lecture.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEXT = new Set(['.md', '.mdx', '.txt', '.yaml', '.yml', '.toml', '.json', '.ini', '.conf', '.env', '.sh', '.canvas']);

// Formats reconnaissables à eux seuls.
const FORMATS = [
	['clé privée', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
	['jeton GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/],
	['jeton GitLab', /\bglpat-[A-Za-z0-9_-]{20,}/],
	['clé AWS', /\bAKIA[0-9A-Z]{16}\b/],
	['clé d’API', /\bsk-[A-Za-z0-9_-]{20,}/],
	['jeton Slack', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
	['jeton JWT', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
	['jeton OpenShift', /\bsha256~[A-Za-z0-9_-]{30,}/],
	['jeton Vault', /\bhv[sb]\.[A-Za-z0-9_-]{20,}/],
	['jeton Proxmox', /PVEAPIToken=[^\s]+=[0-9a-f]{8}-[0-9a-f-]{27}/i],
	['mot de passe dans une URL', /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@<>$]+:[^\s/@<>$]{3,}@/i],
	['données de clé kubeconfig', /client-key-data:\s*[A-Za-z0-9+/=]{40,}/],
];

const WORD = '(?:password|passwd|pwd|passphrase|mot[ _-]?de[ _-]?passe|secret|token|api[_-]?key|access[_-]?key|client[_-]?secret|private[_-]?key)';
// « motdepasse = valeur », « "token": "valeur" », « --from-literal=password=valeur »
const ASSIGN = new RegExp(`([\\w.-]*${WORD}[\\w.-]*)["']?\\s*[:=]\\s*(.*)$`, 'i');
// BIND / TSIG : secret "valeur";
const QUOTED = /\b(?:secret|password)\s+(["'])([^"']{6,})\1/i;
const LITERAL = /--from-literal[= ]["']?[\w.-]+=(.*)$/;
const OPTION = /(?:sshpass\s+-p|--(?:password|token|secret)[= ])\s*(\S+)/i;
// Noms qui désignent un objet, pas sa valeur : secretName, tokenFile, tsigSecretSecretRef…
const REFERENCE = /(?:name|ref|file|path|type|url|uri|namespace|length|policy|enabled|store|hash)$/i;

// Vraie si la valeur ressemble à un secret et non à un exemple.
function isValue(raw) {
	let value = raw.trim().replace(/[;,]+$/, '');
	const quoted = /^(["'])(.*?)\1/.exec(value);
	value = quoted ? quoted[2] : value.split(/\s+/)[0] ?? '';
	if (/^(?:node|npm|npx) /.test(value)) return false; // commande d’un script npm
	if (value.length < 6) return false;
	if (/^[<$%{[(|>*&]/.test(value)) return false; // <valeur>, $VAR, {{ … }}, bloc YAML
	if (/^(?:x+|\*+|\.+|…+)$/i.test(value) || /x{6,}/i.test(value)) return false;
	if (/(?:change[-_]?me|example|exemple|masqu|redacted|placeholder|votre|your[-_])/i.test(value)) return false;
	if (/^(?:true|false|null|none)$/i.test(value)) return false;
	if (/^[/~.]/.test(value) && !quoted) return false; // chemin
	return true;
}

export function scanLine(line) {
	// Workflows CI : « secrets: inherit » transmet les secrets sans en contenir.
	if (/^\s*secrets:\s*inherit\s*$/.test(line)) return [];
	const found = FORMATS.filter(([, re]) => re.test(line)).map(([label]) => label);
	const quoted = QUOTED.exec(line);
	const literal = LITERAL.exec(line);
	const option = OPTION.exec(line);
	const assign = ASSIGN.exec(line);
	if (
		(quoted && isValue(quoted[2])) ||
		(literal && isValue(literal[1])) ||
		(option && isValue(option[1])) ||
		(assign && !REFERENCE.test(assign[1]) && isValue(assign[2]))
	)
		found.push('mot de passe, clé ou jeton');
	return found;
}

const INTERNAL = [
	['adresse IP privée', /\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/],
	['domaine interne', /\b[a-z0-9-]+\.(?:priv|lan|corp|intra|home\.arpa)\b/i],
	['adresse e-mail', /\b[\w.+-]+@(?!(?:[\w-]+\.)*example\.)[\w-]+\.[a-z]{2,}\b/i],
];

export function scanText(text, { draft = false, terms = [] } = {}) {
	const findings = [];
	text.split(/\r?\n/).forEach((line, index) => {
		const labels = scanLine(line);
		if (draft) {
			labels.push(...INTERNAL.filter(([, re]) => re.test(line)).map(([label]) => label));
			if (terms.some((term) => line.toLowerCase().includes(term.toLowerCase())))
				labels.push('valeur de la table de correspondance');
		}
		for (const label of labels) findings.push({ line: index + 1, label });
	});
	return findings;
}

function files(path) {
	if (!statSync(path).isDirectory()) return [path]; // un fichier nommé est toujours lu
	return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
		const child = join(path, entry.name);
		if (entry.isDirectory()) return /^(?:\.git|\.obsidian|\.trash|node_modules)$/.test(entry.name) ? [] : files(child);
		return TEXT.has(extname(entry.name).toLowerCase()) || entry.name.startsWith('.env') ? [child] : [];
	});
}

// Table hors dépôt : { "valeur réelle": "valeur d'exemple" }.
export const TABLE = process.env.ITLINUX_TABLE ?? join(homedir(), '.itlinux', 'correspondances.json');

function main(args) {
	const draft = args.includes('--brouillon');
	const paths = args.filter((arg) => arg !== '--brouillon');
	if (!paths.length || paths.some((arg) => arg.startsWith('--'))) {
		console.error('Usage : node scripts/check-secrets.mjs [--brouillon] <fichier|dossier>...');
		return 2;
	}
	const terms = draft && existsSync(TABLE) ? Object.keys(JSON.parse(readFileSync(TABLE, 'utf8'))) : [];
	if (draft && !terms.length) console.warn(`Table de correspondance absente ou vide : ${TABLE}`);

	let total = 0;
	let count = 0;
	for (const file of paths.flatMap(files)) {
		count += 1;
		for (const { line, label } of scanText(readFileSync(file, 'utf8'), { draft, terms })) {
			total += 1;
			console.log(`${file}:${line}  ${label}`);
		}
	}
	console.log(total ? `BLOQUÉ : ${total} signalement(s) dans ${count} fichier(s).` : `Rien trouvé dans ${count} fichier(s).`);
	return total ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		process.exitCode = main(process.argv.slice(2));
	} catch (error) {
		// Une note illisible ne doit jamais passer pour une note sans secret.
		console.error(`ERREUR : ${error.code ?? error.name}. La note n'a pas été contrôlée.`);
		process.exitCode = 2;
	}
}
