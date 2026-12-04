import type { CompendiumData, EndingId, EraId, LegacyData, StatKey } from '../types/game'
import { ITEM_MAP } from '../data/modernData'

// ═══════════════════════════════════════════════════════════════════════════════
// localStorage persistence (hardened: a bad or old save can never block mount)
// ═══════════════════════════════════════════════════════════════════════════════

export const KEY = { rerolls: 'multilife.rerolls', legacy: 'multilife.legacy', comp: 'multilife.compendium' }
export const STAT_KEYS: StatKey[] = ['STR', 'VIT', 'INT', 'AGI', 'LUK']
const ENDINGS: EndingId[] = ['bad', 'normal', 'villain', 'fallen', 'meta']

function loadJson(k: string): Record<string, unknown> {
  try {
    const v = localStorage.getItem(k)
    const o: unknown = v ? JSON.parse(v) : {}
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {}
  } catch { return {} }
}
export const saveJson = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage full or blocked */ } }
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const strs = (v: unknown) => arr<unknown>(v).filter((x): x is string => typeof x === 'string')
const items = (v: unknown) => strs(v).filter((i) => !!ITEM_MAP[i])

export const emptyLegacy = (): LegacyData => ({
  heroes: [], lostPetItems: [], lostCompanionGear: [], pastCompanions: [], carryover: [], liberator: false, synthesisUnlocked: false, titles: [],
})

export function loadLegacy(): LegacyData {
  const l = loadJson(KEY.legacy)
  const heroes = arr<Record<string, unknown>>(l.heroes)
    .filter((h) => h && typeof h.name === 'string' && STAT_KEYS.includes(h.bestStat as StatKey))
    .map((h) => ({
      name: h.name as string,
      ending: ENDINGS.includes(h.ending as EndingId) ? (h.ending as EndingId) : 'bad',
      bestStat: h.bestStat as StatKey,
      bestTier: typeof h.bestTier === 'number' ? h.bestTier : 5,
      power: typeof h.power === 'number' ? h.power : 10,
      // PR 1-era saves used `corrupted` for the fallen hero
      darkRuler: h.darkRuler === true || h.corrupted === true,
      consumed: h.consumed === true,
    }))
  const pastCompanions = arr<Record<string, unknown>>(l.pastCompanions)
    .filter((c) => c && typeof c.defId === 'string' && typeof c.name === 'string')
    .map((c) => ({ defId: c.defId as string, name: c.name as string }))
  return {
    heroes,
    lostPetItems: items(l.lostPetItems),
    lostCompanionGear: items(l.lostCompanionGear),
    pastCompanions,
    carryover: items(l.carryover),
    liberator: l.liberator === true,
    synthesisUnlocked: l.synthesisUnlocked === true,
    titles: strs(l.titles),
  }
}
export const saveLegacy = (l: LegacyData) => saveJson(KEY.legacy, l)
export function editLegacy(fn: (l: LegacyData) => void) { const l = loadLegacy(); fn(l); saveLegacy(l); return l }

export function loadComp(): CompendiumData {
  const c = loadJson(KEY.comp)
  return {
    items: strs(c.items),
    enemies: strs(c.enemies),
    endings: strs(c.endings).filter((e): e is EndingId => ENDINGS.includes(e as EndingId)),
    eras: strs(c.eras).filter((e): e is EraId => ['martial', 'medieval', 'modern', 'scifi'].includes(e)),
  }
}
export const saveComp = (c: CompendiumData) => saveJson(KEY.comp, c)

export function markSeen(kind: 'items' | 'enemies', id: string) {
  const c = loadComp()
  if (c[kind].includes(id)) return
  c[kind].push(id)
  saveComp(c)
}

export const loadRerolls = () => { try { return Math.max(0, Number(localStorage.getItem(KEY.rerolls) ?? 0) || 0) } catch { return 0 } }
export const saveRerolls = (n: number) => { try { localStorage.setItem(KEY.rerolls, String(n)) } catch { /* ignore */ } }
export const wipeAll = () => { try { Object.values(KEY).forEach((k) => localStorage.removeItem(k)) } catch { /* storage blocked */ } }
