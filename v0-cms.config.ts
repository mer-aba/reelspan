import { defineCollection, defineConfig, defaultSchema, fields } from 'v0-cms/config'

export default defineConfig({
  collections: {
    insights: defineCollection({
      label: 'Insights',
      schema: defaultSchema.extend({
        category: fields.text(),
        excerpt: fields.textarea().optional(),
      }),
    }),
  },
})
