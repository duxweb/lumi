// Run after a frozen pnpm install. No registry or network requests are made.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, sep } from 'node:path'
import process from 'node:process'
import { packDirectory, packedPackageDirectories, root } from './packed-tarballs.mjs'
import { UI_LICENSE_SHA256 } from './ui-license-policy.mjs'

const baseFile = join(root, 'packages/admin/dist/base/THIRD_PARTY_NOTICES.json')
const snapshot = join(root, 'docs/license-inventory.md')
const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(path))
const serialize = value => `${JSON.stringify(value, null, 2)}\n`
const digest = text => createHash('sha256').update(text).digest('hex')
const key = row => `${row.name}@${row.version}`
const evidenceFile = /^(?:licen[cs]e|copying|notice)(?:$|[-.])/iu
const noticeFile = /^notice/iu
const licenseChoice = /\b(?:AND|OR)\b/u
const iconData = '@hugeicons/core-free-icons'
const iconReview = 'The 4.3.0 manifest declares MIT but its README says "All rights reserved". The official Free Icons section names this package and describes redistribution under MIT (https://hugeicons.com/license-agreement). Review the version discrepancy and keep the upstream notice.'
const packages = new Map()
const visited = new Set()
const optionalAbsent = new Set()
const local = []
const css = new Set()
const embedded = new Set()

function packageRoot(directory, name) {
  const paths = createRequire(join(directory, 'package.json')).resolve.paths(`${name}/package.json`) ?? []
  for (const path of paths) {
    const candidate = join(path, name)
    if (candidate.startsWith(root + sep) && existsSync(join(candidate, 'package.json')))
      return realpathSync(candidate)
  }
}

function inspect(directory) {
  const manifest = json(join(directory, 'package.json'))
  const id = key(manifest)
  if (!packages.has(id)) {
    const files = readdirSync(directory, { withFileTypes: true })
      .filter(file => file.isFile() && evidenceFile.test(file.name))
      .map(file => file.name)
      .sort()
    const evidence = files.map(file => ({ file, text: read(join(directory, file)) }))
    const identifier = typeof manifest.license === 'string' ? manifest.license.trim() : ''
    const flags = []
    if (!identifier || identifier === 'UNLICENSED' || identifier.startsWith('SEE LICENSE IN '))
      flags.push('check-identifier')
    if (!evidence.some(item => !noticeFile.test(item.file) && item.text.trim()))
      flags.push('missing-license-text')
    if (licenseChoice.test(identifier) || identifier === 'BSD')
      flags.push('review-expression')
    if (manifest.name === iconData)
      flags.push('review-icon-terms')
    packages.set(id, { name: manifest.name, version: manifest.version, identifier, flags, evidence, direct: new Set() })
  }
  return packages.get(id)
}

// Use the package's own Node resolution paths. Peer contexts may share a version
// while resolving different children, so traverse each real directory once.
function visit(directory, owner) {
  if (visited.has(directory))
    return
  visited.add(directory)
  const manifest = json(join(directory, 'package.json'))
  const names = Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies, ...manifest.peerDependencies })
  for (const name of names) {
    const child = packageRoot(directory, name)
    const optional = manifest.optionalDependencies?.[name] || manifest.peerDependenciesMeta?.[name]?.optional
    if (!child) {
      if (optional) {
        optionalAbsent.add(`${key(manifest)} -> ${name}`)
        continue
      }
      throw new Error(`Missing installed dependency ${key(manifest)} -> ${name}`)
    }
    if (child.startsWith(join(root, 'packages') + sep) && !child.includes(`${sep}node_modules${sep}`))
      continue
    const row = inspect(child)
    if (owner)
      row.direct.add(owner + (manifest.peerDependencies?.[name] ? (optional ? ' (optional peer)' : ' (peer)') : ''))
    visit(child)
  }
}

const cssImport = /@import\s+["']([^"']+)["']/gu
const styles = new Set()
function collectStyles(file) {
  if (styles.has(file))
    return
  styles.add(file)
  for (const [, specifier] of read(file).matchAll(cssImport)) {
    if (specifier.startsWith('.')) {
      collectStyles(join(dirname(file), specifier))
      continue
    }
    const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
    const directory = packageRoot(dirname(file), name)
    if (!directory)
      throw new Error(`Unknown CSS dependency ${specifier}`)
    css.add(key(inspect(directory)))
  }
}

for (const owner of packedPackageDirectories) {
  const directory = join(root, 'packages', owner)
  const { name, version, license } = json(join(directory, 'package.json'))
  local.push({ name, version, license, licenseSha256: digest(read(join(directory, 'LICENSE'))) })
  visit(directory, owner)
}
collectStyles(join(root, 'packages/admin/src/base-style.css'))

for (const id of css) {
  const row = packages.get(id)
  if (row.evidence.length && !row.evidence.some(item => digest(item.text) === UI_LICENSE_SHA256[`LICENSES/${row.name}-MIT.txt`]))
    throw new Error(`Review the copied CSS license text for ${id}`)
}

const schema = inspect(packageRoot(join(root, 'packages/check'), '@json-render/react'))
const schemaFile = 'LICENSES/json-render-Apache-2.0.txt'
const schemaLicense = read(join(root, 'packages/check', schemaFile))
const schemaNotice = read(join(root, 'packages/check/THIRD_PARTY_NOTICES.md'))
if (!schemaNotice.includes(`${schema.name} ${schema.version}`) || !schemaNotice.includes(schemaFile)
  || schema.identifier !== 'Apache-2.0' || !schema.evidence.some(item => item.text === schemaLicense)) {
  throw new Error('CLI schema version or license evidence differs from the installed @json-render/react')
}

const supplemental = json(join(root, 'packages/ui/license-sources.json'))
for (const source of supplemental) {
  if (!Object.hasOwn(UI_LICENSE_SHA256, source.file))
    throw new Error(`Unknown supplemental license ${source.file}`)
  for (const id of source.packages) {
    const row = packages.get(id)
    if (!row || row.identifier !== 'MIT')
      throw new Error(`Recheck the version or identifier for ${id}`)
    row.supplement = { file: source.file, basis: source.basis, source: source.source }
    if (source.basis === 'project-only')
      row.flags.push('review-version')
  }
}

const sources = json(join(root, 'packages/ui/upstream-manifest.json')).sources
const owned = Object.entries(UI_LICENSE_SHA256).map(([file, sha256]) => {
  const text = read(join(root, 'packages/ui', file))
  if (digest(text) !== sha256)
    throw new Error(`Unexpected source license text for ${file}`)
  const records = sources.filter(source => source.licenseEvidence === file)
  return {
    file,
    sha256,
    text,
    ...records.length && {
      repository: records[0].repository,
      revision: records[0].revision,
      components: records.map(source => source.upstreamItem),
    },
  }
})

// Vite collects bundled JS (including lazy chunks). Recover extra license and
// notice files from the installed package, then add the precompiled CSS inputs.
const fromVite = process.argv.includes('--base')
const input = json(baseFile)
const modules = fromVite ? input : input.packages.filter(row => row.javascript)
if (!modules.length || !modules.some(row => row.name === iconData))
  throw new Error('Missing bundled dependency inventory. Rebuild the Admin base.')
for (const module of modules) {
  const row = packages.get(key(module))
  if (!row || row.identifier !== (module.identifier ?? ''))
    throw new Error(`Bundled dependency differs from the installed graph: ${key(module)}`)
  if (fromVite && module.text && !row.evidence.some(item => item.text.trim() === module.text))
    throw new Error(`Vite license does not match installed evidence for ${key(module)}`)
  embedded.add(key(module))
}

const bundled = [...new Set([...embedded, ...css])].sort().map((id) => {
  const { direct, ...row } = packages.get(id)
  return { ...row, javascript: embedded.has(id), css: css.has(id) }
})
const notices = serialize({
  formatVersion: 1,
  scope: 'Admin base including lazy modules, compiled CSS and the UI source license ledger. Package metadata is reported as supplied. Review flagged records before distribution.',
  iconReview,
  packages: bundled,
  sourceLicenses: owned,
})
if (fromVite) {
  writeFileSync(baseFile, notices)
  process.stdout.write(`Included third-party notices for ${bundled.length} bundled packages.\n`)
}
else {
  if (read(baseFile) !== notices)
    throw new Error('Stale or modified Admin notices. Rebuild the Admin base.')
  const rows = [...packages.keys()].sort().map((id) => {
    const { direct, evidence, ...row } = packages.get(id)
    const usage = [...direct].sort()
    if (embedded.has(id))
      usage.push('base JS')
    if (css.has(id))
      usage.push('base CSS')
    if (id === key(schema))
      usage.push('CLI schema')
    return { ...row, usage, evidence: evidence.map(({ file, text }) => ({ file, sha256: digest(text) })) }
  })
  const report = {
    formatVersion: 1,
    lockSha256: digest(read(join(root, 'pnpm-lock.yaml'))),
    local,
    dependencies: rows,
    optionalAbsent: [...optionalAbsent].sort(),
    sources,
    sourceLicenses: owned.map(({ file, sha256 }) => ({ file, sha256 })),
    stateVariants: { file: 'config/lumi-state-variants.css', sha256: digest(read(join(root, 'config/lumi-state-variants.css'))) },
    schema: { package: key(schema), file: schemaFile, sha256: digest(schemaLicense) },
    iconReview,
  }
  mkdirSync(packDirectory, { recursive: true })
  writeFileSync(join(packDirectory, 'license-inventory.json'), serialize(report))
  const review = bundled.filter(row => row.flags.length)
  const summary = [
    '# Lumi third-party inventory',
    '',
    'Generated by pnpm licenses:inventory. See [release review](release-license-review.md) for evidence, exclusions and manual checks.',
    '',
    'Direct production dependencies and peers of the five packages, plus actual prebuilt Admin modules, CSS inputs and CLI schema. Names in the usage column are package directories. The machine-readable report also includes installed transitive dependencies.',
    '',
    iconReview,
    '',
    '## Bundled items needing review',
    '',
    ...review.map(row => `- ${key(row)} — ${row.flags.join(', ')}`),
    '',
    '## Dependency evidence',
    '',
    '| Package | Declared license | Usage | Evidence files | Review |',
    '| --- | --- | --- | --- | --- |',
    ...rows.filter(row => row.usage.length).map(row => [
      '',
      key(row),
      row.identifier || 'unknown',
      row.usage.join(', '),
      row.supplement ? `${row.supplement.file} (${row.supplement.basis})` : row.evidence.map(item => item.file).join(', ') || 'missing',
      row.flags.join(', ') || '—',
      '',
    ].join(' | ').trim()),
    '',
    '## UI source ledger',
    '',
    ...owned.map(row => `- ${row.file} — ${row.sha256}${row.revision ? ` (${row.components.length} items at ${row.revision})` : ''}`),
    '',
    'See packages/ui/upstream-manifest.json for individual source paths and hashes. The shared state variants also appear in config/lumi-state-variants.css. See packages/ui/license-sources.json for pinned supplemental sources.',
    '',
  ].join('\n')
  if (process.argv.includes('--write'))
    writeFileSync(snapshot, summary)
  else if (read(snapshot) !== summary)
    throw new Error('License inventory changed. Run pnpm licenses:inventory and review the diff.')
  process.stdout.write(`${rows.length} external packages, ${embedded.size} in base JS, ${css.size} CSS inputs. See .lumi-pack/license-inventory.json.\n`)
  for (const row of review)
    process.stdout.write(`Review ${key(row)}: ${row.flags.join(', ')}\n`)
  if (bundled.some(row => row.flags.includes('check-identifier')))
    throw new Error('Bundled packages have unresolved license identifiers.')
  if (bundled.some(row => row.flags.includes('missing-license-text') && !row.supplement))
    throw new Error('Bundled packages lack both installed and supplemental license texts.')
  if (process.argv.includes('--strict') && review.length)
    throw new Error('The bundled inventory contains unresolved review flags.')
}
