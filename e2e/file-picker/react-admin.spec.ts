import type { Locator, Page } from '@playwright/test'
import { Buffer } from 'node:buffer'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

async function chooseKind(page: Page, dialog: Locator, label: string): Promise<void> {
  await dialog.getByRole('combobox', { name: 'File type', exact: true }).click()
  await page.locator('[data-slot="select-content"]').getByRole('option', { name: label, exact: true }).click()
}

function treeitem(dialog: Locator, name: string): Locator {
  return dialog.locator('[data-slot="file-picker-navigation"] [role="treeitem"]').filter({ has: dialog.page().locator(`:scope > .lumi-tree__row .lumi-tree__label:text-is("${name}")`) })
}

/** Expands each ancestor by its chevron, then clicks the last folder's row. */
async function openFolder(dialog: Locator, ...path: string[]): Promise<void> {
  for (const [index, name] of path.entries()) {
    const item = treeitem(dialog, name)
    if (index === path.length - 1) {
      await item.locator(':scope > .lumi-tree__row').click()
      await expect(item).toHaveAttribute('aria-selected', 'true')
    }
    else if (await item.getAttribute('aria-expanded') === 'false') {
      await item.locator(':scope > .lumi-tree__row .lumi-tree__toggle').click()
      await expect(item).toHaveAttribute('aria-expanded', 'true')
    }
  }
}

async function metrics(control: Locator): Promise<{ x: number, y: number, width: number, height: number, right: number, fontSize: string }> {
  return control.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, fontSize: getComputedStyle(element).fontSize }
  })
}

test('library picker keeps folder/kind/query scoped and uploads into the click-time folder', async ({ page, request }, testInfo) => {
  expect((await request.post('http://127.0.0.1:3002/__reset')).ok()).toBe(true)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/login')
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible()
  await page.goto('/forms/upload')
  const attachments = page.getByTestId('attachments-picker')
  await attachments.getByTestId('file-picker-trigger').click()
  const dialog = page.getByRole('dialog')
  const options = dialog.getByRole('option')
  await expect(options).toHaveCount(3)
  await dialog.getByRole('button', { name: 'Clear selection', exact: true }).click()
  await dialog.locator('[role="option"][title="hero-banner.png"]').click()
  await openFolder(dialog, 'Products')
  await expect(options).toHaveCount(2)
  await dialog.locator('[role="option"][title="product-shot-02.jpg"]').click()
  await dialog.getByTestId('file-picker-search').fill('PRODUCT-SHOT-02')
  await expect(options).toHaveCount(1)
  await chooseKind(page, dialog, 'Documents')
  await expect(options).toHaveCount(0)
  await chooseKind(page, dialog, 'Images')
  await expect(options).toHaveCount(1)
  await dialog.screenshot({ path: testInfo.outputPath('file-picker-folders.png') })
  const accessibility = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
  expect(accessibility.violations).toEqual([])

  const choosing = page.waitForEvent('filechooser')
  await dialog.getByRole('button', { name: 'Upload new', exact: true }).click()
  const chooser = await choosing
  await openFolder(dialog, 'Library root')
  await openFolder(dialog, 'Documents')
  await chooseKind(page, dialog, 'Documents')
  await dialog.getByTestId('file-picker-search').fill('contract')
  await expect(options).toHaveCount(1)
  await expect(options.first()).toHaveAttribute('title', 'contract-template.pdf')
  await chooser.setFiles({ name: 'picker-upload.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 mock upload') })
  await expect(dialog.getByTestId('file-picker-count')).toHaveText('3 / 5 selected')
  await expect(dialog.getByTestId('file-picker-search')).toHaveValue('contract')
  await expect(options).toHaveCount(1)
  await dialog.getByTestId('file-picker-confirm').click()
  await expect(attachments.getByTestId('file-picker-value')).toHaveCount(3)
  await expect(attachments).toContainText('picker-upload.pdf')

  const cover = page.getByTestId('cover-picker')
  await cover.getByTestId('file-picker-trigger').click()
  await expect(options).toHaveCount(2)
  await dialog.locator('[role="option"][title="hero-banner.png"]').click()
  await openFolder(dialog, 'Brand', 'Campaigns', 'Spring launch', 'Key visuals')
  await expect(options).toHaveCount(2)
  await dialog.locator('[role="option"][title="spring-kv-wide.jpg"]').click()
  await expect(dialog.getByTestId('file-picker-count')).toHaveText('1 selected')
  await dialog.getByTestId('file-picker-cancel').click()
  await expect(dialog).toHaveCount(0)
  await expect(cover.getByTestId('file-picker-value')).toHaveCount(0)
  const summary = page.getByTestId('file-picker-result')
  await expect(summary).toContainText('Cover cancelled, value kept')

  await cover.getByTestId('file-picker-trigger').click()
  await openFolder(dialog, 'Brand', 'Campaigns', 'Spring launch', 'Key visuals')
  await dialog.locator('[role="option"][title="spring-kv-square.jpg"]').click()
  await dialog.getByTestId('file-picker-confirm').click()
  await expect(cover.getByTestId('file-picker-value')).toHaveCount(1)
  await expect(cover).toContainText('spring-kv-square.jpg')
  await expect(summary).toContainText('f-114')
  await expect(summary).toContainText('Cover confirmed: 1')

  await attachments.getByTestId('file-picker-trigger').click()
  await openFolder(dialog, 'Products')
  await expect(dialog.locator('[role="option"][title="picker-upload.pdf"]')).toBeVisible()
  await dialog.getByTestId('file-picker-cancel').click()
  await expect(attachments.getByTestId('file-picker-value')).toHaveCount(3)
  await expect(summary).toContainText('picker-upload.pdf')
  await expect(summary).toContainText('Attachments cancelled, value kept')
  await expect(page.locator('[data-testid^="headless"]')).toHaveCount(0)
  await expect(page.getByText(/headless/i)).toHaveCount(0)
  expect(pageErrors).toEqual([])
})

test('folder tree is keyboard operable without committing the dialog', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:3002/__reset')).ok()).toBe(true)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/login')
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible()
  await page.goto('/forms/upload')
  const attachments = page.getByTestId('attachments-picker')
  await attachments.getByTestId('file-picker-trigger').click()
  const dialog = page.getByRole('dialog')
  const options = dialog.locator('[data-slot="file-picker-grid"] [role="option"]')
  const brand = treeitem(dialog, 'Brand')
  await brand.locator(':scope > .lumi-tree__row').click()
  await expect(brand).toHaveAttribute('aria-selected', 'true')
  await expect(brand).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(brand).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('ArrowDown')
  const campaigns = treeitem(dialog, 'Campaigns')
  await expect(campaigns).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(campaigns).toHaveAttribute('aria-selected', 'true')
  await expect(dialog).toBeVisible()
  await expect(options).toHaveCount(1)
  await expect(options.first()).toHaveAttribute('title', 'newsletter-header.jpg')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(attachments.getByTestId('file-picker-value')).toHaveCount(2)
})

test('single and multiple pickers share an integrated toolbar without shrinking controls on narrow screens', async ({ page, request }, testInfo) => {
  expect((await request.post('http://127.0.0.1:3002/__reset')).ok()).toBe(true)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/login')
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible()
  await page.goto('/forms/upload')

  for (const mode of ['cover', 'attachments']) {
    const trigger = page.getByTestId(`${mode}-picker`).getByTestId('file-picker-trigger')
    await trigger.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('[data-slot="file-picker-grid"]')).toBeVisible()
    await expect(dialog.locator('[data-slot="dialog-header"]:not(.sr-only)')).toHaveCount(0)
    await expect(dialog.locator('[data-slot="dialog-header"].sr-only')).toHaveCount(1)
    const toolbar = dialog.locator('[data-slot="file-picker-toolbar"]')
    const controls = [
      toolbar.getByTestId('file-picker-upload'),
      toolbar.getByRole('combobox', { name: 'File type', exact: true }),
      toolbar.getByTestId('file-picker-search'),
      toolbar.getByTestId('file-picker-close'),
    ]
    const wide = await Promise.all(controls.map(metrics))
    expect(wide[0]!.right).toBeLessThanOrEqual(wide[1]!.x)
    expect(wide[1]!.right).toBeLessThanOrEqual(wide[2]!.x)
    expect(wide[2]!.right).toBeLessThanOrEqual(wide[3]!.x)
    for (const control of wide)
      expect(Math.abs(control.y + control.height / 2 - wide[0]!.y - wide[0]!.height / 2)).toBeLessThan(2)
    const searchBox = toolbar.locator('.lumi-file-picker__search')
    expect((await searchBox.boundingBox())!.width).toBeLessThanOrEqual(256)
    const navigation = dialog.locator('[data-slot="file-picker-navigation"]')
    const toolbarBox = (await toolbar.boundingBox())!
    const dialogBox = (await dialog.boundingBox())!
    expect(toolbarBox.y - dialogBox.y).toBeLessThanOrEqual(2)
    expect((await navigation.boundingBox())!.y).toBeGreaterThanOrEqual(toolbarBox.y + toolbarBox.height)
    await dialog.screenshot({ path: testInfo.outputPath(`${mode}-desktop.png`) })

    await page.setViewportSize({ width: 390, height: 600 })
    const narrow = await Promise.all(controls.map(metrics))
    for (const [index, control] of narrow.entries()) {
      expect(control.height).toBe(wide[index]!.height)
      expect(control.fontSize).toBe(wide[index]!.fontSize)
    }
    const narrowToolbar = (await toolbar.boundingBox())!
    expect(narrow[3]!.right).toBeCloseTo(narrowToolbar.x + narrowToolbar.width - 16, 0)
    expect(narrow[2]!.width).toBeGreaterThan(120)
    expect((await searchBox.boundingBox())!.width).toBeLessThanOrEqual(256)
    const narrowDialog = (await dialog.boundingBox())!
    expect(narrowDialog.x).toBeGreaterThanOrEqual(0)
    expect(narrowDialog.x + narrowDialog.width).toBeLessThanOrEqual(390)
    expect(narrowDialog.y + narrowDialog.height).toBeLessThanOrEqual(600)
    await expect(dialog.getByTestId('file-picker-confirm')).toBeInViewport()
    await controls[2]!.fill('hero')
    await expect(dialog.locator('[data-slot="file-picker-grid"] [role="option"]')).toHaveCount(1)
    await chooseKind(page, dialog, 'Documents')
    await expect(dialog.locator('[data-slot="file-picker-grid"] [role="option"]')).toHaveCount(0)
    await chooseKind(page, dialog, 'Images')
    await expect(dialog.locator('[data-slot="file-picker-grid"] [role="option"]')).toHaveCount(1)
    const accessibility = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
    expect(accessibility.violations).toEqual([])
    await dialog.screenshot({ path: testInfo.outputPath(`${mode}-narrow.png`) })
    await controls[3]!.click()
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await page.setViewportSize({ width: 1440, height: 1000 })
  }
})

async function openPickerDemo(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByTestId('admin-login-username').fill('admin')
  await page.getByTestId('admin-login-password').fill('admin')
  await page.getByTestId('admin-login-submit').click()
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible()
  await page.goto('/forms/upload')
}

for (const width of [1280, 768]) {
  test(`shares folder creation, inline rename and empty deletion across fields at ${width}px`, async ({ page, request }, testInfo) => {
    expect((await request.post('http://127.0.0.1:3002/__reset')).ok()).toBe(true)
    await page.setViewportSize({ width, height: 900 })
    await openPickerDemo(page)
    await page.getByTestId('attachments-picker').getByTestId('file-picker-trigger').click()
    await page.getByRole('button', { name: 'Actions for Library root', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: 'Rename folder' })).toHaveCount(0)
    await expect(page.getByRole('menuitem', { name: 'Delete folder' })).toHaveCount(0)
    await page.getByRole('menuitem', { name: 'New subfolder' }).click()
    const create = page.getByRole('dialog', { name: 'New subfolder', exact: true })
    await create.getByRole('textbox', { name: 'Folder name' }).fill('Draft assets')
    await create.getByRole('textbox', { name: 'Folder name' }).press('Enter')
    await expect(create).not.toBeVisible()
    await expect(page.getByRole('treeitem', { name: /^Draft assets/ })).toBeVisible()

    await page.getByRole('button', { name: 'Actions for Draft assets', exact: true }).click()
    await page.getByRole('menuitem', { name: 'New subfolder' }).click()
    await create.getByRole('textbox', { name: 'Folder name' }).fill('Working')
    await create.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(create).not.toBeVisible()
    await openFolder(page.getByRole('dialog'), 'Draft assets', 'Working')
    const child = page.getByRole('treeitem', { name: /^Working/ })
    await child.focus()
    await child.press('Shift+F10')
    await page.getByRole('menuitem', { name: 'Rename folder' }).click()
    const rename = page.getByRole('textbox', { name: 'Rename folder', exact: true })
    await expect(rename).toBeFocused()
    await rename.fill('Cancelled rename')
    await rename.press('Escape')
    await expect(rename).not.toBeVisible()
    await expect(child).toBeVisible()
    await child.press('Shift+F10')
    await page.getByRole('menuitem', { name: 'Rename folder' }).click()
    await rename.fill('Ready')
    await rename.press('Enter')
    await expect(rename).not.toBeVisible()
    await expect(page.getByRole('treeitem', { name: /^Ready/ })).toBeVisible()
    await page.getByRole('dialog').screenshot({ path: testInfo.outputPath(`folder-actions-${width}.png`) })
    await page.getByTestId('file-picker-cancel').click()

    await page.getByTestId('cover-picker').getByTestId('file-picker-trigger').click()
    await openFolder(page.getByRole('dialog'), 'Draft assets', 'Ready')
    await expect(page.getByRole('treeitem', { name: /^Ready/ })).toBeVisible()
    await page.getByRole('button', { name: 'Actions for Ready', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Delete folder' }).click()
    const confirmation = page.getByRole('alertdialog', { name: 'Delete folder', exact: true })
    await confirmation.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(confirmation).not.toBeVisible()
    await expect(page.getByRole('treeitem', { name: /^Ready/ })).toHaveCount(0)
    await expect(treeitem(page.getByRole('dialog'), 'Library root')).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('button', { name: 'Actions for Draft assets', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Delete folder' }).click()
    await confirmation.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(confirmation).not.toBeVisible()
    await expect(page.getByRole('treeitem', { name: /^Draft assets/ })).toHaveCount(0)
    expect(await page.getByRole('dialog').evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
    await expect(page.getByTestId('file-picker-confirm')).toBeInViewport()
    await page.getByTestId('file-picker-cancel').click()
    await page.getByTestId('attachments-picker').getByTestId('file-picker-trigger').click()
    await expect(page.getByRole('treeitem', { name: /^Draft assets/ })).toHaveCount(0)
  })
}

test('rejects deleting a file-bearing leaf and preserves file ownership after renaming it', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:3002/__reset')).ok()).toBe(true)
  const apiCalls: string[] = []
  page.on('request', (request) => {
    if (request.url().includes(':8080'))
      apiCalls.push(request.url())
  })
  await openPickerDemo(page)
  await page.getByTestId('attachments-picker').getByTestId('file-picker-trigger').click()
  await openFolder(page.getByRole('dialog'), 'Brand', 'Logos')
  await expect(page.locator('[data-testid="file-picker-tile"][title="logo-wordmark.png"]')).toBeVisible()
  await page.getByRole('button', { name: 'Actions for Logos', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Delete folder' }).click()
  const confirmation = page.getByRole('alertdialog', { name: 'Delete folder', exact: true })
  await confirmation.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(confirmation.getByRole('alert')).toContainText('This folder is not empty')
  await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.locator('[data-testid="file-picker-tile"][title="logo-wordmark.png"]')).toBeVisible()

  await page.getByRole('button', { name: 'Actions for Logos', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Rename folder' }).click()
  const rename = page.getByRole('textbox', { name: 'Rename folder', exact: true })
  await rename.fill('Campaigns')
  await rename.press('Enter')
  await expect(page.getByRole('alert')).toContainText('A folder with this name already exists here.')
  await rename.fill('Identity marks')
  await rename.press('Enter')
  await expect(rename).not.toBeVisible()
  await expect(page.getByRole('treeitem', { name: /^Identity marks/ })).toBeVisible()
  await expect(page.locator('[data-testid="file-picker-tile"][title="logo-wordmark.png"]')).toBeVisible()
  await page.getByTestId('file-picker-cancel').click()
  await page.getByTestId('cover-picker').getByTestId('file-picker-trigger').click()
  await openFolder(page.getByRole('dialog'), 'Brand', 'Identity marks')
  await page.locator('[data-testid="file-picker-tile"][title="logo-wordmark.png"]').click()
  await page.getByTestId('file-picker-confirm').click()
  await expect(page.getByTestId('cover-picker')).toContainText('logo-wordmark.png')
  await expect(page.getByTestId('file-picker-result')).toContainText('f-111')
  expect(apiCalls).toEqual([])
})
