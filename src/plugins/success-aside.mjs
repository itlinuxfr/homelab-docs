// Ajoute `:::success`, que Starlight ne fournit pas (note, tip, caution, danger).
// Même structure HTML que les encadrés d'origine, pour hériter de leur style.
const icon =
	'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" class="starlight-aside__icon"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm4.3-11.7-5.8 5.8-2.8-2.8-1.4 1.4 4.2 4.2 7.2-7.2-1.4-1.4Z"/></svg>';

const element = (hName, hProperties, children) => ({
	type: 'paragraph',
	data: { hName, hProperties },
	children,
});

export const successAside = {
	name: 'itlinux-success-aside',
	containerDirective(node, ctx) {
		if (node.name !== 'success') return;
		const children = [...node.children];
		// Le mot-clé est en anglais, le titre affiché suit la langue du site.
		let title = 'Succès';
		let titleNodes = [{ type: 'text', value: title }];
		const label = children[0];
		if (label?.type === 'paragraph' && label.data?.directiveLabel && label.children.length > 0) {
			titleNodes = label.children;
			title = ctx.textContent(label);
			children.shift();
		}
		return element('aside', { 'aria-label': title, class: 'starlight-aside starlight-aside--success' }, [
			element('p', { class: 'starlight-aside__title', 'aria-hidden': 'true' }, [
				{ type: 'html', value: icon },
				...titleNodes,
			]),
			element('div', { class: 'starlight-aside__content' }, children),
		]);
	},
};
