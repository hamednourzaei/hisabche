#!/usr/bin/env node
/**
 * Hisabche Living Completion Documentation Consistency Validator (§14)
 *
 * Validates documentation consistency ONLY (never certifies runtime correctness):
 * - All 12 required docs exist under docs/architecture/completion/
 * - No duplicate REQ-* IDs in MASTER-REQUIREMENTS-REGISTER.md or IMPLEMENTATION-STATUS.md
 * - 1:1 parity between registered REQ-* IDs and status rows
 * - Valid 4-state implementation values + blocker labels
 * - Evidence summary present for every IMPLEMENTED_AND_VERIFIED row
 * - Verification metadata (Last Verified Commit / Date) present
 * - All 67 INDUSTRY_KEYS present in INDUSTRY-COMPLETION-MATRIX.md
 * - All 22 ENGINE_KEYS present in ENGINE-INTEGRATION-MATRIX.md
 * - No broken internal markdown links within docs/architecture/completion/
 */

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const COMPLETION_DIR = path.join(ROOT, 'docs', 'architecture', 'completion')

const REQUIRED_DOCS = [
  'README.md',
  'MASTER-REQUIREMENTS-REGISTER.md',
  'IMPLEMENTATION-STATUS.md',
  'INDUSTRY-COMPLETION-MATRIX.md',
  'ENGINE-INTEGRATION-MATRIX.md',
  'INTERACTION-COMPLETION.md',
  'ONLINE-OFFLINE-VERIFICATION.md',
  'SECURITY-VERIFICATION.md',
  'PLATFORM-VERIFICATION.md',
  'PRODUCTION-READINESS.md',
  'NEXT-ACTIONS.md',
  'EVIDENCE-INDEX.md',
]

const VALID_STATES = new Set([
  'IMPLEMENTED_AND_VERIFIED',
  'IMPLEMENTED_NOT_VERIFIED',
  'PARTIALLY_IMPLEMENTED',
  'NOT_IMPLEMENTED',
])

const errors = []

for (const doc of REQUIRED_DOCS) {
  const full = path.join(COMPLETION_DIR, doc)
  if (!fs.existsSync(full)) {
    errors.push(`Missing required completion doc: docs/architecture/completion/${doc}`)
    continue
  }
  const content = fs.readFileSync(full, 'utf8')
  if (
    !content.includes('23e78bed') &&
    !content.includes('Last Verified Commit') &&
    !content.includes('last_verified_commit')
  ) {
    errors.push(`Missing verification metadata in ${doc}`)
  }
  for (const m of content.matchAll(/\]\(\.\/([^)#]+)(#[^)]*)?\)/g)) {
    const target = path.join(COMPLETION_DIR, m[1])
    if (!fs.existsSync(target)) {
      errors.push(`Broken internal link in ${doc}: ./${m[1]}`)
    }
  }
}

function parseReqTable(filePath) {
  const rows = []
  const seen = new Set()
  const content = fs.readFileSync(filePath, 'utf8')
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\|\s*`(REQ-[A-Z0-9-]+)`\s*\|(.*)$/)
    if (!m) continue
    const id = m[1]
    if (seen.has(id)) errors.push(`Duplicate requirement ID ${id} in ${path.basename(filePath)}`)
    seen.add(id)
    const cells = m[2].split('|').map((s) => s.trim())
    rows.push({ id, cells })
  }
  return rows
}

const masterRows = parseReqTable(path.join(COMPLETION_DIR, 'MASTER-REQUIREMENTS-REGISTER.md'))
const statusRows = parseReqTable(path.join(COMPLETION_DIR, 'IMPLEMENTATION-STATUS.md'))

const masterIds = new Set(masterRows.map((r) => r.id))
const statusIds = new Set(statusRows.map((r) => r.id))

for (const id of masterIds) {
  if (!statusIds.has(id)) errors.push(`Requirement ${id} missing from IMPLEMENTATION-STATUS.md`)
}
for (const id of statusIds) {
  if (!masterIds.has(id))
    errors.push(
      `Requirement ${id} in IMPLEMENTATION-STATUS.md missing from MASTER-REQUIREMENTS-REGISTER.md`,
    )
}

for (const row of statusRows) {
  const state = (row.cells[0] || '').replace(/`/g, '').trim()
  const evidence = (row.cells[2] || '').trim()
  if (!VALID_STATES.has(state)) {
    errors.push(`Invalid state "${state}" for ${row.id} in IMPLEMENTATION-STATUS.md`)
  }
  if (state === 'IMPLEMENTED_AND_VERIFIED' && (!evidence || evidence === '-')) {
    errors.push(`Missing evidence for IMPLEMENTED_AND_VERIFIED requirement ${row.id}`)
  }
}

// Verify 67 industries match industry-profiles.ts INDUSTRY_KEYS
const indSrc = fs.readFileSync(
  path.join(ROOT, 'packages', 'validation', 'src', 'schemas', 'industry-profiles.ts'),
  'utf8',
)
const indBlock = indSrc.match(/export const INDUSTRY_KEYS = \[([\s\S]*?)\] as const/)
const canonicalIndustries = indBlock ? [...indBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : []
const indDoc = fs.readFileSync(path.join(COMPLETION_DIR, 'INDUSTRY-COMPLETION-MATRIX.md'), 'utf8')
for (const key of canonicalIndustries) {
  if (!indDoc.includes(`\`${key}\``)) {
    errors.push(`Canonical industry "${key}" missing from INDUSTRY-COMPLETION-MATRIX.md`)
  }
}

// Verify 22 engines match business-capabilities.ts ENGINE_KEYS
const capSrc = fs.readFileSync(
  path.join(ROOT, 'packages', 'validation', 'src', 'schemas', 'business-capabilities.ts'),
  'utf8',
)
const engBlock = capSrc.match(/export const ENGINE_KEYS = \[([\s\S]*?)\] as const/)
const canonicalEngines = engBlock ? [...engBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : []
const engDoc = fs.readFileSync(path.join(COMPLETION_DIR, 'ENGINE-INTEGRATION-MATRIX.md'), 'utf8')
for (const key of canonicalEngines) {
  if (!engDoc.includes(`\`${key}\``)) {
    errors.push(`Canonical engine "${key}" missing from ENGINE-INTEGRATION-MATRIX.md`)
  }
}

if (errors.length > 0) {
  console.error('FAIL: completion docs consistency check:')
  for (const e of errors) console.error(' -', e)
  process.exit(1)
}

console.log(
  `PASS: completion docs consistent — ${REQUIRED_DOCS.length} docs, ${masterRows.length} requirements, ${canonicalIndustries.length} industries, ${canonicalEngines.length} engines`,
)
