import type {
  Badge, CombatEnemy, CombatState, CompanionAbility, CompanionState, ContainerInstance, ContainerKind, DropTableId, DungeonCardPick, DungeonRun, Element,
  GameState, Hero, ItemDef, ItemInstance, OutcomeTier, Palette, PerkId, Rarity, RelicEffect, RoomObject, Slots, SpriteDef, StatBlock, StatKey,
} from '../types/game'
import {
  ELEMENTS, LUCK_CAP, RARITIES, clampTier, effectivePower, gradeOf, luckMultiplier, makeItem, rarityIndex, rng, rollItemOfRarity,
  rollRarity, sfx, tierPower, uid,
} from '../utils/engine'
import {
  COMPENDIUM_SETS, CONTAINERS, DESCENDANT_SHEET, DUNGEONS, DUNGEON_MAP, ENEMY_MAP, HERO_NAMES, HERO_PALETTES, HERO_SHEETS, HOMAGE_HEROES,
  ITEM_MAP, LOOT_POOL, MYTHIC_BOX_CHANCE, STD_RARE_SAFE_CHANCE, OVERLAY_DEFAULT, OVERLAY_GRIDS, PET_NAME, RECRUIT_NAMES, RECRUIT_SHEETS, SPRITE_GRIDS,
  TUTORIAL_ROOM,
} from '../data/modernData'
import type { SpriteLayer } from '../components/PixelSprite'
import { STAT_KEYS, editLegacy, loadLegacy, loadRerolls, markSeen, wipeAll } from './persist'

// ═══════════════════════════════════════════════════════════════════════════════
// Juice queue (consumed by the App's effect runner)
// ═══════════════════════════════════════════════════════════════════════════════

export type Fx =
  | { kind: 'float'; text: string; cls: string; side: 'enemy' | 'hero'; idx: number }
  | { kind: 'shake'; big?: boolean }
  | { kind: 'hitstop' }
  | { kind: 'flash'; side: 'enemy' | 'hero'; idx: number }
  | { kind: 'toast'; text: string; cls: string }
  | { kind: 'jackpot'; text: string; sub: string }
  | { kind: 'cutin'; text: string; sub: string }
  | { kind: 'vacuum'; coins: number; gems: number }
  | { kind: 'roll'; roll: RollShow }

/** One die in the full-screen roll overlay: pips (value) or a face icon, plus labels for bonus dice. */
export interface RollDie { value?: number | null; icon?: string; badge?: string; label?: string; labelCls?: string; tint?: Element; bonus?: boolean; held?: boolean; dim?: boolean }
/** A full-screen dice roll: every die (5+ wrap), a callout below, optional triple styling (1-1-1 distortion). */
export interface RollShow { title: string; dice: RollDie[]; callout?: string; cls?: string; triple?: number | null; sub?: string }

// ═══════════════════════════════════════════════════════════════════════════════
// Small helpers
// ═══════════════════════════════════════════════════════════════════════════════

export const defOf = (i: ItemInstance | null | undefined): ItemDef | null => (i ? ITEM_MAP[i.defId] ?? null : null)
export const pad = (list: ItemInstance[], cap: number): Slots => [...list, ...Array<null>(Math.max(0, cap - list.length)).fill(null)]
export const hasBadge = (h: Hero, id: string) => h.badges.some((b) => b.id === id)
export const firstFree = (s: Slots) => s.findIndex((x) => !x)
export const log = (d: GameState, msg: string) => { d.log.push(msg) }
export const hasPerk = (d: GameState, p: PerkId) => d.perks.includes(p)
export const POCKET = 4
/** Rooms per expedition (then the guardian). */
export const DUNGEON_TURNS = 7
/** Dice rerolls per expedition (exploration push + combat rerolls share this pool). */
export const REROLLS_PER_DUNGEON = 3
/** Blessings appear like Mythic loot: 0.5% per room before LUK. */
export const BLESSING_CHANCE = 0.005
export const TEMP_CURSE_TURNS = 3
/** Active companion slots (relic-style companions: every pick matters). */
export const PARTY_MAX = 2
/** Training spawn weights: LUCK trains at about 1/3 the rate of a combat stat. */
export const TRAIN_STAT_WEIGHT: Record<StatKey, number> = { STR: 1, VIT: 1, INT: 1, AGI: 1, LUK: 0.35 }
/** Leadership blessing: companions fight with +30% HP and ATK. */
export const LEADERSHIP_MULT = 1.3
/** Containers never drop compendium-only fish/dishes (those come from fishing and cooking). */
export const CONTAINER_POOL = LOOT_POOL.filter((i) => !i.subtype)

// ═══════════════════════════════════════════════════════════════════════════════
// Derived stats
// ═══════════════════════════════════════════════════════════════════════════════

export type Derived = ReturnType<typeof derive>

export function derive(g: GameState) {
  const bonus: Record<StatKey, number> = { STR: 0, VIT: 0, INT: 0, AGI: 0, LUK: 0 }
  const eqDefs = (Object.values(g.equipment) as (ItemInstance | null)[]).map(defOf).filter((d): d is ItemDef => !!d)
  const relicDefs = g.relics.map(defOf).filter((d): d is ItemDef => !!d)
  ;[...eqDefs, ...relicDefs].forEach((d) => Object.entries(d.bonus ?? {}).forEach(([k, v]) => { bonus[k as StatKey] += v ?? 0 }))
  if (g.perks.includes('fortune')) bonus.LUK += 2
  const power = Object.fromEntries(STAT_KEYS.map((k) => [k, effectivePower(g.hero.stats[k], bonus[k])])) as Record<StatKey, number>
  const relics = new Set<RelicEffect>(relicDefs.map((d) => d.relic).filter((r): r is RelicEffect => !!r))
  const w = g.equipment.weapon, a = g.equipment.armor, h = g.equipment.helmet
  const wd = defOf(w), ad = defOf(a), hd = defOf(h), acc = defOf(g.equipment.accessory)
  const extraDice = relicDefs.filter((d) => d.relic === 'extraDie').length
  const auraRank = { psychic: 1, gold: 2, mythic: 3 } as const
  const diceAura = relicDefs.map((d) => d.diceAura).filter((x): x is 'gold' | 'mythic' | 'psychic' => !!x).sort((x, y) => auraRank[y] - auraRank[x])[0] ?? null
  const bloodmoon = g.dungeon?.modifier?.id === 'bloodmoon'
  const baseDef = Math.round(power.VIT * 0.8) + (ad?.def ?? 0) + (a?.plus ?? 0) + (hd?.def ?? 0) + (h?.plus ?? 0)
  return {
    bonus, power, relics,
    maxHp: Math.round(40 + 12 * power.VIT),
    maxMp: Math.round(12 + 5 * power.INT),
    atk: Math.round(4 + 2.5 * power.STR) + (wd?.atk ?? 0) + (w?.plus ?? 0) * 2,
    def: Math.round(baseDef * (g.perks.includes('ironSkin') ? 1.25 : 1)),
    skill: Math.round(6 + 3 * power.INT),
    evade: Math.min(45, 4 + power.AGI * 1.2),
    hit: Math.min(97, 75 + power.AGI * 0.8 + power.STR * 0.4),
    luckMult: Math.min(LUCK_CAP, luckMultiplier(power.LUK, g.rerolls) * (bloodmoon ? 1.5 : 1) * (g.dungeon?.lootBoost ? 1.25 : 1)),
    element: (wd?.element ?? acc?.element ?? g.hero.element) as Element,
    capacity: bagCap(g),
    diceCount: 3 + Math.min(1, extraDice),
    diceAura,
    crack: Math.max(0, Math.min(3, g.rerolls - 2)),
  }
}

/** Average effective stat grade — the Final Boss is balanced around A (32× F). */
export function averagePower(d: GameState) {
  const x = derive(d)
  return STAT_KEYS.reduce((s, k) => s + x.power[k], 0) / STAT_KEYS.length
}

// ═══════════════════════════════════════════════════════════════════════════════
// Sprites
// ═══════════════════════════════════════════════════════════════════════════════

const overlayLayer = (key: keyof typeof OVERLAY_GRIDS, color?: string): SpriteLayer => ({
  grid: OVERLAY_GRIDS[key], palette: { m: color ?? OVERLAY_DEFAULT[key], k: '#111827', q: '#facc15' },
})
export const spriteLayers = (s: SpriteDef): SpriteLayer[] => [{ grid: SPRITE_GRIDS[s.base], palette: s.palette }, ...(s.overlays ?? []).map((o) => overlayLayer(o))]

export function heroLayers(palette: Palette, eq: GameState['equipment']): SpriteLayer[] {
  const layers: SpriteLayer[] = [{ grid: SPRITE_GRIDS.humanoid, palette }]
  for (const slot of ['armor', 'weapon', 'helmet', 'accessory'] as const) {
    const d = defOf(eq[slot])
    if (d?.overlay) layers.push(overlayLayer(d.overlay, d.overlay === 'glasses' ? undefined : d.color))
  }
  return layers
}

// ═══════════════════════════════════════════════════════════════════════════════
// Births: item-like rarity, mutations, cursed S, anti-reroll curse
// ═══════════════════════════════════════════════════════════════════════════════

export const BIRTH_ODDS: Record<Rarity, number> = { common: 48, rare: 26, epic: 13, unique: 8, legendary: 4, mythic: 1 }
const BIRTH_TIERS: Record<Rarity, [number, number]> = {
  common: [2, 6], rare: [3, 8], epic: [4, 9], unique: [5, 10], legendary: [6, 11], mythic: [8, 12],
}
export const curseBadge = (k: StatKey, deep = true): Badge => deep
  ? { id: `curse_${k}`, name: `Deep Curse: ${k} ×0.5`, desc: `${k} works at half power. Never fades — only a Blessing encounter or a Legendary+ potion cleanses it.`, kind: 'curse', deep: true }
  : { id: `curse_${k}`, name: `Curse: ${k} ×0.5`, desc: `${k} works at half power for ${TEMP_CURSE_TURNS} rooms or until you leave the dungeon.`, kind: 'curse', turns: TEMP_CURSE_TURNS }
export const crackBadge = (lvl: number): Badge => ({
  id: 'cracked', name: `Cracked Fate ${'I'.repeat(lvl)}`, kind: 'curse', deep: true,
  desc: `Rerolled lives: cracks spread across your dice. Loot luck ×${[1, 0.75, 0.6, 0.45][lvl]}.`,
})

function rollHero(rerolls: number): { hero: Hero; notes: string[] } {
  const legacy = loadLegacy()
  const notes: string[] = []
  const birth = rng.weighted(RARITIES, (r) => BIRTH_ODDS[r])
  const [lo, hi] = BIRTH_TIERS[birth]
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, { tier: rng.int(lo, hi), mult: 1, cursed: false, xp: 0 }])) as StatBlock
  const badges: Badge[] = []
  // Mutated birth: one stat ×2 (a permanent gift), another ×0.5 (a curse a Blessing can lift)
  if (rng.chance(0.3)) {
    const [up, down] = rng.shuffle(STAT_KEYS)
    stats[up].mult = 2
    stats[down].cursed = true
    badges.push({ id: `mut_${up}`, name: `Mutated ${up} ×2`, desc: `Mutated birth: ${up} doubled forever. Blessings never remove it.`, kind: 'blessing' })
    notes.push(`🧬 Mutated birth: ${up} ×2, ${down} ×0.5.`)
  }
  // Cursed S: shows "S (Cursed)" but performs at A until cleansed
  if (rng.chance(0.08)) {
    const k = rng.pick(STAT_KEYS.filter((s) => !stats[s].cursed && stats[s].mult === 1))
    if (k) { stats[k].tier = 19; stats[k].cursed = true; notes.push(`⚠️ ${k} was born S — but cursed. It performs at A.`) }
  }
  // Anti-reroll: from the 3rd reroll the dice crack; the 4th+ also curse a stat
  const crack = Math.max(0, Math.min(3, rerolls - 2))
  if (crack > 0) {
    badges.push(crackBadge(crack))
    if (rerolls >= 4) { const k = rng.pick(STAT_KEYS); stats[k].cursed = true; notes.push(`💢 Reroll curse: ${k} is cursed.`) }
  }
  if (legacy.liberator) {
    stats.LUK.tier = clampTier(stats.LUK.tier + 2)
    STAT_KEYS.forEach((k) => { stats[k].tier = clampTier(stats[k].tier + 1) })
    badges.push({ id: 'liberated', name: 'Liberated Soul', desc: 'Permanent achievement: every stat +1 tier, LUK +2 more.', kind: 'blessing' })
  }
  const anc = [...legacy.heroes].reverse().find((h) => !h.darkRuler)
  if (anc) {
    stats[anc.bestStat].tier = clampTier(stats[anc.bestStat].tier + 1)
    badges.push({ id: 'ancestor', name: "Ancestor's Will", desc: `${anc.name}'s legacy: ${anc.bestStat} +1 tier.`, kind: 'blessing' })
  }
  for (const t of legacy.titles) {
    const set = COMPENDIUM_SETS.find((s) => s.title === t)
    if (set) { stats[set.stat].tier = clampTier(stats[set.stat].tier + 1); badges.push({ id: `title_${set.id}`, name: `Title: ${set.title}`, desc: `Compendium set complete: ${set.stat} +1 tier.`, kind: 'blessing' }) }
  }
  STAT_KEYS.forEach((k) => { if (stats[k].cursed) badges.push(curseBadge(k)) })
  const hero: Hero = {
    name: rng.pick(HERO_NAMES), birth, stats, hp: 9999, mp: 9999, badges, palette: rng.pick(HERO_PALETTES), sheet: rng.pick(HERO_SHEETS),
    element: rng.pick(ELEMENTS),
  }
  return { hero, notes }
}

export function makeRun(id: string): DungeonRun {
  const dun = DUNGEON_MAP[id]
  return {
    id, step: 0, maxSteps: dun.tutorial || dun.boss ? 0 : DUNGEON_TURNS, danger: 0, secretUnlocked: false, modifier: null, entryDice: null,
    room: [], dice: null, companionDie: null, swapUsed: false, pushUsed: false, synergy: null, cards: null, routes: null, lastResult: null,
    lootBoost: false, stage: 'roll', mults: { xp: 1, coins: 1, combat: 1 }, route: null, opened: {}, activated: [], nodesCleared: 0, rerollsLeft: REROLLS_PER_DUNGEON,
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Hub: dice-rolled 3-card expedition draw
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * 3D6 + progress → 3 expedition cards. Standard zones are weighted toward the level that suits your progress
 * (high rolls lean deeper). High-Risk zones (Military Base, Bio Lab, Area 51) only appear from expedition 3:
 * one card on 12+, two on 16+ (the final expedition needs only 9+). Any triple turns one card into an Anomaly;
 * 6-6-6 lets that Anomaly be a High-Risk zone even early.
 */
export function drawDungeonCards(runsDone: number, dice: number[]): DungeonCardPick[] {
  const sum = dice.reduce((a, b) => a + b, 0)
  const triple = dice.length === 3 && dice[0] === dice[1] && dice[1] === dice[2]
  const std = DUNGEONS.filter((x) => !x.tutorial && !x.boss && !x.highRisk)
  const hr = DUNGEONS.filter((x) => !x.tutorial && !x.boss && x.highRisk)
  const hrSlots = runsDone < 2 ? 0 : sum >= 16 ? 2 : sum >= (runsDone >= 4 ? 9 : 12) ? 1 : 0
  const picks: DungeonCardPick[] = rng.shuffle(hr).slice(0, hrSlots).map((x) => ({ id: x.id, anomaly: false }))
  const target = 1 + 0.6 * runsDone + (sum - 10.5) / 6
  const pool = [...std]
  while (picks.length < 3 && pool.length) {
    const p = rng.weighted(pool, (x) => Math.exp(-Math.abs(x.level - target)))
    pool.splice(pool.indexOf(p), 1)
    picks.push({ id: p.id, anomaly: false })
  }
  if (triple) {
    const rest = hr.filter((x) => !picks.some((p) => p.id === x.id))
    if (dice[0] === 6 && rest.length) picks[picks.length - 1] = { id: rng.pick(rest).id, anomaly: true }
    else { const i = picks.findIndex((p) => !DUNGEON_MAP[p.id].highRisk); picks[i >= 0 ? i : 0].anomaly = true }
  }
  return picks.sort((a, b) => DUNGEON_MAP[a.id].level - DUNGEON_MAP[b.id].level)
}

function tutorialRoom(): RoomObject[] {
  return TUTORIAL_ROOM.map((o) => ({ ...o, lit: true, container: null }))
}

export function createLife(): GameState {
  const rerolls = loadRerolls()
  const legacy = loadLegacy()
  const { hero, notes } = rollHero(rerolls)
  const log: string[] = [`${hero.name} wakes up in a familiar bedroom. Birth rarity: ${hero.birth.toUpperCase()}. Psychic affinity: ${hero.element}.`, ...notes]
  const start: ItemInstance[] = []
  // Pet keepsakes misplaced in past lives turn up again
  const keep = legacy.lostPetItems.shift()
  if (keep) { start.push(makeItem(keep)); log.push(`🐾 Keepsake: a ${ITEM_MAP[keep].name} your old pet buried in a past life turns up under the bed!`) }
  // Reincarnation Die carry-over
  for (const c of legacy.carryover.splice(0, 2)) { start.push(makeItem(c)); log.push(`🎲 Carried over from your past life: ${ITEM_MAP[c].name}.`) }
  if (legacy.liberator) { start.push(makeItem('medkit'), makeItem('coin')); log.push('🗝️ Liberated Soul: you begin with a Medkit and a Two-Headed Coin.') }
  editLegacy((l) => { l.lostPetItems = legacy.lostPetItems; l.carryover = legacy.carryover })
  const run = makeRun('bedroom')
  run.room = tutorialRoom()
  const g: GameState = {
    hero, inventory: pad(start.slice(0, POCKET), POCKET), equipment: { helmet: null, weapon: null, accessory: null, bag: null, armor: null },
    relics: [null, null, null], shards: 0, coins: legacy.liberator ? 40 : 0, party: [], partyCap: PARTY_MAX, pet: null, perks: [], runsLeft: 5,
    phase: 'tutorial', dungeon: run, combat: null, openContainer: null, lootQueue: [], leftBehind: [], merchant: null, perkChoices: null,
    rollOff: null, log, offerSeen: false, brainwashed: false, cleansedCurse: false, synthesisUnlocked: legacy.synthesisUnlocked,
    pendingCombatBuff: false, ending: null, carry: null, lastDice: [1, 1, 1], rerolls, kills: [], bossDefeated: false, townVisited: false,
  }
  // Overflow from the starting kit goes to the zero-loss Left Behind list
  if (start.length > POCKET) g.leftBehind.push(holdingContainer(start.slice(POCKET), 'Starting Kit'))
  const dv = derive(g)
  g.hero.hp = dv.maxHp
  g.hero.mp = dv.maxMp
  return g
}

export function safeCreateLife(): GameState {
  try { return createLife() } catch (e) {
    console.warn('[Multi-Life] save data unreadable, starting fresh', e)
    wipeAll()
    return createLife()
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Containers & rooms
// ═══════════════════════════════════════════════════════════════════════════════

export function holdingContainer(list: ItemInstance[], label: string): ContainerInstance {
  const cols = 4
  const rows = Math.max(1, Math.ceil(list.length / cols))
  return { id: uid('c'), kind: 'bag', label, cols, rows, table: 'standard', slots: pad(list, cols * rows), revealed: true }
}

const FILL: Partial<Record<ContainerKind, number>> = { clothes: 0.9, mythicBox: 1, corpseHuman: 0.5, corpseMonster: 0.5, vault: 0.75 }

const EQUIPMENT_CATS = ['weapon', 'armor', 'helmet', 'accessory', 'bag']

export function genContainer(d: GameState, kind: ContainerKind, opts: { fixed?: (string | null)[]; label?: string; table?: DropTableId; fill?: number; minRare?: boolean } = {}): ContainerInstance {
  const def = CONTAINERS[kind]
  const n = def.cols * def.rows
  const own = opts.table ?? def.table
  // Slot-count scaling only: every ordinary container (Common … Legendary, corpses too) rolls the dungeon's base
  // table — standard, or High-Rarity in High-Risk dungeons. Bigger containers simply have more slots.
  // Only the Mythic Box (mythic) and the 6-6-6 vault (secret) keep their special tables.
  const highRisk = !!d.dungeon && !!DUNGEON_MAP[d.dungeon.id]?.highRisk
  const table: DropTableId = own === 'mythic' || own === 'secret' ? own : highRisk ? 'highRarity' : 'standard'
  const luck = derive(d).luckMult
  let slots: Slots
  if (opts.fixed) slots = Array.from({ length: n }, (_, i) => (opts.fixed![i] ? makeItem(opts.fixed![i]!) : null))
  else {
    const fill = opts.fill ?? FILL[kind] ?? 0.55
    const transmute = d.party.some((m) => m.hp > 0 && m.ability === 'transmuter')
    const focus = d.dungeon ? DUNGEON_MAP[d.dungeon.id]?.focus?.cats : undefined
    const roll = () => {
      let r = rollRarity(table, luck)
      if (opts.minRare && r === 'common') r = 'rare'
      let def = rollItemOfRarity(CONTAINER_POOL, r)
      // Dungeon loot focus: 30% of drops re-picked from the focus categories at exactly the same rarity
      if (focus && rng.chance(0.3)) { const c = CONTAINER_POOL.filter((p) => p.rarity === r && focus.includes(p.category)); if (c.length) def = rng.pick(c) }
      // Tier Transmuter: equipment drops arrive one rarity step higher (up to Mythic)
      if (transmute && EQUIPMENT_CATS.includes(def.category) && r !== 'mythic') def = rollItemOfRarity(CONTAINER_POOL, RARITIES[rarityIndex(r) + 1], rng, def.category)
      return makeItem(def.id)
    }
    slots = Array.from({ length: n }, () => (rng.chance(fill) ? roll() : null))
    if (!slots.some(Boolean)) slots[rng.int(0, n - 1)] = roll()
  }
  return { id: uid('c'), kind, label: opts.label ?? def.label, cols: def.cols, rows: def.rows, table, slots, revealed: false }
}

/** Furnish a node: 3–5 stealthy containers (+1 on Supply Drop), a 0.5% Mythic Box, the 666 vault on node 1. */
export function genRoom(d: GameState): RoomObject[] {
  const run = d.dungeon!
  const dun = DUNGEON_MAP[run.id]
  const n = rng.int(3, 5) + (run.modifier?.id === 'supply' ? 1 : 0) + (run.route?.id === 'dark' ? 1 : 0)
  const templates = Array.from({ length: n }, () => {
    const t = rng.pick(dun.objectPool)
    // Dark routes upgrade containers one size
    if (run.danger > 0 && rng.chance(0.3)) {
      const up: Partial<Record<ContainerKind, ContainerKind>> = { clothes: 'bag', bag: 'drawer', drawer: 'rareSafe', rareSafe: 'uniqueCabinet', uniqueCabinet: 'legendaryCabinet' }
      const k = up[t.kind]
      if (k) return { kind: k, label: CONTAINERS[k].label, icon: CONTAINERS[k].icon }
    }
    return t
  })
  if (!dun.highRisk && rng.chance(STD_RARE_SAFE_CHANCE)) templates[rng.int(0, templates.length - 1)] = { kind: 'rareSafe', label: 'Rare Safe', icon: '🧰' }
  // Flat 0.5% per room — deliberately NOT multiplied by LUCK
  if (rng.chance(MYTHIC_BOX_CHANCE)) templates.push({ kind: 'mythicBox', label: 'Mythic Box', icon: '🎁' })
  const objs: RoomObject[] = templates.map((t, i) => ({
    id: uid('o'), label: t.label, icon: t.icon, kind: t.kind, lit: false, container: null,
    x: Math.round(14 + (i * 72) / Math.max(1, templates.length - 1)), y: rng.int(38, 60),
  }))
  if (run.secretUnlocked && run.step === 0) objs.push({ id: uid('o'), label: 'Secret Room Vault', icon: '🔐', kind: 'vault', lit: true, container: null, x: 50, y: 32 })
  return objs
}

export function addObject(d: GameState, kind: ContainerKind, lit: boolean, label?: string, container?: ContainerInstance) {
  const run = d.dungeon
  if (!run) return null
  const def = CONTAINERS[kind]
  // Pick the free spot farthest from every other prop (≈px on a 1000×450 stage) so 96px sprites never overlap
  const dist = (x: number, y: number) => Math.min(9999, ...run.room.map((o) => Math.hypot((o.x - x) * 10, (o.y - y) * 4.5)))
  let x = 50, y = 50, best = -1
  for (let t = 0; t < 24; t++) {
    const cx = rng.int(10, 90), cy = rng.int(34, 64)
    const dd = dist(cx, cy)
    if (dd > best) { best = dd; x = cx; y = cy }
  }
  const o: RoomObject = { id: uid('o'), label: label ?? def.label, icon: def.icon, kind, lit, container: container ?? null, x, y }
  run.room.push(o)
  if (lit) markActivated(d, [o.id])
  return o
}

/**
 * Scout activation: 1-1-1 → 0 containers · low roll → 1 · solid roll → 2 · high roll / 6-6-6 → 3.
 * `tier` is the Stage 2 outcome; `margin` = total − DC; `triple` the pip triple (if any).
 */
export function scoutActivations(tier: OutcomeTier, margin: number, triple: number | null) {
  if (triple === 1 || tier === 'critFail') return 0
  if (tier === 'critSuccess' || triple || margin >= 4) return 3
  if (tier === 'success') return 2
  return 1
}

/** Mark room objects as activated for the rest of the expedition (they can never be activated again). */
export function markActivated(d: GameState, ids: string[]) {
  const run = d.dungeon
  if (!run) return
  const set = new Set(run.activated ?? [])
  ids.forEach((id) => set.add(id))
  run.activated = [...set]
}

/** Activate up to `count` (max 3) dark containers that were never activated or looted this expedition. */
export function lightObjects(d: GameState, count: number) {
  const run = d.dungeon
  if (!run || count <= 0) return 0
  const done = new Set(run.activated ?? [])
  const dark = rng.shuffle(run.room.filter((o) => !o.lit && !done.has(o.id) && !o.container))
  const lit = dark.slice(0, Math.min(3, count))
  lit.forEach((o) => { o.lit = true })
  markActivated(d, lit.map((o) => o.id))
  return lit.length
}

export function addToBag(d: GameState, it: ItemInstance) {
  const i = firstFree(d.inventory)
  if (i < 0) return false
  d.inventory[i] = it
  markSeen('items', it.defId)
  return true
}

/** Zero-loss: anything that does not fit goes to the Left Behind list (reopen any time this life). */
export function giveItem(d: GameState, it: ItemInstance, why = '') {
  markSeen('items', it.defId)
  if (addToBag(d, it)) return true
  const box = d.leftBehind.find((c) => c.label === 'Overflow Stash' && c.slots.some((s) => !s))
  if (box) box.slots[firstFree(box.slots)] = it
  else d.leftBehind.push(holdingContainer([it], 'Overflow Stash'))
  log(d, `📦 Bag full${why ? ` (${why})` : ''} — ${ITEM_MAP[it.defId].name} kept in Left Behind.`)
  return false
}

// ═══════════════════════════════════════════════════════════════════════════════
// Stats, blessings, curses, injuries
// ═══════════════════════════════════════════════════════════════════════════════

export function addXp(d: GameState, k: StatKey, v: number) {
  const s = d.hero.stats[k]
  // Dungeon stat focus: +25% XP for that stat while inside
  if (v > 0 && d.dungeon && DUNGEON_MAP[d.dungeon.id]?.focus?.stat === k) v = Math.round(v * 1.25)
  s.xp += v
  while (s.xp >= 100 && s.tier < 20) { s.xp -= 100; s.tier += 1; log(d, `⬆️ ${k} ranked up to ${gradeOf(s.tier)}!`) }
  if (s.tier >= 20) s.xp = Math.min(s.xp, 99)
}

/** `training`: a random pick uses TRAIN_STAT_WEIGHT (LUCK ≈ 1/3 of a combat stat). */
export function statUp(d: GameState, k: StatKey | 'random', training = false) {
  const key = k !== 'random' ? k : training ? rng.weighted(STAT_KEYS, (s) => TRAIN_STAT_WEIGHT[s]) : rng.pick(STAT_KEYS)
  const s = d.hero.stats[key]
  s.tier = clampTier(s.tier + 1)
  log(d, `⬆️ ${key} +1 tier → ${gradeOf(s.tier)}`)
  return key
}

/** A Blessing cleanses ONE ×0.5 curse (or the Cracked Fate); it never removes a ×2 mutation. */
/** Deep curses lift only through a Blessing encounter or a Legendary+ potion. */
export function cleanseDeep(d: GameState) {
  const deep = d.hero.badges.filter((b) => b.kind === 'curse' && b.deep)
  if (!deep.length) return false
  for (const b of deep) {
    const k = STAT_KEYS.find((s) => b.id === `curse_${s}`)
    if (k) d.hero.stats[k].cursed = false
    if (b.id === 'cracked') d.rerolls = Math.min(d.rerolls, 2)
  }
  d.hero.badges = d.hero.badges.filter((b) => !(b.kind === 'curse' && b.deep))
  d.cleansedCurse = true
  log(d, `✨ Deep curse${deep.length > 1 ? 's' : ''} cleansed: ${deep.map((b) => b.name).join(', ')}.`)
  return true
}

export function bless(d: GameState, all = false) {
  let done = false
  const order = [...STAT_KEYS].sort((a, b) => Number(!!d.hero.badges.find((x) => x.id === `curse_${b}`)?.deep) - Number(!!d.hero.badges.find((x) => x.id === `curse_${a}`)?.deep))
  for (const k of order) {
    if (d.hero.stats[k].cursed && (all || !done)) {
      d.hero.stats[k].cursed = false
      d.hero.badges = d.hero.badges.filter((b) => b.id !== `curse_${k}`)
      log(d, `✨ Blessing: ${k} ×0.5 curse lifted${d.hero.stats[k].mult > 1 ? ' (the ×2 mutation stays)' : ''}.`)
      done = true
    }
  }
  const inj = d.hero.badges.find((b) => b.kind === 'injury')
  if ((!done || all) && inj) { d.hero.badges = d.hero.badges.filter((b) => b !== inj); log(d, `✨ ${inj.name} healed.`); done = true }
  if ((!done || all) && hasBadge(d.hero, 'cracked')) { d.hero.badges = d.hero.badges.filter((b) => b.id !== 'cracked'); d.rerolls = Math.min(d.rerolls, 2); log(d, '✨ Cracked Fate mended.'); done = true }
  if (done) d.cleansedCurse = true
  else { d.hero.hp += 20; log(d, '✨ No curse to lift — the Blessing heals 20 HP instead.') }
  return done
}

/** Temporary curses fade after a few rooms or on leaving the dungeon; deep curses never fade on their own. */
export function curse(d: GameState, k: StatKey | 'random', deep = false) {
  const free = STAT_KEYS.filter((s) => !d.hero.stats[s].cursed)
  const key = k === 'random' ? rng.pick(free.length ? free : STAT_KEYS) : k
  const existing = d.hero.badges.find((b) => b.id === `curse_${key}`)
  if (d.hero.stats[key].cursed) {
    // A deep curse can overwrite a temporary one
    if (deep && existing && !existing.deep) { Object.assign(existing, curseBadge(key, true)); delete existing.turns; log(d, `☠️ The curse on ${key} sinks deep.`) }
    return key
  }
  d.hero.stats[key].cursed = true
  d.hero.badges.push(curseBadge(key, deep))
  log(d, deep ? `☠️ DEEP CURSE: ${key} ×0.5 until a Blessing or Legendary+ potion cleanses it!` : `☠️ ${key} cursed (×0.5) for ${TEMP_CURSE_TURNS} rooms.`)
  return key
}

/** Count down temporary curses (call once per room). */
export function tickCurses(d: GameState) {
  for (const b of [...d.hero.badges]) {
    if (b.kind !== 'curse' || b.deep || b.turns === undefined) continue
    b.turns -= 1
    if (b.turns <= 0) liftTempCurse(d, b)
  }
}
/** Leaving a dungeon lifts every temporary curse. */
export function clearTempCurses(d: GameState) {
  d.hero.badges.filter((b) => b.kind === 'curse' && !b.deep && b.turns !== undefined).forEach((b) => liftTempCurse(d, b))
}
function liftTempCurse(d: GameState, b: Badge) {
  const k = b.id.replace('curse_', '') as StatKey
  if (STAT_KEYS.includes(k)) d.hero.stats[k].cursed = false
  d.hero.badges = d.hero.badges.filter((x) => x !== b)
  log(d, `🌤️ The temporary curse on ${k} fades.`)
}

const INJURIES = [
  { id: 'inj_arm', name: 'Sprained Arm', desc: 'STR −1 tier until healed.', stat: 'STR' as StatKey },
  { id: 'inj_leg', name: 'Twisted Ankle', desc: 'AGI −1 tier until healed.', stat: 'AGI' as StatKey },
  { id: 'inj_head', name: 'Concussion', desc: 'INT −1 tier until healed.', stat: 'INT' as StatKey },
  { id: 'inj_rib', name: 'Cracked Rib', desc: 'VIT −1 tier until healed.', stat: 'VIT' as StatKey },
]
export function injure(d: GameState) {
  const free = INJURIES.filter((i) => !hasBadge(d.hero, i.id))
  if (!free.length) { d.hero.hp = Math.max(1, d.hero.hp - 15); return null }
  const inj = rng.pick(free)
  d.hero.badges.push({ id: inj.id, name: inj.name, desc: inj.desc, kind: 'injury' })
  d.hero.stats[inj.stat].tier = clampTier(d.hero.stats[inj.stat].tier - 1)
  log(d, `🩼 Injury: ${inj.name} (${inj.stat} −1 tier).`)
  return inj.name
}
export function healInjuries(d: GameState) {
  for (const inj of INJURIES) {
    if (hasBadge(d.hero, inj.id)) { d.hero.stats[inj.stat].tier = clampTier(d.hero.stats[inj.stat].tier + 1); d.hero.badges = d.hero.badges.filter((b) => b.id !== inj.id); log(d, `🩹 ${inj.name} treated.`) }
  }
}

export function applyConsumable(d: GameState, def: ItemDef) {
  const dv = derive(d)
  if (def.heal) d.hero.hp = Math.min(dv.maxHp, d.hero.hp + def.heal)
  if (def.mp) d.hero.mp = Math.min(dv.maxMp, d.hero.mp + def.mp)
  if (def.id === 'bandage' || def.id === 'medkit' || def.id === 'samgye') healInjuries(d)
  if (def.cleanse) bless(d, true)
  if (rarityIndex(def.rarity) >= rarityIndex('legendary')) cleanseDeep(d)
  if (def.rerolls && d.dungeon) {
    const cap = REROLLS_PER_DUNGEON + (d.perks.includes('gambler') ? 1 : 0)
    d.dungeon.rerollsLeft = def.rerolls >= 99 ? cap : Math.min(cap, d.dungeon.rerollsLeft + def.rerolls)
    log(d, `🎲 Rerolls restored: ${d.dungeon.rerollsLeft}/${cap}.`)
  }
  if (def.id === 'phoenix') STAT_KEYS.forEach((k) => { d.hero.stats[k].tier = clampTier(d.hero.stats[k].tier + 1) })
  log(d, `${def.icon} Used ${def.name}.`)
  sfx.success()
}

// ═══════════════════════════════════════════════════════════════════════════════
// Companions & pet
// ═══════════════════════════════════════════════════════════════════════════════

const RECRUIT_POWER: Record<Rarity, number> = { common: 1, rare: 1.3, epic: 1.6, unique: 2, legendary: 2.6, mythic: 3.4 }
const TRAITS = ['lucky', 'reckless', 'loud', 'jinx', 'steady', 'dicer'] as const
/** Personality only: sways route votes and roll-offs. Gameplay power comes from the companion's ability. */
export const TRAIT_META: Record<CompanionState['trait'], { icon: string; desc: string }> = {
  lucky: { icon: '🍀', desc: 'Prefers the lit corridor.' },
  reckless: { icon: '💥', desc: 'Votes for the dark route.' },
  loud: { icon: '🤧', desc: 'Votes for the dark route.' },
  jinx: { icon: '🐈‍⬛', desc: 'Prefers the vents.' },
  steady: { icon: '🪨', desc: 'Prefers the lit corridor; +1 to your roll-offs.' },
  dicer: { icon: '🎲', desc: 'Prefers the vents.' },
}

export function recruit(d: GameState, homage = false, forced?: CompanionState) {
  if (d.party.length >= d.partyCap) { d.coins += 15; log(d, `Party is full (${d.partyCap}) — the stranger tips you 15 coins instead.`); return null }
  let m: CompanionState
  if (forced) m = forced
  else if (homage || rng.chance(0.08)) {
    const pool = HOMAGE_HEROES.filter((c) => !d.party.some((p) => p.defId === c.id))
    const c = rng.pick(pool.length ? pool : HOMAGE_HEROES)
    const rarity = HOMAGE_MYTHIC[c.id] ? 'mythic' : 'legendary'
    const ability = HOMAGE_MYTHIC[c.id] ?? (HOMAGE_HEROES.indexOf(c) % 2 ? 'amplifier' : 'assassin')
    m = { defId: c.id, name: c.name, title: c.title, hp: c.hp, maxHp: c.hp, atk: c.atk, element: c.element, trait: c.trait, sprite: c.sprite, pouch: [null, null, null], homage: true, rarity, ability }
    log(d, `🌟 A legend joins: ${c.name}, ${c.title} — ${ABILITY_META[ability].icon} ${ABILITY_META[ability].passive}`)
  } else {
    const r = rng.weighted(RARITIES, (x) => BIRTH_ODDS[x])
    const p = RECRUIT_POWER[r]
    const name = rng.pick(RECRUIT_NAMES.filter((n) => !d.party.some((q) => q.name === n)))
    const hp = Math.round(rng.int(60, 110) * p)
    const ability = rng.pick(ABILITIES_BY_RARITY[r])
    m = {
      defId: uid('r'), name: name ?? 'Survivor', title: ABILITY_META[ability].role, hp, maxHp: hp, atk: Math.round(rng.int(10, 18) * p),
      element: rng.pick(ELEMENTS), trait: rng.pick(TRAITS), homage: false, pouch: [null, null], rarity: r, ability,
      sprite: { base: 'humanoid', sheet: rng.pick(RECRUIT_SHEETS), palette: { ...rng.pick(HERO_PALETTES), b: rng.pick(['#0ea5e9', '#16a34a', '#ca8a04', '#9333ea']) } },
    }
    log(d, `🤝 ${m.name} (${RARITY_LABEL[r]} ${m.title}) joins: ${ABILITY_META[ability].icon} ${ABILITY_META[ability].passive}`)
  }
  if (d.perks.includes('leadership')) applyLeadership(m)
  d.party.push(m)
  syncParty(d)
  editLegacy((l) => { if (!l.pastCompanions.some((p) => p.name === m.name)) l.pastCompanions.push({ defId: m.defId, name: m.name }) })
  return m
}

export function applyLeadership(m: CompanionState) {
  if (m.led) return
  m.led = true
  m.maxHp = Math.round(m.maxHp * LEADERSHIP_MULT)
  m.hp = Math.round(m.hp * LEADERSHIP_MULT)
  m.atk = Math.round(m.atk * LEADERSHIP_MULT)
}

export function descendantOf(name: string): CompanionState {
  return {
    defId: uid('desc'), name: `${name}'s Descendant`, title: 'Bearer of an old resolve', hp: 140, maxHp: 140, atk: 24, element: rng.pick(ELEMENTS),
    trait: 'steady', homage: false, pouch: [null, null, null], rarity: 'unique', ability: 'gambler', sprite: { base: 'humanoid', sheet: DESCENDANT_SHEET, palette: { ...HERO_PALETTES[0], b: '#f59e0b' } },
  }
}

const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', unique: 'Unique', legendary: 'Legendary', mythic: 'Mythic' }
const HOMAGE_MYTHIC: Record<string, CompanionAbility> = { supo: 'fate', meow: 'transmuter' }

/** Relic-style companion abilities: 1 unique passive + 1 TRPG quirk each, two options per rarity. */
export const ABILITY_META: Record<CompanionAbility, { rarity: Rarity; role: string; icon: string; passive: string; quirk: string }> = {
  porter: { rarity: 'common', role: 'Part-Time Porter', icon: '📦', passive: 'Backpack storage +2 slots (bag cap 24).', quirk: 'Sometimes drops one of your items — it waits in the room as a dropped pack.' },
  scrapper: { rarity: 'common', role: 'Scrap Collector', icon: '🔩', passive: 'Scrapping pays +20% coins.', quirk: 'Sometimes fills an empty bag slot with harmless junk.' },
  chef: { rarity: 'rare', role: 'Street Chef', icon: '🍳', passive: 'Cooks a healing dish every 3 dungeon rooms (logged in the Compendium).', quirk: 'Sometimes burns the food: a 1-room minor burn (−6% HP).' },
  flipper: { rarity: 'rare', role: 'Coin Flipper', icon: '🪙', passive: 'Auto-rerolls one [Miss] combat die once per fight.', quirk: 'The coin clinks: enemies may get a first strike.' },
  forensics: { rarity: 'epic', role: 'Field Forensics', icon: '🔬', passive: 'A Scout critical success floors every unopened container in the room at Rare+.', quirk: 'Curiosity: may wake a Mimic when you open a container.' },
  igniter: { rarity: 'epic', role: 'Elemental Igniter', icon: '🔥', passive: 'Turn 1: primes every enemy with a random element (0 damage) for your combos.', quirk: 'Sometimes ignites you instead (−5% HP).' },
  gambler: { rarity: 'unique', role: 'Street Gambler', icon: '🎰', passive: 'One free ±1 pip nudge per dungeon (5-5-6 → 5-5-5).', quirk: 'Caught cheating (20%): a temporary curse.' },
  extractor: { rarity: 'unique', role: 'Elixir Extractor', icon: '⚗️', passive: '30% chance a potion is not consumed when you use it.', quirk: 'Distillation fumes (10%): a temporary curse.' },
  assassin: { rarity: 'legendary', role: 'Retired Assassin', icon: '🗡️', passive: 'Your critical hits deal ×1.5 final damage.', quirk: 'Old enemies: more fights turn Elite (15%).' },
  amplifier: { rarity: 'legendary', role: 'Chain Amplifier', icon: '📶', passive: 'Duplicate combat faces gain +×1 (pair ×3, triple ×5, four ×11).', quirk: 'Overload: after a big chain, one die may lock as [Miss] next turn.' },
  fate: { rarity: 'mythic', role: 'Fate Manipulator', icon: '🌌', passive: 'Doubles the odds of 222–666 triples on exploration dice.', quirk: '1-1-1 critical fails deal double penalty.' },
  transmuter: { rarity: 'mythic', role: 'Tier Transmuter', icon: '💠', passive: 'Dropped equipment arrives one rarity tier higher (up to Mythic).', quirk: 'Merchants smell money: shop prices ×2.' },
}
export const ABILITIES_BY_RARITY: Record<Rarity, CompanionAbility[]> = {
  common: ['porter', 'scrapper'], rare: ['chef', 'flipper'], epic: ['forensics', 'igniter'],
  unique: ['gambler', 'extractor'], legendary: ['assassin', 'amplifier'], mythic: ['fate', 'transmuter'],
}

/** The first living companion with this ability (abilities don't stack). */
export const withAbility = (d: GameState, a: CompanionAbility) => d.party.find((m) => m.hp > 0 && m.ability === a) ?? null

export const BAG_MAX = 24
export const bagCap = (d: GameState) => Math.min(BAG_MAX, (defOf(d.equipment.bag)?.bagSlots ?? POCKET) + (d.party.some((m) => m.hp > 0 && m.ability === 'porter') ? 2 : 0))

/**
 * Keeps the party consistent after every action: migrates PR 1 companions (strip `gear`, return the items,
 * assign an ability), enforces the 2-slot party cap (older states had 3–5: extras part ways, their pouch items
 * return to you) and resizes the backpack to its capacity (overflow waits in Left Behind).
 */
export function syncParty(d: GameState) {
  if (!(d.partyCap > 0) || d.partyCap > PARTY_MAX) d.partyCap = PARTY_MAX
  if (d.party.length > d.partyCap) {
    const gone = d.party.slice(d.partyCap)
    d.party = d.party.slice(0, d.partyCap)
    for (const m of gone) {
      m.pouch.filter((p): p is ItemInstance => !!p).forEach((it) => giveItem(d, it, `${m.name}'s pouch`))
      log(d, `👋 ${m.name} parts ways — the party now has ${d.partyCap} companion slots.`)
    }
  }
  for (const m of d.party) {
    if (m.gear) {
      const items = Object.values(m.gear).filter((i): i is ItemInstance => !!i)
      delete m.gear
      items.forEach((it) => giveItem(d, it, 'companion gear'))
      if (items.length) log(d, `${m.name} hands back their old gear (${items.map((i) => ITEM_MAP[i.defId]?.icon ?? '?').join(' ')}).`)
    }
    if (!m.rarity || !ABILITIES_BY_RARITY[m.rarity]) m.rarity = 'common'
    if (!m.ability || !ABILITY_META[m.ability]) m.ability = ABILITIES_BY_RARITY[m.rarity][0]
  }
  const cap = bagCap(d)
  if (d.inventory.length === cap) return
  if (d.inventory.length < cap) { d.inventory = [...d.inventory, ...Array(cap - d.inventory.length).fill(null)]; return }
  // Shrinking: keep slot order where possible
  const kept = d.inventory.slice(0, cap)
  const spill = d.inventory.slice(cap).filter((x): x is ItemInstance => !!x)
  for (const it of spill) { const f = kept.findIndex((x) => !x); if (f >= 0) { kept[f] = it } else d.leftBehind.push(holdingContainer([it], 'Backpack Overflow')) }
  d.inventory = kept
}

export function companionFalls(d: GameState, m: CompanionState) {
  log(d, `💔 ${m.name} has fallen.`)
  const gear = m.pouch.filter((p): p is ItemInstance => !!p).map((p) => p.defId)
  editLegacy((l) => { l.lostCompanionGear.push(...gear) })
  if (gear.length) log(d, `Their gear (${gear.map((g) => ITEM_MAP[g].icon).join(' ')}) is lost… a future life may find it.`)
  d.party = d.party.filter((p) => p !== m)
  syncParty(d)
}

export function adoptPet(d: GameState) {
  if (d.pet) return
  d.pet = { name: PET_NAME, hp: 14, maxHp: 14, alive: true, carry: null }
  log(d, `🐕 ${PET_NAME} has decided you are its human. It fetches, disobeys, and hides things — and would die for you.`)
}

export function killPet(d: GameState, why: string) {
  if (!d.pet?.alive) return
  d.pet.alive = false
  d.pet.hp = 0
  log(d, `💔 ${d.pet.name} ${why}`)
  if (d.pet.carry) {
    const id = d.pet.carry.defId
    editLegacy((l) => { l.lostPetItems.push(id) })
    log(d, `The ${ITEM_MAP[id].name} it carried is lost… for now.`)
    d.pet.carry = null
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Combat setup
// ═══════════════════════════════════════════════════════════════════════════════

function spawnEnemy(defId: string, scale: number, prefix = ''): CombatEnemy {
  const e = ENEMY_MAP[defId]
  markSeen('enemies', e.id)
  const boss = !!e.boss
  const hp = Math.round(e.hp * (boss ? 1 : 1.6) * scale)
  return {
    uid: uid('e'), defId, name: `${prefix}${e.name}`, hp, maxHp: hp, atk: Math.round(e.atk * (boss ? 1 : 0.6 + scale * 0.4)),
    def: Math.round(e.def * (boss ? 1 : 0.8 + scale * 0.2)), aura: null, stunned: 0, shred: 0, sprite: e.sprite, boss, monster: !!e.monster,
    charging: false, guarding: false, enraged: false,
  }
}

export function enemyScale(d: GameState) {
  const dun = DUNGEON_MAP[d.dungeon?.id ?? 'hospital']
  const runsDone = 5 - d.runsLeft
  const step = d.dungeon ? d.dungeon.step / Math.max(1, d.dungeon.maxSteps) : 0
  return (1 + 0.4 * runsDone + (dun.highRisk ? 0.45 : 0) + 0.25 * step + 0.12 * (d.dungeon?.danger ?? 0)) * (d.dungeon?.modifier?.id === 'bloodmoon' ? 1.25 : 1)
}

export function buildCombat(d: GameState, kind: CombatState['kind'], opts: { mimic?: boolean } = {}): CombatState {
  const dun = DUNGEON_MAP[d.dungeon?.id ?? 'hospital']
  const scale = enemyScale(d)
  let enemies: CombatEnemy[] = []
  if (kind === 'boss') {
    const fallen = [...loadLegacy().heroes].reverse().find((h) => h.darkRuler && !h.consumed)
    const boss = spawnEnemy('dictator', 1)
    if (fallen) {
      boss.name = `Fallen ${fallen.name}, the New Dark Ruler`
      boss.maxHp = boss.hp = Math.round(2800 + fallen.power * 6)
      boss.atk = 100
      boss.sprite = { ...boss.sprite, palette: { ...boss.sprite.palette, b: '#581c87', h: '#a855f7' } }
    }
    enemies = [boss, spawnEnemy('guard', 0.8)]
  } else if (opts.mimic) {
    enemies = [spawnEnemy('mimic', scale)]
  } else if (kind === 'guardian') {
    enemies = [spawnEnemy(dun.guardian, scale * 1.6, 'Guardian ')]
    if (dun.level >= 3) enemies.push(spawnEnemy(rng.pick(dun.enemies), scale * 0.8))
  } else if (kind === 'elite') {
    enemies = [spawnEnemy(rng.pick(dun.enemies), scale * 1.8, 'Elite ')]
  } else {
    enemies = [spawnEnemy(rng.pick(dun.enemies), scale)]
    if (rng.chance(0.4 + 0.1 * (d.dungeon?.danger ?? 0))) enemies.push(spawnEnemy(rng.pick(dun.enemies), scale * 0.8))
  }
  const dv = derive(d)
  const buff = d.pendingCombatBuff
  d.pendingCombatBuff = false
  return {
    enemies, target: 0, dice: [], rerollsLeft: 0, rolled: false, turn: 0, block: dv.relics.has('shield') ? Math.round(dv.maxHp * 0.3) : 0,
    chain: 0, preemptiveCrit: buff, awakened: false, reviveUsed: false, kind, startedAt: Date.now(),
  }
}

export const tierFromPower = (p: number) => clampTier(Math.log2(Math.max(p, 0.01)) * 3 + 1)
export { tierPower, rarityIndex }
