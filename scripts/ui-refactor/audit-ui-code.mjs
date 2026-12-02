import fs from 'node:fs'
import path from 'node:path'

function walk(dir) {
  const res = []
  if (!fs.existsSync(dir)) return res
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory() && e.name !== 'node_modules' && e.name !== '__tests__') res.push(...walk(p))
    else if (e.isFile() && /\.(tsx?|css)$/.test(e.name) && !e.name.includes('.test.')) {
      res.push(p.replace(/\\/g, '/'))
    }
  }
  return res
}

const files = [...walk('packages/ui/src'), ...walk('packages/app-shell/src')]

const rawHexFiles = []
const tailwindPaletteFiles = []
const physicalDirFiles = []
const rawSelectFiles = []
const hoverOnlyFiles = []
const hubContainers = []

const hexRe = /#[0-9a-fA-F]{3,8}\b/g
const twPaletteRe =
  /\b(?:bg|text|border)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g
const physicalRe = /\b(?:ml|mr|pl|pr|left|right|text-left|text-right|border-l|border-r)-/g
const rawSelectRe = /<select[\s>]/g

for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  const isTokenStyle = f.includes('globals.css') || f.includes('receipt-html') || f.includes('pdf')
  if (!isTokenStyle) {
    const hexes = s.match(hexRe)
    if (hexes && hexes.length > 0) rawHexFiles.push({ file: f, count: hexes.length })
    const tw = s.match(twPaletteRe)
    if (tw && tw.length > 0) tailwindPaletteFiles.push({ file: f, count: tw.length })
  }
  const phys = s.match(physicalRe)
  if (phys && phys.length > 0) physicalDirFiles.push({ file: f, count: phys.length })
  const sel = s.match(rawSelectRe)
  if (sel && sel.length > 0) rawSelectFiles.push({ file: f, count: sel.length })
  if (/group-hover:|hover:opacity-100/.test(s)) hoverOnlyFiles.push(f)
  if (f.includes('container') || f.includes('hub')) {
    const hasPageHub = /PageHub/.test(s)
    const hasHubTabs = /HubTabs/.test(s)
    const hasSegmented = /SegmentedControl/.test(s)
    const hasTabs = /<Tabs[\s>]/.test(s)
    hubContainers.push({ file: f, hasPageHub, hasHubTabs, hasSegmented, hasTabs })
  }
}

console.log(
  JSON.stringify(
    {
      scannedFiles: files.length,
      rawHexFileCount: rawHexFiles.length,
      rawHexTop10: rawHexFiles.sort((a, b) => b.count - a.count).slice(0, 10),
      tailwindPaletteFileCount: tailwindPaletteFiles.length,
      tailwindPaletteTop10: tailwindPaletteFiles.sort((a, b) => b.count - a.count).slice(0, 10),
      physicalDirFileCount: physicalDirFiles.length,
      physicalDirTop10: physicalDirFiles.sort((a, b) => b.count - a.count).slice(0, 10),
      rawSelectFiles,
      hoverOnlyCount: hoverOnlyFiles.length,
      hubContainerCount: hubContainers.length,
    },
    null,
    2,
  ),
)
