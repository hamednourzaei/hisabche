import fs from 'node:fs'
import path from 'node:path'

function walk(dir, match) {
  const res = []
  if (!fs.existsSync(dir)) return res
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory() && e.name !== 'node_modules' && e.name !== '.next') {
      res.push(...walk(p, match))
    } else if (e.isFile() && match(e.name, p)) {
      res.push(p.replace(/\\/g, '/'))
    }
  }
  return res
}

const webPages = walk('apps/web/app', (n) => n === 'page.tsx')
const adminPages = walk('apps/admin/app', (n) => n === 'page.tsx')
const uiFiles = walk(
  'packages/ui/src/components/ui',
  (n) => n.endsWith('.tsx') && !n.includes('.test.'),
)
const tokenFiles = walk(
  'packages/design-tokens/src',
  (n) => n.endsWith('.ts') || n.endsWith('.css'),
)
const appShellSrc = fs.readFileSync('packages/app-shell/src/app/app.tsx', 'utf8')
const shellRoutes = [...appShellSrc.matchAll(/path:\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
const indSrc = fs.readFileSync('packages/validation/src/schemas/industry-profiles.ts', 'utf8')
const indKeys = [...indSrc.matchAll(/^\s*([a-z0-9_]+):\s*\{/gm)]
  .map((m) => m[1])
  .filter((k) => !['capabilities', 'defaults', 'ui', 'meta'].includes(k))

console.log(
  JSON.stringify(
    {
      webPageCount: webPages.length,
      webPages,
      adminPageCount: adminPages.length,
      adminPages,
      shellRouteCount: shellRoutes.length,
      shellRoutes,
      uiComponentFileCount: uiFiles.length,
      tokenFiles,
      industryCount: indKeys.length,
    },
    null,
    2,
  ),
)
