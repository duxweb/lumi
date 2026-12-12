import assert from 'node:assert/strict'
import { join } from 'node:path'
import { it } from 'node:test'
import { licenseDependencies } from './license-dependencies.mjs'
import { assessLicenses, distributionNotesFor, sha256 } from './license-review.mjs'
import { root } from './packed-tarballs.mjs'

const missingInventory = /Missing bundled dependency inventory/u
const staleInventory = /differs from the installed graph/u
const alteredEvidence = /Vite license does not match/u
const archiveError = /archive integrity/u
const identifierError = /identifier/u
const textError = /altered license/u
const revisionError = /exact npm source revision/u
const optionError = /Unverified license option/u
const confirmationError = /Owner-confirmed/u

function sample(id, license = 'MIT', selected = license) {
  const [name, version] = [id.slice(0, id.lastIndexOf('@')), id.slice(id.lastIndexOf('@') + 1)]
  const file = { file: 'LICENSE', text: 'Test license text' }
  const entry = {
    license,
    selected,
    gitHead: 'f'.repeat(40),
    integrity: 'sha512-sample',
    source: `https://github.com/example/project/blob/${'f'.repeat(40)}/LICENSE`,
    file: file.file,
    sha256: sha256(file.text),
  }
  const row = { name, version, identifier: license, evidence: [file], flags: [] }
  const lock = `  '${id}':\n    resolution: {integrity: ${entry.integrity}}\n`
  const policy = { [id]: entry }
  const check = (lockfile = lock) => assessLicenses([row], [file], policy, lockfile)[0]
  return { row, entry, check, policy }
}

it('binds evidence to the archive, declared license and exact file content', () => {
  const { row, check } = sample('react-remove-scroll-bar@2.3.9')
  assert.equal(check().status, 'verified')
  assert.throws(() => check(''), archiveError)
  row.identifier = 'BSD'
  assert.throws(() => check(), identifierError)
  row.identifier = 'MIT'
  row.evidence[0].text += ' changed'
  assert.throws(() => check(), textError)
})

it('supplemental evidence requires the exact npm source revision', () => {
  const { row, entry, check } = sample('@visactor/vchart@2.1.2')
  row.evidence = []
  row.flags.push('missing-license-text')
  row.supplement = { source: entry.source, file: entry.file, basis: 'registry-gitHead' }
  assert.equal(check().status, 'verified')
  entry.gitHead = 'a'.repeat(40)
  assert.throws(() => check(), revisionError)
})

it('accepts only the reviewed option and retains unrelated flags', () => {
  const { row, entry, check } = sample('jszip@3.10.2', '(MIT OR GPL-3.0-or-later)', 'MIT')
  row.flags.push('review-expression')
  assert.equal(check().status, 'verified')
  row.flags.push('new-flag')
  assert.deepEqual(check().reasons, ['new-flag'])
  entry.selected = 'GPL-3.0-or-later'
  assert.throws(() => check(), optionError)
})

it('does not resolve a conflicting icon README through a later license', () => {
  const { check } = sample('@hugeicons/core-free-icons@4.3.0')
  assert.equal(check().status, 'open')
  assert.deepEqual(check().reasons, ['review-icon-terms'])
  assert.equal(check().selected, null)
})

it('reports unreviewed versions and new flagged packages', () => {
  const { row, check } = sample('dompurify@3.4.17')
  row.version = '3.4.18'
  assert.deepEqual(check().reasons, ['unreviewed-version'])
  row.name = 'another-package'
  row.flags.push('review-expression')
  assert.equal(check().status, 'open')
})

it('requires the exact owner-referenced text to cover the previous release', () => {
  const { row, entry, check, policy } = sample('react-remove-scroll-bar@2.3.8')
  row.evidence = []
  row.flags.push('missing-license-text', 'review-version')
  row.supplement = { source: entry.source, file: entry.file, basis: 'project-only' }
  assert.throws(() => check(), confirmationError)
  policy['react-remove-scroll-bar@2.3.9'] = { ...entry }
  assert.equal(check().basis, 'owner-confirmed')
  assert.equal(check().status, 'verified')
})

it('uses only the client modules and stylesheet inputs of each distribution', () => {
  const projects = ['lumi', 'ui', 'admin'].map(owner => ({ directory: join(root, 'packages', owner), owner }))
  const { packages, bundledPackages } = licenseDependencies(projects, [join(root, 'packages/admin/src/style.css')])
  const icon = packages.get('@hugeicons/core-free-icons@4.3.3')
  const react = [...packages.values()].find(row => row.name === 'react')
  assert.ok(icon && react)
  const first = bundledPackages([icon, react])
  const second = bundledPackages([icon])
  assert.equal(first.embedded.size, 2)
  assert.equal(second.embedded.size, 1)
  assert.ok(second.bundled.some(row => row.name === 'tailwindcss' && row.css && !row.javascript))
  assert.ok(!second.bundled.some(row => row.name === 'react'))
  assert.throws(() => bundledPackages([]), missingInventory)
  assert.throws(() => bundledPackages([{ ...icon, version: '0.0.0' }]), staleInventory)
  assert.throws(() => bundledPackages([{ ...icon, text: 'Changed archive text' }]), alteredEvidence)
})

it('limits selected license notes to the distributed packages', () => {
  const notes = distributionNotesFor('Lumi website', [{ name: 'dompurify', version: '3.4.17' }]).join(' ')
  assert.ok(notes.includes('Lumi website bundles'))
  assert.ok(!notes.includes('JSZip'))
})
