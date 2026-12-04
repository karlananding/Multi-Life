import type {
  ActionSymbol, CheckResult, DropTableId, Element, Grade, ItemCategory, ItemDef, ItemInstance,
  OutcomeTier, Rarity, StatValue, Synergy,
} from '../types/game'

// ─── Seeded RNG (mulberry32) ───────────────────────────────────────────────────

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
    chance: (p: number) => next() < p,
    d6: () => 1 + Math.floor(next() * 6),
  }
}

export type Rng = ReturnType<typeof createRng>

/** Session RNG. Seeded once per page load so a whole life is reproducible from the seed. */
export const SEED = (Date.now() ^ 0x5eed) >>> 0
export const rng = createRng(SEED)

let uidCounter = 0
export const uid = (p = 'i') => `${p}${(++uidCounter).toString(36)}${rng.int(0, 1e6).toString(36)}`

// ─── 21-tier grades ────────────────────────────────────────────────────────────

export const GRADES: Grade[] = [
  'F-', 'F', 'F+', 'E-', 'E', 'E+', 'D-', 'D', 'D+', 'C-', 'C',
  'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S-', 'S', 'S+',
]
export const clampTier = (t: number) => Math.max(0, Math.min(20, Math.round(t)))
export const gradeOf = (tier: number): Grade => GRADES[clampTier(tier)]

/** Every major rank (3 sub-tiers) doubles power. F = 1x, S = 64x. */
export const tierPower = (tier: number) => Math.pow(2, (clampTier(tier) - 1) / 3)

export function effectivePower(s: StatValue, bonusTiers = 0) {
  return tierPower(s.tier + bonusTiers) * s.mult * (s.cursed ? 0.5 : 1)
}

/** Grade shown after curse/mutation (a cursed S behaves like an A). */
export function effectiveGrade(s: StatValue, bonusTiers = 0): Grade {
  const p = effectivePower(s, bonusTiers)
  return gradeOf(Math.log2(Math.max(p, 0.01)) * 3 + 1)
}

export function gradeColor(g: Grade) {
  const c = g[0]
  return c === 'S' ? 'text-fuchsia-300' : c === 'A' ? 'text-amber-300' : c === 'B' ? 'text-violet-300'
    : c === 'C' ? 'text-sky-300' : c === 'D' ? 'text-emerald-300' : c === 'E' ? 'text-slate-300' : 'text-slate-500'
}

// ─── Dice & 5-tier checks ──────────────────────────────────────────────────────

export const roll3d6 = (r: Rng = rng) => [r.d6(), r.d6(), r.d6()]

/** Entry roll; Cracked Fate makes a natural 666 slip half of the time. */
export function rollEntry(cracked: boolean, r: Rng = rng) {
  const d = roll3d6(r)
  if (cracked && !d.some((x) => x !== 6) && r.chance(0.5)) d[2] = r.int(1, 5)
  return d
}

export function rollCheck(statPower: number, dc: number, lukPower: number, r: Rng = rng): CheckResult {
  const dice = roll3d6(r)
  const sum = dice[0] + dice[1] + dice[2]
  const mod = Math.round(Math.log2(Math.max(statPower, 0.25)) * 1.5 + Math.log2(Math.max(lukPower, 0.25)) * 0.5)
  const total = sum + mod
  let tier: OutcomeTier
  if (sum === 18 || total >= dc + 6) tier = 'critSuccess'
  else if (sum === 3) tier = 'critFail'
  else if (total >= dc) tier = 'success'
  else if (total >= dc - 3) tier = 'normal'
  else if (total >= dc - 7) tier = 'fail'
  else tier = 'critFail'
  return { dice, mod, total, dc, tier }
}

export const OUTCOME_LABEL: Record<OutcomeTier, string> = {
  critSuccess: 'Critical Success', success: 'Success', normal: 'Normal', fail: 'Fail', critFail: 'Critical Fail',
}
export const OUTCOME_COLOR: Record<OutcomeTier, string> = {
  critSuccess: 'text-amber-300', success: 'text-emerald-300', normal: 'text-slate-200', fail: 'text-orange-300', critFail: 'text-red-400',
}

// ─── Action symbols & TFT-style synergy ────────────────────────────────────────

export const SYMBOLS: ActionSymbol[] = ['scout', 'move', 'rest', 'train', 'combat']
export const SYMBOL_META: Record<ActionSymbol, { icon: string; label: string }> = {
  scout: { icon: '🔍', label: 'Scout/Search' },
  move: { icon: '👣', label: 'Move' },
  rest: { icon: '💤', label: 'Rest' },
  train: { icon: '🏋️', label: 'Train' },
  combat: { icon: '⚔️', label: 'Combat' },
}

export const rollSymbols = (r: Rng = rng): ActionSymbol[] => [r.pick(SYMBOLS), r.pick(SYMBOLS), r.pick(SYMBOLS)]

const TRIPLE_BONUS: Record<ActionSymbol, string> = {
  scout: 'Eagle Eye: room fully revealed + loot luck',
  move: 'Shortcut: skip ahead one room',
  rest: 'Deep Sleep: full HP/MP restore',
  train: 'Breakthrough: stat XP doubled',
  combat: 'Bloodlust: preemptive crit next fight',
}

export function evaluateSynergy(symbols: ActionSymbol[]): Synergy {
  const counts = new Map<ActionSymbol, number>()
  symbols.forEach((s) => counts.set(s, (counts.get(s) ?? 0) + 1))
  let best: ActionSymbol | null = null
  let n = 1
  counts.forEach((c, s) => { if (c > n) { n = c; best = s } })
  if (n === 3 && best) return { mult: 2, matched: best, count: 3, bonus: TRIPLE_BONUS[best as ActionSymbol] }
  if (n === 2 && best) return { mult: 1.5, matched: best, count: 2, bonus: null }
  return { mult: 1, matched: null, count: 1, bonus: null }
}

// ─── Drop tables (with LUCK cap) ───────────────────────────────────────────────

export const RARITIES: Rarity[] = ['common', 'rare', 'unique', 'legendary', 'mythic']
export const rarityIndex = (r: Rarity) => RARITIES.indexOf(r)

export const DROP_TABLES: Record<DropTableId, Record<Rarity, number>> = {
  standard: { common: 75, rare: 21, unique: 3.8, legendary: 0.2, mythic: 0 },
  highRisk: { common: 45, rare: 35, unique: 16.5, legendary: 3.2, mythic: 0.3 },
  secret: { common: 0, rare: 36, unique: 45, legendary: 15, mythic: 4 },
}

/** LUK C = 1x; every major rank doubles; capped at 2.5x. Cracked Fate cuts it by 40%. */
export function luckMultiplier(lukPower: number, cracked: boolean) {
  const raw = Math.max(0.5, lukPower / tierPower(10))
  return Math.min(2.5, raw) * (cracked ? 0.6 : 1)
}

export function adjustedTable(table: DropTableId, luckMult: number): Record<Rarity, number> {
  const base = DROP_TABLES[table]
  const w = { ...base }
  w.legendary = base.legendary * luckMult
  w.mythic = base.mythic * luckMult // stays 0 on standard tables (locked)
  w.unique = base.unique * Math.sqrt(luckMult)
  const delta = w.legendary + w.mythic + w.unique - (base.legendary + base.mythic + base.unique)
  if (w.common > 0) w.common = Math.max(0, w.common - delta)
  else w.rare = Math.max(0, w.rare - delta)
  const total = RARITIES.reduce((a, r) => a + w[r], 0)
  RARITIES.forEach((r) => { w[r] = (w[r] / total) * 100 })
  return w
}

export function rollRarity(table: DropTableId, luckMult: number, r: Rng = rng): Rarity {
  const w = adjustedTable(table, luckMult)
  let x = r.next() * 100
  for (const k of RARITIES) { if ((x -= w[k]) < 0) return k }
  return 'common'
}

export function rollItemOfRarity(pool: ItemDef[], rarity: Rarity, r: Rng = rng, category?: ItemCategory): ItemDef {
  const idx = rarityIndex(rarity)
  for (let d = 0; d < 5; d++) {
    for (const i of [idx - d, idx + d]) {
      if (i < 0 || i > 4) continue
      const c = pool.filter((p) => p.rarity === RARITIES[i] && (!category || p.category === category))
      if (c.length) return r.pick(c)
    }
  }
  return pool[0]
}

export const makeItem = (defId: string): ItemInstance => ({ uid: uid(), defId, plus: 0 })

// ─── Same-category synthesis ───────────────────────────────────────────────────

export type MergeOutcome = 'crit' | 'success' | 'fail' | 'critFail'

export const MERGE_ODDS: Record<Exclude<Rarity, 'mythic'>, Record<MergeOutcome, number>> = {
  common: { crit: 10, success: 70, fail: 20, critFail: 0 },
  rare: { crit: 3, success: 45, fail: 42, critFail: 10 },
  unique: { crit: 0.5, success: 18, fail: 56.5, critFail: 25 },
  legendary: { crit: 0, success: 5, fail: 50, critFail: 45 },
}

export interface MergePlan {
  rarity: Exclude<Rarity, 'mythic'>
  category: ItemCategory | 'relic'
  odds: Record<MergeOutcome, number>
  joker: boolean
}

export function planMerge(a: ItemDef, b: ItemDef): MergePlan | null {
  if (a.rarity !== b.rarity || a.rarity === 'mythic') return null
  const rarity = a.rarity
  if (a.isJoker && b.isJoker) return { rarity, category: 'relic', odds: MERGE_ODDS[rarity], joker: true }
  if (a.isJoker || b.isJoker) {
    const target = a.isJoker ? b : a
    if (target.category === 'misc') return null
    return { rarity, category: target.category, odds: MERGE_ODDS[rarity], joker: true }
  }
  if (a.category !== b.category || a.category === 'misc') return null
  return { rarity, category: a.category, odds: MERGE_ODDS[rarity], joker: false }
}

export function rollMerge(plan: MergePlan, pool: ItemDef[], r: Rng = rng) {
  const o = plan.odds
  let x = r.next() * 100
  let outcome: MergeOutcome = 'fail'
  for (const k of ['crit', 'success', 'fail', 'critFail'] as MergeOutcome[]) { if ((x -= o[k]) < 0) { outcome = k; break } }
  const idx = rarityIndex(plan.rarity)
  const shift = outcome === 'crit' ? 2 : outcome === 'success' ? 1 : outcome === 'critFail' ? -1 : 0
  if (outcome === 'fail') return { outcome, def: null as ItemDef | null }
  const target = RARITIES[Math.max(0, Math.min(4, idx + shift))]
  const category: ItemCategory = plan.category === 'relic' ? 'accessory' : plan.category
  // Joker + Joker always yields a relic one tier higher, even on a crit fail.
  const finalRarity = plan.category === 'relic' ? RARITIES[Math.min(4, idx + Math.max(1, shift))] : target
  const candidates = pool.filter((p) => !p.isJoker && p.category === category)
  return { outcome, def: rollItemOfRarity(candidates, finalRarity, r, category) }
}

// ─── Elemental reactions & damage ──────────────────────────────────────────────

export const ELEMENT_META: Record<Element, { icon: string; color: string }> = {
  fire: { icon: '🔥', color: 'text-orange-400' },
  water: { icon: '💧', color: 'text-sky-400' },
  wind: { icon: '🌪️', color: 'text-emerald-300' },
  lightning: { icon: '⚡', color: 'text-yellow-300' },
}

export type Reaction = { id: 'firestorm' | 'electrocute' | 'steam'; name: string }

export function elementReaction(aura: Element | null, applied: Element | null): Reaction | null {
  if (!aura || !applied || aura === applied) return null
  const pair = new Set([aura, applied])
  if (pair.has('fire') && pair.has('wind')) return { id: 'firestorm', name: 'Firestorm' }
  if (pair.has('water') && pair.has('lightning')) return { id: 'electrocute', name: 'Electrocute' }
  if (pair.has('fire') && pair.has('water')) return { id: 'steam', name: 'Steam Blast' }
  return null
}

/** ×2 → ×4 → ×8 escalation for crit, reaction and chain. */
export function comboMultiplier(crit: boolean, reaction: boolean, chain: number) {
  const steps = (crit ? 1 : 0) + (reaction ? 1 : 0) + (chain >= 2 && (crit || reaction) ? 1 : 0)
  return Math.min(8, Math.pow(2, steps))
}

// ─── Web Audio synthesizer ─────────────────────────────────────────────────────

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
  /** Rising tone while a high-rarity slot is still hidden. */
  buildup(dur = 1) { this.tone(110, dur, 'sawtooth', 0.025, 0, 440) }
  /** Escalating chime per rarity tier. */
  chime(rarityIdx: number) {
    const base = 440 * Math.pow(1.25, rarityIdx)
    for (let i = 0; i <= rarityIdx; i++) this.tone(base * Math.pow(1.5, i), 0.18, 'triangle', 0.05, i * 0.08)
  }
  jackpot() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.2, 'square', 0.05, i * 0.09)) }
  fade() { this.tone(440, 3, 'sine', 0.05, 0, 55) }
}

export const sfx = new Synth()
