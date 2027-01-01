import { expect, test } from '@playwright/test'

// The base script and JSON files only: menus, messages, pages and a plain
// JavaScript extension module, served without any bundler.
test('boots a complete Admin from the prebuilt base and JSON', { tag: '@smoke' }, async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()

  // Menu labels come from locales/zh-CN.json through labelKey.
  await expect(page.getByRole('link', { name: '首页' }).first()).toBeVisible()
  await expect(page.getByText('Served without a build')).toBeVisible()

  // A component registered by ext/order-summary.js reads orders with useList.
  await page.getByRole('link', { name: '订单' }).first().click()
  await expect(page.getByText('Latest orders')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'ORD-00001' })).toBeVisible()
  expect(await page.evaluate(() => Object.keys((window as unknown as { LumiAdmin: { runtime: object } }).LumiAdmin.runtime))).toEqual(['React', 'jsx', 'lumi', 'ui', 'admin', 'jsonRender', 'z'])

  // pages/report.js: a page written as a plain JavaScript module, given the runtime.
  await page.getByRole('link', { name: '报表' }).first().click()
  await expect(page.getByText('Order report')).toBeVisible()
  await expect(page.getByText(/^\d+ orders in total$/)).toBeVisible()
  await page.goto('/report?period=2026-10')
  await expect(page.getByText('Period 2026-10')).toBeVisible()
  expect(errors).toEqual([])
})

test('previews entity thumbnails and avatars in a JSON ListPage alongside extensions', async ({ page }) => {
  const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="14" fill="blue"/></svg>')}`
  await page.route('**/pages/home.json', route => route.fulfill({
    json: {
      root: 'list',
      elements: {
        list: {
          type: 'ListPage',
          props: {
            title: 'Directory',
            resource: 'orders',
            columns: [
              { field: 'club', kind: 'entity', imageField: 'logo', imagePreview: true, imageFit: 'contain' },
              { field: 'player', kind: 'entity', imageField: 'portrait', imagePreview: true, avatar: true },
            ],
          },
        },
      },
    },
  }))
  await page.route('**/orders?*', route => route.fulfill({
    json: { data: [{ id: 1, club: 'North Club', logo: image, player: 'Alex', portrait: image }], total: 1 },
  }))
  await page.goto('/')
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  const buttons = page.locator('[data-slot="table-entity-preview"]')
  const viewer = page.locator('[data-slot="lightbox"]')
  for (const [index, key] of ['click', 'Enter', 'Space'].entries()) {
    const trigger = buttons.nth(index === 0 ? 0 : 1)
    await expect(trigger).toBeEnabled()
    if (key === 'click')
      await trigger.locator('img').click()
    else
      await trigger.press(key)
    await expect(viewer.locator('[data-slot="lightbox-caption"]')).toHaveText(index === 0 ? 'North Club' : 'Alex')
    const preview = viewer.locator('[data-slot="lightbox-image"]')
    await expect(preview).toHaveAttribute('src', image)
    await expect.poll(async () => (await preview.boundingBox())?.width ?? 0).toBeGreaterThan(200)
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(trigger).toBeFocused()
  }
})

// The same JSON with `auth.mode: "cookie"`: the server keeps the session
// in a cookie, the page stores no token, and writes echo the CSRF cookie.
test('signs in with a cookie session from config.json alone', { tag: '@smoke' }, async ({ page }) => {
  await page.route('**/config.json', async (route) => {
    const response = await route.fetch()
    const config = await response.json() as { auth: Record<string, unknown> }
    config.auth = { mode: 'cookie', csrf: { cookie: 'XSRF-TOKEN', header: 'X-XSRF-TOKEN' } }
    await route.fulfill({ response, json: config })
  })
  const signed: Array<{ authorization?: string, cookie: boolean }> = []
  page.on('request', (request) => {
    if (request.url().startsWith('http://127.0.0.1:3002/orders'))
      void request.allHeaders().then(headers => signed.push({ authorization: headers.authorization, cookie: Boolean(headers.cookie?.includes('lumi_session=')) }))
  })
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  await expect(page.getByRole('link', { name: '首页' }).first()).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('lumi_base_token'))).toBeNull()

  await page.getByRole('link', { name: '订单' }).first().click()
  await expect(page.getByRole('cell', { name: 'ORD-00001' })).toBeVisible()
  await expect.poll(() => signed.length).toBeGreaterThan(0)
  expect(signed.every(item => item.cookie && !item.authorization)).toBe(true)

  // A reload restores the session through `me`, with nothing stored in the page.
  await page.reload()
  await expect(page.getByRole('cell', { name: 'ORD-00001' })).toBeVisible()
})

test('single navigation keeps nested pages accessible when collapsed and on mobile', { tag: '@smoke' }, async ({ page }) => {
  await page.route('**/manifest.json', async (route) => {
    const response = await route.fetch()
    const manifest = await response.json()
    manifest.app.layout = 'single'
    manifest.app.subtitle = 'Operations'
    manifest.menu = [
      { type: 'page', name: 'home', path: '/', label: 'Home', icon: 'home' },
      { type: 'page', name: 'orders', path: '/orders', label: 'Orders', icon: 'list' },
      {
        type: 'directory',
        name: 'sales',
        label: 'Sales',
        group: { name: 'reports', label: 'Reports' },
        children: [{ type: 'page', name: 'report', path: '/report', label: 'Report', icon: 'chart-bar' }],
      },
    ]
    await route.fulfill({ response, json: manifest })
  })
  await page.goto('/')
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  const sidebar = page.locator('.lumi-shell-single-sidebar')
  const toggle = page.getByTestId('admin-sidebar-toggle')
  const folder = sidebar.getByTestId('nav-sales')
  await expect(sidebar).toHaveCSS('width', '240px')
  await expect(sidebar.getByText('Operations')).toBeVisible()
  await expect(sidebar.getByTestId('nav-home')).toHaveCSS('height', '42px')
  await toggle.click()
  await expect(sidebar).toHaveCSS('width', '64px')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(sidebar.getByRole('link', { name: 'Home' })).toBeVisible()
  const rows = await sidebar.locator('.lumi-shell-nav-link').evaluateAll(links => links.map((link) => {
    const row = link.getBoundingClientRect()
    const icon = link.querySelector('svg')!.getBoundingClientRect()
    return {
      top: row.top,
      x: icon.left + icon.width / 2 - row.left,
      y: icon.top + icon.height / 2 - row.top,
    }
  }))
  expect(rows).toHaveLength(3)
  rows.forEach((row, index) => {
    expect(row).toEqual({ top: rows[0]!.top + 52 * index, x: 21, y: 21 })
  })
  await folder.click()
  await page.getByRole('dialog').getByRole('link', { name: 'Report' }).click()
  await expect(page.getByText('Order report')).toBeVisible()
  await expect(folder).toHaveAttribute('data-active', '')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await folder.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(toggle).toBeHidden()
  await page.getByTestId('admin-mobile-navigation-trigger').click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Report' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1200, height: 800 })
  await toggle.click()
  await expect(sidebar).toHaveCSS('width', '240px')
})
