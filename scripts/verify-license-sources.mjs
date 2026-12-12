// Explicit online replay. Read archives through tar's stdout, never install or
// run anything downloaded. The default package verification stays offline.
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { ownerComment, ownerCommentDigest, sha256 } from './license-review.mjs'
import { root } from './packed-tarballs.mjs'

const policy = JSON.parse(readFileSync(join(root, 'config/lumi-license-evidence.json'), 'utf8'))
const reference = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[a-f\d]{40}\/[\w./-]+$/u
const sourceCache = new Map()

async function bytes(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(120000) })
  if (!response.ok)
    throw new Error(`Evidence request failed: ${url} (${response.status})`)
  return Buffer.from(await response.arrayBuffer())
}

function rawSource(url) {
  assert.match(url, reference)
  if (!sourceCache.has(url))
    sourceCache.set(url, bytes(url.replace('github.com/', 'raw.githubusercontent.com/').replace('/blob/', '/')))
  return sourceCache.get(url)
}

function extract(input, ...files) {
  return execFileSync('tar', ['-xzOf', '-', ...files.map(file => `package/${file}`)], { input })
}

const runtime = new Map()
async function check([id, record]) {
  const name = id.slice(0, id.lastIndexOf('@'))
  const version = id.slice(id.lastIndexOf('@') + 1)
  const registry = 'https://registry.npmjs.org/'
  const meta = JSON.parse(await bytes(`${registry + name.replace('/', '%2f')}/${version}`))
  assert.equal(meta.dist.integrity, record.integrity, id)
  assert.equal(meta.gitHead ?? null, record.gitHead, id)
  assert.equal(meta.license, record.license, id)
  const file = `${name.split('/').at(-1)}-${version}.tgz`
  assert.equal(meta.dist.tarball, `${registry + name}/-/${file}`)
  const archive = await bytes(meta.dist.tarball)
  assert.equal(`sha512-${createHash('sha512').update(archive).digest('base64')}`, record.integrity, id)
  const manifest = JSON.parse(extract(archive, 'package.json'))
  assert.equal(manifest.name, name, id)
  assert.equal(manifest.version, version, id)
  assert.equal(manifest.license, record.license, id)
  assert.equal(sha256(await rawSource(record.source)), record.sha256, id)
  if (record.file.startsWith('LICENSES/')) {
    assert.equal(sha256(readFileSync(join(root, 'packages/ui', record.file))), record.sha256, id)
    if (record.gitHead && name !== 'react-remove-scroll-bar')
      assert.ok(record.source.includes(`/blob/${record.gitHead}/`), id)
  }
  else {
    assert.equal(sha256(extract(archive, record.file)), record.sha256, id)
  }
  if (record.releaseCommit) {
    const tag = record.source.replace(record.gitHead, record.releaseCommit)
    assert.equal(sha256(await rawSource(tag)), record.sha256, id)
    const tagged = JSON.parse(await rawSource(tag.replace('/LICENSE', `/packages/${name.split('/').at(-1)}/package.json`)))
    assert.equal(tagged.name, name, id)
    assert.equal(tagged.version, version, id)
    assert.equal(tagged.license, record.license, id)
  }
  if (name === 'react-remove-scroll-bar') {
    const files = execFileSync('tar', ['-tzf', '-'], { input: archive, encoding: 'utf8' })
      .split('\n')
      .filter(path => path.startsWith('package/dist/') || path === 'package/constants/package.json')
      .sort()
    assert.equal(files.length, 25)
    runtime.set(version, files.map(path => [path, sha256(extract(archive, path.slice(8)))]))
  }
  if (id === '@hugeicons/core-free-icons@4.3.0')
    assert.equal(sha256(extract(archive, 'README.md')), '9927f1a355f2289ed44e8df9b0a5c0926a25b623129e47d7e0cf1d241782929e')
  process.stdout.write(`Verified npm archive and source evidence for ${id}\n`)
}

const comment = JSON.parse(await bytes('https://api.github.com/repos/theKashey/react-remove-scroll-bar/issues/comments/7572704424'))
assert.equal(comment.html_url, ownerComment)
assert.equal(comment.author_association, 'OWNER')
assert.equal(comment.user.login, 'theKashey')
assert.equal(sha256(comment.body), ownerCommentDigest)

const entries = Object.entries(policy)
for (let i = 0; i < entries.length; i += 4)
  await Promise.all(entries.slice(i, i + 4).map(check))
assert.ok(runtime.has('2.3.8'))
assert.deepEqual(runtime.get('2.3.8'), runtime.get('2.3.9'))
process.stdout.write('Confirmed the owner statement and all 25 scroll-bar runtime and type files.\n')
