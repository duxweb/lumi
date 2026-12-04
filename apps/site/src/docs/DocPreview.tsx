import type { Spec } from '@json-render/core'
import type { ReactElement } from 'react'
import { LumiSpecPage } from '@duxweb/lumi'
import { adminCatalog, adminRegistry } from '@duxweb/lumi-admin'
import { createAdminI18nProvider } from '@duxweb/lumi-admin/catalog'
import { LumiToasterViewport, LumiUiTextProvider, toaster } from '@duxweb/lumi-ui'
import { demoContext } from '../demo/context'
import '@duxweb/lumi-admin/style.css'

// Outside the Shell, UI and Admin components take their strings from the
// same i18n the Shell wraps, so the docs preview reads like the demo.
const context = demoContext('zh')
const i18n = createAdminI18nProvider(context.i18nProvider)
const translate = i18n.translate.bind(i18n)

function mediaPreview(spec: Spec): Spec {
  const viewer = spec.elements[spec.root]!
  const openPath = `/${spec.root}/open`
  return {
    ...spec,
    root: 'media-demo',
    elements: {
      ...spec.elements,
      [spec.root]: { ...viewer, props: { ...viewer.props, open: { $bindState: openPath } } },
      'media-demo': { type: 'Stack', props: { direction: 'horizontal', wrap: true }, children: ['open-media', 'unsupported-media', spec.root] },
      'open-media': { type: 'Button', props: { label: '打开媒体查看器' }, children: [], on: { press: { action: 'setState', params: { statePath: openPath, value: true } } } },
      'unsupported-media': { type: 'Button', props: { label: '试试无法预览的文件', appearance: 'outline' }, children: [], on: { press: { action: 'toast', params: { key: 'docs-media-unavailable', tone: 'info', message: '无法预览「报表.xlsx」。' } } } },
    },
  }
}

/** A component example from the gallery, rendered with the real registry. */
export function DocPreview({ spec }: { spec: Spec }): ReactElement {
  const isLightbox = spec.elements[spec.root]?.type === 'Lightbox'
  return (
    <LumiUiTextProvider translate={translate} locale={i18n.getLocale()}>
      <LumiSpecPage context={context} catalog={adminCatalog} registry={adminRegistry} spec={isLightbox ? mediaPreview(spec) : spec} agent={false} />
      {isLightbox && <LumiToasterViewport toaster={toaster} />}
    </LumiUiTextProvider>
  )
}
