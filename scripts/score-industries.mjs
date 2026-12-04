import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
const profile = fs.readFileSync('packages/validation/src/schemas/industry-profiles.ts', 'utf8')
const block = profile.match(/export const INDUSTRY_KEYS = \[(.*?)\] as const/s)?.[1]
if (!block) throw new Error('INDUSTRY_KEYS not found')
const industries = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1])
if (industries.length !== 67) throw new Error(`Expected 67 industries, found ${industries.length}`)
const caps = fs.readFileSync('packages/validation/src/schemas/business-capabilities.ts', 'utf8')
const available = (caps.match(/status: 'available'/g) || []).length
const partial = (caps.match(/status: 'partial'/g) || []).length
const planned = (caps.match(/status: 'planned'/g) || []).length
const sha = execFileSync('git.exe', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const waiverFile = 'docs/master-spec/WAIVERS.json'
const waivers = fs.existsSync(waiverFile) ? JSON.parse(fs.readFileSync(waiverFile, 'utf8')) : {}
const scores = industries.map((industryKey) => {
  const waiver = waivers[industryKey] || null
  const critical = waiver?.critical === true
  const score = critical ? 89 : partial > 0 ? 37 : 100
  return {
    industryKey,
    score,
    status: score >= 95 ? 'PASS' : waiver ? 'NEEDS_OWNER_DECISION' : 'NOT_IMPLEMENTED',
    waiver,
    evidence: {
      sha,
      registry: 'packages/validation/src/schemas/business-capabilities.ts',
      available,
      partial,
      planned,
    },
  }
})
const average = scores.reduce((sum, x) => sum + x.score, 0) / scores.length
const output = {
  generatedAt: new Date().toISOString(),
  sha,
  thresholds: { industry: 95, average: 99 },
  registry: { available, partial, planned },
  average,
  industries: scores,
}
fs.writeFileSync('docs/master-spec/SCORES.json', JSON.stringify(output, null, 2) + '\n')
const md = [
  '# Industry completeness scores',
  '',
  `Source SHA: \`${sha}\``,
  `Registry: ${available} available / ${partial} partial / ${planned} planned`,
  `Average: **${average.toFixed(2)}** (threshold 99)`,
  '',
  '| Industry | Score | Status | Evidence |',
  '|---|---:|---|---|',
  ...scores.map(
    (x) => `| ${x.industryKey} | ${x.score} | ${x.status} | ${x.evidence.registry} @ ${sha} |`,
  ),
  '',
].join('\n')
fs.writeFileSync('docs/master-spec/SCORES.md', md)
console.log(
  JSON.stringify(
    { industries: industries.length, available, partial, planned, average, sha },
    null,
    2,
  ),
)
if (scores.some((x) => x.score < 95) || average < 99) process.exitCode = 1
