// Shared input collection for the prebuilt Admin and static web distributions.
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, sep } from 'node:path'
import { sha256 as digest } from './license-review.mjs'
import { root } from './packed-tarballs.mjs'
import { UI_LICENSE_SHA256 } from './ui-license-policy.mjs'

export const read = path => readFileSync(path, 'utf8')
export const json = path => JSON.parse(read(path))
export const serialize = value => `${JSON.stringify(value, null, 2)}\n`
export const key = row => `${row.name}@${row.version}`
const evidenceFile = /^(?:licen[cs]e|copying|notice)(?:$|[-.])/iu
const noticeFile = /^notice/iu
const licenseChoice = /\b(?:AND|OR)\b/u
const iconData = '@hugeicons/core-free-icons'
const cssImport = /@import\s+["']([^"']+)["']/gu

export function packageRoot(directory, name) {
  const paths = createRequire(join(directory, 'package.json')).resolve.paths(`${name}/package.json`) ?? []
  for (const path of paths) {
    const candidate = join(path, name)
    if (candidate.startsWith(root + sep) && existsSync(join(candidate, 'package.json')))
      return realpathSync(candidate)
  }
}

export const sources = json(join(root, 'packages/ui/upstream-manifest.json')).sources
export const owned = Object.entries(UI_LICENSE_SHA256).map(([file, sha256]) => {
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

export function licenseDependencies(projects, stylesheets) {
  const packages = new Map()
  const visited = new Set()
  const optionalAbsent = new Set()
  const css = new Set()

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
      if (manifest.name === iconData && !(manifest.version === '4.3.3' && evidence.some(item => item.file === 'LICENSE.md' && digest(item.text) === UI_LICENSE_SHA256['LICENSES/hugeicons-MIT.txt'])))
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

  const styles = new Set()
  function collectStyles(file, origin = dirname(file)) {
    if (styles.has(file))
      return
    styles.add(file)
    for (const [, specifier] of read(file).matchAll(cssImport)) {
      if (specifier.startsWith('.')) {
        collectStyles(join(dirname(file), specifier), origin)
        continue
      }
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
      // Shared workspace CSS resolves packages relative to its consuming app.
      const directory = packageRoot(dirname(file), name) ?? packageRoot(origin, name)
      if (!directory)
        throw new Error(`Unknown CSS dependency ${specifier}`)
      css.add(key(inspect(directory)))
    }
  }

  for (const { directory, owner } of projects)
    visit(directory, owner)
  for (const file of stylesheets)
    collectStyles(file)

  for (const id of css) {
    const row = packages.get(id)
    if (row.evidence.length && !row.evidence.some(item => digest(item.text) === UI_LICENSE_SHA256[`LICENSES/${row.name}-MIT.txt`]))
      throw new Error(`Review the copied CSS license text for ${id}`)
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

  // Vite identifies the actual chunks. Retain all upstream texts including
  // separate NOTICE files, and account for precompiled CSS independently.
  function bundledPackages(modules, fromVite = true) {
    const embedded = new Set()
    if (!Array.isArray(modules) || !modules.length || !modules.some(row => row.name === iconData))
      throw new Error('Missing bundled dependency inventory. Rebuild the browser bundle.')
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
    return { bundled, embedded }
  }

  return { packages, css, optionalAbsent, inspect, bundledPackages }
}
