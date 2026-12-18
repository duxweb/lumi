import process from 'node:process'
import { expect, test } from '@playwright/test'
import { normalizeBase, withBase } from '../apps/site/paths.mjs'

const siteBase = normalizeBase(process.env.LUMI_SITE_BASE ?? '/lumi/')
const sitePath = (path: string): string => withBase(path, siteBase)

test.describe('official site', () => {
  test('the header reaches every section', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(sitePath('/'))
    const nav = page.locator('.nav__links')
    for (const href of ['/guide/', '/components/', '/api/', '/ai/', '/playground/', '/demo/'])
      await expect(nav.locator(`a[href="${sitePath(href)}"]`)).toBeVisible()
  })

  test('a component page shows a live preview over its Markdown reference', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(sitePath('/components/ui/button/'))
    await expect(page.locator('[data-component-preview="Button"]').getByRole('button', { name: 'Continue' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '示例' })).toBeVisible()
    await expect(page.locator('.prose table code').filter({ hasText: '"sm" | "md" | "lg"' }).first()).toBeVisible()
    await expect(page.locator(`a[href^="${sitePath('/playground/')}#schema="]`)).toBeVisible()
  })

  test('the component overview links every component by purpose', async ({ page }) => {
    await page.goto(sitePath('/components/'))
    await expect(page.getByRole('heading', { name: '数据录入' })).toBeVisible()
    await page.locator(`.prose a[href="${sitePath('/components/ui/cascader/')}"]`).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cascader' })).toBeVisible()
  })

  test('the playground validates, renders and opens shared pages', async ({ page }) => {
    await page.goto(sitePath('/playground/'))
    await expect(page.getByText('校验通过')).toBeVisible()
    await expect(page.locator('.pg__stage').getByText('订单概览')).toBeVisible()

    const broken = { root: 'x', elements: { x: { type: 'Missing', props: {}, children: [] } } }
    await page.goto(`${sitePath('/playground/')}#schema=${encodeURIComponent(JSON.stringify(broken))}`)
    await expect(page.getByText(/个问题/u)).toBeVisible()
    await expect(page.locator('.pg__issues code').first()).toHaveText('/elements/x/type')

    const shared = { root: 'a', elements: { a: { type: 'Alert', props: { message: 'Shared page' }, children: [] } } }
    await page.goto(`${sitePath('/playground/')}#schema=${encodeURIComponent(JSON.stringify(shared))}`)
    await expect(page.locator('.pg__stage').getByText('Shared page')).toBeVisible()
  })

  test('the playground reads in-browser data through Query', async ({ page }) => {
    await page.goto(sitePath('/playground/'))
    await page.getByRole('navigation', { name: '选择示例' }).getByRole('button', { name: '读取远程数据' }).click()
    await expect(page.locator('.pg__stage').getByText('ORD-2018')).toBeVisible()
  })

  test('the playground opens a component\'s demo from the first column', async ({ page }) => {
    await page.goto(sitePath('/playground/'))
    const list = page.getByRole('navigation', { name: '选择示例' })
    await list.getByLabel('搜索示例和组件').fill('timeline')
    await expect(list.getByRole('button')).toHaveCount(1)
    await list.getByRole('button', { name: 'Timeline', exact: true }).click()
    await expect(page.getByText('校验通过')).toBeVisible()
    await expect(page.locator('.pg__stage [data-slot="timeline"], .pg__stage ol, .pg__stage ul').first()).toBeVisible()
    // The header spans the window with the page.
    const header = await page.locator('header.nav').boundingBox()
    expect(header!.width).toBeGreaterThan(page.viewportSize()!.width - 2)
  })

  test('the demo is the full admin, signed in, with its data in the browser', { tag: '@smoke' }, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(sitePath('/demo/'))
    await expect(page.getByRole('navigation').first()).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a demo deep link opens its page and the showcase photos load under /demo/', async ({ page }) => {
    await page.goto(sitePath('/demo/ui/overlays-media'))
    await expect(page).toHaveURL(/\/demo\/ui\/overlays-media$/u)
    const photo = page.locator(`img[src="${sitePath('/demo/media/lake.svg')}"]`).first()
    await photo.scrollIntoViewIfNeeded()
    await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  })

  test('sorting and paging keep the demo basename once, including after reload', async ({ page }) => {
    const path = sitePath('/demo/products')
    expect((await page.goto(path))?.status()).toBe(200)
    const table = page.getByRole('table')
    const columns = page.getByTestId('admin-columns-menu')
    const search = page.getByRole('textbox', { name: 'Search products' })
    const searchStyle = await search.evaluate((input) => {
      const style = getComputedStyle(input)
      return { height: style.height, radius: style.borderRadius, border: style.borderColor }
    })
    await expect(columns).toHaveCSS('height', searchStyle.height)
    await expect(columns).toHaveCSS('border-radius', searchStyle.radius)
    await expect(columns).toHaveCSS('border-color', searchStyle.border)
    await expect(columns.locator('svg')).toHaveAttribute('data-lumi-icon-name', 'LayoutThreeColumnIcon')
    const sort = table.getByRole('button', { name: 'Sort ID ascending' })
    await sort.hover()
    const checkbox = table.locator('thead [role="checkbox"]')
    const box = (await checkbox.boundingBox())!
    const button = (await sort.boundingBox())!
    const arrow = (await sort.locator('svg').boundingBox())!
    expect(button.x - box.x - box.width).toBeGreaterThanOrEqual(6)
    expect(arrow.x + arrow.width).toBeLessThanOrEqual(button.x + button.width)
    await sort.click()
    await expect(page).toHaveURL(`${path}?sort=id%3Aasc`)
    await table.getByRole('button', { name: 'Sort ID descending' }).click()
    await expect(table).toContainText('Lumi Product 32')
    await page.getByLabel('Results pagination').getByRole('link', { name: /next/i }).click()
    await expect(page).toHaveURL(`${path}?page=2&sort=id%3Adesc`)
    expect((await page.reload())?.status()).toBe(200)
    await expect(table).toContainText('Lumi Product 22')
    await expect(table.locator('th[data-field="id"]')).toHaveAttribute('aria-sort', 'descending')
    await page.getByRole('textbox', { name: 'Search products' }).fill('Product 1')
    await expect(page).toHaveURL(`${path}?sort=id%3Adesc`)
    await expect(table).toContainText('Lumi Product 19')
  })

  test('the account menu remembers page width and module labels independently', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 })
    await page.goto(sitePath('/demo/products'))
    const content = page.locator('main .lumi-admin-page').first()
    const account = page.getByTestId('admin-account')
    const labels = page.getByRole('switch', { name: 'Show module names' })
    const rail = page.getByTestId('module-data')
    await expect(content).toHaveCSS('max-width', 'none')
    await expect(rail).toHaveText('')
    await account.click()
    const fullWidth = page.getByRole('button', { name: 'Full width', exact: true })
    await expect(fullWidth).toHaveText('')
    await expect(fullWidth).toHaveAttribute('title', 'Full width')
    await page.getByRole('button', { name: 'Max width', exact: true }).click()
    await expect(content).toHaveCSS('max-width', '1280px')
    await labels.click()
    await expect(rail).toHaveText('Data')
    await expect.poll(() => page.locator('.lumi-shell-module span').evaluateAll(names => names.every(name => name.clientWidth >= name.scrollWidth))).toBe(true)
    await page.reload()
    await expect(content).toHaveCSS('max-width', '1280px')
    await expect(rail).toHaveText('Data')
    await account.click()
    await expect(labels).toBeChecked()
    await fullWidth.click()
    await expect(content).toHaveCSS('max-width', 'none')
    await expect(labels).toBeChecked()
    await labels.click()
    await expect(rail).toHaveText('')
  })

  test('the active navigation follows the personal brand and resets to the site color', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route('**/demo/config.json', async (route) => {
      const response = await route.fetch()
      const config = await response.json()
      config.panels.brand = '#315789'
      await route.fulfill({ response, json: config })
    })
    await page.goto(sitePath('/demo/products'))
    const active = page.locator('.lumi-shell-dual-context a[aria-current="page"]')
    const group = page.getByTestId('admin-menu-group-lists')
    await expect(active).toHaveCSS('font-size', '14px')
    await expect(group).toHaveCSS('font-size', '14px')
    await expect(group.locator('svg')).toHaveCSS('opacity', '1')
    await group.click()
    await expect(active).toBeHidden()
    await group.click()
    await expect(active).toBeVisible()
    const account = page.getByTestId('admin-account')
    const initial = await active.evaluate(node => getComputedStyle(node).backgroundColor)
    await account.click()
    const colors = page.getByRole('radiogroup', { name: 'Brand color' })
    const violet = colors.getByRole('radio', { name: 'Violet' })
    const original = colors.getByRole('radio', { name: 'Site default' })
    await expect(original).toBeChecked()
    await violet.click()
    await expect(active).not.toHaveCSS('background-color', initial)
    await page.reload()
    await account.click()
    await expect(violet).toBeChecked()
    await expect(page.locator('html')).toHaveCSS('--lumi-theme-brand', '#7652e8')
    await original.click()
    await expect(page.locator('html')).toHaveCSS('--lumi-theme-brand', '#315789')
    await expect(active).toHaveCSS('background-color', initial)
  })

  test('the gallery keeps its thumbnails and new-tab links under the site base', async ({ page }) => {
    await page.goto(sitePath('/demo/ui/overview'))
    const gallery = page.locator('.lumi-preview-card')
    await expect(gallery.first()).toBeVisible()
    const image = gallery.locator('img[src$="/media/lake.svg"]').first()
    await expect(image).toHaveAttribute('src', sitePath('/demo/media/lake.svg'))
    await expect(gallery.getByRole('link', { name: 'DatePicker', exact: true })).toHaveAttribute('href', sitePath('/demo/forms/elements#date-and-time'))
  })

  test('the header leaves the homepage even with the live demo mounted', async ({ page }) => {
    await page.goto(sitePath('/'))
    await expect(page.locator('.window__app').getByRole('navigation').first()).toBeVisible()
    await page.locator(`.nav__links a[href="${sitePath('/guide/')}"]`).click()
    await expect(page).toHaveURL(/\/guide\/$/u)
  })

  test('an unknown address shows the site 404 page', async ({ page }) => {
    await page.goto(sitePath('/no-such-page/'))
    await expect(page.getByRole('heading', { level: 1, name: '页面不存在' })).toBeVisible()
  })

  test('docs pages do not scroll sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const path of ['/', '/guide/getting-started/', '/components/ui/table/', '/playground/']) {
      await page.goto(sitePath(path))
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390)
    }
  })
})
