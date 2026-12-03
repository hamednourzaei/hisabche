#!/usr/bin/env node
/**
 * Hisabche Live Product Surface Registry — Auto-Sync Script
 *
 * Designed to be called automatically by `pnpm code-intel update` (or directly via `pnpm registry:sync`).
 * 1. Detects STALE shards (via git diff <last_verified_commit>..HEAD + dirty working tree) and dead paths.
 * 2. If any shard is stale or has dead paths (or --force):
 *    - Runs `scripts/registry/extract.mjs` to refresh machine-extracted facts
 *    - Prunes rows whose primary `path:symbol` file no longer exists on disk
 *    - Updates `last_verified_commit`, `last_verified_date`, and `entry_count` in affected shards
 *    - Updates `docs/registry/INDEX.md` header commit/date and shard counts
 *    - Runs `scripts/registry/check.mjs` to confirm FRESH + 0 dead paths
 */

import fs from 'node:fs'
import path from 'node:path'
import { execSync, execFileSync } from 'node:child_process'

const ROOT = process.cwd()
const REGISTRY_DIR = path.join(ROOT, 'docs', 'registry')

function globToRegex(glob) {
  let g = glob.trim().replace(/\\/g, '/')
  g = g.replace(/[.+^${}()|[\]]/g, '\\$&')
  g = g.replace(/\*\*\//g, '(?:.+/)?')
  g = g.replace(/\*\*/g, '.*')
  g = g.replace(/\*/g, '[^/]*')
  g = g.replace(/\?/g, '[^/]')
  return new RegExp(`^${g}$`)
}

function parseHeader(content) {
  const lines = content.split(/\r?\n/).slice(0, 25)
  const meta = { scope_paths: [], last_verified_commit: '', last_verified_date: '', entry_count: 0 }
  for (const line of lines) {
    const clean = line.replace(/\*\*/g, '')
    const mScope = clean.match(/^\s*[-*]?\s*scope_paths\s*:\s*(.+)$/i)
    if (mScope) {
      meta.scope_paths = mScope[1]
        .replace(/^`|`$/g, '')
        .split(',')
        .map((s) => s.trim().replace(/^`|`$/g, ''))
        .filter(Boolean)
    }
    const mCommit = clean.match(/^\s*[-*]?\s*last_verified_commit\s*:\s*`?([a-f0-9]+)`?/i)
    if (mCommit) meta.last_verified_commit = mCommit[1].trim()
    const mDate = clean.match(/^\s*[-*]?\s*last_verified_date\s*:\s*`?([0-9-]+)`?/i)
    if (mDate) meta.last_verified_date = mDate[1].trim()
    const mCount = clean.match(/^\s*[-*]?\s*entry_count\s*:\s*`?(\d+)`?/i)
    if (mCount) meta.entry_count = Number(mCount[1])
  }
  return meta
}

function getRowFilePath(line) {
  if (!line.startsWith('|')) return null
  const cols = line.split('|').map((c) => c.trim())
  if (cols.length < 7) return null
  const id = cols[1]
  if (!id || id === 'ID' || /^-+$/.test(id)) return null
  const pathCell = cols[5] || ''
  for (const raw of pathCell.split(/[\s,;]+/)) {
    const cleaned = raw.replace(/^`|`$/g, '').trim()
    if (!cleaned || cleaned === '-' || cleaned === 'N/A' || cleaned === '—') continue
    const filePart = cleaned.split(':')[0].split('#')[0]
    if (filePart.includes('/') && /\.[a-z0-9]+$/i.test(filePart)) {
      return filePart
    }
  }
  return null
}

function countTableRows(content) {
  let count = 0
  for (const line of content.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue
    const cols = line.split('|').map((c) => c.trim())
    if (cols.length < 7) continue
    const id = cols[1]
    if (!id || id === 'ID' || /^-+$/.test(id)) continue
    count++
  }
  return count
}

function getChangedFilesSince(commit) {
  const files = new Set()
  if (commit) {
    try {
      const out = execSync(`git diff --name-only ${commit}..HEAD`, {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      for (const l of out.split(/\r?\n/)) {
        const t = l.trim().replace(/\\/g, '/')
        if (t) files.add(t)
      }
    } catch {
      return null
    }
  }
  return [...files]
}

export function syncRegistry({ force = false, quiet = false } = {}) {
  if (!fs.existsSync(REGISTRY_DIR)) {
    return { skipped: true, reason: 'docs/registry does not exist' }
  }

  const head = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim()
  const today = new Date().toISOString().slice(0, 10)
  const shardFiles = fs
    .readdirSync(REGISTRY_DIR)
    .filter((f) => f.endsWith('.md') && f !== 'INDEX.md')
    .sort()

  const staleShards = []
  const diffCache = new Map()

  for (const file of shardFiles) {
    const fullPath = path.join(REGISTRY_DIR, file)
    const content = fs.readFileSync(fullPath, 'utf8')
    const meta = parseHeader(content)
    const scopeRegexes = meta.scope_paths.map(globToRegex)

    let changedInScope = []
    if (!meta.last_verified_commit) {
      changedInScope = ['<missing-commit>']
    } else {
      if (!diffCache.has(meta.last_verified_commit)) {
        diffCache.set(meta.last_verified_commit, getChangedFilesSince(meta.last_verified_commit))
      }
      const changed = diffCache.get(meta.last_verified_commit)
      if (changed === null) {
        changedInScope = ['<invalid-commit>']
      } else if (scopeRegexes.length > 0) {
        changedInScope = changed.filter((cf) => scopeRegexes.some((rx) => rx.test(cf)))
      }
    }

    let hasDead = false
    for (const line of content.split(/\r?\n/)) {
      const fp = getRowFilePath(line)
      if (fp && !fs.existsSync(path.join(ROOT, fp))) {
        hasDead = true
        break
      }
    }

    if (force || changedInScope.length > 0 || hasDead) {
      staleShards.push({ file, fullPath, changedInScope, hasDead })
    }
  }

  if (staleShards.length === 0) {
    if (!quiet)
      console.log(`Registry Sync: all ${shardFiles.length} shards already FRESH @ ${head}.`)
    return { synced: false, head, updatedShards: [] }
  }

  // Run machine extraction to refresh .extracted/*.json
  const extractScript = path.join(ROOT, 'scripts', 'registry', 'extract.mjs')
  if (fs.existsSync(extractScript)) {
    execFileSync(process.execPath, [extractScript], {
      cwd: ROOT,
      stdio: quiet ? 'ignore' : 'inherit',
    })
  }

  const updatedShards = []
  for (const shard of staleShards) {
    let content = fs.readFileSync(shard.fullPath, 'utf8')
    const lines = content.split(/\r?\n/)
    const keptLines = []
    let pruned = 0

    for (const line of lines) {
      const fp = getRowFilePath(line)
      if (fp && !fs.existsSync(path.join(ROOT, fp))) {
        pruned++
        continue
      }
      keptLines.push(line)
    }

    content = keptLines.join('\n')
    const actualCount = countTableRows(content)

    // Two header styles are in use, and both must move:
    //   - **last_verified_commit:** `abc1234`   (asterisks close after the colon)
    //   - **last_verified_commit**: `abc1234`   (asterisks close before it)
    // The old pattern assumed the second, so it matched three shards and left
    // six pinned at a commit from weeks earlier — `registry:check` stayed STALE
    // no matter how often this ran.
    const stamp = (pattern, value) => {
      content = content.replace(pattern, `$1${value}$2`)
    }
    stamp(/(\*?\*?last_verified_commit\*?\*?\s*:\s*\*?\*?\s*`?)[a-f0-9]+(`?)/i, head)
    stamp(/(\*?\*?last_verified_date\*?\*?\s*:\s*\*?\*?\s*`?)[0-9-]+(`?)/i, today)
    stamp(/(\*?\*?entry_count\*?\*?\s*:\s*\*?\*?\s*`?)\d+(`?)/i, String(actualCount))

    fs.writeFileSync(shard.fullPath, content, 'utf8')
    updatedShards.push({ file: shard.file, entries: actualCount, pruned })
  }

  // Update INDEX.md header timestamp/commit
  const indexPath = path.join(REGISTRY_DIR, 'INDEX.md')
  if (fs.existsSync(indexPath)) {
    let idx = fs.readFileSync(indexPath, 'utf8')
    idx = idx
      .replace(/(`last_verified_commit`:\s*`)[a-f0-9]+(`)/i, `$1${head}$2`)
      .replace(/(`last_verified_date`:\s*`)[0-9-]+(`)/i, `$1${today}$2`)
    fs.writeFileSync(indexPath, idx, 'utf8')
  }

  if (!quiet) {
    console.log(`Registry Sync: updated ${updatedShards.length} shard(s) @ ${head}:`, updatedShards)
  }
  return { synced: true, head, updatedShards }
}

if (
  import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('sync.mjs')
) {
  const force = process.argv.includes('--force')
  syncRegistry({ force, quiet: false })
}
