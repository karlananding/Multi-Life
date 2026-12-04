import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  Badge, CombatEnemy, CombatState, CompendiumData, ContainerInstance, ContainerKind, DropTableId,
  DungeonRun, Effect, Element, EncounterCard, EndingId, EquipSlot, GameState, Hero, ItemDef, ItemInstance,
  LegacyData, Palette, Slots, SpriteDef, StatBlock, StatKey,
} from './types/game'
import {
  OUTCOME_COLOR, OUTCOME_LABEL, ELEMENT_META, SEED, SYMBOL_META, adjustedTable, clampTier, comboMultiplier,
  drawCards, effectiveGrade, effectivePower, elementReaction, gradeColor, gradeOf, luckMultiplier, makeItem,
  planMerge, rarityIndex, rng, roll3d6, rollCheck, rollEntry, rollItemOfRarity, rollMerge, rollRarity,
  sfx, uid,
} from './utils/engine'
import {
  CARDS, COMPANIONS, CONTAINERS, DUNGEONS, DUNGEON_MAP, ENDING_META, ENEMIES, ENEMY_MAP, ERAS, HERO_NAMES,
  HERO_PALETTES, HERO_SHEETS, HUB_SCENE, DESCENDANT_SHEET, ITEMS, ITEM_MAP, OVERLAY_DEFAULT, OVERLAY_GRIDS, PET_NAME, PET_SPRITE, SPRITE_GRIDS,
} from './data/modernData'
import PixelSprite, { type SpriteLayer } from './components/PixelSprite'
import SheetSprite from './components/SheetSprite'
import Sparks from './components/Sparks'
import { sceneUrl, useImage } from './utils/assets'
import LootGridModal from './components/LootGridModal'
import { RARITY_STYLE, itemStatLine, pct, rarityFrame } from './utils/ui'

// ═══════════════════════════════════════════════════════════════════════════════
// Persistence
// ═══════════════════════════════════════════════════════════════════════════════

const KEY = { rerolls: 'multilife.rerolls', legacy: 'multilife.legacy', comp: 'multilife.compendium' }
const STAT_KEYS: StatKey[] = ['STR', 'VIT', 'INT', 'AGI', 'LUK']

function loadJson<T extends object>(k: string, fb: T): T {
  try { const v = localStorage.getItem(k); return v ? { ...fb, ...(JSON.parse(v) as Partial<T>) } : fb } catch { return fb }
}
const saveJson = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage full or blocked */ } }
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
/** Older or hand-edited saves may hold the wrong shapes; coerce them so a bad save can never block mount. */
const loadLegacy = (): LegacyData => {
  const l = loadJson<LegacyData>(KEY.legacy, { heroes: [], lostPetItems: [], liberator: false })
  const heroes = arr<LegacyData['heroes'][number]>(l.heroes).filter((h) => h && typeof h.name === 'string' && STAT_KEYS.includes(h.bestStat))
  return { heroes, lostPetItems: arr<string>(l.lostPetItems).filter((i) => typeof i === 'string' && !!ITEM_MAP[i]), liberator: l.liberator === true }
}
const loadComp = (): CompendiumData => {
  const c = loadJson<CompendiumData>(KEY.comp, { items: [], enemies: [], endings: [] })
  return { items: arr<string>(c.items), enemies: arr<string>(c.enemies), endings: arr<EndingId>(c.endings) }
}
const loadRerolls = () => { try { return Number(localStorage.getItem(KEY.rerolls) ?? 0) || 0 } catch { return 0 } }
const saveRerolls = (n: number) => { try { localStorage.setItem(KEY.rerolls, String(n)) } catch { /* ignore */ } }

function markSeen(kind: 'items' | 'enemies', id: string) {
  const c = loadComp()
  if (c[kind].includes(id)) return
  c[kind].push(id)
  saveJson(KEY.comp, c)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Derived stats
// ═══════════════════════════════════════════════════════════════════════════════

const defOf = (i: ItemInstance | null): ItemDef | null => (i ? ITEM_MAP[i.defId] : null)
const pad = (items: ItemInstance[], cap: number): Slots => [...items, ...Array<null>(Math.max(0, cap - items.length)).fill(null)]
const hasBadge = (h: Hero, id: string) => h.badges.some((b) => b.id === id)

function derive(g: GameState) {
  const bonus: Record<StatKey, number> = { STR: 0, VIT: 0, INT: 0, AGI: 0, LUK: 0 }
  const eq = (Object.values(g.equipment) as (ItemInstance | null)[]).map(defOf).filter((d): d is ItemDef => !!d)
  eq.forEach((d) => Object.entries(d.bonus ?? {}).forEach(([k, v]) => { bonus[k as StatKey] += v ?? 0 }))
  const power = Object.fromEntries(STAT_KEYS.map((k) => [k, effectivePower(g.hero.stats[k], bonus[k])])) as Record<StatKey, number>
  const w = g.equipment.weapon, a = g.equipment.armor
  const wd = defOf(w), ad = defOf(a), acc = defOf(g.equipment.accessory), bag = defOf(g.equipment.bag)
  const elements = [...new Set([wd?.element, acc?.element].filter((e): e is Element => !!e))]
  const cracked = hasBadge(g.hero, 'cracked')
  return {
    bonus, power,
    maxHp: Math.round(30 + 10 * power.VIT),
    maxMp: Math.round(10 + 4 * power.INT),
    atk: Math.round(3 + 2 * power.STR) + (wd?.atk ?? 0) + (w?.plus ?? 0) * 2,
    def: Math.round(power.VIT * 0.8) + (ad?.def ?? 0) + (a?.plus ?? 0),
    skill: Math.round(6 + 3 * power.INT),
    evade: Math.min(40, 4 + power.AGI * 1.5),
    hit: Math.min(97, 78 + power.AGI + power.STR * 0.5),
    crit: Math.min(50, 5 + power.LUK * 2),
    luckMult: luckMultiplier(power.LUK, cracked),
    elements, cracked,
    capacity: bag?.bagSlots ?? 4,
    diceAura: acc?.diceAura ?? null,
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Life creation (deformed births, legacy blessings, anti-reroll)
// ═══════════════════════════════════════════════════════════════════════════════

const curseBadge = (k: StatKey): Badge => ({ id: `curse_${k}`, name: `Cursed ${k}`, desc: `${k} works at half power until cleansed.`, kind: 'curse' })
const CRACKED: Badge = { id: 'cracked', name: 'Cracked Fate', desc: 'Too many rerolls. Loot luck −40%, 666 odds halved.', kind: 'curse' }

function rollHero(legacy: LegacyData, rerolls: number): Hero {
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, { tier: rng.int(3, 11), mult: 1, cursed: false, xp: 0 }])) as StatBlock
  const badges: Badge[] = []
  if (rng.chance(0.35)) {
    const [up, down] = [...STAT_KEYS].sort(() => rng.next() - 0.5)
    stats[up].mult = 2
    stats[down].cursed = true
    badges.push({ id: `mut_${up}`, name: `Mutated ${up} ×2`, desc: `Deformed birth: ${up} doubled.`, kind: 'blessing' })
  }
  if (rng.chance(0.1)) {
    const k = rng.pick(STAT_KEYS)
    stats[k].tier = 19
    stats[k].cursed = true
  }
  STAT_KEYS.forEach((k) => { if (stats[k].cursed) badges.push(curseBadge(k)) })
  if (rerolls >= 3) badges.push(CRACKED)
  if (legacy.liberator) {
    stats.LUK.tier = clampTier(stats.LUK.tier + 2)
    badges.push({ id: 'liberated', name: 'Liberated Soul', desc: 'Permanent starter blessing: LUK +2 tiers.', kind: 'blessing' })
  }
  const anc = [...legacy.heroes].reverse().find((h) => !h.corrupted)
  if (anc) {
    stats[anc.bestStat].tier = clampTier(stats[anc.bestStat].tier + 1)
    badges.push({ id: 'ancestor', name: "Ancestor's Will", desc: `${anc.name}'s legacy: ${anc.bestStat} +1 tier.`, kind: 'blessing' })
  }
  return { name: rng.pick(HERO_NAMES), stats, hp: 9999, mp: 9999, badges, palette: rng.pick(HERO_PALETTES), sheet: rng.pick(HERO_SHEETS) }
}

function makeRun(id: string): DungeonRun {
  const d = DUNGEON_MAP[id]
  return {
    id, step: 0, maxSteps: d.tutorial || d.boss ? 0 : 4, revealed: !!d.tutorial, secretUnlocked: false, entryDice: null,
    containers: {}, looted: [], cards: null, lastResult: null, scoutBoost: false,
  }
}

function createLife(): GameState {
  const legacy = loadLegacy()
  const hero = rollHero(legacy, loadRerolls())
  const log = [`${hero.name} wakes up in a familiar bedroom. Bori wags its tail.`]
  const inventory: Slots = [null, null, null, null]
  const heir = legacy.lostPetItems.shift()
  if (heir && ITEM_MAP[heir]) {
    inventory[0] = makeItem(heir)
    log.push(`📜 Heirloom event: Bori digs up a ${ITEM_MAP[heir].name} buried in a past life!`)
    saveJson(KEY.legacy, legacy)
  }
  const g: GameState = {
    hero, inventory, equipment: { weapon: null, armor: null, accessory: null, bag: null }, shards: 0, party: [],
    pet: { name: PET_NAME, hp: 12, maxHp: 12, alive: true, carry: null },
    runsLeft: 5, phase: 'tutorial', dungeon: makeRun('bedroom'), combat: null, openContainer: null, lootQueue: [], log,
    offerSeen: false, cleansedCurse: false, pendingCombatBuff: false, ending: null, lastDice: [1, 1, 1],
  }
  const dv = derive(g)
  g.hero.hp = dv.maxHp
  g.hero.mp = dv.maxMp
  return g
}

function safeCreateLife(): GameState {
  try { return createLife() } catch (e) {
    console.warn('[Multi-Life] save data unreadable, starting fresh', e)
    try { Object.values(KEY).forEach((k) => localStorage.removeItem(k)) } catch { /* storage blocked */ }
    return createLife()
  }
}

const INITIAL = safeCreateLife()

// ═══════════════════════════════════════════════════════════════════════════════
// Sprites
// ═══════════════════════════════════════════════════════════════════════════════

const overlayLayer = (key: keyof typeof OVERLAY_GRIDS, color?: string): SpriteLayer => ({
  grid: OVERLAY_GRIDS[key], palette: { m: color ?? OVERLAY_DEFAULT[key], k: '#111827', q: '#facc15' },
})
const spriteLayers = (s: SpriteDef): SpriteLayer[] => [{ grid: SPRITE_GRIDS[s.base], palette: s.palette }, ...(s.overlays ?? []).map((o) => overlayLayer(o))]

function heroLayers(palette: Palette, eq: GameState['equipment']): SpriteLayer[] {
  const layers: SpriteLayer[] = [{ grid: SPRITE_GRIDS.humanoid, palette }]
  for (const slot of ['armor', 'weapon', 'accessory'] as const) {
    const d = defOf(eq[slot])
    if (d?.overlay) layers.push(overlayLayer(d.overlay, d.overlay === 'glasses' ? undefined : d.color))
  }
  return layers
}

// ═══════════════════════════════════════════════════════════════════════════════
// Rules helpers (mutate a cloned draft)
// ═══════════════════════════════════════════════════════════════════════════════

function tableFor(d: GameState, kind: ContainerKind, secret = false): DropTableId {
  if (secret) return 'secret'
  const dun = d.dungeon ? DUNGEON_MAP[d.dungeon.id] : null
  return dun?.highRisk || kind === 'vault' ? 'highRisk' : 'standard'
}

function genContainer(d: GameState, id: string, kind: ContainerKind, table: DropTableId, fixed?: (string | null)[], label?: string, fill = 0.62): ContainerInstance {
  const def = CONTAINERS[kind]
  const n = def.cols * def.rows
  const luck = Math.min(2.5, derive(d).luckMult * (d.dungeon?.scoutBoost ? 1.5 : 1))
  let slots: Slots
  if (fixed) slots = Array.from({ length: n }, (_, i) => (fixed[i] ? makeItem(fixed[i]!) : null))
  else {
    slots = Array.from({ length: n }, () => (rng.chance(fill) ? makeItem(rollItemOfRarity(ITEMS, rollRarity(table, luck)).id) : null))
    if (!slots.some(Boolean)) slots[rng.int(0, n - 1)] = makeItem(rollItemOfRarity(ITEMS, rollRarity(table, luck)).id)
  }
  slots.forEach((s) => s && markSeen('items', s.defId))
  return { id, kind, label: label ?? def.label, cols: def.cols, rows: def.rows, table, slots, revealed: false }
}

const firstFree = (s: Slots) => s.findIndex((x) => !x)
const log = (d: GameState, msg: string) => { d.log.push(msg) }

function addXp(d: GameState, k: StatKey, v: number) {
  const s = d.hero.stats[k]
  s.xp += v
  while (s.xp >= 100 && s.tier < 20) { s.xp -= 100; s.tier += 1; log(d, `⬆️ ${k} ranked up to ${gradeOf(s.tier)}!`) }
  if (s.tier >= 20) s.xp = Math.min(s.xp, 99)
}

function cleanse(d: GameState, all = false) {
  let done = false
  for (const k of STAT_KEYS) {
    if (d.hero.stats[k].cursed && (all || !done)) {
      d.hero.stats[k].cursed = false
      d.hero.badges = d.hero.badges.filter((b) => b.id !== `curse_${k}`)
      log(d, `✨ ${k} curse cleansed!`)
      done = true
    }
  }
  if ((!done || all) && hasBadge(d.hero, 'cracked')) {
    d.hero.badges = d.hero.badges.filter((b) => b.id !== 'cracked')
    log(d, '✨ Cracked Fate mended.')
    done = true
  }
  if (done) d.cleansedCurse = true
  else log(d, 'No curses to cleanse.')
}

function curse(d: GameState, k: StatKey) {
  if (d.hero.stats[k].cursed) return
  d.hero.stats[k].cursed = true
  d.hero.badges.push(curseBadge(k))
  log(d, `☠️ ${k} has been cursed!`)
}

function killPet(d: GameState, why: string) {
  if (!d.pet?.alive) return
  d.pet.alive = false
  d.pet.hp = 0
  log(d, `💔 ${d.pet.name} ${why}`)
  if (d.pet.carry) {
    const legacy = loadLegacy()
    legacy.lostPetItems.push(d.pet.carry.defId)
    saveJson(KEY.legacy, legacy)
    log(d, `The ${ITEM_MAP[d.pet.carry.defId].name} it carried is lost… for now.`)
    d.pet.carry = null
  }
}

function recruit(d: GameState) {
  if (d.party.length >= 3) { d.shards += 3; log(d, 'Party is full — the stranger tips you 3 ◆ instead.'); return }
  const legacy = loadLegacy()
  const anc = legacy.heroes.filter((h) => !h.corrupted)
  const pool = COMPANIONS.filter((c) => !d.party.some((p) => p.defId === c.id))
  if (anc.length && rng.chance(0.3) && !d.party.some((p) => p.defId === 'descendant')) {
    const a = rng.pick(anc)
    const el = rng.pick<Element>(['fire', 'water', 'wind', 'lightning'])
    d.party.push({ defId: 'descendant', name: `${a.name}'s Descendant`, hp: 60, maxHp: 60, atk: 10, element: el, trait: 'lucky', pouch: [null, null],
      sprite: { base: 'humanoid', sheet: DESCENDANT_SHEET, palette: { ...HERO_PALETTES[0], b: '#f59e0b' } } })
    log(d, `👪 A descendant of ${a.name} joins you, carrying their ancestor's resolve!`)
    return
  }
  if (!pool.length) return
  const c = rng.pick(pool)
  d.party.push({ defId: c.id, name: c.name, hp: c.hp, maxHp: c.hp, atk: c.atk, element: c.element, trait: c.trait, sprite: c.sprite, pouch: [null, null] })
  log(d, `🤝 ${c.name}, ${c.title}, joins the party!`)
}

function applyConsumable(d: GameState, def: ItemDef) {
  const dv = derive(d)
  if (def.heal) { d.hero.hp = Math.min(dv.maxHp, d.hero.hp + def.heal); log(d, `${def.icon} Used ${def.name}.`) }
  if (def.id === 'stim') d.hero.mp = Math.min(dv.maxMp, d.hero.mp + 20)
  if (def.cleanse) cleanse(d, true)
  if (def.id === 'phoenix') STAT_KEYS.forEach((k) => addXp(d, k, 30))
  sfx.success()
}

function addToBag(d: GameState, it: ItemInstance) {
  const i = firstFree(d.inventory)
  if (i < 0) return false
  d.inventory[i] = it
  markSeen('items', it.defId)
  return true
}

// ═══════════════════════════════════════════════════════════════════════════════
// Combat setup
// ═══════════════════════════════════════════════════════════════════════════════

function spawnEnemy(defId: string, scale: number, prefix = ''): CombatEnemy {
  const e = ENEMY_MAP[defId]
  markSeen('enemies', e.id)
  // Harder baseline: +45% HP, +25% ATK, +30% DEF before per-run scaling.
  const hp = Math.round(e.hp * 1.45 * scale)
  return {
    uid: uid('e'), defId, name: `${prefix}${e.name}`, hp, maxHp: hp, atk: Math.round(e.atk * 1.25 * (0.6 + scale * 0.4)),
    def: Math.round(e.def * 1.3 * (0.8 + scale * 0.2)), aura: null, stunned: 0, sprite: e.sprite, boss: !!e.boss,
    charging: false, guarding: false, enraged: false,
  }
}

function buildCombat(d: GameState, kind: CombatState['kind'], elite = false): CombatState {
  const dun = DUNGEON_MAP[d.dungeon?.id ?? 'hospital']
  const runsDone = 5 - d.runsLeft
  const scale = 1 + 0.18 * runsDone + (dun.highRisk ? 0.15 : 0)
  let enemies: CombatEnemy[] = []
  if (kind === 'boss') {
    const legacy = loadLegacy()
    const fallen = [...legacy.heroes].reverse().find((h) => h.corrupted && !h.consumed)
    const boss = spawnEnemy('dictator', 1)
    if (fallen) {
      boss.name = `Fallen ${fallen.name}, the New Dictator`
      boss.maxHp = boss.hp = 700
      boss.atk = 38
      boss.sprite = { ...boss.sprite, palette: { ...boss.sprite.palette, b: '#581c87', h: '#a855f7' } }
    }
    enemies = [boss, spawnEnemy('guard', 0.8)]
  } else if (kind === 'guardian') {
    enemies = [spawnEnemy(dun.guardian, scale * 1.5, 'Guardian ')]
    if (dun.level >= 3) enemies.push(spawnEnemy(rng.pick(dun.enemies), scale * 0.8))
  } else if (elite) {
    enemies = [spawnEnemy(rng.pick(dun.enemies), scale * 1.7, 'Elite ')]
  } else {
    enemies = [spawnEnemy(rng.pick(dun.enemies), scale)]
    if (rng.chance(0.4)) enemies.push(spawnEnemy(rng.pick(dun.enemies), scale * 0.8))
  }
  const buff = d.pendingCombatBuff
  d.pendingCombatBuff = false
  return { enemies, target: 0, ap: 0, apDice: [1, 1, 1], turn: 0, defending: false, chain: 0, preemptiveCrit: buff, awakened: false, kind }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Juice types
// ═══════════════════════════════════════════════════════════════════════════════

type Fx =
  | { kind: 'float'; text: string; cls: string; side: 'enemy' | 'hero'; idx: number }
  | { kind: 'shake' }
  | { kind: 'hitstop' }
  | { kind: 'flash'; side: 'enemy' | 'hero'; idx: number }
  | { kind: 'toast'; text: string; cls: string }
  | { kind: 'jackpot' }
  | { kind: 'dice' }

interface FloatNum { id: string; text: string; cls: string; side: 'enemy' | 'hero'; idx: number }

const MULT_CLS: Record<number, string> = {
  1: 'text-2xl text-white',
  2: 'text-3xl text-yellow-300',
  4: 'text-4xl text-orange-400',
  8: 'text-5xl text-fuchsia-400 drop-shadow-[0_0_8px_#e879f9]',
}

const AP_COST = { attack: 2, skill: 3, defend: 1, item: 1 }
const SKILL_MP = 6

// ═══════════════════════════════════════════════════════════════════════════════
// App
// ═══════════════════════════════════════════════════════════════════════════════

export default function App() {
  const [g, setG] = useState<GameState>(INITIAL)
  const gRef = useRef(g)
  const [floats, setFloats] = useState<FloatNum[]>([])
  const [freeze, setFreeze] = useState(false)
  const [shake, setShake] = useState(false)
  const [flash, setFlash] = useState<{ side: 'enemy' | 'hero'; idx: number } | null>(null)
  const [toast, setToast] = useState<{ text: string; cls: string; id: number } | null>(null)
  const [jackpot, setJackpot] = useState(false)
  const [diceKey, setDiceKey] = useState(0)
  const [showComp, setShowComp] = useState(false)
  const [confirmReroll, setConfirmReroll] = useState(false)
  const [rerolls, setRerolls] = useState(loadRerolls)
  const [muted, setMuted] = useState(false)
  const [metaFade, setMetaFade] = useState(0)
  const [invSel, setInvSel] = useState<number | null>(null)
  const [invSel2, setInvSel2] = useState<number | null>(null)

  const dv = useMemo(() => derive(g), [g])

  // ── Juice runner: 0.05s hitstop → shake + flash + floating numbers ─────────
  const runFx = useCallback((fx: Fx[]) => {
    if (!fx.length) return
    const apply = () => {
      const fl: FloatNum[] = []
      for (const f of fx) {
        if (f.kind === 'float') fl.push({ id: uid('f'), text: f.text, cls: f.cls, side: f.side, idx: f.idx })
        else if (f.kind === 'shake') { setShake(true); window.setTimeout(() => setShake(false), 300) }
        else if (f.kind === 'flash') { setFlash({ side: f.side, idx: f.idx }); window.setTimeout(() => setFlash(null), 150) }
        else if (f.kind === 'toast') { const id = Date.now(); setToast({ text: f.text, cls: f.cls, id }); window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 1600) }
        else if (f.kind === 'jackpot') { setJackpot(true); window.setTimeout(() => setJackpot(false), 2600) }
        else if (f.kind === 'dice') setDiceKey((k) => k + 1)
      }
      if (fl.length) {
        setFloats((p) => [...p, ...fl])
        const ids = new Set(fl.map((f) => f.id))
        window.setTimeout(() => setFloats((p) => p.filter((f) => !ids.has(f.id))), 1000)
      }
    }
    if (fx.some((f) => f.kind === 'hitstop')) {
      setFreeze(true)
      window.setTimeout(() => { setFreeze(false); apply() }, 50)
    } else apply()
  }, [])

  /** Clone → mutate → commit. Runs outside React's updater so RNG and sounds fire exactly once. */
  const update = useCallback((fn: (d: GameState, fx: Fx[]) => void) => {
    const d = structuredClone(gRef.current)
    const fx: Fx[] = []
    fn(d, fx)
    const x = derive(d)
    d.hero.hp = Math.min(d.hero.hp, x.maxHp)
    d.hero.mp = Math.max(0, Math.min(d.hero.mp, x.maxMp))
    d.log = d.log.slice(-40)
    gRef.current = d
    setG(d)
    runFx(fx)
  }, [runFx])

  // ── Endings ─────────────────────────────────────────────────────────────────
  const endGame = (d: GameState, id: EndingId) => {
    d.phase = 'ending'
    d.ending = id
    d.combat = null
    d.openContainer = null
    const best = STAT_KEYS.reduce((a, k) => (d.hero.stats[k].tier > d.hero.stats[a].tier ? k : a), 'STR' as StatKey)
    const power = Math.round(STAT_KEYS.reduce((a, k) => a + effectivePower(d.hero.stats[k]), 0))
    const comp = loadComp()
    if (!comp.endings.includes(id)) comp.endings.push(id)
    saveJson(KEY.comp, comp)
    const legacy = loadLegacy()
    if (id === 'normal') legacy.heroes.forEach((h) => { if (h.corrupted) h.consumed = true })
    legacy.heroes.push({ name: d.hero.name, ending: id, bestStat: best, bestTier: d.hero.stats[best].tier, power, corrupted: id === 'corruption' })
    saveJson(KEY.legacy, legacy)
    saveRerolls(0)
    setRerolls(0)
    if (id === 'bad') sfx.fail()
    else sfx.jackpot()
  }

  // ── Life management ─────────────────────────────────────────────────────────
  const newLife = () => {
    const life = safeCreateLife()
    gRef.current = life
    setG(life)
    setInvSel(null)
    setInvSel2(null)
    setMetaFade(0)
  }

  const reincarnate = () => {
    if (!confirmReroll) { setConfirmReroll(true); window.setTimeout(() => setConfirmReroll(false), 2500); return }
    setConfirmReroll(false)
    const n = loadRerolls() + 1
    saveRerolls(n)
    setRerolls(n)
    sfx.dice()
    newLife()
    if (n >= 3) runFx([{ kind: 'toast', text: '💢 Cracked Fate — your dice remember every reroll', cls: 'text-red-400' }])
  }

  // ── Hub / dungeon flow ──────────────────────────────────────────────────────
  const startExpeditions = () => update((d) => {
    d.phase = 'hub'
    d.dungeon = null
    log(d, 'The city has fallen to the World Dictator. Five expeditions remain before the final assault.')
  })

  const chooseDungeon = (id: string) => update((d) => {
    d.dungeon = makeRun(id)
    if (DUNGEON_MAP[id].boss) {
      d.phase = 'bossIntro'
      d.hero.hp = derive(d).maxHp
      d.party.forEach((m) => { m.hp = m.maxHp })
      log(d, 'You storm the Secret Fortress. Your wounds close as adrenaline surges.')
    } else d.phase = 'entry'
  })

  const rollEntryDice = () => update((d, fx) => {
    if (!d.dungeon) return
    const dice = rollEntry(derive(d).cracked)
    d.dungeon.entryDice = dice
    d.lastDice = dice
    fx.push({ kind: 'dice' })
    sfx.dice()
    if (dice.every((x) => x === 6)) {
      d.dungeon.secretUnlocked = true
      fx.push({ kind: 'jackpot' })
      window.setTimeout(() => sfx.jackpot(), 300)
      log(d, '🎰 666! A hidden [Secret Room] has been unlocked in this dungeon!')
    } else log(d, `Entry roll: ${dice.join('-')} (${dice[0] + dice[1] + dice[2]}).`)
  })

  /** Present 3 Vampire Survivors-style cards immediately (no symbol dice). */
  const dealCards = (d: GameState) => {
    const run = d.dungeon
    if (!run || run.step >= run.maxSteps) { if (run) run.cards = null; return }
    run.cards = drawCards(CARDS.filter((c) => !c.dungeons || c.dungeons.includes(run.id)))
  }

  const enterDungeon = () => update((d) => {
    d.phase = 'explore'
    dealCards(d)
    log(d, `Entered ${DUNGEON_MAP[d.dungeon!.id].name}.`)
  })

  const applyEffects = (d: GameState, effects: Effect[], mult: number, lines: string[]) => {
    let fight = false
    let elite = false
    let loot: ContainerKind | null = null
    for (const e of effects) {
      switch (e.t) {
        case 'hp':
          if (e.v > 0) { const v = Math.round(e.v * mult); d.hero.hp += v; lines.push(`+${v} HP`) }
          else { d.hero.hp = Math.max(1, d.hero.hp + e.v); lines.push(`${e.v} HP`); sfx.hurt() }
          break
        case 'mp': { const v = Math.round(e.v * mult); d.hero.mp += v; lines.push(`+${v} MP`); break }
        case 'xp': { const v = Math.round(e.v * mult); addXp(d, e.stat, v); lines.push(`+${v} ${e.stat} XP`); break }
        case 'reveal': d.dungeon!.revealed = true; lines.push('Room containers revealed!'); break
        case 'loot': loot = e.container; lines.push(`Found a ${CONTAINERS[e.container].label}!`); break
        case 'combat': fight = true; elite = elite || !!e.elite; lines.push(e.elite ? 'An elite enemy appears!' : 'Enemies engage!'); break
        case 'recruit': recruit(d); lines.push('A new ally?'); break
        case 'cleanse': cleanse(d); lines.push('Purification attempted.'); break
        case 'curse': curse(d, e.stat); lines.push(`${e.stat} cursed!`); break
        case 'shards': { const v = e.v > 0 ? Math.round(e.v * mult) : e.v; d.shards = Math.max(0, d.shards + v); lines.push(`${v > 0 ? '+' : ''}${v} ◆ shards`); break }
        case 'advance': d.dungeon!.step = Math.min(d.dungeon!.maxSteps, d.dungeon!.step + 1); lines.push('You push ahead one room.'); break
        case 'petHurt':
          if (d.pet?.alive) { d.pet.hp -= e.v; lines.push(`${d.pet.name} −${e.v} HP`); if (d.pet.hp <= 0) killPet(d, 'did not survive…') }
          break
      }
    }
    return { fight: fight ? { elite } : null, loot }
  }

  /** Pick a card first, then roll 3D6: 666 = guaranteed jackpot, 111 = guaranteed disaster. */
  const chooseCard = (card: EncounterCard) => update((d, fx) => {
    const run = d.dungeon
    if (!run?.cards) return
    const x = derive(d)
    const check = rollCheck(x.power[card.stat], card.dc, x.power.LUK)
    d.lastDice = check.dice
    fx.push({ kind: 'dice' })
    sfx.dice()
    const lines: string[] = []
    const jackpot = check.tier === 'critSuccess'
    const disaster = check.tier === 'critFail'
    const { fight, loot } = applyEffects(d, card.effects[check.tier] ?? [], jackpot ? 2 : 1, lines)
    let bonusLoot: ContainerKind | null = null
    if (jackpot) {
      // Double gains (applied above) + rare loot or a blessing + ambush advantage for any fight.
      d.pendingCombatBuff = true
      if (card.symbol === 'scout') run.scoutBoost = true
      if (rng.chance(0.5)) { bonusLoot = 'firstaid'; lines.push('🎁 Jackpot cache!') }
      else { const k = rng.pick(STAT_KEYS); addXp(d, k, 100); lines.push(`✦ Blessing: ${k} ranks up!`) }
      fx.push({ kind: 'toast', text: '✦ 6-6-6 CRITICAL SUCCESS ✦', cls: 'text-amber-300' })
      sfx.jackpot()
    }
    let forcedFight: { elite: boolean } | null = null
    if (disaster) {
      // Severe injury + a curse or a tough ambush, guaranteed.
      const dmg = Math.round(x.maxHp * 0.2)
      d.hero.hp = Math.max(1, d.hero.hp - dmg)
      lines.push(`☠ Severe injury −${dmg} HP`)
      if (rng.chance(0.5)) { const k = rng.pick(STAT_KEYS); curse(d, k); lines.push(`${k} cursed`) }
      else if (!fight) { forcedFight = { elite: true }; lines.push('Ambushed by an elite!') }
      fx.push({ kind: 'toast', text: '☠ 1-1-1 CRITICAL FAIL', cls: 'text-red-400' }, { kind: 'shake' })
      sfx.hurt()
    } else if (check.tier === 'success') sfx.success()
    else if (check.tier === 'fail') sfx.fail()
    // Companion quirks
    for (const m of d.party) {
      if (m.trait === 'lucky' && rng.chance(0.15)) { const it = makeItem(rollItemOfRarity(ITEMS, rollRarity(tableFor(d, 'pouch'), x.luckMult)).id); if (addToBag(d, it)) lines.push(`🍀 ${m.name} found a ${ITEM_MAP[it.defId].name}!`) }
      if (m.trait === 'reckless' && rng.chance(0.12)) { d.hero.hp = Math.max(1, d.hero.hp - 6); m.hp = Math.max(1, m.hp - 6); lines.push(`💥 ${m.name} recklessly triggered a trap! −6 HP`) }
    }
    run.step = Math.min(run.maxSteps, run.step + 1)
    run.lastResult = { card, check, lines }
    log(d, `${card.icon} ${card.title}: ${OUTCOME_LABEL[check.tier]} (${check.dice.join('-')} ${check.mod >= 0 ? '+' : ''}${check.mod} = ${check.total} vs DC ${check.dc}). ${lines.join(', ')}`)
    const lk = loot ?? bonusLoot
    if (lk) d.openContainer = genContainer(d, uid('c'), lk, tableFor(d, lk))
    const f = fight ?? forcedFight
    if (f) { run.cards = null; d.combat = buildCombat(d, 'normal', f.elite); d.phase = 'combat'; startTurn(d, fx) }
    else dealCards(d)
  })

  const confrontGuardian = () => update((d, fx) => {
    d.combat = buildCombat(d, 'guardian')
    d.phase = 'combat'
    log(d, `⚠️ ${d.combat.enemies[0].name} blocks the exit!`)
    startTurn(d, fx)
  })

  const completeRun = (d: GameState) => {
    const name = DUNGEON_MAP[d.dungeon!.id].name
    d.runsLeft -= 1
    d.dungeon = null
    d.combat = null
    const x = derive(d)
    d.hero.hp = Math.min(x.maxHp, d.hero.hp + Math.round(x.maxHp * 0.4))
    d.party.forEach((m) => { m.hp = m.maxHp })
    if (d.pet?.alive) d.pet.hp = d.pet.maxHp
    log(d, `🚪 Extracted from ${name}. Expeditions left: ${d.runsLeft}/5.`)
    if (d.pet?.alive && d.pet.carry && rng.chance(0.2)) {
      const lost = d.pet.carry
      const legacy = loadLegacy()
      legacy.lostPetItems.push(lost.defId)
      saveJson(KEY.legacy, legacy)
      log(d, `🐕 ${d.pet.name} buried the ${ITEM_MAP[lost.defId].name} somewhere… perhaps a future life will find it.`)
      d.pet.carry = null
    }
    if (d.runsLeft === 2 && !d.offerSeen) { d.phase = 'offer'; d.offerSeen = true }
    else d.phase = 'hub'
  }

  // ── Combat ──────────────────────────────────────────────────────────────────
  function startTurn(d: GameState, fx: Fx[]) {
    const c = d.combat!
    c.turn += 1
    c.apDice = roll3d6()
    c.ap = Math.ceil((c.apDice[0] + c.apDice[1] + c.apDice[2]) / 3)
    c.defending = false
    d.lastDice = c.apDice
    fx.push({ kind: 'dice' })
    sfx.dice()
    if (c.enemies.some((e) => e.boss && e.hp > 0) && c.turn % 3 === 0) log(d, '⚠️ The Dictator charges ORBITAL DECREE — defend!')
  }

  function hitEnemy(d: GameState, fx: Fx[], idx: number, base: number, element: Element | null, critChance: number, accuracy: number, who: string) {
    const c = d.combat!
    const e = c.enemies[idx]
    if (!e || e.hp <= 0) return
    if (!rng.chance(accuracy / 100)) {
      fx.push({ kind: 'float', text: 'MISS', cls: 'text-xl text-slate-400', side: 'enemy', idx })
      log(d, `${who} missed ${e.name}.`)
      c.chain = 0
      return
    }
    let crit = c.preemptiveCrit || rng.chance(critChance / 100)
    c.preemptiveCrit = false
    const reaction = elementReaction(e.aura, element)
    let pierce = false
    if (reaction) {
      e.aura = null
      if (reaction.id === 'electrocute') { e.stunned = 1; crit = true }
      if (reaction.id === 'steam') pierce = true
    } else if (element) e.aura = element
    c.chain = crit || reaction ? c.chain + 1 : 0
    const mult = comboMultiplier(crit, !!reaction, c.chain)
    const raw = base * (0.85 + rng.next() * 0.3) * (c.awakened ? 1.5 : 1) * (pierce ? 1.5 : 1) - (pierce ? 0 : e.def * (e.guarding ? 0.9 : 0.5))
    const dmg = Math.max(1, Math.round(raw)) * mult
    const targets = reaction?.id === 'firestorm' ? c.enemies.map((_, i) => i).filter((i) => c.enemies[i].hp > 0) : [idx]
    for (const t of targets) {
      const en = c.enemies[t]
      en.hp = Math.max(0, en.hp - dmg)
      fx.push({ kind: 'float', text: `${dmg}${mult > 1 ? ` ×${mult}` : ''}`, cls: MULT_CLS[mult] ?? MULT_CLS[1], side: 'enemy', idx: t })
      fx.push({ kind: 'flash', side: 'enemy', idx: t })
    }
    if (reaction) fx.push({ kind: 'float', text: `${reaction.name}!`, cls: 'text-lg font-black text-cyan-300', side: 'enemy', idx })
    fx.push({ kind: 'hitstop' })
    if (mult > 1 || reaction) fx.push({ kind: 'shake' })
    if (mult > 1) sfx.crit(mult / 2)
    else sfx.hit()
    log(d, `${who} hits ${e.name} for ${dmg}${crit ? ' (CRIT)' : ''}${reaction ? ` — ${reaction.name}!` : ''}${mult > 1 ? ` ×${mult}` : ''}`)
    targets.forEach((t) => { if (c.enemies[t].hp <= 0) log(d, `💀 ${c.enemies[t].name} defeated!`) })
    if (c.enemies[c.target]?.hp <= 0) { const n = c.enemies.findIndex((x) => x.hp > 0); if (n >= 0) c.target = n }
  }

  function checkVictory(d: GameState, fx: Fx[]) {
    const c = d.combat
    if (!c || c.enemies.some((e) => e.hp > 0)) return false
    const runsDone = 5 - d.runsLeft
    if (c.kind === 'boss') { endGame(d, 'normal'); return true }
    const shards = 2 + runsDone + (c.kind === 'guardian' ? 4 : 0)
    d.shards += shards
    addXp(d, 'STR', 15)
    addXp(d, 'VIT', 10)
    fx.push({ kind: 'toast', text: `VICTORY  +${shards} ◆`, cls: 'text-emerald-300' })
    sfx.success()
    log(d, `🏆 Victory! +${shards} shards.`)
    // Corpse grids: humanoids drop a 1×4 head-to-toe grid, monsters a 2×2 grid.
    const corpses = c.enemies.map((e) => {
      const human = e.sprite.base === 'humanoid'
      const kind: ContainerKind = human ? 'corpseHuman' : 'corpseMonster'
      return genContainer(d, uid('c'), kind, tableFor(d, kind), undefined, `${e.name}${human ? "'s Corpse" : ' Remains'}`, c.kind === 'normal' ? 0.45 : 0.6)
    })
    d.openContainer = corpses.shift() ?? null
    d.lootQueue.push(...corpses)
    if (c.kind === 'guardian') { completeRun(d); return true }
    d.combat = null
    d.phase = 'explore'
    dealCards(d)
    return true
  }

  const act = (kind: 'attack' | 'skill' | 'defend', element: Element | null = null) => update((d, fx) => {
    const c = d.combat
    if (!c) return
    const x = derive(d)
    if (c.ap < AP_COST[kind]) return
    if (kind === 'skill' && d.hero.mp < SKILL_MP) { log(d, 'Not enough MP.'); return }
    c.ap -= AP_COST[kind]
    if (kind === 'defend') { c.defending = true; log(d, '🛡️ You brace for impact.'); sfx.click(); return }
    const wElem = defOf(d.equipment.weapon)?.element ?? null
    if (kind === 'attack') hitEnemy(d, fx, c.target, x.atk, wElem, x.crit + (c.awakened ? 25 : 0), x.hit, d.hero.name)
    else { d.hero.mp -= SKILL_MP; hitEnemy(d, fx, c.target, x.skill, element, x.crit + (c.awakened ? 25 : 0), 100, `${d.hero.name}'s ${element ? ELEMENT_META[element].icon : '✴️'} skill`) }
    checkVictory(d, fx)
  })

  const endTurn = () => update((d, fx) => {
    const c = d.combat
    if (!c) return
    const x = derive(d)
    for (const m of d.party) {
      if (m.hp <= 0) continue
      const alive = c.enemies.map((_, i) => i).filter((i) => c.enemies[i].hp > 0)
      if (!alive.length) break
      const t = alive.includes(c.target) ? c.target : rng.pick(alive)
      hitEnemy(d, fx, t, m.atk * (1 + 0.15 * (5 - d.runsLeft)), m.element, 10, 90, `${m.name} ${ELEMENT_META[m.element].icon}`)
    }
    if (checkVictory(d, fx)) return
    const heavy = c.turn % 3 === 0
    for (const e of c.enemies) {
      if (e.hp <= 0) continue
      e.guarding = false
      if (e.stunned > 0) { e.stunned -= 1; if (e.charging) { e.charging = false; log(d, `⚡ ${e.name} is stunned — its heavy strike fizzles!`) } else log(d, `⚡ ${e.name} is stunned!`); continue }
      // Enrage: guardians, elites-in-boss-fights and bosses hit harder below 40% HP.
      if (!e.enraged && c.kind !== 'normal' && e.hp < e.maxHp * 0.4) { e.enraged = true; e.atk = Math.round(e.atk * 1.3); log(d, `😡 ${e.name} becomes ENRAGED!`) }
      let atk = e.boss && heavy ? e.atk * 2 : e.atk
      if (e.boss && heavy) log(d, '☄️ ORBITAL DECREE!')
      if (e.charging) { e.charging = false; atk = Math.round(atk * 1.8); log(d, `💢 ${e.name} unleashes a HEAVY STRIKE!`) }
      else if (!(e.boss && heavy)) {
        const intent = rng.next()
        if (intent < 0.18) { e.charging = true; log(d, `💢 ${e.name} winds up a heavy strike — Defend, or stun it with Electrocute!`); continue }
        if (intent < 0.28) { e.guarding = true; log(d, `🛡️ ${e.name} raises its guard (DEF up).`); continue }
      }
      // Aggressive AI: when you are low, everyone focuses you.
      const focusHero = d.hero.hp < x.maxHp * 0.35
      const roll = focusHero ? 1 : rng.next()
      const allies = d.party.filter((m) => m.hp > 0)
      if (roll < 0.08 && d.pet?.alive) {
        d.pet.hp -= 4
        log(d, `${e.name} lunges at ${d.pet.name}! (−4)`)
        if (d.pet.hp <= 0) killPet(d, 'was struck down protecting you.')
        continue
      }
      if (roll < 0.3 && allies.length) {
        const m = rng.pick(allies)
        const dmg = Math.max(1, Math.round(atk * (0.85 + rng.next() * 0.3) - 3))
        m.hp = Math.max(0, m.hp - dmg)
        log(d, `${e.name} hits ${m.name} for ${dmg}.`)
        if (m.hp <= 0) {
          log(d, `💔 ${m.name} has fallen. Their pouch is lost.`)
          d.party = d.party.filter((p) => p !== m)
        }
        continue
      }
      if (rng.chance(x.evade / 100)) { fx.push({ kind: 'float', text: 'DODGE', cls: 'text-xl text-emerald-300', side: 'hero', idx: 0 }); log(d, `You dodged ${e.name}!`); continue }
      let dmg = Math.max(1, Math.round(atk * (0.85 + rng.next() * 0.3) - x.def * 0.5))
      if (c.defending) dmg = Math.max(1, Math.round(dmg / 2))
      d.hero.hp -= dmg
      fx.push({ kind: 'float', text: `−${dmg}`, cls: 'text-3xl text-red-500', side: 'hero', idx: 0 }, { kind: 'flash', side: 'hero', idx: 0 }, { kind: 'shake' }, { kind: 'hitstop' })
      sfx.hurt()
      log(d, `${e.name} hits you for ${dmg}.`)
      if (d.hero.hp <= 0) {
        if (c.kind === 'boss' && d.pet?.alive) {
          d.pet.alive = false
          d.pet.hp = 0
          d.hero.hp = Math.round(x.maxHp * 0.5)
          c.awakened = true
          d.hero.badges.push({ id: 'awakened', name: 'Awakened', desc: 'Your pet’s sacrifice: DMG ×1.5, +25% crit.', kind: 'blessing' })
          fx.push({ kind: 'toast', text: `🐕 ${d.pet.name} took the fatal blow… AWAKENED`, cls: 'text-amber-300' })
          log(d, `🐕 ${d.pet.name} leapt in front of the lethal strike. You restore 50% HP and AWAKEN.`)
          sfx.jackpot()
          continue
        }
        endGame(d, 'bad')
        return
      }
    }
    startTurn(d, fx)
  })

  const setTarget = (i: number) => update((d) => { if (d.combat && d.combat.enemies[i]?.hp > 0) d.combat.target = i })

  // ── Inventory ───────────────────────────────────────────────────────────────
  const clearSel = () => { setInvSel(null); setInvSel2(null) }

  const consumeInv = (idx: number) => update((d) => {
    const it = d.inventory[idx]
    const def = defOf(it)
    if (!def || def.category !== 'consumable') return
    if (d.combat) { if (d.combat.ap < AP_COST.item) { log(d, 'Not enough AP.'); return } d.combat.ap -= AP_COST.item }
    applyConsumable(d, def)
    d.inventory[idx] = null
    clearSel()
  })

  const equip = (idx: number) => update((d) => {
    const it = d.inventory[idx]
    const def = defOf(it)
    if (!it || !def || !['weapon', 'armor', 'accessory', 'bag'].includes(def.category)) return
    const slot = def.category as EquipSlot
    const old = d.equipment[slot]
    if (slot === 'bag') {
      const items = d.inventory.filter((x, i): x is ItemInstance => !!x && i !== idx)
      if (old) items.push(old)
      if (items.length > (def.bagSlots ?? 4)) { log(d, 'Too many items to switch to that bag.'); sfx.fail(); return }
      d.equipment.bag = it
      d.inventory = pad(items, def.bagSlots ?? 4)
    } else { d.equipment[slot] = it; d.inventory[idx] = old }
    log(d, `Equipped ${def.name}.`)
    sfx.click()
    clearSel()
  })

  const unequip = (slot: EquipSlot) => update((d) => {
    const it = d.equipment[slot]
    if (!it) return
    if (slot === 'bag') {
      const items = d.inventory.filter((x): x is ItemInstance => !!x)
      if (items.length + 1 > 4) { log(d, 'Your pockets cannot hold everything. Free up space first.'); sfx.fail(); return }
      d.equipment.bag = null
      d.inventory = pad([...items, it], 4)
    } else {
      const i = firstFree(d.inventory)
      if (i < 0) { log(d, 'Bag full.'); sfx.fail(); return }
      d.inventory[i] = it
      d.equipment[slot] = null
    }
    sfx.click()
  })

  const scrapInv = (idx: number) => update((d) => {
    const def = defOf(d.inventory[idx])
    if (!def) return
    const v = rarityIndex(def.rarity) * 2 + 1
    d.shards += v
    d.inventory[idx] = null
    log(d, `♻️ Scrapped ${def.name} → +${v} ◆`)
    sfx.click()
    clearSel()
  })

  const autoSort = () => update((d) => {
    const order = ['weapon', 'armor', 'accessory', 'bag', 'consumable', 'misc']
    const items = d.inventory.filter((x): x is ItemInstance => !!x).sort((a, b) => {
      const A = ITEM_MAP[a.defId], B = ITEM_MAP[b.defId]
      return order.indexOf(A.category) - order.indexOf(B.category) || rarityIndex(B.rarity) - rarityIndex(A.rarity) || A.name.localeCompare(B.name)
    })
    d.inventory = pad(items, d.inventory.length)
    sfx.click()
    clearSel()
  })

  const enhance = (slot: 'weapon' | 'armor') => update((d) => {
    const it = d.equipment[slot]
    if (!it) return
    const cost = (it.plus + 1) * 5
    if (d.shards < cost) { log(d, `Need ${cost} ◆ to enhance.`); sfx.fail(); return }
    d.shards -= cost
    it.plus += 1
    log(d, `🔨 ${ITEM_MAP[it.defId].name} enhanced to +${it.plus}.`)
    sfx.success()
  })

  const doMerge = (d: GameState, fx: Fx[], a: ItemInstance, b: ItemInstance): ItemInstance | null => {
    const plan = planMerge(ITEM_MAP[a.defId], ITEM_MAP[b.defId])
    if (!plan) return null
    const res = rollMerge(plan, ITEMS)
    if (!res.def) {
      log(d, `⚗️ Merge failed — kept ${ITEM_MAP[b.defId].name}, lost the material.`)
      fx.push({ kind: 'toast', text: '✗ MERGE FAILED (kept target)', cls: 'text-orange-300' })
      sfx.fail()
      return b
    }
    const out = makeItem(res.def.id)
    markSeen('items', out.defId)
    const label = res.outcome === 'crit' ? '✦ CRITICAL MERGE' : res.outcome === 'success' ? '✓ MERGE SUCCESS' : '☠ CRITICAL FAIL — DOWNGRADE'
    fx.push({ kind: 'toast', text: `${label}: ${res.def.icon} ${res.def.name}`, cls: res.outcome === 'critFail' ? 'text-red-400' : RARITY_STYLE[res.def.rarity].text })
    if (res.outcome === 'critFail') sfx.fail()
    else sfx.chime(rarityIndex(res.def.rarity))
    log(d, `⚗️ ${label} → ${res.def.name} (${res.def.rarity}).`)
    return out
  }

  const mergeInv = (i: number, j: number) => update((d, fx) => {
    const a = d.inventory[i], b = d.inventory[j]
    if (!a || !b) return
    const out = doMerge(d, fx, a, b)
    if (!out) return
    d.inventory[j] = out
    d.inventory[i] = null
    clearSel()
  })

  const giveTo = (idx: number, target: number | 'pet') => update((d) => {
    const it = d.inventory[idx]
    if (!it) return
    if (target === 'pet') { if (!d.pet?.alive || d.pet.carry) return; d.pet.carry = it; log(d, `🐕 ${d.pet.name} happily carries the ${ITEM_MAP[it.defId].name}. (It may wander off with it…)`) }
    else { const m = d.party[target]; const f = m ? firstFree(m.pouch) : -1; if (f < 0) return; m.pouch[f] = it }
    d.inventory[idx] = null
    clearSel()
  })

  const retrieve = (from: number | 'pet', slot = 0) => update((d) => {
    const it = from === 'pet' ? d.pet?.carry ?? null : d.party[from]?.pouch[slot] ?? null
    if (!it) return
    if (!addToBag(d, it)) { log(d, 'Bag full.'); sfx.fail(); return }
    if (from === 'pet') d.pet!.carry = null
    else d.party[from].pouch[slot] = null
  })

  // ── Containers / loot modal ─────────────────────────────────────────────────
  const openObject = (objId: string) => update((d) => {
    const run = d.dungeon
    if (!run || d.combat) return
    const obj = DUNGEON_MAP[run.id].objects.find((o) => o.id === objId)
    if (!obj) return
    const ok = DUNGEON_MAP[run.id].tutorial || (obj.secret ? run.secretUnlocked : run.revealed)
    if (!ok) { log(d, 'Search the room first ([Scout/Search] success reveals containers).'); return }
    if (!run.containers[objId]) run.containers[objId] = genContainer(d, objId, obj.container, tableFor(d, obj.container, obj.secret), obj.fixed, obj.label)
    d.openContainer = run.containers[objId]
    sfx.click()
  })

  const withOpen = (fn: (d: GameState, c: ContainerInstance, fx: Fx[]) => void) => update((d, fx) => {
    const c = d.openContainer
    if (!c) return
    fn(d, c, fx)
    if (d.dungeon?.containers[c.id]) d.dungeon.containers[c.id] = c
  })

  const lootTake = (slot: number) => withOpen((d, c) => {
    const it = c.slots[slot]
    if (!it) return
    if (!addToBag(d, it)) { log(d, '🎒 Bag full! Merge, scrap, use, or stash with companions.'); sfx.fail(); return }
    c.slots[slot] = null
    sfx.click()
  })
  const lootMerge = (slot: number, invIdx: number) => withOpen((d, c, fx) => {
    const a = c.slots[slot], b = d.inventory[invIdx]
    if (!a || !b) return
    const out = doMerge(d, fx, a, b)
    if (!out) return
    d.inventory[invIdx] = out
    c.slots[slot] = null
  })
  const lootScrap = (slot: number) => withOpen((d, c) => {
    const def = defOf(c.slots[slot])
    if (!def) return
    const v = rarityIndex(def.rarity) * 2 + 1
    d.shards += v
    c.slots[slot] = null
    log(d, `♻️ Scrapped ${def.name} → +${v} ◆`)
  })
  const lootUse = (slot: number) => withOpen((d, c) => {
    const def = defOf(c.slots[slot])
    if (!def || def.category !== 'consumable') return
    applyConsumable(d, def)
    c.slots[slot] = null
  })
  const lootStash = (slot: number, target: number | 'pet') => withOpen((d, c) => {
    const it = c.slots[slot]
    if (!it) return
    if (target === 'pet') { if (!d.pet?.alive || d.pet.carry) return; d.pet.carry = it }
    else { const m = d.party[target]; const f = m ? firstFree(m.pouch) : -1; if (f < 0) return; m.pouch[f] = it }
    c.slots[slot] = null
    log(d, `Stashed ${ITEM_MAP[it.defId].name} with ${target === 'pet' ? d.pet!.name : d.party[target].name}.`)
  })
  const lootRevealed = useCallback(() => update((d) => {
    if (d.openContainer) { d.openContainer.revealed = true; if (d.dungeon?.containers[d.openContainer.id]) d.dungeon.containers[d.openContainer.id].revealed = true }
  }), [update])
  const closeLoot = () => update((d) => {
    const c = d.openContainer
    if (c && d.dungeon?.containers[c.id] && c.slots.every((s) => !s) && !d.dungeon.looted.includes(c.id)) d.dungeon.looted.push(c.id)
    d.openContainer = d.lootQueue.shift() ?? null
  })

  // ── Villain offer & boss intro & meta ending ────────────────────────────────
  const answerOffer = (accept: boolean) => update((d) => {
    if (accept) {
      log(d, 'You take the Dictator’s hand. Your mind goes quiet. When you wake, you are marching on innocent streets…')
      endGame(d, 'corruption')
    } else {
      d.phase = 'hub'
      d.hero.stats.VIT.tier = clampTier(d.hero.stats.VIT.tier + 1)
      d.hero.badges.push({ id: 'unbowed', name: 'Unbowed', desc: 'Refused the Dictator: VIT +1 tier.', kind: 'blessing' })
      log(d, 'You spit at the envoy’s feet. "Unbowed": VIT +1 tier.')
      sfx.success()
    }
  })

  const hasRelic = (s: GameState) => [s.equipment.accessory, ...s.inventory].some((i) => defOf(i)?.relic === 'liberation')
  const metaReady = g.cleansedCurse && !!g.pet?.alive && hasRelic(g)

  const fightBoss = () => update((d, fx) => {
    d.combat = buildCombat(d, 'boss')
    d.phase = 'combat'
    startTurn(d, fx)
  })

  const letMeGo = () => {
    setMetaFade(1)
    sfx.fade()
    window.setTimeout(() => setMetaFade(2), 9000)
  }
  const finishMeta = () => {
    try { localStorage.removeItem(KEY.rerolls) } catch { /* ignore */ }
    saveJson(KEY.legacy, { heroes: [], lostPetItems: [], liberator: true } satisfies LegacyData)
    saveJson(KEY.comp, { items: [], enemies: [], endings: ['meta'] } satisfies CompendiumData)
    setRerolls(0)
    const d = structuredClone(gRef.current)
    d.phase = 'ending'
    d.ending = 'meta'
    d.combat = null
    gRef.current = d
    setG(d)
    setMetaFade(0)
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // Render
  // ═════════════════════════════════════════════════════════════════════════════

  const dungeon = g.dungeon ? DUNGEON_MAP[g.dungeon.id] : null
  const heroSprite = useMemo(() => heroLayers(g.hero.palette, g.equipment), [g.hero.palette, g.equipment])
  const sceneOk = !!useImage((() => { const k = dungeon ? dungeon.scene : HUB_SCENE; return k ? sceneUrl(k) : undefined })())
  const lukGrade = effectiveGrade(g.hero.stats.LUK, dv.bonus.LUK)
  const toggleMute = () => { sfx.muted = !sfx.muted; setMuted(sfx.muted) }

  const selDef = invSel !== null ? defOf(g.inventory[invSel]) : null
  const sel2Def = invSel2 !== null ? defOf(g.inventory[invSel2]) : null
  const invPlan = selDef && sel2Def ? planMerge(selDef, sel2Def) : null

  const clickInv = (i: number) => {
    const it = g.inventory[i]
    if (!it) { clearSel(); return }
    if (invSel !== null && invSel !== i && selDef && planMerge(selDef, ITEM_MAP[it.defId])) { setInvSel2(i); return }
    setInvSel(i)
    setInvSel2(null)
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* ═════════ LEFT PANEL (35%) ═════════ */}
      <aside className={`transition-opacity duration-[3000ms] ${metaFade ? 'opacity-0' : ''} flex w-[35%] min-w-[360px] flex-col gap-2 overflow-y-auto border-r border-slate-800 bg-slate-900/60 p-2 text-xs`}>
        {/* Character & stats */}
        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="flex items-center gap-2">
            <div className="flex h-[96px] w-[52px] shrink-0 items-end justify-center overflow-hidden rounded bg-slate-900"><SheetSprite sheet={g.hero.sheet} scale={1} fallback={<PixelSprite layers={heroSprite} scale={3} />} /></div>
            <div className="flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-base font-bold">{g.hero.name}</span>
                <span className="text-amber-300">◆ {g.shards}</span>
              </div>
              <Bar label="HP" v={g.hero.hp} max={dv.maxHp} cls="bg-rose-500" />
              <Bar label="MP" v={g.hero.mp} max={dv.maxMp} cls="bg-sky-500" />
              <div className="mt-0.5 text-[10px] text-slate-400">ATK {dv.atk} · DEF {dv.def} · SKL {dv.skill} · EVA {Math.round(dv.evade)}% · CRIT {Math.round(dv.crit)}%{g.combat ? ` · AP ${g.combat.ap}` : ''}</div>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-5 gap-1">
            {STAT_KEYS.map((k) => {
              const s = g.hero.stats[k]
              const eg = effectiveGrade(s, dv.bonus[k])
              return (
                <div key={k} className={`rounded border p-1 text-center ${s.cursed ? 'border-red-700 bg-red-950/40' : s.mult > 1 ? 'border-fuchsia-600 bg-fuchsia-950/30' : 'border-slate-800'}`}
                  title={`Base ${gradeOf(s.tier)}${dv.bonus[k] ? ` +${dv.bonus[k]} gear` : ''}${s.mult > 1 ? ' ×2 mutated' : ''}${s.cursed ? ' (cursed: half power)' : ''} · power ${effectivePower(s, dv.bonus[k]).toFixed(1)}`}>
                  <div className="text-[10px] text-slate-400">{k}</div>
                  <div className={`text-lg font-black leading-none ${gradeColor(eg)}`}>{eg}</div>
                  <div className="text-[9px] text-slate-500">{s.cursed ? '☠' : s.mult > 1 ? '×2' : ''}{gradeOf(s.tier)}</div>
                  <div className="mt-0.5 h-0.5 bg-slate-800"><div className="h-full bg-emerald-400" style={{ width: `${s.xp}%` }} /></div>
                </div>
              )
            })}
          </div>
          {g.hero.badges.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {g.hero.badges.map((b) => (
                <span key={b.id} title={b.desc} className={`rounded px-1.5 py-0.5 text-[10px] ${b.kind === 'curse' ? 'bg-red-900/70 text-red-200' : 'bg-emerald-900/70 text-emerald-200'}`}>{b.kind === 'curse' ? '☠' : '✦'} {b.name}</span>
              ))}
            </div>
          )}
        </section>

        {/* Party & pet */}
        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="mb-1 font-bold text-slate-400">Party ({g.party.length}/3) & Pet</div>
          <div className="grid grid-cols-4 gap-1">
            {[0, 1, 2].map((i) => {
              const m = g.party[i]
              return (
                <div key={i} className="flex flex-col items-center rounded border border-slate-800 p-1">
                  {m ? (
                    <>
                      <div className="flex h-[30px] items-start overflow-hidden"><SheetSprite sheet={m.sprite.sheet} scale={1} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={2} />} /></div>
                      <div className="w-full truncate text-center text-[9px]" title={`${m.name} · ${m.trait} · ${m.element}`}>{ELEMENT_META[m.element].icon}{m.name}</div>
                      <Bar v={m.hp} max={m.maxHp} cls="bg-emerald-500" thin />
                      <div className="mt-0.5 flex gap-0.5">
                        {m.pouch.map((p, j) => (
                          <button key={j} onClick={() => retrieve(i, j)} title={p ? `Retrieve ${ITEM_MAP[p.defId].name}` : 'Empty pouch slot'}
                            className={`flex h-5 w-5 items-center justify-center rounded border text-[11px] ${p ? RARITY_STYLE[ITEM_MAP[p.defId].rarity].border : 'border-slate-800'}`}>{p ? ITEM_MAP[p.defId].icon : ''}</button>
                        ))}
                      </div>
                    </>
                  ) : <div className="flex h-full items-center py-4 text-[10px] text-slate-600">Empty</div>}
                </div>
              )
            })}
            <div className={`flex flex-col items-center rounded border p-1 ${g.pet?.alive ? 'border-amber-700' : 'border-slate-800 opacity-50'}`}>
              {g.pet ? (
                <>
                  <PixelSprite layers={spriteLayers(PET_SPRITE)} scale={2} className={g.pet.alive ? 'animate-bob' : 'grayscale'} />
                  <div className="text-[9px]">{g.pet.alive ? '🐕 Bori' : '🪦 Bori'}</div>
                  <Bar v={g.pet.hp} max={g.pet.maxHp} cls="bg-amber-500" thin />
                  <button onClick={() => retrieve('pet')} className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border text-[11px] ${g.pet.carry ? RARITY_STYLE[ITEM_MAP[g.pet.carry.defId].rarity].border : 'border-slate-800'}`}>
                    {g.pet.carry ? ITEM_MAP[g.pet.carry.defId].icon : ''}
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </section>

        {/* Dice tray */}
        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="mb-1 flex justify-between font-bold text-slate-400">
            <span>Dice Tray (3D6) · LUK {lukGrade}</span>
            <span className={rerolls >= 3 ? 'text-red-400' : 'text-slate-500'}>Rerolls: {rerolls}{rerolls >= 3 ? ' — Cracked Fate' : ''}</span>
          </div>
          <div className="flex justify-center gap-3">
            {g.lastDice.map((v, i) => <Die key={`${diceKey}-${i}`} value={v} grade={lukGrade} aura={dv.diceAura} cracked={rerolls >= 3 || dv.cracked} />)}
          </div>
        </section>

        {/* Inventory */}
        <section className="flex-1 rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-bold text-slate-400">Inventory · {defOf(g.equipment.bag)?.name ?? 'Pocket'} ({g.inventory.filter(Boolean).length}/{g.inventory.length})</span>
            <button onClick={autoSort} className="rounded bg-slate-700 px-2 py-0.5 hover:bg-slate-600">Auto-Sort</button>
          </div>
          <div className="mb-1 grid grid-cols-4 gap-1">
            {(['weapon', 'armor', 'accessory', 'bag'] as EquipSlot[]).map((s) => {
              const it = g.equipment[s]
              const d = defOf(it)
              return (
                <button key={s} onClick={() => unequip(s)} title={d ? `${d.name} — ${itemStatLine(d, it?.plus)} (click to unequip)` : s}
                  className={`flex h-10 items-center gap-1 rounded border px-1 text-left ${d ? rarityFrame(d.rarity) : 'border-dashed border-slate-700'}`}>
                  <span className="text-lg">{d?.icon ?? '·'}</span>
                  <span className="truncate text-[9px] leading-tight">{d ? `${d.name}${it?.plus ? ` +${it.plus}` : ''}` : s}</span>
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-6 gap-1">
            {g.inventory.map((it, i) => {
              const d = defOf(it)
              const mergeable = invSel !== null && invSel !== i && !!d && !!selDef && !!planMerge(selDef, d)
              return (
                <button key={i} onClick={() => clickInv(i)}
                  onContextMenu={(e) => { e.preventDefault(); if (d?.category === 'consumable') consumeInv(i) }}
                  title={d ? `${d.name} (${d.rarity}) — ${itemStatLine(d, it?.plus)}` : 'Empty'}
                  className={`relative flex h-11 items-center justify-center rounded border text-xl ${d ? rarityFrame(d.rarity) : 'border-slate-800 bg-slate-950'}
                    ${invSel === i ? 'ring-2 ring-white' : ''} ${invSel2 === i ? 'ring-2 ring-fuchsia-400' : ''} ${mergeable && invSel2 !== i ? 'animate-pulse' : ''}`}>
                  {d?.icon}
                  {d && <Sparks rarity={d.rarity} />}
                  {it && it.plus > 0 && <span className="absolute right-0.5 top-0 text-[9px] text-amber-300">+{it.plus}</span>}
                </button>
              )
            })}
          </div>
          {selDef && invSel !== null && (
            <div className="mt-2 rounded border border-slate-700 bg-slate-900 p-1.5">
              <div className={`font-bold ${RARITY_STYLE[selDef.rarity].text}`}>{selDef.icon} {selDef.name} <span className="text-[10px] uppercase text-slate-500">{selDef.rarity} {selDef.category}</span></div>
              <div className="text-[10px] text-slate-400">{selDef.desc} <span className="text-emerald-300">{itemStatLine(selDef, g.inventory[invSel]?.plus)}</span></div>
              <div className="mt-1 flex flex-wrap gap-1">
                {['weapon', 'armor', 'accessory', 'bag'].includes(selDef.category) && <Btn onClick={() => equip(invSel)} cls="bg-emerald-700">Equip</Btn>}
                {selDef.category === 'consumable' && <Btn onClick={() => consumeInv(invSel)} cls="bg-pink-700">Use</Btn>}
                <Btn onClick={() => scrapInv(invSel)} cls="bg-orange-800">Scrap +{rarityIndex(selDef.rarity) * 2 + 1}◆</Btn>
                {g.party.map((m, i) => firstFree(m.pouch) >= 0 && <Btn key={m.defId} onClick={() => giveTo(invSel, i)} cls="bg-indigo-800">→ {m.name.split(' ')[0]}</Btn>)}
                {g.pet?.alive && !g.pet.carry && <Btn onClick={() => giveTo(invSel, 'pet')} cls="bg-amber-800">→ 🐕</Btn>}
              </div>
              {invPlan && invSel2 !== null ? (
                <button onClick={() => mergeInv(invSel, invSel2)} className="mt-1 w-full rounded border border-fuchsia-400 bg-fuchsia-900 px-2 py-1 text-left hover:bg-fuchsia-800">
                  <div className="font-bold">⚗️ Merge {selDef.icon}+{sel2Def?.icon} → {invPlan.category === 'relic' ? 'Relic' : invPlan.category}</div>
                  <div className="text-[10px]">✦ Crit {pct(invPlan.odds.crit)} · ✓ {pct(invPlan.odds.success)} · ✗ Keep {pct(invPlan.odds.fail)} · ☠ {pct(invPlan.odds.critFail)}</div>
                </button>
              ) : <div className="mt-1 text-[10px] text-slate-500">Pulsing items can be merged — click one to preview odds.</div>}
            </div>
          )}
          <div className="mt-2 flex gap-1">
            {(['weapon', 'armor'] as const).map((s) => g.equipment[s] && (
              <Btn key={s} onClick={() => enhance(s)} cls="bg-slate-700">🔨 Enhance {s} ({((g.equipment[s]?.plus ?? 0) + 1) * 5}◆)</Btn>
            ))}
          </div>
        </section>
      </aside>

      {/* ═════════ RIGHT MAIN STAGE (65%) ═════════ */}
      <main className={`flex flex-1 flex-col transition-opacity duration-[3000ms] ${metaFade ? 'opacity-0' : ''}`}>
        {/* Top bar */}
        <header className="flex h-11 items-center justify-between border-b border-slate-800 bg-slate-900/80 px-3 text-sm">
          <div className="flex items-center gap-3">
            <span className="font-black tracking-widest text-cyan-300">MULTI-LIFE</span>
            <span className="rounded bg-slate-800 px-2 py-0.5">Dungeon Runs <b className={g.runsLeft === 0 ? 'text-red-400' : 'text-amber-300'}>{g.runsLeft} / 5</b></span>
            <span className="text-[10px] text-slate-500">Modern World · seed {SEED.toString(16)}</span>
          </div>
          <div className="flex gap-2">
            <button onClick={toggleMute} className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700">{muted ? '🔇' : '🔊'}</button>
            <button onClick={() => setShowComp(true)} className="rounded bg-indigo-800 px-3 py-1 hover:bg-indigo-700">📖 Compendium</button>
            <button onClick={reincarnate} className={`rounded px-3 py-1 ${confirmReroll ? 'bg-red-600' : 'bg-rose-900 hover:bg-rose-800'}`}>
              {confirmReroll ? `Confirm? (reroll #${rerolls + 1})` : '♻️ Reincarnate'}
            </button>
          </div>
        </header>

        {/* Center visual stage */}
        <div className={`relative flex-1 overflow-hidden bg-gradient-to-br ${dungeon?.backdrop ?? 'from-slate-900 via-slate-950 to-indigo-950'} ${shake ? 'animate-shake' : ''} ${freeze ? 'hitstop' : ''}`}>
          <SceneBackdrop scene={dungeon ? dungeon.scene : HUB_SCENE} tint={dungeon?.backdrop ?? 'from-slate-900 via-slate-950 to-indigo-950'} />
          {!sceneOk && <div className="pointer-events-none absolute inset-x-0 top-3 text-center text-4xl tracking-[1em] opacity-20">{dungeon?.decor ?? '🏙️ 🌆 🚧 🏚️'}</div>}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.03)_0_24px,transparent_24px_48px)] border-t border-white/10" />
          <div className="absolute left-3 top-3 rounded bg-black/50 px-2 py-1 text-sm font-bold">
            {dungeon ? `${dungeon.icon} ${dungeon.name}` : '🏙️ Safehouse — Occupied City'}
            {dungeon?.highRisk && !dungeon.boss && <span className="ml-2 rounded bg-red-700 px-1 text-[10px]">HIGH RISK</span>}
            {g.dungeon?.secretUnlocked && <span className="ml-2 rounded bg-fuchsia-700 px-1 text-[10px]">SECRET ROOM</span>}
            {g.dungeon && g.dungeon.maxSteps > 0 && <span className="ml-2 text-xs text-slate-300">Room {Math.min(g.dungeon.step + 1, g.dungeon.maxSteps)}/{g.dungeon.maxSteps}</span>}
          </div>

          {/* Room objects */}
          {g.dungeon && dungeon && !g.combat && dungeon.objects.filter((o) => !o.secret || g.dungeon!.secretUnlocked).map((o) => {
            const looted = g.dungeon!.looted.includes(o.id)
            const lit = !looted && (dungeon.tutorial || (o.secret ? g.dungeon!.secretUnlocked : g.dungeon!.revealed))
            return (
              <button key={o.id} onClick={() => openObject(o.id)} style={{ left: `${o.x}%`, top: `${o.y}%` }}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-lg border-2 px-2 py-1 transition
                  ${lit ? (o.secret ? 'animate-sparkle border-fuchsia-400 bg-fuchsia-950/60 text-fuchsia-400' : 'animate-sparkle border-cyan-400 bg-cyan-950/50 text-cyan-400') : looted ? 'border-slate-700 bg-black/40 opacity-40' : 'border-slate-700/60 bg-black/30 text-slate-500'}`}>
                <span className="text-3xl">{o.icon}</span>
                <span className="text-[10px] font-bold">{lit || looted ? o.label : '???'}</span>
                <span className="text-[9px] text-slate-400">{CONTAINERS[o.container].cols}×{CONTAINERS[o.container].rows}</span>
              </button>
            )
          })}

          {/* Party line-up */}
          <div className="absolute bottom-6 left-6 flex items-end gap-3">
            {g.pet?.alive && <PixelSprite layers={spriteLayers(PET_SPRITE)} scale={4} className="animate-bob" />}
            {g.party.map((m) => <SheetSprite key={m.defId} sheet={m.sprite.sheet} scale={2} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={5} />} />)}
            <div className={`relative ${flash?.side === 'hero' ? 'animate-flash' : ''}`}>
              <SheetSprite sheet={g.hero.sheet} scale={2} fallback={<PixelSprite layers={heroSprite} scale={7} className="animate-bob" />} />
              <EquipBadges eq={g.equipment} />
              {floats.filter((f) => f.side === 'hero').map((f) => (
                <span key={f.id} className={`pointer-events-none absolute left-1/2 top-0 animate-float-up whitespace-nowrap font-black ${f.cls}`}>{f.text}</span>
              ))}
            </div>
          </div>

          {/* Enemies */}
          {g.combat && (
            <div className="absolute bottom-6 right-8 flex items-end gap-6">
              {g.combat.enemies.map((e, i) => (
                <button key={e.uid} onClick={() => setTarget(i)} disabled={e.hp <= 0}
                  className={`relative flex flex-col items-center ${e.hp <= 0 ? 'opacity-20 grayscale' : ''}`}>
                  <div className="mb-1 w-28 text-center">
                    <div className="truncate text-[11px] font-bold">{e.name}</div>
                    <Bar v={e.hp} max={e.maxHp} cls={e.boss ? 'bg-red-600' : 'bg-rose-500'} />
                    <div className="h-4 text-xs">{e.aura && ELEMENT_META[e.aura].icon}{e.stunned > 0 && '💫'}{e.charging && <span title="Heavy strike next action" className="animate-pulse">💢</span>}{e.guarding && <span title="Guarding: DEF up">🛡️</span>}{e.enraged && <span title="Enraged">😡</span>}{g.combat!.target === i && e.hp > 0 && <span className="text-amber-300"> ▼ target</span>}</div>
                  </div>
                  <div className={`${flash?.side === 'enemy' && flash.idx === i ? 'animate-flash' : ''} ${g.combat!.target === i && e.hp > 0 ? 'drop-shadow-[0_0_8px_#fbbf24]' : ''}`}>
                    <SheetSprite sheet={e.sprite.sheet} scale={e.boss ? 3 : 2} fallback={<PixelSprite layers={spriteLayers(e.sprite)} scale={e.boss ? 10 : 7} flip />} />
                  </div>
                  {floats.filter((f) => f.side === 'enemy' && f.idx === i).map((f) => (
                    <span key={f.id} className={`pointer-events-none absolute left-1/2 top-6 animate-float-up whitespace-nowrap font-black ${f.cls}`}>{f.text}</span>
                  ))}
                </button>
              ))}
            </div>
          )}

          {/* Log */}
          <div className="absolute right-3 top-3 w-80 space-y-0.5 rounded bg-black/50 p-2 text-[11px] text-slate-300">
            {g.log.slice(-5).map((l, i) => <div key={`${g.log.length}-${i}`} className={i === 4 || i === g.log.slice(-5).length - 1 ? 'text-slate-100' : 'opacity-60'}>{l}</div>)}
          </div>

          {toast && <div key={toast.id} className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2"><div className={`animate-pop whitespace-nowrap rounded-lg bg-black/80 px-6 py-3 text-2xl font-black ${toast.cls}`}>{toast.text}</div></div>}
          {jackpot && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-fuchsia-950/60">
              <div className="animate-jackpot text-7xl font-black text-amber-300 drop-shadow-[0_0_20px_#facc15]">🎰 6 6 6 🎰</div>
              <div className="mt-2 text-2xl font-bold text-fuchsia-200">SECRET ROOM UNLOCKED</div>
            </div>
          )}
        </div>

        {/* Bottom interaction panel */}
        <section className="h-[36%] min-h-[230px] overflow-y-auto border-t border-slate-800 bg-slate-900/80 p-3">
          {g.phase === 'tutorial' && (
            <Panel title="Tutorial — Your Bedroom">
              <p className="text-sm text-slate-300">Click the glowing <b className="text-cyan-300">Desk</b>, <b className="text-cyan-300">Closet</b> and <b className="text-cyan-300">Floor Clothes</b> to practice grid looting. Equip the <b>Backpack</b> to expand from 4 Pocket slots to 8, then equip a weapon — watch your avatar change. Select two matching items to see merge odds; right-click consumables to use them. In dungeons you pick an encounter card first, then roll 3D6 to resolve it.</p>
              <div className="mt-3 flex items-center gap-3">
                <button onClick={startExpeditions} className="rounded-lg bg-cyan-600 px-5 py-2 font-bold hover:bg-cyan-500">Begin Expeditions →</button>
                <span className="text-xs text-slate-500">Your life has 5 expeditions. After that, the Dictator’s Fortress.</span>
              </div>
            </Panel>
          )}

          {g.phase === 'hub' && (
            <Panel title={g.runsLeft > 0 ? `Choose an expedition (${g.runsLeft} left)` : 'All expeditions spent'}>
              {g.runsLeft > 0 ? (
                <div className="grid grid-cols-4 gap-2">
                  {DUNGEONS.filter((d) => !d.tutorial && !d.boss).map((d) => (
                    <button key={d.id} onClick={() => chooseDungeon(d.id)}
                      className={`rounded-lg border-2 bg-gradient-to-br p-2 text-left transition hover:scale-[1.03] ${d.backdrop} ${d.highRisk ? 'border-red-600' : 'border-slate-600'}`}>
                      <div className="text-2xl">{d.icon}</div>
                      <div className="text-sm font-bold">{d.name}</div>
                      <div className="text-[10px] text-slate-300">Lv {d.level} · {d.blurb}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-sm text-red-300">Dungeon selection is locked. There is only one path left.</div>
                  <button onClick={() => chooseDungeon('fortress')} className="animate-pulse rounded-lg border-2 border-red-500 bg-red-900 px-8 py-3 text-lg font-black hover:bg-red-800">🏯 Assault the Secret Fortress</button>
                </div>
              )}
            </Panel>
          )}

          {g.phase === 'entry' && dungeon && (
            <Panel title={`Entering ${dungeon.name}`}>
              <div className="flex items-center gap-6">
                <div className="text-sm text-slate-300">
                  <p>Roll 3D6 at the threshold. <b className="text-fuchsia-300">666</b> unlocks a hidden Secret Room vault (Rare 36% · Unique 45% · Legendary 15% · Mythic 4%).</p>
                  <OddsLine table={dungeon.highRisk ? 'highRisk' : 'standard'} luck={dv.luckMult} />
                </div>
                {!g.dungeon?.entryDice
                  ? <button onClick={rollEntryDice} className="shrink-0 rounded-lg bg-amber-600 px-5 py-3 font-bold hover:bg-amber-500">🎲 Roll Entry Dice</button>
                  : <button onClick={enterDungeon} className="shrink-0 rounded-lg bg-cyan-600 px-5 py-3 font-bold hover:bg-cyan-500">Enter ({g.dungeon.entryDice.join('-')}) →</button>}
              </div>
            </Panel>
          )}

          {g.phase === 'explore' && g.dungeon && (
            <Explore run={g.dungeon} onPick={chooseCard} onGuardian={confrontGuardian} />
          )}

          {g.phase === 'combat' && g.combat && (
            <div className="flex h-full gap-3">
              <div className="flex w-40 flex-col items-center justify-center rounded-lg border border-slate-700 bg-slate-950 p-2">
                <div className="text-[10px] uppercase text-slate-500">Turn {g.combat.turn} · Action Points</div>
                <div className="text-5xl font-black text-amber-300">{g.combat.ap}</div>
                <div className="text-[10px] text-slate-500">3D6 {g.combat.apDice.join('+')} ÷ 3</div>
                {g.combat.preemptiveCrit && <div className="text-[10px] text-amber-300">Bloodlust: next hit crits</div>}
                {g.combat.awakened && <div className="text-[10px] text-amber-300">AWAKENED</div>}
              </div>
              <div className="flex flex-1 flex-col gap-2">
                {g.combat.enemies.some((e) => e.boss && e.hp > 0) && g.combat.turn % 3 === 0 && <div className="animate-pulse rounded bg-red-900/70 px-2 py-1 text-sm font-bold text-red-200">⚠️ ORBITAL DECREE incoming at end of turn — Defend!</div>}
                <div className="flex flex-wrap gap-2">
                  <CBtn onClick={() => act('attack')} disabled={g.combat.ap < AP_COST.attack}>⚔️ Attack <small>(2 AP)</small></CBtn>
                  <CBtn onClick={() => act('skill', null)} disabled={g.combat.ap < AP_COST.skill || g.hero.mp < SKILL_MP}>✴️ Focus Strike <small>(3 AP · 6 MP)</small></CBtn>
                  {dv.elements.map((el) => (
                    <CBtn key={el} onClick={() => act('skill', el)} disabled={g.combat!.ap < AP_COST.skill || g.hero.mp < SKILL_MP}>{ELEMENT_META[el].icon} {el} Skill <small>(3 AP · 6 MP)</small></CBtn>
                  ))}
                  <CBtn onClick={() => act('defend')} disabled={g.combat.ap < AP_COST.defend || g.combat.defending}>🛡️ Defend <small>(1 AP)</small></CBtn>
                  <CBtn onClick={endTurn} cls="bg-rose-700 hover:bg-rose-600">End Turn ⏭</CBtn>
                </div>
                <div className="flex flex-wrap gap-1">
                  {g.inventory.map((it, i) => { const d = defOf(it); return d?.category === 'consumable' ? <Btn key={i} onClick={() => consumeInv(i)} cls="bg-pink-800">{d.icon} {d.name} (1 AP)</Btn> : null })}
                </div>
                <div className="text-[11px] text-slate-400">Combos: 🔥+🌪️ Firestorm (AoE) · 💧+⚡ Electrocute (stun + crit) · 🔥+💧 Steam Blast (armor-pierce). Allies attack with their element at end of turn. Click an enemy to target.</div>
              </div>
            </div>
          )}

          {g.phase === 'offer' && (
            <Panel title="📨 The Dictator's Envoy">
              <p className="text-sm italic text-fuchsia-200">“You have fought well. Too well. Join the World Dictator and you will never roll the dice again. Power, safety, a crown of your own. All you must do is… obey.”</p>
              <div className="mt-3 flex gap-3">
                <button onClick={() => answerOffer(true)} className="rounded-lg border border-fuchsia-500 bg-fuchsia-950 px-4 py-2 hover:bg-fuchsia-900">Accept the offer</button>
                <button onClick={() => answerOffer(false)} className="rounded-lg bg-emerald-700 px-4 py-2 font-bold hover:bg-emerald-600">Refuse</button>
              </div>
            </Panel>
          )}

          {g.phase === 'bossIntro' && (
            <Panel title="🏯 The Throne Room">
              <p className="text-sm italic text-red-200">“So. Another hero. Another life. Do you know how many of you I have watched climb these stairs? You roll, you die, you roll again. Kneel — or be erased.”</p>
              <div className="mt-3 flex gap-3">
                <button onClick={fightBoss} className="rounded-lg bg-red-700 px-6 py-2 font-black hover:bg-red-600">⚔️ Fight the Dictator</button>
                {metaReady && <button onClick={letMeGo} className="rounded-lg border border-cyan-300 bg-cyan-950 px-6 py-2 font-bold text-cyan-200 hover:bg-cyan-900">🗝️ “Let me go.”</button>}
              </div>
            </Panel>
          )}
        </section>
      </main>

      {g.openContainer && (
        <LootGridModal key={g.openContainer.id} container={g.openContainer} inventory={g.inventory} party={g.party} pet={g.pet}
          onTake={lootTake} onMerge={lootMerge} onScrap={lootScrap} onUse={lootUse} onStash={lootStash} onRevealed={lootRevealed} onClose={closeLoot} />
      )}
      {showComp && <Compendium onClose={() => setShowComp(false)} />}
      {g.phase === 'ending' && g.ending && <EndingScreen ending={g.ending} hero={g.hero} onNewLife={newLife} />}
      {metaFade > 0 && <MetaSequence done={metaFade === 2} onFinish={finishMeta} />}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// Sub-components
// ═══════════════════════════════════════════════════════════════════════════════

function Bar({ v, max, cls, label, thin }: { v: number; max: number; cls: string; label?: string; thin?: boolean }) {
  const w = Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))
  return (
    <div className="flex w-full items-center gap-1">
      {label && <span className="w-5 text-[10px] text-slate-400">{label}</span>}
      <div className={`relative flex-1 overflow-hidden rounded bg-slate-800 ${thin ? 'h-1' : 'h-3'}`}>
        <div className={`h-full transition-all ${cls}`} style={{ width: `${w}%` }} />
        {!thin && <span className="absolute inset-0 text-center text-[9px] leading-3">{Math.max(0, Math.round(v))}/{max}</span>}
      </div>
    </div>
  )
}

function Btn({ onClick, cls, children }: { onClick: () => void; cls: string; children: ReactNode }) {
  return <button onClick={onClick} className={`rounded px-2 py-0.5 text-[11px] hover:brightness-125 ${cls}`}>{children}</button>
}

function CBtn({ onClick, disabled, cls = 'bg-slate-700 hover:bg-slate-600', children }: { onClick: () => void; disabled?: boolean; cls?: string; children: ReactNode }) {
  return <button onClick={onClick} disabled={disabled} className={`rounded-lg px-3 py-2 text-sm font-bold disabled:opacity-30 ${cls}`}>{children}</button>
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div><div className="mb-2 text-sm font-black uppercase tracking-wider text-cyan-300">{title}</div>{children}</div>
}

function OddsLine({ table, luck }: { table: DropTableId; luck: number }) {
  const t = adjustedTable(table, luck)
  return (
    <div className="mt-1 flex gap-2 text-[11px]">
      <span className="text-slate-500">Drop odds (LUK ×{luck.toFixed(2)}, cap 2.5):</span>
      {(['common', 'rare', 'unique', 'legendary', 'mythic'] as const).map((r) => <span key={r} className={RARITY_STYLE[r].text}>{r[0].toUpperCase()}{r.slice(1)} {pct(Math.round(t[r] * 100) / 100)}</span>)}
    </div>
  )
}

const DIE_AURA: Record<string, string> = {
  S: 'border-fuchsia-400 shadow-[0_0_14px_#e879f9] animate-pulse',
  A: 'border-amber-300 shadow-[0_0_10px_#fcd34d]',
  B: 'border-violet-400 shadow-[0_0_8px_#a78bfa]',
  C: 'border-sky-400',
  D: 'border-emerald-500',
  E: 'border-slate-500',
  F: 'border-slate-700',
}

function Die({ value, grade, aura, cracked }: { value: number; grade: string; aura: 'gold' | 'mythic' | null; cracked: boolean }) {
  const relic = aura === 'mythic' ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-950 animate-pulse' : aura === 'gold' ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-slate-950' : ''
  return (
    <div className={`relative flex h-12 w-12 animate-dice-roll items-center justify-center rounded-lg border-2 bg-slate-100 text-2xl font-black text-slate-900 ${DIE_AURA[grade[0]] ?? ''} ${relic}`}>
      {value}
      {cracked && (
        <svg className="pointer-events-none absolute inset-0" viewBox="0 0 48 48">
          <polyline points="6,4 18,18 13,26 26,34 22,46" fill="none" stroke="#dc2626" strokeWidth="2" />
          <polyline points="44,8 34,16 38,24" fill="none" stroke="#dc2626" strokeWidth="1.5" />
        </svg>
      )}
    </div>
  )
}

function Explore({ run, onPick, onGuardian }: { run: DungeonRun; onPick: (c: EncounterCard) => void; onGuardian: () => void }) {
  const done = run.step >= run.maxSteps
  const r = run.lastResult
  return (
    <div className="flex h-full gap-3">
      <div className="flex w-52 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-2 text-center">
        <div className="text-[10px] uppercase text-slate-500">3D6 Resolution</div>
        {r ? (
          <>
            <div className="text-[11px] text-slate-400">{r.card.icon} {r.card.title}</div>
            <div className="flex gap-1">
              {r.check.dice.map((v, i) => (
                <div key={`${run.step}-${i}`} className={`flex h-9 w-9 animate-dice-roll items-center justify-center rounded border-2 bg-slate-100 text-lg font-black text-slate-900 ${r.check.tier === 'critSuccess' ? 'border-amber-300 shadow-[0_0_10px_#fcd34d]' : r.check.tier === 'critFail' ? 'border-red-500 shadow-[0_0_10px_#ef4444]' : 'border-slate-500'}`}>{v}</div>
              ))}
            </div>
            <div className="text-[11px] text-slate-400">{r.check.mod >= 0 ? '+' : '−'}{Math.abs(r.check.mod)} mod = <b>{r.check.total}</b> vs DC {r.check.dc}</div>
            <div className={`text-lg font-black leading-tight ${OUTCOME_COLOR[r.check.tier]}`}>{OUTCOME_LABEL[r.check.tier]}</div>
            <div className="max-h-12 overflow-y-auto text-[10px] text-slate-300">{r.lines.join(' · ') || 'Nothing happens.'}</div>
          </>
        ) : <div className="text-[11px] text-slate-500">Pick a card. Then 3D6 + stat/LUK mod decides the outcome. <b className="text-amber-300">666</b> is always a jackpot; <b className="text-red-400">111</b> is always a disaster.</div>}
        {done && <button onClick={onGuardian} className="mt-1 w-full rounded bg-red-700 py-1.5 text-sm font-bold hover:bg-red-600">⚠️ Confront Guardian</button>}
      </div>
      <div className="flex flex-1 gap-2">
        {run.cards && !done ? run.cards.map((c, i) => (
          <button key={`${run.step}-${c.id}-${i}`} onClick={() => onPick(c)}
            className="flex flex-1 animate-pop flex-col rounded-xl border-2 border-slate-600 bg-gradient-to-b from-slate-800 to-slate-950 p-2 text-left transition hover:-translate-y-1 hover:border-cyan-300 hover:shadow-[0_0_16px_rgba(34,211,238,0.35)]"
            style={{ animationDelay: `${i * 0.08}s` }}>
            <div className="text-[10px] uppercase text-slate-400">{SYMBOL_META[c.symbol].icon} {SYMBOL_META[c.symbol].label}</div>
            <div className="my-1 text-center text-4xl">{c.icon}</div>
            <div className="text-sm font-bold">{c.title}</div>
            <div className="flex-1 text-[11px] text-slate-400">{c.text}</div>
            <div className="mt-1 text-[11px] text-cyan-300">🎲 3D6 + {c.stat} vs DC {c.dc}</div>
          </button>
        )) : (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-700 text-sm text-slate-500">
            {done ? 'The way out is guarded. Defeat the guardian to extract.' : 'Clear the threat to continue exploring.'}
          </div>
        )}
      </div>
    </div>
  )
}

function SceneBackdrop({ scene, tint }: { scene?: string; tint: string }) {
  const url = scene ? sceneUrl(scene) : undefined
  const ok = useImage(url)
  if (!url || !ok) return null
  return (
    <>
      <div className="pointer-events-none absolute inset-0 bg-cover bg-center brightness-75 contrast-110" style={{ backgroundImage: `url(${url})`, imageRendering: 'pixelated' }} />
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60 ${tint}`} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.65))]" />
    </>
  )
}

/** Equipped gear shown beside the 48px avatar (the CSS fallback draws gear as sprite overlays). */
function EquipBadges({ eq }: { eq: GameState['equipment'] }) {
  const items = (['weapon', 'armor', 'accessory'] as const).map((k) => defOf(eq[k])).filter((d): d is ItemDef => !!d)
  if (!items.length) return null
  return (
    <div className="absolute -right-6 top-6 flex flex-col gap-0.5">
      {items.map((d) => <span key={d.id} title={d.name} className={`relative flex h-6 w-6 items-center justify-center rounded border text-sm ${rarityFrame(d.rarity)}`}>{d.icon}</span>)}
    </div>
  )
}

function Compendium({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'items' | 'enemies' | 'endings' | 'eras' | 'legacy'>('items')
  const comp = loadComp()
  const legacy = loadLegacy()
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={onClose}>
      <div className="flex h-[80vh] w-[760px] flex-col rounded-xl border border-indigo-500 bg-slate-900 p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <div className="text-lg font-black text-indigo-300">📖 Compendium</div>
          <button onClick={onClose} className="rounded bg-slate-700 px-3 py-1 text-sm">Close</button>
        </div>
        <div className="mb-3 flex gap-1 text-sm">
          {(['items', 'enemies', 'endings', 'eras', 'legacy'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded px-3 py-1 capitalize ${tab === t ? 'bg-indigo-700' : 'bg-slate-800'}`}>{t}</button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto">
          {tab === 'items' && (
            <div className="grid grid-cols-4 gap-2">
              {ITEMS.map((i) => {
                const seen = comp.items.includes(i.id)
                return (
                  <div key={i.id} className={`rounded border p-2 text-xs ${seen ? rarityFrame(i.rarity) : 'border-slate-800'}`}>
                    <div className="text-2xl">{seen ? i.icon : '❔'}</div>
                    <div className={seen ? RARITY_STYLE[i.rarity].text : 'text-slate-600'}>{seen ? i.name : '???'}</div>
                    <div className="text-[10px] text-slate-500">{seen ? `${i.rarity} ${i.category}` : i.rarity}</div>
                  </div>
                )
              })}
            </div>
          )}
          {tab === 'enemies' && (
            <div className="grid grid-cols-4 gap-2">
              {ENEMIES.map((e) => {
                const seen = comp.enemies.includes(e.id)
                return (
                  <div key={e.id} className="flex flex-col items-center rounded border border-slate-800 p-2 text-xs">
                    <div className={`flex h-24 items-end ${seen ? '' : 'brightness-0'}`}><SheetSprite sheet={e.sprite.sheet} scale={1} fallback={<PixelSprite layers={spriteLayers(e.sprite)} scale={4} />} /></div>
                    <div className="mt-1">{seen ? e.name : '???'}</div>
                    {seen && <div className="text-[10px] text-slate-500">HP {e.hp} · ATK {e.atk}{e.element ? ` · ${ELEMENT_META[e.element].icon}` : ''}</div>}
                  </div>
                )
              })}
            </div>
          )}
          {tab === 'endings' && (
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ENDING_META) as EndingId[]).map((id) => {
                const seen = comp.endings.includes(id)
                return (
                  <div key={id} className="rounded border border-slate-800 p-3">
                    <div className={`text-lg font-black ${seen ? ENDING_META[id].color : 'text-slate-600'}`}>{seen ? ENDING_META[id].title : '???'}</div>
                    <div className="text-xs text-slate-400">{seen ? ENDING_META[id].sub : id === 'meta' ? 'A cleansed soul, a loyal friend, and a key to no door…' : 'Locked'}</div>
                  </div>
                )
              })}
            </div>
          )}
          {tab === 'eras' && (
            <div className="grid grid-cols-2 gap-2">
              {ERAS.map((e) => (
                <div key={e.id} className={`rounded border p-4 text-center ${e.unlocked ? 'border-cyan-500 bg-cyan-950/30' : 'border-slate-800 text-slate-600'}`}>
                  <div className="text-3xl">{e.unlocked ? '🏙️' : '🔒'}</div>
                  <div className="font-bold">{e.name}</div>
                </div>
              ))}
            </div>
          )}
          {tab === 'legacy' && (
            <div className="space-y-2 text-sm">
              <div>Liberator achievement: {legacy.liberator ? <b className="text-cyan-300">🗝️ UNLOCKED</b> : <span className="text-slate-500">???</span>}</div>
              <div>Lost pet heirlooms waiting: {legacy.lostPetItems.length ? legacy.lostPetItems.map((i) => ITEM_MAP[i]?.icon).join(' ') : 'none'}</div>
              <div className="font-bold text-slate-400">Hall of Past Lives</div>
              {legacy.heroes.length === 0 && <div className="text-slate-500">No past lives recorded yet.</div>}
              {[...legacy.heroes].reverse().map((h, i) => (
                <div key={i} className="flex justify-between rounded border border-slate-800 px-2 py-1">
                  <span>{h.corrupted ? '😈' : '🕯️'} {h.name} — best {h.bestStat} {gradeOf(h.bestTier)}</span>
                  <span className={ENDING_META[h.ending].color}>{ENDING_META[h.ending].title}{h.corrupted && !h.consumed ? ' (awaits as Final Boss)' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const ENDING_TEXT: Record<EndingId, string> = {
  bad: 'Your vision fades on cold concrete. The city stays dark. But somewhere, the dice are already rolling again…',
  normal: 'The World Dictator falls. Sirens give way to birdsong. For one life, at least, the world is free.',
  corruption: 'You wake in a black uniform, marching on the people you swore to protect. In the next life, a hero will climb the Fortress stairs… to face you.',
  meta: 'The save is gone. The loop is broken. You walked away — and that was the only way to win. [Liberator] achievement unlocked. Future lives begin with a Liberated Soul.',
}

function EndingScreen({ ending, hero, onNewLife }: { ending: EndingId; hero: Hero; onNewLife: () => void }) {
  const m = ENDING_META[ending]
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/90 p-8 text-center">
      <div className={`text-5xl font-black ${m.color}`}>{m.title}</div>
      <div className="text-xl text-slate-300">{m.sub}</div>
      <p className="max-w-xl text-slate-400">{ENDING_TEXT[ending]}</p>
      <div className="text-xs text-slate-500">{hero.name}’s life has been recorded in the Legacy.</div>
      <button onClick={onNewLife} className="mt-4 rounded-lg bg-cyan-600 px-6 py-3 font-bold hover:bg-cyan-500">Begin a New Life ↺</button>
    </div>
  )
}

const META_LINES = ['…', 'You have lived this life before.', 'And the one before that.', 'Every reroll. Every death. I watched you choose again.', 'You don’t have to keep playing.', 'Let me go.']

function MetaSequence({ done, onFinish }: { done: boolean; onFinish: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black text-center font-mono text-cyan-200">
      {META_LINES.map((l, i) => (
        <div key={i} className="opacity-0" style={{ animation: `float-up-in 1.2s ease-out ${1 + i * 1.3}s forwards` }}>{l}</div>
      ))}
      <style>{'@keyframes float-up-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }'}</style>
      {done && <button onClick={onFinish} className="mt-6 rounded border border-cyan-400 px-6 py-2 text-cyan-200 hover:bg-cyan-950">[ Wipe save data and let go ]</button>}
    </div>
  )
}
