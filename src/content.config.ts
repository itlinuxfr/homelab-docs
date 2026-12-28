import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { blogSchema } from 'starlight-blog/schema';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		// `ia: true` affiche la mention « avec l'aide de l'IA » en bas de page (LastUpdated.astro).
		schema: docsSchema({ extend: (context) => blogSchema(context).extend({ ia: z.boolean().optional() }) }),
	}),
};
