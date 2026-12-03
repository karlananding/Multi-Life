#!/usr/bin/env node
// Exports every .aseprite/.ase file under raw_assets/ to a packed PNG sprite sheet
// plus a JSON (array) data file under public/assets/, mirroring the folder layout.
//
//   raw_assets/characters/hero.aseprite -> public/assets/characters/hero.png + hero.json
//
// Run locally with `npm run export:assets`. Not part of the build: Vercel never needs Aseprite.
// Set ASEPRITE_PATH to override where Aseprite.exe is looked for.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = path.join(ROOT, 'raw_assets')
const OUT_DIR = path.join(ROOT, 'public', 'assets')
const EXTENSIONS = new Set(['.aseprite', '.ase'])

const win = path.win32
const PF = win.join('C:', 'Program Files')
const PF86 = win.join('C:', 'Program Files (x86)')

function steamLibraryCandidates() {
  const steamRoots = [
    win.join(PF86, 'Steam'),
    win.join(PF, 'Steam'),
  ]
  const candidates = []
  for (const steamRoot of steamRoots) {
    const vdf = path.join(steamRoot, 'steamapps', 'libraryfolders.vdf')
    if (!fs.existsSync(vdf)) continue
    let text
    try {
      text = fs.readFileSync(vdf, 'utf8')
    } catch {
      continue
    }
    for (const match of text.matchAll(/"path"\s+"([^"]+)"/g)) {
      // VDF escapes backslashes ("D:\\\\SteamLibrary"); normalize collapses doubled separators.
      const libPath = win.normalize(match[1])
      candidates.push(win.join(libPath, 'steamapps', 'common', 'Aseprite', 'Aseprite.exe'))
    }
  }
  return candidates
}

function findAseprite() {
  const candidates = []
  if (process.env.ASEPRITE_PATH) candidates.push(process.env.ASEPRITE_PATH)
  candidates.push(
    win.join(PF, 'Aseprite', 'Aseprite.exe'),
    win.join(PF86, 'Aseprite', 'Aseprite.exe'),
    win.join(PF86, 'Steam', 'steamapps', 'common', 'Aseprite', 'Aseprite.exe'),
    win.join(PF, 'Steam', 'steamapps', 'common', 'Aseprite', 'Aseprite.exe'),
    ...steamLibraryCandidates(),
  )
  const found = candidates.find((p) => {
    try {
      return fs.statSync(p).isFile()
    } catch {
      return false
    }
  })
  return { found, candidates }
}

function findSourceFiles(dir) {
  if (!fs.existsSync(dir)) return []
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...findSourceFiles(full))
    else if (EXTENSIONS.has(path.extname(entry.name).toLowerCase())) results.push(full)
  }
  return results.sort()
}

function main() {
  const { found: aseprite, candidates } = findAseprite()
  if (!aseprite) {
    console.error('Error: Aseprite executable not found. Looked in:')
    for (const c of [...new Set(candidates)]) console.error(`  - ${c}`)
    console.error('\nSet the ASEPRITE_PATH environment variable to the full path of Aseprite.exe, e.g.')
    console.error(`  $env:ASEPRITE_PATH = "${win.join('D:', 'Tools', 'Aseprite', 'Aseprite.exe')}"; npm run export:assets`)
    process.exit(1)
  }
  console.log(`Using Aseprite: ${aseprite}`)

  const files = findSourceFiles(SRC_DIR)
  if (files.length === 0) {
    console.log('No .aseprite/.ase files found under raw_assets/. Nothing to export.')
    return
  }

  const ok = []
  const failed = []
  for (const file of files) {
    const rel = path.relative(SRC_DIR, file)
    const relNoExt = rel.slice(0, -path.extname(rel).length)
    const outBase = path.join(OUT_DIR, relNoExt)
    fs.mkdirSync(path.dirname(outBase), { recursive: true })

    const args = [
      '-b',
      file,
      '--sheet', `${outBase}.png`,
      '--data', `${outBase}.json`,
      '--format', 'json-array',
      '--sheet-type', 'packed',
      '--list-tags',
      '--list-layers',
      '--list-slices',
    ]
    const res = spawnSync(aseprite, args, { encoding: 'utf8' })
    if (res.error || res.status !== 0) {
      failed.push(rel)
      console.error(`  ✗ ${rel}`)
      const detail = res.error ? res.error.message : (res.stderr || res.stdout || '').trim()
      if (detail) console.error(`    ${detail}`)
    } else {
      ok.push(rel)
      console.log(`  ✓ ${rel} -> ${path.relative(ROOT, outBase)}.png/.json`)
    }
  }

  console.log(`\nExported ${ok.length}/${files.length} file(s) to ${path.relative(ROOT, OUT_DIR)}/.`)
  if (failed.length > 0) {
    console.error(`${failed.length} file(s) failed: ${failed.join(', ')}`)
    process.exit(1)
  }
}

main()
