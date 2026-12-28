// Régénère assets/logos/ : le logo « ~# » et le cube, en SVG et en PNG à fond transparent.
// Usage : node scripts/export-logos.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const out = 'assets/logos';
const sizes = [32, 64, 128, 256, 512, 1024];
mkdirSync(out, { recursive: true });

// Logo « ~# » : avec son fond, sans fond (pour fond sombre), sans fond (pour fond clair).
const logo = readFileSync('src/assets/logo.svg', 'utf8');
const clear = logo.replace('fill="#0e0e10"', 'fill="none"');

// Cube : les trois logos sont repris de la page d'accueil, projetés en perspective isométrique.
const home = readFileSync('src/content/docs/index.mdx', 'utf8');
const [talos, openshift, kubernetes] = [...home.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
const a = 96;
const c = +(a * Math.cos(Math.PI / 6)).toFixed(3);
const h = a / 2;
const k = +(c / a).toFixed(5);
const face = (matrix, color, path) =>
	`<g transform="matrix(${matrix})"><rect width="${a}" height="${a}" fill="${color}"/>` +
	`<path transform="translate(16 16) scale(${64 / 24})" fill="#fff" d="${path}"/></g>`;
const size = 2 * a;
const cube =
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-a} 0 ${size} ${size}">` +
	face(`${k} 0.5 0 1 ${-c} ${h}`, '#a33337', talos) +
	face(`${k} -0.5 0 1 0 ${a}`, '#7a2426', openshift) +
	face(`${k} 0.5 ${-k} 0.5 0 0`, '#e5484d', kubernetes) +
	'</svg>\n';

const logos = {
	logo,
	'logo-transparent': clear,
	'logo-transparent-fond-clair': clear.replace('stroke="#fff"', 'stroke="#0e0e10"'),
	cube,
};

for (const [name, svg] of Object.entries(logos)) {
	writeFileSync(`${out}/${name}.svg`, svg);
	const width = Number(svg.match(/viewBox="\S+ \S+ (\S+)/)[1]);
	for (const px of sizes) {
		await sharp(Buffer.from(svg), { density: (72 * px) / width }).resize(px, px).png().toFile(`${out}/${name}-${px}.png`);
	}
}
console.log(`${Object.keys(logos).length} logos, ${sizes.length} tailles, dans ${out}/`);
