#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import ts from 'typescript'

const ROOT = process.cwd()
const req = createRequire(import.meta.url)
const moduleCache = new Map()

function resolveTs(specifier, fromDir) {
  if (specifier.startsWith('@hisabche/')) {
    const pkg = specifier.slice('@hisabche/'.length)
    const cand = path.join(ROOT, 'packages', pkg, 'src', 'index.ts')
    if (fs.existsSync(cand)) return cand
  }
  if (specifier.startsWith('.')) {
    const base = path.resolve(fromDir, specifier)
    for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
      if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand
    }
  }
  return null
}

function loadTsModule(filePath) {
  const abs = path.resolve(filePath)
  if (moduleCache.has(abs)) return moduleCache.get(abs).exports
  const mod = { exports: {} }
  moduleCache.set(abs, mod)

  const src = fs.readFileSync(abs, 'utf8').replace(/^#![^\n]*\n/, '')
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: abs,
  })

  const dir = path.dirname(abs)
  const modRequire = createRequire(abs)
  const localRequire = (spec) => {
    const resolved = resolveTs(spec, dir)
    if (resolved) return loadTsModule(resolved)
    return modRequire(spec)
  }

  const fn = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`,
    {
      filename: abs,
    },
  ).runInThisContext()
  fn(mod.exports, localRequire, mod, abs, dir)
  return mod.exports
}

loadTsModule(path.join(ROOT, 'scripts', 'lifecycle', 'check-capability-completeness.ts'))
