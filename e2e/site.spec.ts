import process from 'node:process'
import { expect, test } from '@playwright/test'
import { normalizeBase, withBase } from '../apps/site/paths.mjs'
import content from '../apps/site/src/demo/locales/zh-CN.json' with { type: 'json' }
import { reactContent } from '../apps/site/src/docs/reference/react-content'
import { COPY } from '../apps/site/src/i18n'
import { zhCN } from '../packages/lumi/src/core/providers/messages'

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

  test('the bookshelf opens a collection, filters titles and returns to the shelf', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(sitePath('/components/integration/bookshelf/'))
    const demo = page.locator('[data-component-preview="LumiBookshelf"]')
    const book = content.books[0]!
    const second = book.articles[1]!
    await demo.getByRole('button', { name: book.title }).click()
    await expect(demo.getByRole('article')).toContainText(book.articles[0]!.body)
    await demo.getByRole('button', { name: zhCN['lumi.list.nextItem'] }).click()
    await expect(demo.getByRole('article')).toContainText(second.body)
    const filter = demo.getByRole('searchbox')
    await filter.fill(second.title)
    await expect(demo.getByRole('button', { name: new RegExp(book.articles[0]!.title) })).toHaveCount(0)
    await expect(demo.getByRole('article')).toContainText(second.body)
    await filter.fill('missing')
    await expect(demo.getByRole('status')).toBeVisible()
    await filter.clear()
    await demo.getByRole('button', { name: content.back }).click()
    await demo.getByRole('button', { name: content.books[1]!.title }).click()
    await expect(demo.getByRole('article')).toContainText(content.books[1]!.articles[0]!.body)
  })

  test('the narrow reader switches between the list and the selected article', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(sitePath('/components/integration/content-list/'))
    const demo = page.locator('[data-component-preview="LumiContentList"]')
    const article = content.books[0]!.articles[1]!
    const item = demo.getByRole('button', { name: new RegExp(article.title) })
    await item.click()
    await expect(item).toBeHidden()
    await expect(demo.getByRole('article')).toContainText(article.body)
    await demo.getByRole('button', { name: zhCN['lumi.list.backToList'] }).click()
    await expect(item).toBeVisible()
    await expect(item).toHaveAttribute('aria-current', 'true')
  })

  test('the search bar submits suggestions and manual queries, scopes and clears results', async ({ page }) => {
    await page.goto(sitePath('/components/integration/search-bar/'))
    const demo = page.locator('[data-component-preview="LumiSearchBar"]')
    const input = demo.getByRole('textbox', { name: content.placeholder })
    const suggestion = demo.getByRole('button', { name: content.landing.suggestions[0]!, exact: true })
    await suggestion.click()
    await expect(input).toHaveValue(content.landing.suggestions[0]!)
    await expect(demo.getByRole('article')).toHaveCount(2)
    await demo.getByRole('combobox', { name: content.scope }).click()
    await page.getByRole('option', { name: content.books[1]!.title }).click()
    await expect(demo.getByRole('article')).toHaveCount(1)
    await expect(demo.getByRole('article')).toContainText(content.books[1]!.title)
    await input.fill('missing')
    await expect(demo.getByRole('article')).toHaveCount(1)
    await input.press('Enter')
    await expect(demo.locator('[data-surface="dashed"]')).toContainText(content.empty.title)
    await input.press('Escape')
    await expect(input).toHaveValue('')
    await expect(suggestion).toBeVisible()
    await input.fill(`  ${content.landing.suggestions[0]}  `)
    await input.press('Enter')
    await expect(demo.getByRole('article')).toHaveCount(1)
  })

  test('search results expand highlights, reset on submit and preserve page ranks', async ({ page }) => {
    await page.goto(sitePath('/components/integration/search-results/'))
    const demo = page.locator('[data-component-preview="LumiSearchResults"]')
    const article = content.books[0]!.articles[0]!
    const first = demo.getByRole('article').first()
    await expect(demo.getByText('1–2')).toBeVisible()
    await expect(first.locator('mark')).toHaveText(content.landing.suggestions[0]!)
    await expect(first).not.toContainText(article.body)
    await first.getByRole('button', { name: article.title }).click()
    await expect(first).toContainText(article.body)
    await expect(first).toContainText(article.summary)
    await expect(first.locator('mark')).toHaveCount(0)
    await demo.getByRole('textbox', { name: content.placeholder }).press('Enter')
    await expect(first.locator('mark')).toBeVisible()
    await demo.getByRole('navigation').getByText('2', { exact: true }).click()
    await expect(demo.getByText('3–4')).toBeVisible()
    await expect(first).toContainText(content.books[0]!.articles[1]!.title)
    await expect(first.getByRole('img').locator('[data-active]')).toHaveCount(4)
  })

  test('the table preview switches each appearance option independently', async ({ page }) => {
    await page.goto(sitePath('/components/ui/table/'))
    const preview = page.locator('[data-component-preview="Table"]')
    const switches = preview.getByRole('switch')
    await expect(switches).toHaveCount(4)
    const hover = preview.getByRole('switch', { name: COPY.zh.tablePreview['demo.table.hoverHighlight'] })
    await expect(hover).not.toBeChecked()
    const rows = preview.locator('tbody tr')
    await expect(preview.locator('tfoot td[data-field="stock"]')).toHaveText('1,150')
    await expect(preview.locator('tfoot td[data-field="change"]')).toHaveText('2.42%')
    await expect(rows.first().locator('td[data-field="stock"]')).toHaveCSS('font-weight', '600')
    const heading = preview.locator('th').first()
    const cell = rows.nth(1).locator('td').first()
    // Documentation prose has its own default heading weight.
    const normal = await heading.evaluate(element => getComputedStyle(element).fontWeight)
    const plain = await rows.first().evaluate(element => getComputedStyle(element).backgroundColor)
    expect(Number(normal)).toBeLessThan(600)
    let previous = 0
    for (const mask of [0, 1, 3, 2, 6, 7, 5, 4]) {
      if (mask !== previous)
        await switches.nth(Math.log2(mask ^ previous)).click()
      previous = mask
      await expect(heading).toHaveCSS('font-weight', mask & 4 ? '600' : normal)
      await expect(cell).toHaveCSS('font-weight', '400')
      for (const element of [heading, cell])
        await expect(element).toHaveCSS('box-shadow', mask & 2 ? /inset/ : 'none')
      if (mask & 1) {
        await expect(rows.nth(1)).toHaveAttribute('data-stripe', 'true')
        await expect.poll(() => rows.evaluateAll(items => getComputedStyle(items[0]!).backgroundColor !== getComputedStyle(items[1]!).backgroundColor)).toBe(true)
      }
      else {
        await expect(rows.nth(1)).toHaveCSS('background-color', plain)
      }
    }
    await hover.click()
    await expect(preview.locator('table')).toHaveAttribute('data-hover-highlight')
    await expect(heading).toHaveCSS('font-weight', '600')
    await hover.click()
    await expect(preview.locator('table')).not.toHaveAttribute('data-hover-highlight')
  })

  test('high-contrast hover covers fixed and regular data cells but not totals in either theme', async ({ page }) => {
    await page.goto(sitePath('/components/ui/table/'))
    await page.getByTestId('table-demo-open').click()
    const demo = page.getByTestId('table-demo')
    const table = demo.locator('table')
    const toggle = demo.locator('#table-demo-hoverHighlight')
    const row = table.locator('tbody tr').nth(1)
    const cells = row.locator('td')
    const totals = table.locator('tfoot tr[data-summary] td')
    const totalStyles = () => totals.evaluateAll(items => items.map((item) => {
      const style = getComputedStyle(item)
      return [style.backgroundColor, style.color, item.textContent]
    }))
    await expect(row.locator('td[data-fixed]')).toHaveCount(2)
    await expect(row.locator('td:not([data-fixed])')).toHaveCount(6)
    await expect(table.locator('tfoot tr[data-summary]')).toHaveCount(2)
    await demo.locator('#table-demo-striped').click()
    // Normalize the light theme's brand token to computed RGB without changing the page.
    const brand = await table.evaluate((element) => {
      const context = new OffscreenCanvas(1, 1).getContext('2d')!
      context.fillStyle = getComputedStyle(element).getPropertyValue('--brand').trim()
      context.fillRect(0, 0, 1, 1)
      return `rgb(${context.getImageData(0, 0, 1, 1).data.slice(0, 3).join(', ')})`
    })
    for (const dark of [false, true]) {
      if (dark)
        await demo.locator('#table-demo-dark').click()
      await expect(toggle).not.toBeChecked()
      await expect(table).not.toHaveAttribute('data-hover-highlight')
      const before = await totalStyles()
      const background = dark ? 'rgb(255, 255, 255)' : brand
      const foreground = dark ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)'
      await toggle.click()
      await expect(table).toHaveAttribute('data-hover-highlight')
      await row.locator('td[data-field="username"]').hover()
      await expect.poll(() => cells.evaluateAll(items => items.map(item => [
        getComputedStyle(item).backgroundColor,
        getComputedStyle(item.firstElementChild ?? item).color,
      ]))).toEqual(Array.from({ length: 8 }).fill([background, foreground]))
      await expect.poll(totalStyles).toEqual(before)
      for (const summary of ['page', 'grand']) {
        await table.locator(`tr[data-summary="${summary}"] td[data-field="balance"]`).hover()
        await expect.poll(totalStyles).toEqual(before)
      }
      await toggle.click()
      await expect(table).not.toHaveAttribute('data-hover-highlight')
      await row.locator('td[data-field="balance"]').hover()
      await expect.poll(() => cells.evaluateAll((items, color) => items.every(item => getComputedStyle(item).backgroundColor !== color), background)).toBe(true)
    }
  })

  test('the interactive table separates page summaries from backend totals and formats raw numbers', async ({ page }) => {
    await page.goto(sitePath('/components/ui/table/'))
    await page.getByTestId('table-demo-open').click()
    const demo = page.getByTestId('table-demo')
    const text = COPY.zh.tableDemo
    const rows = demo.locator('tbody tr')
    await expect(rows).toHaveCount(20)
    // Admin CSS may precede UI in a split site build. A reset must not erase the switch track.
    const track = demo.locator('#table-demo-showSummary')
    await expect(track).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(track).toHaveCSS('border-top-width', '1px')
    const pageOrders = demo.locator('tr[data-summary="page"] td[data-field="orders"]')
    const grandOrders = demo.locator('tr[data-summary="grand"] td[data-field="orders"]')
    await expect(pageOrders).toHaveText('1,115')
    await expect(grandOrders).toHaveText('3,405')
    const grand = demo.locator('tr[data-summary="grand"]')
    await expect(grand.locator('td[data-field="recharge"]')).toHaveText('$1,182,637.13')
    await expect(grand.locator('td[data-field="consumption"]')).toHaveText('$243,193.13')
    await expect(grand.locator('td[data-field="balance"]')).toHaveText('$939,444.00')
    await demo.getByRole('navigation').getByText('2', { exact: true }).click()
    await expect(pageOrders).toHaveText('1,135')
    await expect(grandOrders).toHaveText('3,405')
    await demo.getByRole('combobox', { name: text.operation }).click()
    await page.getByRole('option', { name: text.min, exact: true }).click()
    await expect(pageOrders).toHaveText('0')
    await expect(grandOrders).toHaveText('3,405')
    await demo.locator('#table-demo-summaryBold').click()
    await expect(pageOrders).toHaveCSS('font-weight', '600')
    await expect(grandOrders).toHaveCSS('font-weight', '600')
    await demo.locator('#table-demo-showGrandSummary').click()
    await expect(grandOrders).toHaveCount(0)
    await expect(pageOrders).toHaveText('0')
    await demo.locator('#table-demo-showGrandSummary').click()
    await demo.locator('#table-demo-showSummary').click()
    await expect(pageOrders).toHaveCount(0)
    await expect(grandOrders).toHaveText('3,405')
    await demo.locator('#table-demo-thousands').click()
    await expect(grandOrders).toHaveText('3405')
    await demo.locator('#table-demo-columnBold').click()
    const balance = rows.first().locator('td[data-field="balance"]')
    await expect(balance).toHaveCSS('font-weight', '600')
    await demo.getByRole('spinbutton', { name: text.precision }).fill('3')
    await demo.getByRole('textbox', { name: text.prefix }).fill('USD ')
    await demo.getByRole('textbox', { name: text.suffix }).fill('!')
    await expect(balance).toHaveText('USD 16919.875!')
    const percent = rows.first().locator('td[data-field="percent"]')
    await expect(rows.first().locator('td[data-field="rawPercent"]')).toHaveText('0.125')
    await expect(demo.getByTestId('table-demo-percent-hint')).toHaveText(text.ratioHint)
    await expect(percent).toHaveText('12.500%')
    await demo.getByRole('combobox', { name: text.percent }).click()
    await page.getByRole('option', { name: text.literal, exact: true }).click()
    await expect(percent).toHaveText('0.125%')
    await expect(demo.getByTestId('table-demo-percent-hint')).toHaveText(text.literalHint)
    await expect(rows.first().locator('td[data-field="rawPercent"]')).toHaveText('0.125')
  })

  test('table page sizes reset the page and omitted summaries retain server totals', async ({ page }) => {
    await page.goto(sitePath('/components/ui/table/'))
    await page.getByTestId('table-demo-open').click()
    const demo = page.getByTestId('table-demo')
    const size = demo.getByRole('combobox', { name: zhCN['lumi.pagination.pageSizeName'] })
    const next = demo.getByRole('navigation').getByText('2', { exact: true })
    const rows = demo.locator('tbody tr')
    const totals = demo.locator('tfoot td[data-field="orders"]')
    await expect(totals.first()).toHaveCSS('font-weight', '400')
    await next.click()
    await size.click()
    await page.getByRole('option', { name: '30', exact: true }).click()
    await expect(rows).toHaveCount(30)
    await expect(totals).toHaveText(['1,680', '3,405'])
    await next.click()
    await expect(totals).toHaveText(['1,725', '3,405'])
    await size.click()
    await page.getByRole('option', { name: zhCN['lumi.pagination.custom'] }).click()
    const custom = page.getByRole('textbox', { name: zhCN['lumi.pagination.customSize'] })
    await custom.fill('35')
    await custom.press('Enter')
    await expect(rows).toHaveCount(35)
    await expect(totals).toHaveText(['1,976', '3,405'])
    await next.click()
    await expect(rows).toHaveCount(25)
    await expect(totals).toHaveText(['1,429', '3,405'])
    const text = COPY.zh.tableDemo
    const operation = demo.getByRole('combobox', { name: text.operation })
    await operation.click()
    await page.getByRole('option', { name: text.none, exact: true }).click()
    await expect(totals).toHaveText(['', ''])
    await operation.click()
    await page.getByRole('option', { name: text.omit, exact: true }).click()
    await expect(totals).toHaveText(['', '3,405'])
  })

  test('the table drawer keeps both edges and summaries in view while scrolling', async ({ page }) => {
    await page.goto(sitePath('/components/ui/table/'))
    await page.getByTestId('table-demo-open').click()
    const demo = page.getByTestId('table-demo')
    const viewport = page.getByTestId('table-demo-scroll')
    await expect(viewport.locator('tfoot tr')).toHaveCount(2)
    await demo.locator('#table-demo-striped').click()
    await demo.locator('#table-demo-columnDividers').click()
    await expect(viewport.locator('table[data-striped][data-column-dividers]')).toBeVisible()
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark')
        await demo.locator('#table-demo-dark').click()
      await expect(page.locator(`[data-theme="${theme}"] > [data-testid="table-demo"]`)).toBeVisible()
      await viewport.scrollIntoViewIfNeeded()
      await viewport.evaluate(async (element, theme) => {
        const table = element.querySelector('table')!
        const header = table.tHead!.rows[0]!
        const body = Array.from(table.tBodies[0]!.rows)
        const subtotal = table.querySelector<HTMLTableRowElement>('tr[data-summary="page"]')!
        const grand = table.querySelector<HTMLTableRowElement>('tr[data-summary="grand"]')!
        const maxX = element.scrollWidth - element.clientWidth
        const maxY = element.scrollHeight - element.clientHeight
        if (maxX <= 0 || maxY <= 0)
          throw new Error(`Expected overflow in both axes, got ${maxX} × ${maxY}`)

        const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
        const offset = /^(?:left|right|top|bottom|inset.*|translate|transform|--lumi-fixed-.*)$/
        // Step once per frame, then read synchronously before scroll handlers can correct a bad frame.
        for (const fraction of [0, 0.05, 0.25, 0.5, 0.75, 0.95, 1, 0.85, 0.4, 0.1, 0]) {
          await new Promise<number>(resolve => requestAnimationFrame(resolve))
          // Ask the browser to clamp at the true end; scroll/client sizes are rounded independently.
          element.scrollTo({
            left: fraction === 1 ? element.scrollWidth : fraction * maxX,
            top: fraction === 1 ? element.scrollHeight : fraction * maxY,
            behavior: 'instant',
          })
          const where = `${theme} at ${fraction} (${element.scrollLeft}, ${element.scrollTop})`
          const near = (actual: number, expected: number, label: string, tolerance = 0.04): void => {
            if (Math.abs(actual - expected) > tolerance)
              throw new Error(`${where}: ${label} was ${actual}, expected ${expected}`)
          }
          // Only the far limit combines two independently rounded scroll dimensions.
          const endTolerance = fraction === 1 ? 1 : 0.51
          near(element.scrollLeft, fraction * maxX, 'scrollLeft', endTolerance)
          near(element.scrollTop, fraction * maxY, 'scrollTop', endTolerance)
          const frame = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          const left = frame.left + element.clientLeft
          const top = frame.top + element.clientTop
          const right = frame.right - Number.parseFloat(style.borderRightWidth)
          const bottom = frame.bottom - Number.parseFloat(style.borderBottomWidth)
          // At maximum scroll a fractional sliver of the table can end before the viewport.
          const bounds = table.getBoundingClientRect()
          const endX = Math.min(right, bounds.right)
          const endY = Math.min(bottom, bounds.bottom)
          near(endX, right, 'table right', endTolerance)
          near(endY, bottom, 'table bottom', endTolerance)
          const middle = (header.cells[0]!.getBoundingClientRect().bottom + subtotal.getBoundingClientRect().top) / 2
          const record = body.find(row => row.getBoundingClientRect().bottom >= middle)!
          const columns = Array.from(record.cells, cell => cell.getBoundingClientRect())
          for (const [label, row] of Object.entries({ header, record, subtotal, grand })) {
            for (const cell of row.cells) {
              const rect = cell.getBoundingClientRect()
              const column = columns[cell.cellIndex]!
              const name = `${label}.${cell.dataset.field}`
              near(rect.left, column.left, `${name} left`)
              near(rect.width, column.width, `${name} width`)
              if (row === header)
                near(rect.top, top, `${name} top`)
              if (row === subtotal)
                near(rect.bottom, grand.cells[cell.cellIndex]!.getBoundingClientRect().top, `${name} seam`)
              if (row === grand)
                near(rect.bottom, endY, `${name} bottom`)
              const start = cell.dataset.field === 'id'
              if (!start && cell.dataset.field !== 'balance')
                continue
              near(start ? rect.left : rect.right, start ? left : endX, `${name} pin`)
              // A transparent pin can win hit testing and still let the scrolling text bleed through.
              const surface = getComputedStyle(cell)
              paint.clearRect(0, 0, 1, 1)
              paint.fillStyle = surface.backgroundColor
              paint.fillRect(0, 0, 1, 1)
              if (paint.getImageData(0, 0, 1, 1).data[3] !== 255 || surface.opacity !== '1')
                throw new Error(`${where}: translucent ${name} (${surface.backgroundColor})`)
              // Ignore overlay scrollbars, but not moving cells above either outer edge.
              const y = rect.top + rect.height / 2
              const edge = row === header ? top + 1 : row === grand ? endY - 1 : y
              for (const [x, sampleY] of [[start ? left + 1 : endX - 1, y], [rect.left + rect.width / 2, edge]] as const) {
                const hit = document.elementsFromPoint(x, sampleY).find(node => node.matches('td, th'))
                if (hit !== cell)
                  throw new Error(`${where}: ${name} covered by ${hit?.getAttribute('data-field') ?? 'no cell'} at ${x}, ${sampleY}`)
              }
            }
          }
          if (fraction === 1)
            near(body.at(-1)!.getBoundingClientRect().bottom, subtotal.getBoundingClientRect().top, 'last row bottom', endTolerance)
          for (const animation of table.getAnimations({ subtree: true })) {
            if (animation.effect instanceof KeyframeEffect && animation.effect.getKeyframes().some(keyframe => Object.keys(keyframe).some(key => offset.test(key))))
              throw new Error(`${where}: animated table position`)
          }
        }
      }, theme)
    }
    await demo.locator('#table-demo-summaryFixed').click()
    await expect(viewport.locator('tr[data-summary="grand"]')).not.toBeInViewport()
  })

  test('the component overview links every component by purpose', async ({ page }) => {
    await page.goto(sitePath('/components/'))
    await expect(page.getByRole('heading', { name: '数据录入' })).toBeVisible()
    for (const { slug, label } of reactContent) {
      for (const area of ['.prose', '.docs__sidebar'])
        await expect(page.locator(`${area} a[href="${sitePath(`/${slug}/`)}"]`)).toHaveText(label)
    }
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

  test('the playground recomputes page totals without changing the grand total', async ({ page }) => {
    await page.goto(sitePath('/playground/'))
    await page.getByRole('button', { name: COPY.zh.tablePlayground['demo.orders.title'] }).click()
    const stage = page.locator('.pg__stage')
    const totals = stage.locator('tfoot td[data-field="total"]')
    await expect(stage.locator('tbody tr')).toHaveCount(5)
    await expect(totals).toHaveText([/970\.00/, /5,720\.00/])
    await stage.getByRole('navigation').getByText('2', { exact: true }).click()
    await expect(totals.first()).not.toHaveText(/970\.00/)
    await stage.getByRole('combobox', { name: zhCN['lumi.pagination.pageSizeName'] }).click()
    await page.getByRole('option', { name: '30', exact: true }).click()
    await expect(stage.locator('tbody tr')).toHaveCount(24)
    await expect(totals).toHaveText([/5,720\.00/, /5,720\.00/])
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
    for (const path of ['/', '/guide/getting-started/', '/components/ui/table/', '/playground/', ...reactContent.map(item => `/${item.slug}/`)]) {
      await page.goto(sitePath(path))
      if (path.startsWith('/components/integration/')) {
        const demo = page.locator('[data-component-preview]')
        await expect(demo.getByRole('button').first()).toBeVisible()
        await expect(demo.locator('a[href*="#schema="]')).toHaveCount(0)
        expect(await demo.evaluate(node => node.scrollWidth - node.clientWidth), path).toBeLessThanOrEqual(1)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390)
    }
  })
})
