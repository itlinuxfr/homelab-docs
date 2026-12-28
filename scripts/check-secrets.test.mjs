// Les faux secrets sont assemblés à l'exécution : le dépôt n'en contient aucun en clair.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { scanLine, scanText } from './check-secrets.mjs';

const fake = 'Zk3q' + 'T9vLm2Pw8Rb';

test('détecte les secrets', () => {
	for (const line of [
		`secret "${fake}==";`,
		`root-password = "${fake}"`,
		`  password: ${fake}`,
		`  "clientSecret": "${fake}",`,
		`oc create secret generic x --from-literal=cle=${fake}`,
		`sshpass -p ${fake} ssh root@hote`,
		`export API_TOKEN=${fake}`,
		'-----BEGIN ' + 'RSA PRIVATE KEY-----',
		'ghp' + '_' + 'a1B2'.repeat(10),
		`https://admin:${fake}@git.example.com/x.git`,
	])
		assert.ok(scanLine(line).length, `non détecté : ${line.slice(0, 20)}…`);
});

test('laisse passer les exemples et les références', () => {
	for (const line of [
		'secretName: console-tls',
		'    secrets: inherit',
		'"secrets": "node scripts/check-secrets.mjs",',
		'lastPrivateKeyHash: AbCdEf0123456789xyz',
		'      tsigSecretSecretRef:',
		'  name: ipa-tsig-secret',
		'              key: tsig-secret-key',
		'secret "<clé TSIG en base64>";',
		'--from-literal=tsig-secret-key="$TSIG"',
		'password: XXXXXXXXXXXX',
		'token: ${GITHUB_TOKEN}',
		'password: changeme',
		'oc create secret generic ldap-bind-password -n openshift-config',
		'Le mot de passe est demandé à l’installation.',
	])
		assert.deepEqual(scanLine(line), [], line);
});

test('en mode brouillon, signale les informations internes', () => {
	const text = 'nameserver: 192.168.1.10\nhôte : ipa.lab.priv\nMonEntreprise\nadmin@lab.example.internal';
	assert.deepEqual(scanText(text), []);
	assert.deepEqual(
		scanText(text, { draft: true, terms: ['monentreprise'] }).map((finding) => finding.line),
		[1, 2, 3],
	);
});

test('un fichier introuvable bloque (code 2)', () => {
	const script = fileURLToPath(new URL('./check-secrets.mjs', import.meta.url));
	assert.equal(spawnSync(process.execPath, [script, 'absent.md']).status, 2);
});
