// Consume each Vite client build independently. The Astro prerender process,
// build tools and optional features that produced no chunks stay out of scope.
import assert from 'node:assert/strict'
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { json, key, licenseDependencies, owned, packageRoot, read, serialize } from '../../../scripts/license-dependencies.mjs'
import { assessLicenses, distributionNotesFor, sha256 } from '../../../scripts/license-review.mjs'
import { root } from '../../../scripts/packed-tarballs.mjs'
import { normalizeBase } from '../paths.mjs'

const output = join(root, 'apps/site/dist')
const lock = read(join(root, 'pnpm-lock.yaml'))
const policy = json(join(root, 'config/lumi-license-evidence.json'))
const lumiLicense = read(join(root, 'LICENSE'))

function readableNotices(scope, packages, decisions, notes) {
  const selected = new Map(decisions.map(row => [row.id, row.selected]))
  const lines = [scope, '', ...notes, '', 'Lumi', lumiLicense]
  for (const row of packages) {
    const id = key(row)
    lines.push('', id, selected.get(id) ?? row.identifier)
    if (row.injected)
      lines.push(row.injected)
    for (const evidence of row.evidence)
      lines.push(evidence.file, evidence.text)
    if (row.supplement)
      lines.push(`See ${row.supplement.file} below.`, row.supplement.source)
  }
  lines.push('', 'Lumi UI source and supplemental licenses')
  for (const source of owned)
    lines.push('', source.file, source.text)
  return `${lines.join('\n')}\n`
}

// Vite excludes virtual modules from its package inventory. Include the
// client helpers found in these outputs, using each build's own Vite version.
function injectedRuntime(directory, demo, inspect) {
  const app = join(root, demo ? 'apps/admin' : 'apps/site')
  const assets = join(directory, demo ? 'assets' : '_astro')
  const runtime = []
  function include(path, injected) {
    const { direct, ...row } = inspect(path)
    runtime.push({ ...row, injected })
  }
  const builder = demo ? app : packageRoot(app, 'astro')
  if (!demo && read(join(directory, 'index.html')).includes('<astro-island'))
    include(builder, 'Astro island hydration script in rendered HTML')
  if (readdirSync(assets).some(file => file.endsWith('.js') && read(join(assets, file)).includes('vite:preloadError')))
    include(packageRoot(builder, 'vite'), 'Vite dynamic module preload helper')
  return runtime
}

function checkLinks() {
  const base = normalizeBase(process.env.LUMI_SITE_BASE)
  const site = `${base}THIRD_PARTY_NOTICES.txt`
  const demo = `${base}demo/THIRD_PARTY_NOTICES.txt`
  for (const page of ['index.html', 'en/index.html', 'guide/getting-started/index.html']) {
    const html = read(join(output, page))
    for (const target of [site, demo])
      assert.ok(html.includes(`<a rel="license" href="${target}"`), `Missing license link to ${target} on ${page}`)
  }
  assert.ok(read(join(output, 'demo/index.html')).includes(`<link rel="license" href="${demo}"`), 'Missing demo license link')
}

function notices(directory, demo, check) {
  const scope = demo ? 'Lumi browser demo' : 'Lumi website'
  const projects = ['packages/lumi', 'packages/ui', 'packages/admin', demo ? 'apps/admin' : 'apps/site']
  const styles = demo
    ? ['packages/admin/src/style.css']
    : ['apps/site/src/styles/site.css', 'apps/site/src/styles/docs.css']
  const { bundledPackages, inspect } = licenseDependencies(
    projects.map(path => ({ directory: join(root, path) })),
    ['packages/ui/src/style.css', ...styles].map(path => join(root, path)),
  )
  const input = json(join(directory, 'THIRD_PARTY_NOTICES.json'))
  const modules = check ? input.packages.filter(row => row.javascript) : input
  const { bundled, embedded } = bundledPackages(modules, !check)
  const injected = injectedRuntime(directory, demo, inspect)
  const packages = [...bundled, ...injected]
  const decisions = assessLicenses(packages, owned, policy, lock)
  const open = decisions.filter(row => row.status !== 'verified')
  if (open.length)
    throw new Error(`${scope} has unresolved license records: ${open.map(row => row.id).join(', ')}`)

  const notes = distributionNotesFor(scope, packages)
  const text = readableNotices(scope, packages, decisions, notes)
  const ledger = serialize({
    formatVersion: 1,
    scope,
    lumiLicense,
    packages: bundled,
    injected,
    sourceLicenses: owned,
  })
  const review = serialize({
    formatVersion: 1,
    scope,
    lockSha256: sha256(lock),
    noticesSha256: sha256(ledger),
    textSha256: sha256(text),
    distributionNotes: notes,
    decisions,
  })

  for (const [file, contents] of [['THIRD_PARTY_NOTICES.json', ledger], ['THIRD_PARTY_NOTICES.txt', text], ['LICENSE_REVIEW.json', review]]) {
    const path = join(directory, file)
    if (check) {
      if (read(path) !== contents)
        throw new Error(`Missing or altered ${scope} evidence in ${file}`)
    }
    else {
      writeFileSync(path, contents)
    }
  }
  process.stdout.write(`${scope}: ${embedded.size} JS packages, injected helpers (${injected.map(key).join(', ')}), ${bundled.filter(row => row.css).length} CSS inputs and ${decisions.length} reviewed records.\n`)
}

switch (process.argv[2]) {
  case 'demo':
    notices(join(root, 'apps/site/public/demo'), true, false)
    break
  case 'site':
    notices(output, false, false)
    break
  case '--check':
    notices(output, false, true)
    notices(join(output, 'demo'), true, true)
    checkLinks()
    break
  default:
    throw new Error('Expected demo, site or --check')
}
