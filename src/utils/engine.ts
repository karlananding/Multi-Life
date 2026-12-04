import type {
  ActionSymbol, CardRarity, CheckResult, CombatFace, DropTableId, Element, Grade, HybridDie, ItemCategory, ItemDef,
  ItemInstance, OutcomeTier, Rarity, StatValue, Synergy,
} from '../types/game'

// ═══════════════════════════════════════════════════════════════════════════════
// Seeded RNG (mulberry32)
// ═══════════════════════════════════════════════════════════════════════════════

export function createRng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)],
    weighted: <T,>(arr: readonly T[], w: (x: T) => number): T => {
      const total = arr.reduce((s, x) => s + Math.max(0, w(x)), 0)
      let r = next() * total
      for (const x of arr) { r -= Math.max(0, w(x)); if (r < 0) return x }
      return arr[arr.length - 1]
    },
    chance: (p: number) => next() < p,
    d6: () => 1 + Math.floor(next() * 6),
    shuffle: <T,>(arr: readonly T[]): T[] => {
      const out = [...arr]
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
      return out
    },
  }
}

export type Rng = ReturnType<typeof createRng>

/** Session RNG, seeded once per page load so a whole life is reproducible from the seed. */
export const SEED = (Date.now() ^ 0x5eed) >>> 0
export const rng = createRng(SEED)

let uidCounter = 0
export const uid = (p = 'i') => `${p}${(++uidCounter).toString(36)}${rng.int(0, 1e6).toString(36)}`

// ═══════════════════════════════════════════════════════════════════════════════
// 21-tier grades (×2 per major rank: S = 64× F)
// ═══════════════════════════════════════════════════════════════════════════════

export const GRADES: Grade[] = [
  'F-', 'F', 'F+', 'E-', 'E', 'E+', 'D-', 'D', 'D+', 'C-', 'C',
  'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S-', 'S', 'S+',
]
export const clampTier = (t: number) => Math.max(0, Math.min(20, Math.round(t)))
export const gradeOf = (tier: number): Grade => GRADES[clampTier(tier)]
export const tierPower = (tier: number) => Math.pow(2, (clampTier(tier) - 1) / 3)
/** Tier index of A (32× F) — the Final Boss balance target. */
export const A_TIER = 16

export function effectivePower(s: StatValue, bonusTiers = 0) {
  return tierPower(s.tier + bonusTiers) * s.mult * (s.cursed ? 0.5 : 1)
}

/** Grade the stat actually performs at (a cursed S performs as A). */
export function effectiveGrade(s: StatValue, bonusTiers = 0): Grade {
  return gradeOf(Math.log2(Math.max(effectivePower(s, bonusTiers), 0.01)) * 3 + 1)
}

/** Displayed label: a cursed S shows as "S (Cursed)" while performing at A. */
export function gradeLabel(s: StatValue, bonusTiers = 0) {
  const shown = s.mult > 1 ? effectiveGrade({ ...s, cursed: false }, bonusTiers) : gradeOf(s.tier + bonusTiers)
  return s.cursed ? `${shown} (Cursed)` : shown
}

export function gradeColor(g: string) {
  const c = g[0]
  return c === 'S' ? 'text-fuchsia-300' : c === 'A' ? 'text-amber-300' : c === 'B' ? 'text-violet-300'
    : c === 'C' ? 'text-sky-300' : c === 'D' ? 'text-emerald-300' : c === 'E' ? 'text-slate-300' : 'text-slate-500'
}

// ═══════════════════════════════════════════════════════════════════════════════
// Hybrid dice: 6 action symbols + independent 1–6 pips
// ═══════════════════════════════════════════════════════════════════════════════

export const SYMBOLS: ActionSymbol[] = ['combat', 'scout', 'train', 'fortune', 'rest', 'misfortune']
export const SYMBOL_META: Record<ActionSymbol, { icon: string; label: string; color: string }> = {
  combat: { icon: '⚔️', label: 'Combat', color: 'text-red-300' },
  scout: { icon: '🔍', label: 'Scout / Loot', color: 'text-cyan-300' },
  train: { icon: '🏋️', label: 'Train / Growth', color: 'text-emerald-300' },
  fortune: { icon: '🍀', label: 'Fortune / Event', color: 'text-amber-300' },
  rest: { icon: '💤', label: 'Rest / Maintenance', color: 'text-sky-300' },
  misfortune: { icon: '💀', label: 'Misfortune', color: 'text-fuchsia-300' },
}

/**
 * Face weights of the hybrid die's symbol. Training is rarer (stat growth used to dominate encounters);
 * scouting and street events are the most common. Normalised: Combat 17.9% · Scout 21.4% · Train 8.9% ·
 * Fortune 21.4% · Rest 16.1% · Misfortune 14.3%.
 */
export const SYMBOL_WEIGHT: Record<ActionSymbol, number> = { combat: 1, scout: 1.2, train: 0.5, fortune: 1.2, rest: 0.9, misfortune: 0.8 }
export const rollSymbol = (r: Rng = rng): ActionSymbol => r.weighted(SYMBOLS, (s) => SYMBOL_WEIGHT[s])
export const rollHybrid = (source: HybridDie['source'], r: Rng = rng): HybridDie => ({ symbol: rollSymbol(r), pip: r.d6(), source })
export const roll3d6 = (r: Rng = rng) => [r.d6(), r.d6(), r.d6()]

/** Entry roll; Cracked Fate makes a natural 666 slip half of the time. */
export function rollEntry(cracked: boolean, r: Rng = rng) {
  const d = roll3d6(r)
  if (cracked && !d.some((x) => x !== 6) && r.chance(0.5)) d[2] = r.int(1, 5)
  return d
}

/** Stage 1: TFT-style symbol duplicates (weighted faces: 2 match ≈ 43.4%, 3 match ≈ 3.3% on 3 dice). */
export function evaluateSymbols(dice: HybridDie[]): Synergy {
  const counts = new Map<ActionSymbol, number>()
  dice.forEach((d) => counts.set(d.symbol, (counts.get(d.symbol) ?? 0) + 1))
  let best: ActionSymbol | null = null
  let n = 1
  counts.forEach((c, s) => { if (c > n) { n = c; best = s } })
  if (!best || n < 2) return { symbol: null, count: 1, label: null }
  const s = best as ActionSymbol
  return { symbol: s, count: n, label: n >= 3 ? SYNERGY_LABEL[s][1] : SYNERGY_LABEL[s][0] }
}

const SYNERGY_LABEL: Record<ActionSymbol, [string, string]> = {
  combat: ['Battle Ready: ×1.5 combat rewards', 'Bloodlust: preemptive crit + ×2 rewards'],
  scout: ['A Rare Safe appears in the room', 'A High-Tier Vault appears in the room'],
  train: ['Focused Training: ×1.5 stat XP', 'Breakthrough: ×3 stat XP'],
  fortune: ['Lucky Streak: ×1.5 coins & items', 'Fortune Smiles: a Legendary item'],
  rest: ['Good Rest: +25% HP', 'Deep Sleep: full HP/MP + Blessing'],
  misfortune: ['A trap springs!', 'Calamity: curse + elite ambush!'],
}

/** Indices of the 3 dice that count for Stage 2 (highest pips; ties keep die order), in die order. */
export const stageDiceIdx = (dice: HybridDie[]) => dice.map((d, i) => ({ p: d.pip, i })).sort((a, b) => b.p - a.p || a.i - b.i).slice(0, 3).map((x) => x.i).sort((a, b) => a - b)
/** The 3 pips used for Stage 2 (with a 4th die, the best 3 count). */
export const stagePips = (dice: HybridDie[]) => dice.map((d) => d.pip).sort((a, b) => b - a).slice(0, 3)

export const tripleOf = (pips: number[]) => (pips.length >= 3 && pips[0] === pips[1] && pips[1] === pips[2] ? pips[0] : null)

/**
 * Stage 2: numeric resolution. 666 always Critical Success, 111 always Critical Fail,
 * 222–555 are jackpots (never worse than Success); otherwise the stat/LUK-modified total decides.
 */
export function resolveCheck(pips: number[], statPower: number, dc: number, lukPower: number): CheckResult {
  const dice = pips.slice(0, 3)
  const sum = dice.reduce((a, b) => a + b, 0)
  const mod = Math.round(Math.log2(Math.max(statPower, 0.25)) * 1.5 + Math.log2(Math.max(lukPower, 0.25)) * 0.5)
  const total = sum + mod
  const triple = tripleOf(dice)
  let tier: OutcomeTier
  if (triple === 6) tier = 'critSuccess'
  else if (triple === 1) tier = 'critFail'
  else if (triple || total >= dc) tier = 'success'
  else if (total >= dc - 3) tier = 'normal'
  else tier = 'fail'
  return { dice, mod, total, dc, tier, triple }
}

export const OUTCOME_LABEL: Record<OutcomeTier, string> = {
  critSuccess: 'Critical Success', success: 'Success', normal: 'Normal', fail: 'Fail', critFail: 'Critical Fail',
}
export const OUTCOME_COLOR: Record<OutcomeTier, string> = {
  critSuccess: 'text-amber-300', success: 'text-emerald-300', normal: 'text-slate-200', fail: 'text-orange-300', critFail: 'text-red-400',
}

/** Card rarity odds; LUK raises Rare+ appearance. */
export function rollCardRarity(luckMult: number, r: Rng = rng): CardRarity {
  const epic = 5 * luckMult
  const rare = 25 * Math.sqrt(luckMult)
  const x = r.next() * 100
  return x < epic ? 'epic' : x < epic + rare ? 'rare' : 'common'
}

// ═══════════════════════════════════════════════════════════════════════════════
// 6-tier drop tables (LUCK loot multiplier 1.0× at F → 1.8× cap at S+, diminishing returns)
// ═══════════════════════════════════════════════════════════════════════════════

export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'unique', 'legendary', 'mythic']
export const rarityIndex = (r: Rarity) => RARITIES.indexOf(r)
export const rarityAt = (i: number): Rarity => RARITIES[Math.max(0, Math.min(5, i))]

export const DROP_TABLES: Record<DropTableId, Record<Rarity, number>> = {
  // Per-item weights at LUCK F. Every ordinary container slot (Common … Legendary containers alike) rolls the
  // dungeon's base table — bigger containers only have more slots. LUCK multiplies the top weights
  // (Legendary/Mythic ×L, Unique/Epic ×√L) and renormalises: S+ (×1.8) → Legendary 1.8% · Mythic 0.9%.
  standard: { common: 53.5, rare: 23, epic: 15, unique: 7, legendary: 1, mythic: 0.5 },
  // Legacy table (no container uses it any more; kept so old references still resolve)
  rareSafe: { common: 0, rare: 63, epic: 25, unique: 10.4, legendary: 1.2, mythic: 0.4 },
  // High-Risk dungeons (Military Base, Bio Lab, Area 51) roll every container here:
  // Mythic 3.5% / Legendary 10% at F → 6.3% / 18% at LUCK S+. Only offered from expedition 3 (see DUNGEON_DRAW).
  highRarity: { common: 20, rare: 30, epic: 22.5, unique: 14, legendary: 10, mythic: 3.5 },
  // 666 Secret Room: Mythic 10%
  secret: { common: 0, rare: 22, epic: 25, unique: 25, legendary: 18, mythic: 10 },
  // Mythic Box: 100% Mythic
  mythic: { common: 0, rare: 0, epic: 0, unique: 0, legendary: 0, mythic: 100 },
}

/** Anti-reroll: cracks deepen from the 3rd reroll (loot luck ×0.75 → ×0.6 → ×0.45). */
export const crackPenalty = (rerolls: number) => (rerolls >= 5 ? 0.45 : rerolls === 4 ? 0.6 : rerolls === 3 ? 0.75 : 1)

/** Hard cap on the LUCK loot multiplier (reached at S+). */
export const LUCK_CAP = 1.8
/**
 * Loot luck has diminishing returns per grade, decoupled from the exponential combat power curve.
 * Anchors (tier index → ×): F 1.00 · E 1.20 · D 1.36 · C 1.50 · B 1.61 · A 1.70 · S 1.75 · S+ 1.80 (cap).
 */
export const LUCK_ANCHORS: [number, number][] = [[1, 1], [4, 1.2], [7, 1.36], [10, 1.5], [13, 1.61], [16, 1.7], [19, 1.75], [20, LUCK_CAP]]
export function luckForTier(tier: number) {
  if (tier <= LUCK_ANCHORS[0][0]) return 1
  for (let i = 1; i < LUCK_ANCHORS.length; i++) {
    const [t1, v1] = LUCK_ANCHORS[i]
    const [t0, v0] = LUCK_ANCHORS[i - 1]
    if (tier <= t1) return v0 + ((tier - t0) / (t1 - t0)) * (v1 - v0)
  }
  return LUCK_CAP
}

/** LUCK effective power → loot multiplier (1.0× at F … 1.8× at S+), then the reroll-crack penalty. */
export function luckMultiplier(lukPower: number, rerolls: number) {
  const tier = Math.log2(Math.max(lukPower, 0.01)) * 3 + 1
  return luckForTier(tier) * crackPenalty(rerolls)
}

/**
 * Luck scales the top tiers directly (Legendary & Mythic ×L, Unique ×√L) and the remaining share is
 * spread over Common/Rare/Epic, so the advertised Mythic/Legendary rates are exact at every LUCK.
 */
export function adjustedTable(table: DropTableId, luckMult: number): Record<Rarity, number> {
  const base = DROP_TABLES[table]
  if (table === 'mythic') return { ...base }
  const lm = Math.max(0, Math.min(LUCK_CAP, luckMult))
  const w = { ...base }
  w.mythic = base.mythic * lm
  w.legendary = base.legendary * lm
  w.unique = base.unique * Math.sqrt(lm)
  let top = w.mythic + w.legendary + w.unique
  if (top > 95) { const k = 95 / top; w.mythic *= k; w.legendary *= k; w.unique *= k; top = 95 }
  const low = { common: base.common, rare: base.rare, epic: base.epic * Math.sqrt(lm) }
  const lowSum = low.common + low.rare + low.epic
  const rest = 100 - top
  w.common = lowSum ? (low.common / lowSum) * rest : 0
  w.rare = lowSum ? (low.rare / lowSum) * rest : 0
  w.epic = lowSum ? (low.epic / lowSum) * rest : 0
  return w
}

export function rollRarity(table: DropTableId, luckMult: number, r: Rng = rng): Rarity {
  const w = adjustedTable(table, luckMult)
  let x = r.next() * 100
  for (const k of RARITIES) { if ((x -= w[k]) < 0) return k }
  return 'common'
}

/** Same table, but nothing above `max` (merchants stock up to Unique); the excess is renormalised. */
export function rollRarityCapped(table: DropTableId, luckMult: number, max: Rarity, r: Rng = rng): Rarity {
  const w = adjustedTable(table, luckMult)
  const cap = rarityIndex(max)
  const keys = RARITIES.filter((k) => rarityIndex(k) <= cap)
  const total = keys.reduce((a, k) => a + w[k], 0)
  let x = r.next() * total
  for (const k of keys) { if ((x -= w[k]) < 0) return k }
  return keys[0]
}

/** Picks an item of the rarity (nearest tier if none); Joker items get an ultra-low weight. */
export function rollItemOfRarity(pool: ItemDef[], rarity: Rarity, r: Rng = rng, category?: ItemCategory): ItemDef {
  const idx = rarityIndex(rarity)
  for (let d = 0; d < 6; d++) {
    for (const i of [idx - d, idx + d]) {
      if (i < 0 || i > 5) continue
      const c = pool.filter((p) => p.rarity === RARITIES[i] && (!category || p.category === category))
      if (c.length) return r.weighted(c, (x) => (x.isJoker ? 0.08 : 1))
    }
  }
  return pool[0]
}

export const makeItem = (defId: string): ItemInstance => ({ uid: uid(), defId, plus: 0 })

// ═══════════════════════════════════════════════════════════════════════════════
// Synthesis: exact-name merges of 2 or 3 copies (+ hidden Jokers)
// ═══════════════════════════════════════════════════════════════════════════════

export type SynthOutcome = 'crit' | 'success' | 'fail' | 'critFail'
type Odds = Record<SynthOutcome, number>

/** Base odds by input rarity and copy count. Lower tiers fail less; 3 copies beat 2. */
export const SYNTH_ODDS: Record<Exclude<Rarity, 'mythic'>, Record<2 | 3, Odds>> = {
  common: { 2: { crit: 5, success: 75, fail: 20, critFail: 0 }, 3: { crit: 10, success: 85, fail: 5, critFail: 0 } },
  rare: { 2: { crit: 4, success: 60, fail: 36, critFail: 0 }, 3: { crit: 8, success: 75, fail: 17, critFail: 0 } },
  epic: { 2: { crit: 3, success: 45, fail: 47, critFail: 5 }, 3: { crit: 6, success: 62, fail: 30, critFail: 2 } },
  unique: { 2: { crit: 2, success: 32, fail: 56, critFail: 10 }, 3: { crit: 4, success: 48, fail: 43, critFail: 5 } },
  legendary: { 2: { crit: 0, success: 15, fail: 60, critFail: 25 }, 3: { crit: 1, success: 28, fail: 56, critFail: 15 } },
}

export interface SynthPlan {
  rarity: Exclude<Rarity, 'mythic'>
  count: 2 | 3
  category: ItemCategory
  baseId: string | null
  odds: Odds
  luckBonus: number
  jokers: number
}

/** LUK moves up to +5 points from Fail to Success (reached at the 1.8× cap). */
export const SYNTH_LUCK_MAX = 5
export const synthLuckBonus = (luckMult: number) => Math.max(0, Math.min(SYNTH_LUCK_MAX, Math.round((luckMult - 1) * (SYNTH_LUCK_MAX / (LUCK_CAP - 1)))))

export function planSynthesis(defs: ItemDef[], luckMult: number): SynthPlan | null {
  if (defs.length !== 2 && defs.length !== 3) return null
  const rarity = defs[0].rarity
  if (rarity === 'mythic' || defs.some((d) => d.rarity !== rarity)) return null
  const real = defs.filter((d) => !d.isJoker)
  const jokers = defs.length - real.length
  let category: ItemCategory
  let baseId: string | null
  if (real.length === 0) {
    // Joker + Joker (exact same name) → a relic one tier higher
    if (defs.some((d) => d.id !== defs[0].id)) return null
    category = 'relic'
    baseId = null
  } else {
    if (real.some((d) => d.id !== real[0].id)) return null
    category = real[0].category
    baseId = real[0].id
  }
  const base = SYNTH_ODDS[rarity][defs.length as 2 | 3]
  const lb = Math.min(synthLuckBonus(luckMult), base.fail)
  return {
    rarity, count: defs.length as 2 | 3, category, baseId, jokers, luckBonus: lb,
    odds: { crit: base.crit, success: base.success + lb, fail: base.fail - lb, critFail: base.critFail },
  }
}

/** Joker check without revealing it in UI text: can `cand` join a synthesis started with `first`? */
export function synthCompatible(first: ItemDef, cand: ItemDef) {
  if (first.rarity !== cand.rarity || first.rarity === 'mythic') return false
  if (first.id === cand.id) return true
  return !!first.isJoker || !!cand.isJoker
}

export function rollSynthesis(plan: SynthPlan, pool: ItemDef[], r: Rng = rng) {
  let x = r.next() * 100
  let outcome: SynthOutcome = 'fail'
  for (const k of ['crit', 'success', 'fail', 'critFail'] as SynthOutcome[]) { if ((x -= plan.odds[k]) < 0) { outcome = k; break } }
  if (outcome === 'fail') return { outcome, def: null as ItemDef | null }
  const shift = outcome === 'crit' ? 2 : outcome === 'success' ? 1 : -1
  const target = rarityAt(rarityIndex(plan.rarity) + shift)
  const candidates = pool.filter((p) => !p.isJoker && p.category === plan.category && !p.subtype)
  return { outcome, def: rollItemOfRarity(candidates.length ? candidates : pool, target, r, candidates.length ? plan.category : undefined) }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Combat dice: Attack / Defend / Skill / Crit(×2) / Element / Miss
// ═══════════════════════════════════════════════════════════════════════════════

export const COMBAT_FACES: CombatFace[] = ['attack', 'defend', 'skill', 'crit', 'element', 'miss']
export const FACE_META: Record<CombatFace, { icon: string; label: string; color: string }> = {
  attack: { icon: '⚔️', label: 'Attack', color: 'border-red-400' },
  defend: { icon: '🛡️', label: 'Defend / Evade', color: 'border-sky-400' },
  skill: { icon: '🔮', label: 'Magic / Skill', color: 'border-violet-400' },
  crit: { icon: '💥', label: 'Crit ×2', color: 'border-amber-300' },
  element: { icon: '🌀', label: 'Element', color: 'border-emerald-400' },
  miss: { icon: '·', label: 'Miss / Blank', color: 'border-slate-600' },
}

export const rollFace = (sharpEyes: boolean, r: Rng = rng): CombatFace => {
  const f = r.pick(COMBAT_FACES)
  return sharpEyes && f === 'miss' ? 'attack' : f
}

/** Group multiplier for matching combat symbols: pair ×2, triple ×4, four-of-a-kind ×10. */
export function groupMultiplier(count: number, comboArtist: boolean) {
  if (count >= 4) return 10
  if (count === 3) return comboArtist ? 6 : 4
  if (count === 2) return comboArtist ? 3 : 2
  return 1
}

/** Crit faces stack: 1 → ×2, 2 → ×4, 3+ → ×10. */
export const critMultiplier = (crits: number) => (crits >= 3 ? 10 : crits === 2 ? 4 : crits === 1 ? 2 : 1)

export function groupFaces(faces: CombatFace[]) {
  const m = new Map<CombatFace, number>()
  faces.forEach((f) => m.set(f, (m.get(f) ?? 0) + 1))
  return m
}

// ═══════════════════════════════════════════════════════════════════════════════
// Elements
// ═══════════════════════════════════════════════════════════════════════════════

export const ELEMENTS: Element[] = ['fire', 'water', 'wind', 'lightning']
export const ELEMENT_META: Record<Element, { icon: string; color: string; psychic: string }> = {
  fire: { icon: '🔥', color: 'text-orange-400', psychic: 'Pyrokinesis' },
  water: { icon: '💧', color: 'text-sky-400', psychic: 'Hydrokinesis' },
  wind: { icon: '🌪️', color: 'text-emerald-300', psychic: 'Aerokinesis' },
  lightning: { icon: '⚡', color: 'text-yellow-300', psychic: 'Electrokinesis' },
}

export type Reaction = { id: 'firestorm' | 'electrocute' | 'steam'; name: string }

export function elementReaction(aura: Element | null, applied: Element | null): Reaction | null {
  if (!aura || !applied || aura === applied) return null
  const pair = new Set([aura, applied])
  if (pair.has('fire') && pair.has('wind')) return { id: 'firestorm', name: 'Firestorm' }
  if (pair.has('water') && pair.has('lightning')) return { id: 'electrocute', name: 'Electrocute' }
  if (pair.has('fire') && pair.has('water')) return { id: 'steam', name: 'Steam Shred' }
  return null
}

// ═══════════════════════════════════════════════════════════════════════════════
// Web Audio synthesizer
// ═══════════════════════════════════════════════════════════════════════════════

class Synth {
  private ctx: AudioContext | null = null
  muted = false

  private audio() {
    if (this.muted || typeof window === 'undefined') return null
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      this.ctx = new Ctor()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  tone(freq: number, dur = 0.12, type: OscillatorType = 'square', vol = 0.05, delay = 0, slideTo?: number) {
    const ctx = this.audio()
    if (!ctx) return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  click() { this.tone(660, 0.04, 'square', 0.03) }
  dice() { for (let i = 0; i < 5; i++) this.tone(300 + Math.random() * 400, 0.03, 'square', 0.03, i * 0.05) }
  hit() { this.tone(180, 0.1, 'sawtooth', 0.07, 0, 60) }
  crit(level = 1) { this.tone(220 * level, 0.08, 'square', 0.07); this.tone(440 * level, 0.15, 'sawtooth', 0.06, 0.05, 880 * level) }
  hurt() { this.tone(120, 0.18, 'sawtooth', 0.08, 0, 50) }
  fail() { this.tone(300, 0.2, 'triangle', 0.06, 0, 120) }
  success() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.05, i * 0.07)) }
  coin() { this.tone(988, 0.05, 'square', 0.03); this.tone(1319, 0.08, 'square', 0.03, 0.05) }
  /** Rising tone while a rarity slot is still being searched; intensity 0..5. */
  buildup(dur: number, intensity: number) { this.tone(110 + intensity * 30, dur, 'sawtooth', 0.015 + intensity * 0.006, 0, 220 + intensity * 120) }
  /** Escalating chime per rarity tier. */
  chime(rarityIdx: number) {
    const base = 440 * Math.pow(1.2, rarityIdx)
    for (let i = 0; i <= rarityIdx; i++) this.tone(base * Math.pow(1.5, i), 0.18, 'triangle', 0.05, i * 0.07)
  }
  /** Rising-pitch fanfare for combo chains. */
  combo(chain: number) { const b = 392 * Math.pow(1.12, Math.min(chain, 12)); [1, 1.25, 1.5, 2].forEach((m, i) => this.tone(b * m, 0.12, 'square', 0.045, i * 0.05)) }
  ultimate() { [196, 262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'sawtooth', 0.04, i * 0.06)) }
  jackpot() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.2, 'square', 0.05, i * 0.09)) }
  cursed() { this.tone(80, 0.8, 'sawtooth', 0.07, 0, 40); this.tone(83, 0.8, 'square', 0.04, 0, 41) }
  fade() { this.tone(440, 3, 'sine', 0.05, 0, 55) }
}

export const sfx = new Synth()
