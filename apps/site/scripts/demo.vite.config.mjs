import { CAPABILITIES, HIDDEN_ROUTES, LINKED_CAPABILITIES } from '../../admin/src/capabilities.ts'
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
      name: 'lumi-demo-static-routes',
      enforce: 'post',
      // Pages serves extensionless URLs from matching HTML files. Keep the
      // 404 handoff for dynamic IDs that are only known inside the browser.
      generateBundle(_options, bundle) {
        const paths = new Set([
          ...CAPABILITIES.map(item => item.path),
          ...HIDDEN_ROUTES.map(item => item.path),
          ...LINKED_CAPABILITIES.map(item => item.href.split('?')[0]),
        ])
        for (const path of paths) {
          if (path !== '/' && !path.includes(':'))
            this.emitFile({ type: 'asset', fileName: `${path.slice(1)}.html`, source: bundle['index.html'].source })
        }
      },
    },
    {
      name: 'lumi-demo-notices',
      transformIndexHtml() {
        return [{ tag: 'link', attrs: { rel: 'license', href: `${admin.base}THIRD_PARTY_NOTICES.txt` } }]
      },
    },
  ],
}
