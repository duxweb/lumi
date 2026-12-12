import admin from '../../admin/vite.config.ts'

// Only the independently distributed Pages demo needs this inventory.
export default {
  ...admin,
  build: {
    ...admin.build,
    license: { fileName: 'THIRD_PARTY_NOTICES.json' },
  },
  plugins: [
    ...admin.plugins,
    {
      name: 'lumi-demo-notices',
      transformIndexHtml() {
        return [{ tag: 'link', attrs: { rel: 'license', href: `${admin.base}THIRD_PARTY_NOTICES.txt` } }]
      },
    },
  ],
}
