// Run after a frozen pnpm install. No registry or network requests are made.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { json, key, licenseDependencies, owned, packageRoot, read, serialize, sources } from './license-dependencies.mjs'
import { assessLicenses, sha256 as digest, distributionNotesFor } from './license-review.mjs'
import { packDirectory, packedPackageDirectories, root } from './packed-tarballs.mjs'

const baseFile = join(root, 'packages/admin/dist/base/THIRD_PARTY_NOTICES.json')
const snapshot = join(root, 'docs/license-inventory.md')
const iconData = '@hugeicons/core-free-icons'
const iconVersion = json(join(root, 'packages/ui/node_modules', iconData, 'package.json')).version
const iconReview = iconVersion === '4.3.3'
  ? 'The 4.3.3 icon archive includes LICENSE.md. Preserve the MIT copyright and permission notice.'
  : iconVersion === '4.3.0'
    ? 'The 4.3.0 manifest declares MIT but its README says "All rights reserved". The official Free Icons section names this package and describes redistribution under MIT (https://hugeicons.com/license-agreement). Review the version discrepancy and keep the upstream notice.'
    : `Review the icon terms for the unverified version ${iconVersion}.`
const projects = packedPackageDirectories.map(owner => ({ directory: join(root, 'packages', owner), owner }))
const local = projects.map(({ directory }) => {
  const { name, version, license } = json(join(directory, 'package.json'))
  return { name, version, license, licenseSha256: digest(read(join(directory, 'LICENSE'))) }
})
const { packages, css, optionalAbsent, inspect, bundledPackages } = licenseDependencies(projects, [join(root, 'packages/admin/src/base-style.css')])

const schema = inspect(packageRoot(join(root, 'packages/check'), '@json-render/react'))
const schemaFile = 'LICENSES/json-render-Apache-2.0.txt'
const schemaLicense = read(join(root, 'packages/check', schemaFile))
const schemaNotice = read(join(root, 'packages/check/THIRD_PARTY_NOTICES.md'))
if (!schemaNotice.includes(`${schema.name} ${schema.version}`) || !schemaNotice.includes(schemaFile)
  || schema.identifier !== 'Apache-2.0' || !schema.evidence.some(item => item.text === schemaLicense)) {
  throw new Error('CLI schema version or license evidence differs from the installed @json-render/react')
}

const fromVite = process.argv.includes('--base')
const input = json(baseFile)
const modules = fromVite ? input : input.packages.filter(row => row.javascript)
const { bundled, embedded } = bundledPackages(modules, fromVite)
const notices = serialize({
  formatVersion: 1,
  scope: 'Admin base including lazy modules, compiled CSS and the UI source license ledger. Package metadata is reported as supplied. Review flagged records before distribution.',
  iconReview,
  packages: bundled,
  sourceLicenses: owned,
})

const lockfile = read(join(root, 'pnpm-lock.yaml'))
const policy = json(join(root, 'config/lumi-license-evidence.json'))
const decisions = assessLicenses(bundled, owned, policy, lockfile)
const review = decisions.filter(row => row.status === 'open')
const addendum = {
  formatVersion: 1,
  scope: 'Prebuilt Lumi Admin. Keep this addendum alongside the matching third-party notices.',
  noticesSha256: digest(notices),
  lockSha256: digest(lockfile),
  distributionNotes: distributionNotesFor('The Admin distribution', bundled),
  decisions,
}
const reviewFile = join(dirname(baseFile), 'LICENSE_REVIEW.json')
if (fromVite) {
  writeFileSync(baseFile, notices)
  writeFileSync(reviewFile, serialize(addendum))
  process.stdout.write(`Included third-party notices for ${bundled.length} bundled packages.\n`)
}
else {
  if (read(baseFile) !== notices || read(reviewFile) !== serialize(addendum))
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
    lockSha256: addendum.lockSha256,
    addendum: 'LICENSE_REVIEW.json',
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
  writeFileSync(join(packDirectory, 'LICENSE_REVIEW.json'), serialize(addendum))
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
    ...review.map(row => `- ${row.id} — ${row.action ?? row.reasons.join(', ')}`),
    ...(review.length ? [] : ['No unresolved bundled records for this profile.']),
    '',
    '## Reviewed evidence and selected options',
    '',
    'The original observations stay visible in the dependency table. See the release review for the applicable notices and the evidence behind each decision.',
    '',
    ...decisions.filter(row => row.status === 'verified').map(row => `- ${row.id} — [${row.selected}](${row.source}) (${row.basis})${row.confirmation ? ` [owner confirmation](${row.confirmation})` : ''}`),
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
    process.stdout.write(`Review ${row.id}: ${row.reasons.join(', ')}\n`)
  process.stdout.write(`${decisions.length - review.length} verified records and ${review.length} open. See .lumi-pack/LICENSE_REVIEW.json.\n`)
  if (bundled.some(row => row.flags.includes('check-identifier')))
    throw new Error('Bundled packages have unresolved license identifiers.')
  if (bundled.some(row => row.flags.includes('missing-license-text') && !row.supplement))
    throw new Error('Bundled packages lack both installed and supplemental license texts.')
  if (process.argv.includes('--strict') && review.length)
    throw new Error('The bundled inventory contains unresolved review flags.')
}
