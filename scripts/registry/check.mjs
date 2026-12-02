#!/usr/bin/env node
/**
 * Hisabche Live Product Surface Registry — Freshness & Dead-Path Checker
 *
 * For each shard in docs/registry/*.md (excluding INDEX.md):
 *  1. Reads header metadata: scope_paths, last_verified_commit, last_verified_date, entry_count
 *  2. Compares `git diff --name-only <last_verified_commit>..HEAD` against scope_paths
 *     and reports FRESH or STALE + changed files.
 *  3. Verifies every registered file path in the table (`path:symbol` column) exists on disk.
 *  4. Prints a concise summary (one line per shard + changed files / dead paths).
 */

import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const ROOT = process.cwd()
const REGISTRY_DIR = path.join(ROOT, 'docs', 'registry')

function globToRegex(glob) {
  let g = glob.trim().replace(/\\/g, '/')
  // Escape regex specials except * and ?
  g = g.replace(/[.+^${}()|[\]]/g, '\\$&')
  g = g.replace(/\*\*\//g, '(?:.+/)?')
  g = g.replace(/\*\*/g, '.*')
  g = g.replace(/\*/g, '[^/]*')
  g = g.replace(/\?/g, '[^/]')
  return new RegExp(`^${g}$`)
}

function parseHeader(content) {
  const lines = content.split(/\r?\n/).slice(0, 25)
  const meta = {
    scope_paths: [],
    last_verified_commit: '',
    last_verified_date: '',
    entry_count: 0,
  }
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

function extractTablePaths(content) {
  const paths = new Set()
  const lines = content.split(/\r?\n/)
  for (const line of lines) {
    if (!line.startsWith('|')) continue
    const cols = line.split('|').map((c) => c.trim())
    // Expected columns: | ID | name | kind | platforms | path:symbol | ...
    if (cols.length < 7) continue
    const id = cols[1]
    if (!id || id === 'ID' || /^-+$/.test(id)) continue
    const pathCell = cols[5] || ''
    // Extract backticked or bare paths like apps/web/.../page.tsx:Symbol or docs/foo.sql:L10
    const tokens = pathCell.split(/[\s,;]+/)
    for (const raw of tokens) {
      const cleaned = raw.replace(/^`|`$/g, '').trim()
      if (!cleaned || cleaned === '-' || cleaned === 'N/A' || cleaned === '—') continue
      const filePart = cleaned.split(':')[0].split('#')[0]
      if (filePart.includes('/') && /\.[a-z0-9]+$/i.test(filePart)) {
        paths.add(filePart)
      }
    }
  }
  return [...paths]
}

function getChangedFilesSince(commit) {
  if (!commit) return null
  try {
    const out = execSync(`git diff --name-only ${commit}..HEAD`, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return out
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/\\/g, '/'))
      .filter(Boolean)
  } catch {
    return null
  }
}

function main() {
  if (!fs.existsSync(REGISTRY_DIR)) {
    console.error('ERROR: docs/registry directory does not exist.')
    process.exit(1)
  }

  const head = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim()
  const files = fs
    .readdirSync(REGISTRY_DIR)
    .filter((f) => f.endsWith('.md') && f !== 'INDEX.md')
    .sort()

  let hasIssues = false
  const diffCache = new Map()

  console.log(`Registry Check @ HEAD ${head} (${files.length} shards)`)
  console.log('---')

  for (const file of files) {
    const fullPath = path.join(REGISTRY_DIR, file)
    const content = fs.readFileSync(fullPath, 'utf8')
    const meta = parseHeader(content)
    const scopeRegexes = meta.scope_paths.map(globToRegex)

    let changedInScope = []
    let staleReason = ''

    if (!meta.last_verified_commit) {
      staleReason = 'missing last_verified_commit'
    } else {
      if (!diffCache.has(meta.last_verified_commit)) {
        diffCache.set(meta.last_verified_commit, getChangedFilesSince(meta.last_verified_commit))
      }
      const changed = diffCache.get(meta.last_verified_commit)
      if (changed === null) {
        staleReason = `invalid commit ${meta.last_verified_commit}`
      } else if (scopeRegexes.length > 0) {
        changedInScope = changed.filter((cf) => scopeRegexes.some((rx) => rx.test(cf)))
      }
    }

    const referencedPaths = extractTablePaths(content)
    const deadPaths = referencedPaths.filter((p) => !fs.existsSync(path.join(ROOT, p)))

    const isStale = Boolean(staleReason) || changedInScope.length > 0
    const status = isStale ? 'STALE' : 'FRESH'
    if (deadPaths.length > 0) hasIssues = true

    console.log(
      `${file}: ${status} | entries=${meta.entry_count} | commit=${meta.last_verified_commit || 'none'} | changed=${changedInScope.length} | dead_paths=${deadPaths.length}${staleReason ? ` (${staleReason})` : ''}`,
    )

    if (changedInScope.length > 0) {
      for (const cf of changedInScope) {
        console.log(`  ~ changed: ${cf}`)
      }
    }
    if (deadPaths.length > 0) {
      for (const dp of deadPaths) {
        console.log(`  ! dead_path: ${dp}`)
      }
    }
  }

  if (hasIssues) {
    console.error('\nFAILED: Dead paths detected in registry.')
    process.exit(1)
  }
}

main()
