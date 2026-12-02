#!/usr/bin/env node
/**
 * Machine-extraction script for Hisabche Live Product Surface Registry.
 * Scans routes, UI components/actions, Fastify APIs, SQL migrations, domain cores,
 * sync/offline, and capabilities/permissions into scripts/registry/.extracted/*.json
 */

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, 'scripts', 'registry', '.extracted')
fs.mkdirSync(OUT_DIR, { recursive: true })

function walk(dir, filterFn = () => true) {
  const fullDir = path.join(ROOT, dir)
  if (!fs.existsSync(fullDir)) return []
  const res = []
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.next' ||
      entry.name === 'dist' ||
      entry.name === '.git'
    )
      continue
    const rel = path.posix.join(dir.replace(/\\/g, '/'), entry.name)
    if (entry.isDirectory()) {
      res.push(...walk(rel, filterFn))
    } else if (filterFn(rel)) {
      res.push(rel)
    }
  }
  return res
}

function readLines(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8').split(/\r?\n/)
}

function writeOut(name, data) {
  fs.writeFileSync(path.join(OUT_DIR, name), JSON.stringify(data, null, 2), 'utf8')
}

// 1. UI Routes
function extractUiRoutes() {
  const webPages = walk('apps/web/app', (f) => /\/page\.tsx$/.test(f)).map((f) => {
    const lines = readLines(f)
    let symbol = 'default'
    let lineNo = 1
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/export\s+default\s+(?:async\s+)?function\s+(\w+)/)
      if (m) {
        symbol = m[1]
        lineNo = i + 1
        break
      }
    }
    const route =
      f
        .replace(/^apps\/web\/app\/\[lang\]/, '')
        .replace(/\/page\.tsx$/, '')
        .replace(/\/\([^)]+\)/g, '') || '/'
    return { surface: 'web', route, file: f, symbol, line: lineNo }
  })

  const adminPages = walk('apps/admin/app', (f) => /\/page\.tsx$/.test(f)).map((f) => {
    const lines = readLines(f)
    let symbol = 'default'
    let lineNo = 1
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/export\s+default\s+(?:async\s+)?function\s+(\w+)/)
      if (m) {
        symbol = m[1]
        lineNo = i + 1
        break
      }
    }
    const route =
      f
        .replace(/^apps\/admin\/app\/\[lang\]/, '')
        .replace(/\/page\.tsx$/, '')
        .replace(/\/\([^)]+\)/g, '') || '/'
    return { surface: 'admin', route, file: f, symbol, line: lineNo }
  })

  const appShellRoutes = []
  const appShellFile = 'packages/app-shell/src/app/app.tsx'
  if (fs.existsSync(path.join(ROOT, appShellFile))) {
    const lines = readLines(appShellFile)
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/<Route\s+path=["']([^"']+)["'][^>]*element=\{([^}]+)\}/)
      if (m) {
        appShellRoutes.push({
          surface: 'app-shell (desktop+mobile)',
          route: m[1],
          element: m[2].trim().slice(0, 80),
          file: appShellFile,
          line: i + 1,
        })
      }
    }
  }

  const mobileFiles = walk('apps/mobile/app', (f) => /\.(ts|tsx)$/.test(f))
  const desktopFiles = walk('apps/desktop/src', (f) => /\.(ts|tsx)$/.test(f))

  writeOut('ui-routes.json', { webPages, adminPages, appShellRoutes, mobileFiles, desktopFiles })
}

// 2. UI Components
function extractUiComponents() {
  const uiFiles = walk(
    'packages/ui/src/components/ui',
    (f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f),
  )
  const components = []
  for (const f of uiFiles) {
    const lines = readLines(f)
    const exports = []
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^export\s+(?:function|const|class)\s+([A-Z]\w+)/)
      if (m) exports.push({ symbol: m[1], line: i + 1 })
    }
    if (exports.length > 0) {
      components.push({ file: f, exports })
    }
  }
  const appShellFiles = walk(
    'packages/app-shell/src',
    (f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f),
  )
  writeOut('ui-components.json', { count: components.length, components, appShellFiles })
}

// 3. UI Actions (containers / pages with interactive bindings, t() keys, mutations)
function extractUiActions() {
  const files = [
    ...walk('packages/ui/src/components/ui', (f) => /\.tsx$/.test(f) && !/\.test\./.test(f)),
    ...walk('apps/admin/app', (f) => /\.tsx$/.test(f) && !/\.test\./.test(f)),
  ]
  const containers = []
  for (const f of files) {
    const content = fs.readFileSync(path.join(ROOT, f), 'utf8')
    const lines = content.split(/\r?\n/)
    const actions = []
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (
        /(onClick|onSubmit|useMutation|mutateAsync|HubTabs|SegmentedControl|DataTable|<Button)/.test(
          line,
        )
      ) {
        const tMatch = line.match(/t\(['"]([^'"]+)['"]/)
        const fnMatch = line.match(/(?:onClick|onSubmit)=\{\(?[^}]*?(\w+)\(?/)
        actions.push({
          line: i + 1,
          kind: /onSubmit/.test(line)
            ? 'submit'
            : /useMutation|mutateAsync/.test(line)
              ? 'mutation'
              : /HubTabs|SegmentedControl/.test(line)
                ? 'tab'
                : 'action',
          i18n: tMatch ? tMatch[1] : null,
          handler: fnMatch ? fnMatch[1] : null,
          snippet: line.trim().slice(0, 100),
        })
      }
    }
    if (actions.length > 0) {
      // keep summary + first 15 actions per file to stay compact
      const apiHooks = [
        ...new Set([...content.matchAll(/\b(use[A-Z]\w+(?:Mutation|Query)?)\b/g)].map((m) => m[1])),
      ].slice(0, 15)
      containers.push({
        file: f,
        actionCount: actions.length,
        apiHooks,
        sampleActions: actions.slice(0, 15),
      })
    }
  }
  writeOut('ui-actions.json', { fileCount: containers.length, containers })
}

// 4. Backend API
function extractBackendApi() {
  const indexFile = 'backend/src/index.ts'
  const prefixes = []
  if (fs.existsSync(path.join(ROOT, indexFile))) {
    const lines = readLines(indexFile)
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/register\(\s*(\w+).*?prefix:\s*['"]([^'"]+)['"]/)
      if (m) prefixes.push({ symbol: m[1], prefix: m[2], line: i + 1 })
    }
  }

  const routeFiles = walk('backend/src/routes', (f) => /\.ts$/.test(f) && !/\.test\./.test(f))
  const routes = []
  for (const f of routeFiles) {
    const content = fs.readFileSync(path.join(ROOT, f), 'utf8')
    const lines = content.split(/\r?\n/)
    const endpoints = []
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(
        /(?:fastify|app|server)\.(get|post|put|patch|delete)\s*(?:<[^>]*>)?\s*\(\s*['"`]([^'"`]+)['"`]/i,
      )
      if (m) {
        const windowText = lines.slice(i, Math.min(i + 20, lines.length)).join('\n')
        const capMatch = windowText.match(/requireCapability\(\s*['"]([^'"]+)['"]\s*\)/)
        const wsCtx = /requireWorkspaceContext/.test(windowText)
        const adminAuth = /requirePlatformAdmin|requireAdmin/.test(windowText)
        endpoints.push({
          method: m[1].toUpperCase(),
          path: m[2],
          line: i + 1,
          workspaceContext: wsCtx,
          capability: capMatch ? capMatch[1] : null,
          platformAdmin: adminAuth,
        })
      }
    }
    const imports = [
      ...new Set([...content.matchAll(/from\s+['"]([^'"]*services[^'"]*)['"]/g)].map((m) => m[1])),
    ]
    routes.push({ file: f, endpointCount: endpoints.length, serviceImports: imports, endpoints })
  }
  writeOut('backend-api.json', { prefixes, routeFiles: routes.length, routes })
}

// 5. DB Schema
function extractDbSchema() {
  const sqlFiles = walk('docs', (f) => /\.sql$/i.test(f) && !/VERIFY-|FINDING-|_dump/i.test(f))
  const tables = {}
  const functions = {}
  const triggers = []
  const rlsTables = new Set()

  for (const f of sqlFiles) {
    const lines = readLines(f)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const tMatch = line.match(
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?("?[\w.]+"?)/i,
      )
      if (tMatch) {
        const name = tMatch[1].replace(/"/g, '')
        if (!tables[name]) tables[name] = { name, definedIn: `${f}:${i + 1}`, migrations: [] }
        tables[name].migrations.push(`${f}:${i + 1}`)
      }
      const fnMatch = line.match(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?(\w+)\s*\(/i)
      if (fnMatch) {
        const name = fnMatch[1]
        if (!functions[name]) functions[name] = { name, definedIn: `${f}:${i + 1}`, migrations: [] }
        functions[name].migrations.push(`${f}:${i + 1}`)
      }
      const trMatch = line.match(/CREATE\s+(?:CONSTRAINT\s+)?TRIGGER\s+(\w+)/i)
      if (trMatch) {
        triggers.push({ name: trMatch[1], file: f, line: i + 1 })
      }
      const rlsMatch = line.match(
        /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?(\w+)\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i,
      )
      if (rlsMatch) {
        rlsTables.add(rlsMatch[1])
      }
    }
  }
  writeOut('db-schema.json', {
    sqlFileCount: sqlFiles.length,
    tableCount: Object.keys(tables).length,
    functionCount: Object.keys(functions).length,
    triggerCount: triggers.length,
    rlsTableCount: rlsTables.size,
    tables: Object.values(tables),
    functions: Object.values(functions),
    triggers,
    rlsTables: [...rlsTables],
  })
}

// 6. Domain Core + Sync/Offline + Capabilities
function extractSharedAndCore() {
  const services = walk('backend/src/services', (f) => /\.ts$/.test(f) && !/\.test\./.test(f)).map(
    (f) => {
      const lines = readLines(f)
      const exports = []
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(/^export\s+(?:async\s+)?(?:function|class|const)\s+(\w+)/)
        if (m) exports.push({ symbol: m[1], line: i + 1 })
      }
      return { file: f, exports }
    },
  )

  const apiHooks = walk('packages/api/src', (f) => /\.ts$/.test(f) && !/\.test\./.test(f))
  const validationFiles = walk(
    'packages/validation/src',
    (f) => /\.ts$/.test(f) && !/\.test\./.test(f),
  )
  const localEngineFiles = walk(
    'packages/local-engine/src',
    (f) => /\.ts$/.test(f) && !/\.test\./.test(f),
  ).map((f) => {
    const lines = readLines(f)
    const exports = []
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(
        /^export\s+(?:async\s+)?(?:function|class|const|type|interface)\s+(\w+)/,
      )
      if (m) exports.push({ symbol: m[1], line: i + 1 })
    }
    return { file: f, exports }
  })
  const syncFiles = walk('packages/sync/src', (f) => /\.ts$/.test(f) && !/\.test\./.test(f)).map(
    (f) => {
      const lines = readLines(f)
      const exports = []
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(
          /^export\s+(?:async\s+)?(?:function|class|const|type|interface)\s+(\w+)/,
        )
        if (m) exports.push({ symbol: m[1], line: i + 1 })
      }
      return { file: f, exports }
    },
  )

  const rbacFiles = [
    ...walk('backend/src/utils', (f) => /rbac|capabilit|permission/i.test(f)),
    ...walk('backend/src/middleware', (f) => /\.ts$/.test(f) && !/\.test\./.test(f)),
    ...walk('packages/ui-contract/src', (f) => /\.ts$/.test(f) && !/\.test\./.test(f)),
  ]

  writeOut('domain-core.json', {
    serviceCount: services.length,
    services,
    apiHooks,
    validationFiles,
  })
  writeOut('sync-offline.json', { localEngineFiles, syncFiles })
  writeOut('capabilities-permissions.json', { rbacFiles })
}

extractUiRoutes()
extractUiComponents()
extractUiActions()
extractBackendApi()
extractDbSchema()
extractSharedAndCore()
console.log('Extraction complete -> scripts/registry/.extracted/')
