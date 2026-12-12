import { createHash } from 'node:crypto'

const lockPackage = /^ {2}'?([^\s']+)'?:\r?\n {4}resolution: \{integrity: (sha512-[^\s}]+)\}/gmu
const scrollBar = 'react-remove-scroll-bar@2.3.8'
const freeIcons = '@hugeicons/core-free-icons@4.3.0'
const alternatives = {
  'dompurify@3.4.17': ['(MPL-2.0 OR Apache-2.0)', 'Apache-2.0'],
  'jszip@3.10.2': ['(MIT OR GPL-3.0-or-later)', 'MIT'],
}

export const ownerComment = 'https://github.com/theKashey/react-remove-scroll-bar/issues/98#issuecomment-7572704424'
export const ownerCommentDigest = '68c9de00b80ed811e5e3210e3df2fef737e867df278a70654df0714b10f5b574'
export const sha256 = text => createHash('sha256').update(text).digest('hex')

// Raw Vite notices stay reproducible for released builds. Resolve flags in a
// separate review record bound to the exact notice file and lockfile.
export function assessLicenses(bundled, sourceLicenses, policy, lockfile) {
  const integrity = new Map(Array.from(lockfile.matchAll(lockPackage), match => [match[1], match[2]]))
  const decisions = []
  for (const row of bundled) {
    const id = `${row.name}@${row.version}`
    const entry = policy[id]
    if (!entry) {
      if (row.flags.length || row.supplement || Object.keys(policy).some(key => key.startsWith(`${row.name}@`)))
        decisions.push({ id, status: 'open', reasons: row.flags.length ? row.flags : ['unreviewed-version'], action: 'Obtain version-specific evidence.' })
      continue
    }
    if (!entry.integrity || integrity.get(id) !== entry.integrity || entry.license !== row.identifier)
      throw new Error(`Installed version, identifier or archive integrity differs from the license evidence for ${id}`)
    const file = row.supplement
      ? sourceLicenses.find(item => item.file === entry.file)
      : row.evidence.find(item => item.file === entry.file)
    if (!file?.text || sha256(file.text) !== entry.sha256)
      throw new Error(`Missing or altered license text for ${id}`)
    if (row.supplement && (row.supplement.source !== entry.source || row.supplement.file !== entry.file))
      throw new Error(`Supplemental license source mismatch for ${id}`)
    const decision = {
      id,
      declared: row.identifier,
      selected: entry.selected,
      status: 'verified',
      originalFlags: row.flags,
      integrity: entry.integrity,
      gitHead: entry.gitHead,
      source: entry.source,
      file: entry.file,
      sha256: entry.sha256,
    }
    const covered = new Set()
    const choice = alternatives[id]
    if (choice) {
      if (row.identifier !== choice[0] || entry.selected !== choice[1] || row.supplement)
        throw new Error(`Unverified license option for ${id}`)
      decision.basis = 'license-option-in-archive'
      covered.add('review-expression')
    }
    else if (id === freeIcons) {
      decision.status = 'open'
      decision.selected = null
      decision.basis = 'conflicting-package-readme'
      decision.action = 'Obtain confirmation for the 4.3.0 icon data or use the separately verified 4.3.3 build. Retain the MIT notice.'
      decision.terms = 'https://hugeicons.com/license-agreement'
    }
    else {
      if (entry.selected !== 'MIT' || row.identifier !== 'MIT')
        throw new Error(`Unverified license selection for ${id}`)
      if (!row.supplement) {
        decision.basis = 'license-in-archive'
      }
      else if (id === scrollBar) {
        const replacement = policy['react-remove-scroll-bar@2.3.9']
        if (replacement?.sha256 !== entry.sha256)
          throw new Error('Owner-confirmed license text differs from the referenced 2.3.9 archive')
        decision.basis = 'owner-confirmed'
        decision.confirmation = ownerComment
        decision.confirmationSha256 = ownerCommentDigest
        decision.licenseRelease = replacement.source
        covered.add('missing-license-text')
        covered.add('review-version')
      }
      else {
        if (row.supplement.basis !== 'registry-gitHead' || !entry.gitHead || !entry.source.endsWith(`/blob/${entry.gitHead}/LICENSE`))
          throw new Error(`Missing exact npm source revision for ${id}`)
        decision.basis = 'registry-gitHead'
        if (entry.releaseCommit)
          decision.releaseSource = entry.source.replace(entry.gitHead, entry.releaseCommit)
        covered.add('missing-license-text')
      }
    }
    const reasons = row.flags.filter(flag => !covered.has(flag))
    if (id === freeIcons && !reasons.includes('review-icon-terms'))
      reasons.push('review-icon-terms')
    if (reasons.length) {
      decision.status = 'open'
      decision.reasons = reasons
    }
    decisions.push(decision)
  }
  return decisions
}

export function distributionNotesFor(scope, packages) {
  const notes = ['Keep THIRD_PARTY_NOTICES.json and the applicable copyright, permission and license texts with redistributed copies.']
  if (packages.some(row => row.name === 'jszip' && row.version === '3.10.2'))
    notes.push('JSZip 3.10.2 uses the MIT option. The complete upstream license file in the notices contains the copyright and MIT grant.')
  if (packages.some(row => row.name === 'dompurify' && row.version === '3.4.17'))
    notes.push(`DOMPurify 3.4.17, copyright Cure53 and other contributors, uses the Apache-2.0 option. ${scope} bundles and minifies its JavaScript. Preserve the Apache license, relevant attribution and any upstream NOTICE text. Mark further modified files.`)
  notes.push('Only the identified package versions and input files were checked. Open items require separate resolution.')
  return notes
}
