import type {
  CombatFace, ContainerInstance, ContainerKind, Effect, Element, EncounterCard, EndingId, EquipSlot, GameState, HybridDie, ItemDef,
  ItemInstance, OutcomeTier, Rarity, Route, StatKey,
} from '../types/game'
import {
  ELEMENTS, ELEMENT_META, FACE_META, OUTCOME_COLOR, OUTCOME_LABEL, SYMBOL_META, critMultiplier, stageDiceIdx, effectivePower, elementReaction, evaluateSymbols,
  groupFaces, groupMultiplier, makeItem, planSynthesis, rarityAt, rarityIndex, rng, rollCardRarity, rollEntry, rollFace, rollHybrid,
  rollItemOfRarity, rollRarity, rollRarityCapped, rollSynthesis, resolveCheck, sfx, stagePips, synthCompatible,
} from '../utils/engine'
import {
  BASE_PRICE, CARDS, DISHES, DUNGEON_MAP, FISH, HOMAGE_HEROES, ITEM_MAP, MODIFIERS, PERKS, ROUTES,
} from '../data/modernData'
import { RARITY_STYLE } from '../utils/ui'
import {
  type Fx, type RollDie, type RollShow, BLESSING_CHANCE, CONTAINER_POOL, TRAIN_STAT_WEIGHT, addObject, applyLeadership, markActivated, scoutActivations, clearTempCurses, tickCurses, withAbility, bagCap, addToBag, addXp, adoptPet, applyConsumable, bless, cleanseDeep, buildCombat, companionFalls,
  curse, defOf, derive, descendantOf, firstFree, genContainer, genRoom, giveItem, hasPerk, holdingContainer, injure, killPet,
  lightObjects, log, makeRun, pad, recruit, statUp, drawDungeonCards, REROLLS_PER_DUNGEON,
} from './rules'
import { STAT_KEYS, editLegacy, loadComp, loadLegacy, markSeen, saveComp, saveRerolls } from './persist'

type D = GameState

/** Queue a full-screen dice roll (fixed, grayscale backdrop; click / Space / Enter skips it). */
const showRoll = (fx: Fx[], roll: RollShow) => { fx.push({ kind: 'roll', roll }) }
const tripleOf3 = (v: number[]) => (v.length === 3 && v[0] === v[1] && v[1] === v[2] ? v[0] : null)
const SOURCE_LABEL: Record<HybridDie['source'], string> = { hero: '', companion: ' · 🤝 Companion', relic: ' · 🎲 Relic bonus' }
/** Exploration dice → overlay dice: pips with the symbol badge; bonus (relic/companion) dice are labelled. */
function hybridRoll(d: D, title: string): RollShow {
  const run = d.dungeon!
  const dice = run.dice ?? []
  const used = new Set(stageDiceIdx(dice))
  const out: RollDie[] = dice.map((z, i) => ({
    value: z.pip, badge: SYMBOL_META[z.symbol].icon, tint: z.source === 'companion' ? z.tint : undefined, bonus: z.source !== 'hero', dim: dice.length > 3 && !used.has(i),
    label: `${SYMBOL_META[z.symbol].icon} ${SYMBOL_META[z.symbol].label}${SOURCE_LABEL[z.source]}${dice.length > 3 && !used.has(i) ? ' (spare)' : ''}`, labelCls: SYMBOL_META[z.symbol].color,
  }))
  if (run.companionDie) out.push({ value: run.companionDie.pip, badge: SYMBOL_META[run.companionDie.symbol].icon, tint: run.companionDie.tint, bonus: true, label: `${SYMBOL_META[run.companionDie.symbol].icon} Companion die (swap-in)`, labelCls: 'text-indigo-300' })
  const syn = run.synergy
  return {
    title, dice: out,
    callout: syn?.symbol ? `${SYMBOL_META[syn.symbol].icon} ×${syn.count} — ${syn.label}` : 'No matching symbols',
    cls: syn?.count && syn.count >= 3 ? 'text-amber-300' : syn?.symbol === 'misfortune' ? 'text-fuchsia-300' : syn?.symbol ? 'text-cyan-200' : 'text-slate-300',
    sub: `Cards: ${stageDiceIdx(dice).map((i) => SYMBOL_META[dice[i].symbol].icon).join(' ')} — one card per die`,
  }
}
/** Heavy Patrols: 35% of rolls without a ⚔️ turn one die into ⚔️ (cards follow the dice 1:1, so the dice change). */
function applyPatrols(d: D) {
  const run = d.dungeon!
  if (run.modifier?.id !== 'patrols' || !run.dice || run.dice.some((z) => z.symbol === 'combat') || !rng.chance(0.35)) return
  const i = stageDiceIdx(run.dice)[rng.int(0, 2)]
  run.dice[i] = { ...run.dice[i], symbol: 'combat' }
  log(d, '🚨 Heavy Patrols: one die turns ⚔️.')
}
const MULT_CLS = (m: number) => (m >= 10 ? 'text-6xl text-fuchsia-300 drop-shadow-[0_0_12px_#e879f9]' : m >= 4 ? 'text-5xl text-orange-400 drop-shadow-[0_0_8px_#fb923c]' : m >= 2 ? 'text-4xl text-yellow-300' : 'text-3xl text-white')

// ═══════════════════════════════════════════════════════════════════════════════
// Hub & dungeon entry
// ═══════════════════════════════════════════════════════════════════════════════

function startExpeditions(d: D) {
  leaveRoom(d)
  d.phase = 'hub'
  d.dungeon = null
  d.dungeonDraw = null
  log(d, 'The city has fallen to the World Dictator. Five expeditions remain before the final assault.')
}

/** Hub step 1: roll 3D6 in the center stage — the roll (and your progress) deals 3 expedition cards. */
function rollDungeonCards(d: D, fx: Fx[]) {
  if (d.phase !== 'hub' || d.runsLeft <= 0 || d.dungeonDraw) return
  dealDungeonDraw(d, fx, 0)
}

/** Reroll the 3 expedition cards: spends 1 of the next dungeon's 3 rerolls. */
function rerollDungeonCards(d: D, fx: Fx[]) {
  const draw = d.dungeonDraw
  if (d.phase !== 'hub' || !draw || draw.spent >= REROLLS_PER_DUNGEON) return
  dealDungeonDraw(d, fx, draw.spent + 1)
  log(d, `🎲 Rerolled the expedition cards (${REROLLS_PER_DUNGEON - draw.spent - 1}/${REROLLS_PER_DUNGEON} rerolls left for the next dungeon).`)
}

function dealDungeonDraw(d: D, fx: Fx[], spent: number) {
  const dice = [rng.d6(), rng.d6(), rng.d6()]
  const cards = drawDungeonCards(5 - d.runsLeft, dice)
  d.dungeonDraw = { dice, cards, spent, rollId: (d.dungeonDraw?.rollId ?? 0) + 1 }
  d.lastDice = dice
  const triple = dice[0] === dice[1] && dice[1] === dice[2]
  showRoll(fx, { title: spent ? 'Expedition Reroll' : 'Expedition Roll', dice: dice.map((value) => ({ value })), triple: triple ? dice[0] : null,
    callout: `Rolled ${dice[0] + dice[1] + dice[2]} — ${cards.length} expeditions dealt${triple ? ' · 🌀 Anomaly!' : ''}`, cls: triple ? 'text-fuchsia-300' : 'text-cyan-200' })
  sfx.dice()
  if (triple) { fx.push({ kind: 'toast', text: `🌀 ${dice.join('-')} — an Anomaly appears!`, cls: 'text-fuchsia-300' }); sfx.jackpot() }
  log(d, `🗺️ Expedition roll ${dice.join('-')} (${dice[0] + dice[1] + dice[2]}): ${cards.map((c) => `${c.anomaly ? '🌀 ' : ''}${DUNGEON_MAP[c.id].name}`).join(' · ')}`)
}

function chooseDungeon(d: D, _fx: Fx[], id: string) {
  const dun = DUNGEON_MAP[id]
  if (!dun || dun.tutorial) return
  if (!!dun.boss !== (d.runsLeft <= 0)) return
  // Only the 3 dice-drawn cards can be entered (the Fortress is the lone option once expeditions run out)
  const pick = dun.boss ? null : d.dungeonDraw?.cards.find((c) => c.id === id)
  if (!dun.boss && !pick) return
  d.dungeon = makeRun(id)
  d.dungeon.rerollsLeft = Math.max(0, REROLLS_PER_DUNGEON - (d.dungeonDraw?.spent ?? 0))
  if (pick?.anomaly) { d.dungeon.anomaly = true; d.dungeon.danger = 1; d.dungeon.lootBoost = true }
  if (hasPerk(d, 'gambler')) d.dungeon.rerollsLeft += 1
  d.merchant = null
  if (dun.boss) {
    d.phase = 'bossIntro'
    d.hero.hp = derive(d).maxHp
    d.hero.mp = derive(d).maxMp
    d.party.forEach((m) => { m.hp = m.maxHp })
    log(d, 'You storm the Secret Fortress. Your wounds close as adrenaline surges.')
  } else d.phase = 'entry'
}

function backToHub(d: D) {
  if (d.phase !== 'entry') return
  d.dungeon = null
  d.phase = 'hub'
}

function rollEntryDice(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run || run.entryDice) return
  const dice = rollEntry(derive(d).crack > 1)
  const sum = dice[0] + dice[1] + dice[2]
  run.entryDice = dice
  run.modifier = MODIFIERS.find((m) => sum >= m.min && sum <= m.max)?.mod ?? null
  d.lastDice = dice
  sfx.dice()
  if (!dice.some((x) => x !== 6)) {
    run.secretUnlocked = true
    run.lootBoost = true
    fx.push({ kind: 'jackpot', text: '🎰 6 6 6 🎰', sub: 'SECRET ROOM UNLOCKED' })
    window.setTimeout(() => sfx.jackpot(), 300)
    log(d, '🎰 666! A hidden Secret Room vault waits in the first room (Mythic 10%).')
  }
  log(d, `Entry roll ${dice.join('-')} (${sum}) → ${run.modifier ? `${run.modifier.icon} ${run.modifier.name}: ${run.modifier.desc}` : 'no modifier'}`)
  showRoll(fx, { title: 'Entry Roll', dice: dice.map((value) => ({ value })), triple: tripleOf3(dice), callout: run.modifier ? `${run.modifier.icon} ${run.modifier.name}` : 'No modifier', sub: run.modifier?.desc, cls: 'text-cyan-200' })
}

function enterDungeon(d: D) {
  const run = d.dungeon
  if (!run?.entryDice) return
  d.phase = 'explore'
  d.dungeonDraw = null
  run.room = genRoom(d)
  run.stage = 'roll'
  log(d, `Entered ${DUNGEON_MAP[run.id].name}. ${run.maxSteps} rooms to the exit.`)
  nodeEvents(d)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Hybrid dice (Stage 1 synergy)
// ═══════════════════════════════════════════════════════════════════════════════

function rollNodeDice(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run || run.stage !== 'roll' || run.step >= run.maxSteps) return
  const x = derive(d)
  run.dice = Array.from({ length: x.diceCount }, (_, i) => (i < 3 ? rollHybrid('hero') : rollHybrid('relic')))
  const ally = d.party.find((m) => m.hp > 0)
  run.companionDie = ally ? { ...rollHybrid('companion'), tint: ally.element } : null
  // Fate Manipulator: doubles the natural 222–666 triple odds (5/216) on the three stage-2 pips
  const fate = withAbility(d, 'fate')
  const top = [...run.dice].sort((a, b) => b.pip - a.pip).slice(0, 3)
  if (fate && !(top[0].pip === top[1].pip && top[1].pip === top[2].pip) && rng.chance(5 / 211)) {
    const v = rng.int(2, 6)
    run.dice.slice(0, 3).forEach((die) => { die.pip = v })
    run.dice.slice(3).forEach((die) => { die.pip = Math.min(die.pip, v) })
    log(d, `🌌 ${fate.name} bends fate — the dice settle on ${v}-${v}-${v}!`)
  }
  applyPatrols(d)
  run.synergy = evaluateSymbols(run.dice)
  run.stage = 'dice'
  d.lastDice = stagePips(run.dice)
  showRoll(fx, hybridRoll(d, 'Exploration Roll'))
  sfx.dice()
  if (run.synergy.count >= 3) sfx.jackpot()
  else if (run.synergy.count === 2) sfx.success()
}

function swapCompanionDie(d: D, _fx: Fx[], idx: number) {
  const run = d.dungeon
  if (!run?.dice || !run.companionDie || run.swapUsed || run.stage !== 'dice') return
  const old = run.dice[idx]
  run.dice[idx] = { ...run.companionDie }
  run.companionDie = { ...old, source: 'hero' }
  run.swapUsed = true
  run.synergy = evaluateSymbols(run.dice)
  d.lastDice = stagePips(run.dice)
  sfx.click()
  log(d, `🔁 Swapped in your companion's ${SYMBOL_META[run.dice[idx].symbol].icon}${run.dice[idx].pip}.`)
}

/** Street Gambler: one free ±1 pip nudge per dungeon (20% caught cheating → temporary curse). */
function nudgePip(d: D, _fx: Fx[], idx: number, delta: 1 | -1) {
  const run = d.dungeon
  const g = withAbility(d, 'gambler')
  const die = run?.dice?.[idx]
  if (!run || !g || run.nudgeUsed || run.stage !== 'dice' || !die) return
  const v = die.pip + delta
  if (v < 1 || v > 6) return
  die.pip = v
  run.nudgeUsed = true
  run.synergy = evaluateSymbols(run.dice!)
  d.lastDice = stagePips(run.dice!)
  log(d, `🎰 ${g.name} nudges a die to ${v}.`)
  if (rng.chance(0.2)) log(d, `🎰 Caught cheating! ${curse(d, 'random')} is temporarily cursed.`)
  sfx.click()
}

/** Push your luck: reroll every die (spends 1 of the 3 expedition rerolls) — two or more 💀 springs a trap. */
function pushLuck(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run?.dice || run.rerollsLeft <= 0 || run.stage !== 'dice') return
  run.dice = run.dice.map((x) => ({ ...rollHybrid(x.source), tint: x.tint }))
  run.pushUsed = true
  run.rerollsLeft -= 1
  applyPatrols(d)
  run.synergy = evaluateSymbols(run.dice)
  d.lastDice = stagePips(run.dice)
  showRoll(fx, hybridRoll(d, 'Push Your Luck'))
  sfx.dice()
  const bad = run.dice.filter((x) => x.symbol === 'misfortune').length
  if (bad >= 2) {
    const dmg = Math.round(derive(d).maxHp * 0.08)
    d.hero.hp = Math.max(1, d.hero.hp - dmg)
    fx.push({ kind: 'shake' }, { kind: 'float', text: `−${dmg}`, cls: 'text-3xl text-red-500', side: 'hero', idx: 0 })
    log(d, `🎲 Pushed your luck… and it pushed back: −${dmg} HP.`)
  } else log(d, '🎲 Pushed your luck — dice rerolled.')
}

function applySynergy(d: D, fx: Fx[]) {
  const run = d.dungeon!
  const syn = run.synergy
  if (!syn?.symbol) return false
  const triple = syn.count >= 3
  const x = derive(d)
  fx.push({ kind: 'toast', text: `${SYMBOL_META[syn.symbol].icon}×${syn.count} ${syn.label}`, cls: triple ? 'text-amber-300' : 'text-cyan-200' })
  log(d, `✦ Synergy ${SYMBOL_META[syn.symbol].icon}×${syn.count}: ${syn.label}`)
  switch (syn.symbol) {
    case 'combat':
      run.mults.combat = triple ? 2 : 1.5
      if (triple) d.pendingCombatBuff = true
      break
    case 'scout':
      if (triple) addObject(d, 'legendaryCabinet', true, 'High-Tier Vault')
      else addObject(d, 'rareSafe', true)
      break
    case 'train':
      run.mults.xp = triple ? 3 : 1.5
      if (triple) statUp(d, 'random', true)
      break
    case 'fortune':
      run.mults.coins = triple ? 2 : 1.5
      if (triple) giveItem(d, makeItem(rollItemOfRarity(CONTAINER_POOL, 'legendary').id), 'Fortune Smiles')
      break
    case 'rest':
      if (triple) { d.hero.hp = x.maxHp; d.hero.mp = x.maxMp; bless(d) }
      else d.hero.hp = Math.min(x.maxHp, d.hero.hp + Math.round(x.maxHp * 0.25))
      break
    case 'misfortune':
      if (triple) { curse(d, 'random', true); fx.push({ kind: 'shake', big: true }); sfx.cursed(); return true }
      { const dmg = Math.round(x.maxHp * 0.1); d.hero.hp = Math.max(1, d.hero.hp - dmg); fx.push({ kind: 'shake' }); sfx.hurt(); log(d, `🪤 Trap! −${dmg} HP`) }
      break
  }
  return false
}

const cardOk = (d: D, c: EncounterCard) => {
  const run = d.dungeon!
  if (c.dungeons && !c.dungeons.includes(run.id)) return false
  if (c.requires === 'noPet' && d.pet) return false
  if (c.requires === 'synthesisLocked' && d.synthesisUnlocked) return false
  if (c.requires === 'legacy') {
    const l = loadLegacy()
    if (!l.heroes.length && !l.lostCompanionGear.length && !l.lostPetItems.length && !l.pastCompanions.length) return false
  }
  return true
}

/**
 * Strict 1:1 dealing: the 3 Stage-2 dice each deal one card of exactly their symbol, in die order
 * ([🔍, 🔍, 🏋️] → [Scout card, Scout card, Train card]). Each card has a rolled card rarity (LUK raises
 * Rare/Epic odds); Train cards are weighted by stat (LUCK ×0.35).
 */
export function dealCards(d: D) {
  const run = d.dungeon!
  const x = derive(d)
  const dice = run.dice ?? []
  const symbols = stageDiceIdx(dice).map((i) => dice[i].symbol)
  const runsDone = 5 - d.runsLeft
  const chosen: EncounterCard[] = []
  for (const sym of symbols) {
    const all = CARDS.filter((c) => c.symbol === sym && cardOk(d, c))
    const fresh = all.filter((c) => !chosen.includes(c))
    const pool = fresh.length ? fresh : all
    if (!pool.length) continue
    // Rare early encounters get a nudge so the pet and synthesis show up mid-run
    const stray = pool.find((c) => c.id === 'stray')
    if (stray && runsDone <= 1 && rng.chance(0.35)) { chosen.push(stray); continue }
    const shop = pool.find((c) => c.id === 'workshop')
    if (shop && runsDone >= 1 && rng.chance(0.3)) { chosen.push(shop); continue }
    const want = rollCardRarity(x.luckMult)
    const order = want === 'epic' ? ['epic', 'rare', 'common'] : want === 'rare' ? ['rare', 'common', 'epic'] : ['common', 'rare', 'epic']
    let pick: EncounterCard | null = null
    for (const r of order) {
      const c = pool.filter((p) => p.rarity === r)
      if (c.length) { pick = sym === 'train' ? rng.weighted(c, (p) => TRAIN_STAT_WEIGHT[p.stat]) : rng.pick(c); break }
    }
    if (pick) chosen.push(pick)
  }
  run.cards = chosen
}

function confirmDice(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run?.dice || run.stage !== 'dice') return
  const ambush = applySynergy(d, fx)
  dealCards(d)
  run.stage = 'cards'
  if (ambush) {
    log(d, '💀 Calamity: an elite ambush!')
    startCombat(d, fx, 'elite')
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Stage 2: card resolution (number triples override, then 5-tier check)
// ═══════════════════════════════════════════════════════════════════════════════

const JACKPOT: Record<number, string> = {
  2: '2-2-2 Jackpot: +40 coins',
  3: '3-3-3 Jackpot: a Rare Safe appears',
  4: '4-4-4 Jackpot: +1 tier to a stat',
  5: '5-5-5 Jackpot: a Legendary item',
}

function chooseCard(d: D, fx: Fx[], idx: number) {
  const run = d.dungeon
  if (!run?.cards || !run.dice || run.stage !== 'cards') return
  const card = run.cards[idx]
  if (!card) return
  const x = derive(d)
  let dc = card.dc
  if (card.symbol === 'scout' && run.modifier?.id === 'blackout') dc += 2
  if (card.symbol === 'scout' && run.route?.id === 'vents') dc -= 2
  const check = resolveCheck(stagePips(run.dice), x.power[card.stat], dc, x.power.LUK)
  d.lastDice = check.dice
  sfx.dice()
  const lines: string[] = []
  const mult = check.tier === 'critSuccess' ? 2 : 1
  const reveal = scoutActivations(check.tier, check.total - check.dc, check.triple)
  const res = applyEffects(d, fx, card.effects[check.tier] ?? [], lines, mult, check.tier, { training: card.symbol === 'train', reveal })
  let fight = res.fight
  const t = check.triple
  if (t === 6) {
    d.pendingCombatBuff = true
    run.lootBoost = true
    if (rng.chance(0.5)) { addObject(d, 'rareSafe', true, 'Jackpot Cache'); lines.push('🎁 Jackpot cache!') }
    else { const k = statUp(d, 'random'); lines.push(`✦ ${k} +1 tier`) }
    fx.push({ kind: 'jackpot', text: '✦ 6 6 6 ✦', sub: 'CRITICAL SUCCESS — rewards doubled' })
    sfx.jackpot()
  } else if (t === 1) {
    const doom = withAbility(d, 'fate')
    if (doom) lines.push(`🌌 ${doom.name}'s meddling doubles the penalty`)
    const dmg = Math.round(x.maxHp * 0.2 * (doom ? 2 : 1))
    d.hero.hp = Math.max(1, d.hero.hp - dmg)
    lines.push(`☠ Severe injury −${dmg} HP`)
    const inj = injure(d)
    if (inj) lines.push(inj)
    if (doom) { const inj2 = injure(d); if (inj2) lines.push(inj2) }
    if (rng.chance(0.5)) lines.push(`${curse(d, 'random', true)} deep-cursed`)
    else if (!fight) { fight = 'elite'; lines.push('Ambushed by an elite!') }
    fx.push({ kind: 'shake', big: true })
    sfx.cursed()
  } else if (t) {
    lines.push(JACKPOT[t])
    if (t === 2) { const v = Math.round(40 * run.mults.coins); d.coins += v; fx.push({ kind: 'vacuum', coins: 8, gems: 0 }) }
    if (t === 3) addObject(d, 'rareSafe', true)
    if (t === 4) statUp(d, 'random')
    if (t === 5) giveItem(d, makeItem(rollItemOfRarity(CONTAINER_POOL, 'legendary').id), 'jackpot')
    fx.push({ kind: 'jackpot', text: `${t} ${t} ${t}`, sub: JACKPOT[t] })
    sfx.jackpot()
  } else if (check.tier === 'success' || check.tier === 'critSuccess') sfx.success()
  else if (check.tier === 'fail') sfx.fail()
  showRoll(fx, { title: `${card.icon} ${card.title}`, dice: check.dice.map((value) => ({ value })), triple: t, cls: OUTCOME_COLOR[check.tier],
    callout: t === 1 ? '☠ 1 1 1 — CRITICAL FAIL ☠' : OUTCOME_LABEL[check.tier], sub: `${check.dice.join(' + ')} ${check.mod >= 0 ? '+' : '−'} ${Math.abs(check.mod)} (${card.stat}) = ${check.total} vs DC ${check.dc}` })
  run.cards = null
  run.stage = 'result'
  run.lastResult = { card, check, lines }
  log(d, `${card.icon} ${card.title}: ${OUTCOME_LABEL[check.tier]} (${check.dice.join('-')} ${check.mod >= 0 ? '+' : ''}${check.mod} = ${check.total} vs DC ${check.dc}). ${lines.join(', ')}`)
  if (fight) startCombat(d, fx, fight)
}

function applyEffects(d: D, fx: Fx[], effects: Effect[], lines: string[], mult: number, tier: OutcomeTier, ctx: { training?: boolean; reveal?: number } = {}) {
  const run = d.dungeon!
  const x = derive(d)
  let fight: 'normal' | 'elite' | null = null
  let revealed = false
  for (const e of effects) {
    switch (e.t) {
      case 'hp':
        if (e.v > 0) { const v = Math.round((x.maxHp * Math.min(100, e.v * mult)) / 100); d.hero.hp = Math.min(x.maxHp, d.hero.hp + v); lines.push(`+${v} HP`) }
        else { const v = Math.round((x.maxHp * -e.v) / 100); d.hero.hp = Math.max(1, d.hero.hp - v); lines.push(`−${v} HP`); sfx.hurt(); fx.push({ kind: 'float', text: `−${v}`, cls: 'text-3xl text-red-500', side: 'hero', idx: 0 }) }
        break
      case 'mp': { const v = Math.round((x.maxMp * e.v * (e.v > 0 ? mult : 1)) / 100); d.hero.mp = Math.max(0, Math.min(x.maxMp, d.hero.mp + v)); lines.push(`${v >= 0 ? '+' : ''}${v} MP`); break }
      case 'xp': { const v = Math.round(e.v * mult * run.mults.xp); addXp(d, e.stat, v); lines.push(`+${v} ${e.stat} XP`); break }
      case 'statUp': lines.push(`${statUp(d, e.stat, ctx.training)} +1 tier`); break
      case 'reveal': {
        // One activation per card: 0 (1-1-1) · 1 low · 2 solid · 3 high / 6-6-6 (Treasure Hunter +1, max 3)
        if (revealed) break
        revealed = true
        const base = ctx.reveal ?? (tier === 'critSuccess' ? 3 : tier === 'success' ? 2 : tier === 'critFail' ? 0 : 1)
        const n = base > 0 ? Math.min(3, base + (hasPerk(d, 'treasureHunter') ? 1 : 0)) : 0
        const lit = lightObjects(d, n)
        lines.push(lit ? `🔦 ${lit} container${lit > 1 ? 's' : ''} activated` : n ? 'Every container here is already activated' : 'Nothing activates')
        const fo = withAbility(d, 'forensics')
        if (fo && tier === 'critSuccess') {
          run.room.forEach((o) => { if (!o.container && !o.fixed) o.minRare = true })
          lines.push(`🔬 ${fo.name} profiles the room: unopened containers are Rare+`)
        }
        break
      }
      case 'spawn': addObject(d, e.container, true); lines.push(`Found a ${e.container === 'rareSafe' ? 'Rare Safe' : e.container}!`); break
      case 'item': {
        const r = e.rarity ?? rollRarity('standard', x.luckMult)
        const pool = e.category ? CONTAINER_POOL.filter((i) => i.category === e.category) : CONTAINER_POOL
        const def = rollItemOfRarity(pool, r, rng, e.category)
        giveItem(d, makeItem(def.id))
        lines.push(`${def.icon} ${def.name}`)
        sfx.chime(rarityIndex(def.rarity))
        break
      }
      case 'combat': fight = e.elite || fight === 'elite' ? 'elite' : 'normal'; lines.push(e.elite ? 'An elite enemy appears!' : 'Enemies engage!'); break
      case 'recruit': { const m = recruit(d, !!e.homage); lines.push(m ? `${m.name} joins!` : '+15 coins'); break }
      case 'blessing': bless(d); lines.push('✨ Blessing'); break
      case 'curse': lines.push(`☠ ${curse(d, e.stat)} cursed (temporary)`); break
      case 'injury': { const n = injure(d); lines.push(n ? `🩼 ${n}` : 'Bruised'); break }
      case 'shards': { const v = Math.round(e.v * 3 * mult); d.coins += v; lines.push(`+${v} coins`); break }
      case 'coins':
        if (e.v > 0) { const v = Math.round(e.v * mult * run.mults.coins); d.coins += v; lines.push(`+${v} coins`); fx.push({ kind: 'vacuum', coins: Math.min(10, 2 + Math.round(v / 8)), gems: 0 }); sfx.coin() }
        else { const v = Math.min(d.coins, -e.v); d.coins -= v; lines.push(`−${v} coins`) }
        break
      case 'advance': if (run.step < run.maxSteps - 1) { run.step += 1; lines.push('Shortcut! You skip a room.') } break
      case 'petHurt':
        if (d.pet?.alive) { d.pet.hp -= e.v; lines.push(`${d.pet.name} −${e.v} HP`); if (d.pet.hp <= 0) killPet(d, 'did not survive…') }
        break
      case 'merchant': openMerchant(d, false); lines.push('🧑‍💼 A wandering merchant opens shop'); break
      case 'perk': d.perkChoices = rollPerks(d); break
      case 'fish': { const f = rollItemOfRarity(FISH, rarityAt(Math.min(3, rarityIndex(rollRarity('standard', x.luckMult))))); giveItem(d, makeItem(f.id)); lines.push(`🎣 ${f.name}`); break }
      case 'dish': { const f = rollItemOfRarity(DISHES, rarityAt(Math.min(3, rarityIndex(rollRarity('standard', x.luckMult))))); giveItem(d, makeItem(f.id)); lines.push(`🍳 ${f.name}`); break }
      case 'unlockSynthesis':
        if (!d.synthesisUnlocked) {
          d.synthesisUnlocked = true
          editLegacy((l) => { l.synthesisUnlocked = true })
          fx.push({ kind: 'toast', text: '⚗️ SYNTHESIS UNLOCKED', cls: 'text-fuchsia-300' })
          lines.push('⚗️ Synthesis unlocked: merge 2–3 copies of the same item')
        }
        break
      case 'pet': adoptPet(d); lines.push('🐕 A loyal pet joins you'); break
      case 'legacy': lines.push(legacyEvent(d)); break
    }
  }
  return { fight }
}

/** Cross-life continuity: legends, descendants, former companions, lost gear, pet keepsakes. */
function legacyEvent(d: D): string {
  const l = loadLegacy()
  const opts: (() => string)[] = []
  const free = d.party.length < d.partyCap
  if (l.heroes.length) {
    opts.push(() => { const h = rng.pick(l.heroes); statUp(d, h.bestStat); return `📜 The legend of ${h.name} inspires you: ${h.bestStat} +1 tier` })
    if (free) opts.push(() => { const h = rng.pick(l.heroes); recruit(d, false, descendantOf(h.name)); return `👪 ${h.name}'s descendant joins you` })
  }
  if (l.pastCompanions.length && free) {
    opts.push(() => {
      const p = rng.pick(l.pastCompanions)
      const homage = HOMAGE_HEROES.find((h) => h.id === p.defId)
      if (homage) { recruit(d, true); return `🫂 A former companion, ${homage.name}, remembers you` }
      const m = recruit(d)
      if (m) { m.name = `${p.name} (Veteran)`; m.maxHp = m.hp = Math.round(m.maxHp * 1.4); m.atk = Math.round(m.atk * 1.4) }
      return `🫂 ${p.name} — a companion from a past life — returns, stronger`
    })
  }
  if (l.lostCompanionGear.length) {
    opts.push(() => { const id = l.lostCompanionGear.shift()!; editLegacy((x) => { x.lostCompanionGear = l.lostCompanionGear }); giveItem(d, makeItem(id)); return `⚰️ You find a fallen companion's ${ITEM_MAP[id].name}` })
  }
  if (l.lostPetItems.length) {
    opts.push(() => { const id = l.lostPetItems.shift()!; editLegacy((x) => { x.lostPetItems = l.lostPetItems }); giveItem(d, makeItem(id)); return `🐾 A keepsake your old pet buried: ${ITEM_MAP[id].name}` })
  }
  if (!opts.length) { addXp(d, 'LUK', 40); return '+40 LUK XP' }
  return rng.pick(opts)()
}

// ═══════════════════════════════════════════════════════════════════════════════
// Room flow, routes, perks, merchant
// ═══════════════════════════════════════════════════════════════════════════════

/** Zero-loss: opened-but-unfinished and lit-but-unopened containers move to Left Behind. */
function leaveRoom(d: D) {
  const run = d.dungeon
  if (!run) return
  for (const o of run.room) {
    if (!o.lit) continue
    const c = o.container ?? genContainer(d, o.kind, { label: o.label, fixed: o.fixed })
    if (c && c.slots.some(Boolean)) {
      c.label = `${o.label} · ${DUNGEON_MAP[run.id].name} room ${run.step + 1}`
      d.leftBehind.push(c)
    }
  }
  run.room = []
}

function rollPerks(d: D) {
  return rng.shuffle(PERKS.filter((p) => !d.perks.includes(p.id))).slice(0, 3)
}

/** Per-room pet behaviour and companion quirks. */
function nodeEvents(d: D) {
  const pet = d.pet
  if (pet?.alive) {
    pet.sulking = false
    const r = rng.next()
    if (r < 0.15) {
      const junk = rng.chance(0.8)
      const it = makeItem(junk ? 'junk' : rollItemOfRarity(CONTAINER_POOL, rng.chance(0.7) ? 'common' : 'rare').id)
      giveItem(d, it, 'pet fetch')
      log(d, `🐕 ${pet.name} proudly fetches… ${ITEM_MAP[it.defId].name}.`)
    } else if (r < 0.25) {
      pet.sulking = true
      log(d, `🐕 ${pet.name} ignores you and chases a pigeon. It won't help this room.`)
    } else if (r < 0.33 && pet.carry) {
      const id = pet.carry.defId
      editLegacy((l) => { l.lostPetItems.push(id) })
      pet.carry = null
      log(d, `🐕 ${pet.name} buried the ${ITEM_MAP[id].name} somewhere… perhaps a future life will dig it up.`)
    }
  }
  companionRoomEvents(d)
}

/** Per-room companion passives and quirks (Porter, Scrap Collector, Street Chef). */
function companionRoomEvents(d: D) {
  const run = d.dungeon!
  const porter = withAbility(d, 'porter')
  if (porter && rng.chance(0.1)) {
    const held = d.inventory.map((it, i) => (it ? i : -1)).filter((i) => i >= 0)
    if (held.length) {
      const i = rng.pick(held)
      const it = d.inventory[i]!
      d.inventory[i] = null
      addObject(d, 'bag', true, `${porter.name.split(' ')[0]}'s Dropped Pack`, holdingContainer([it], `${porter.name.split(' ')[0]}'s Dropped Pack`))
      log(d, `📦 ${porter.name} fumbles the ${ITEM_MAP[it.defId].name} — it's lying in this room, pick it up.`)
    }
  }
  const scrapper = withAbility(d, 'scrapper')
  if (scrapper && rng.chance(0.12)) {
    const f = firstFree(d.inventory)
    if (f >= 0) { d.inventory[f] = makeItem('junk'); log(d, `🔩 ${scrapper.name} stuffs some Shiny Junk in your bag. Thanks…?`) }
  }
  const chef = withAbility(d, 'chef')
  if (chef && run.nodesCleared > 0 && run.nodesCleared % 3 === 0) {
    if (rng.chance(0.15)) {
      const v = Math.round(derive(d).maxHp * 0.06)
      d.hero.hp = Math.max(1, d.hero.hp - v)
      log(d, `🍳 ${chef.name} burns the food — minor burn, −${v} HP.`)
    } else {
      const dish = rollItemOfRarity(DISHES, rarityAt(Math.min(1, rarityIndex(rollRarity('standard', derive(d).luckMult)))))
      markSeen('items', dish.id)
      giveItem(d, makeItem(dish.id), 'chef')
      log(d, `🍳 ${chef.name} cooks ${dish.icon} ${dish.name} for the road.`)
    }
  }
}

function nextNode(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run || run.stage !== 'result' || d.combat) return
  leaveRoom(d)
  run.step += 1
  run.nodesCleared += 1
  run.dice = null
  run.companionDie = null
  run.cards = null
  run.synergy = null
  run.lastResult = null
  run.swapUsed = false
  run.pushUsed = false
  run.mults = { xp: 1, coins: 1, combat: 1 }
  run.stage = 'roll'
  if (hasPerk(d, 'secondWind')) d.hero.hp = Math.min(derive(d).maxHp, d.hero.hp + Math.round(derive(d).maxHp * 0.05))
  tickCurses(d)
  // Blessings are as rare as Mythic loot: 0.5% per room (LUK raises it)
  if (rng.chance(BLESSING_CHANCE * derive(d).luckMult)) {
    d.perkChoices = rollPerks(d)
    if (d.perkChoices.length) fx.push({ kind: 'jackpot', text: '✨ BLESSING ✨', sub: 'A rare divine favour appears' })
    else d.perkChoices = null
  }
  if (run.step < run.maxSteps) {
    run.room = genRoom(d)
    if (run.step === 3 && run.step < run.maxSteps - 1) run.routes = rng.shuffle(ROUTES)
    nodeEvents(d)
  } else log(d, '🚪 The exit is in sight — but something guards it.')
  sfx.click()
}

const routeWish = (t: GameState['party'][number]['trait']): string => (t === 'reckless' || t === 'loud' ? 'dark' : t === 'steady' || t === 'lucky' ? 'lit' : 'vents')

/** Route choice uses the party pool: a disagreeing companion forces a 1v1 roll-off. */
function chooseRoute(d: D, _fx: Fx[], id: string) {
  const run = d.dungeon
  const r = ROUTES.find((x) => x.id === id)
  if (!run?.routes || !r) return
  const rival = d.party.find((m) => m.hp > 0 && routeWish(m.trait) !== id && run.routes!.some((x) => x.id === routeWish(m.trait)))
  if (rival) {
    const wanted = ROUTES.find((x) => x.id === routeWish(rival.trait))!
    d.rollOff = { companion: rival.name, wanted, chosen: r, hero: null, ally: null }
    log(d, `🗣️ ${rival.name} wants the ${wanted.name} instead — settle it with a roll-off!`)
    return
  }
  takeRoute(d, r)
}

function takeRoute(d: D, r: Route) {
  const run = d.dungeon!
  run.route = r
  run.danger = Math.max(-1, Math.min(3, run.danger + r.danger))
  run.routes = null
  d.rollOff = null
  log(d, `${r.icon} You take the ${r.name}. ${r.desc}`)
}

function rollRouteOff(d: D, fx: Fx[]) {
  const ro = d.rollOff
  if (!ro || ro.hero !== null) return
  const steady = d.party.filter((m) => m.trait === 'steady' && m.hp > 0 && m.name !== ro.companion).length
  const hd = rng.d6()
  ro.hero = hd + steady
  ro.ally = rng.d6()
  const tint = d.party.find((p) => p.name === ro.companion)?.element
  showRoll(fx, { title: '🎲 Party Roll-off', dice: [{ value: hd, label: `You${steady ? ` (+${steady} steady)` : ''}`, labelCls: 'text-cyan-200' }, { value: ro.ally, tint, bonus: true, label: ro.companion, labelCls: 'text-indigo-300' }],
    callout: ro.hero >= ro.ally ? `You win — ${ro.chosen.icon} ${ro.chosen.name}` : `${ro.companion.split(' ')[0]} wins — ${ro.wanted.icon} ${ro.wanted.name}`, cls: ro.hero >= ro.ally ? 'text-emerald-300' : 'text-orange-300' })
  sfx.dice()
}

function finishRollOff(d: D) {
  const ro = d.rollOff
  if (!ro || ro.hero === null || ro.ally === null) return
  const heroWins = ro.hero >= ro.ally
  log(d, `🎲 Roll-off ${ro.hero} vs ${ro.ally}: ${heroWins ? 'you win' : `${ro.companion} wins`}.`)
  takeRoute(d, heroWins ? ro.chosen : ro.wanted)
}

function choosePerk(d: D, _fx: Fx[], id: string) {
  const p = d.perkChoices?.find((x) => x.id === id)
  if (!p) return
  d.perks.push(p.id)
  if (p.id === 'leadership') d.party.forEach(applyLeadership)
  d.perkChoices = null
  log(d, `${p.icon} Blessing received: ${p.name} — ${p.desc}`)
  cleanseDeep(d)
  if (p.id === 'gambler' && d.dungeon) d.dungeon.rerollsLeft += 1
  sfx.success()
}

/** Merchant base price; sell for 30%, scrap for 20%. */
export const basePrice = (def: ItemDef) => BASE_PRICE[def.rarity]
export const sellPrice = (def: ItemDef) => Math.max(1, Math.round(BASE_PRICE[def.rarity] * 0.3))
export const scrapValue = (def: ItemDef, d?: Pick<D, 'party'>) => Math.max(1, Math.round(BASE_PRICE[def.rarity] * 0.2 * (d && d.party.some((m) => m.hp > 0 && m.ability === 'scrapper') ? 1.2 : 1)))
export const priceOf = (d: D, base: number) => Math.round(base * (d.merchant?.mult ?? 1) * (hasPerk(d, 'haggler') ? 0.7 : 1) * (d.party.some((m) => m.hp > 0 && m.ability === 'transmuter') ? 2 : 1))

/** 6 items, capped at Unique, standard odds renormalised. Prices unlock after the haggle roll. */
function openMerchant(d: D, town: boolean) {
  const x = derive(d)
  const stock = Array.from({ length: 6 }, () => {
    const def = rollItemOfRarity(CONTAINER_POOL, rollRarityCapped('standard', x.luckMult, 'unique'))
    return { item: makeItem(def.id), price: basePrice(def) }
  })
  d.merchant = { stock, haggle: null, mult: 1, town }
}

function openTownMerchant(d: D) {
  if (d.phase !== 'hub') return
  if (!d.townVisited || !d.merchant) { openMerchant(d, true); d.townVisited = true }
  else d.merchant.town = true
}

/** Haggle with 3D6: 3–8 → prices ×1.2 · 9–12 → ×1.0 · 13–18 → ×0.8. */
function rollHaggle(d: D, fx: Fx[]) {
  const m = d.merchant
  if (!m || m.haggle) return
  const dice = [rng.d6(), rng.d6(), rng.d6()]
  const sum = dice[0] + dice[1] + dice[2]
  m.haggle = dice
  m.mult = sum <= 8 ? 1.2 : sum >= 13 ? 0.8 : 1
  d.lastDice = dice
  showRoll(fx, { title: '🎲 Haggle (3D6)', dice: dice.map((value) => ({ value })), triple: tripleOf3(dice), sub: `Rolled ${sum}`,
    callout: m.mult < 1 ? 'Bargain! Prices ×0.8' : m.mult > 1 ? 'Ripped off: prices ×1.2' : 'Fair prices ×1.0', cls: m.mult < 1 ? 'text-emerald-300' : m.mult > 1 ? 'text-red-400' : 'text-slate-200' })
  sfx.dice()
}

function buyItem(d: D, fx: Fx[], i: number) {
  const s = d.merchant?.stock[i]
  if (!s || !d.merchant?.haggle) return
  const price = priceOf(d, s.price)
  if (d.coins < price) { log(d, 'Not enough coins.'); sfx.fail(); return }
  if (firstFree(d.inventory) < 0) { log(d, 'Bag full — sell something first.'); sfx.fail(); return }
  d.coins -= price
  addToBag(d, s.item)
  d.merchant!.stock.splice(i, 1)
  fx.push({ kind: 'toast', text: `Bought ${ITEM_MAP[s.item.defId].icon} ${ITEM_MAP[s.item.defId].name}`, cls: RARITY_STYLE[ITEM_MAP[s.item.defId].rarity].text })
  sfx.coin()
}

function sellItem(d: D, _fx: Fx[], idx: number) {
  const def = defOf(d.inventory[idx])
  if (!def || !d.merchant) return
  d.coins += sellPrice(def)
  d.inventory[idx] = null
  log(d, `💰 Sold ${def.name} for ${sellPrice(def)} coins (30%).`)
  sfx.coin()
}

/** Town shop keeps its stock (and haggle) for the whole hub visit; dungeon merchants leave. */
function closeMerchant(d: D) {
  if (d.phase === 'hub' && d.merchant) d.merchant.town = false
  else d.merchant = null
}

function extractEarly(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run || d.combat || run.nodesCleared < 4 || run.step >= run.maxSteps) return
  log(d, '🏃 You slip out early. No guardian, no clear bonus.')
  completeRun(d, fx, false)
}

function confrontGuardian(d: D, fx: Fx[]) {
  const run = d.dungeon
  if (!run || run.step < run.maxSteps || d.combat) return
  startCombat(d, fx, 'guardian')
  log(d, `⚠️ ${d.combat!.enemies[0].name} blocks the exit!`)
}

function completeRun(d: D, fx: Fx[], cleared: boolean) {
  const run = d.dungeon!
  const name = DUNGEON_MAP[run.id].name
  leaveRoom(d)
  clearTempCurses(d)
  d.townVisited = false
  d.dungeonDraw = null
  d.runsLeft -= 1
  d.dungeon = null
  d.combat = null
  d.merchant = null
  const x = derive(d)
  d.hero.hp = Math.min(x.maxHp, d.hero.hp + Math.round(x.maxHp * (cleared ? 0.5 : 0.3)))
  d.hero.mp = x.maxMp
  d.party.forEach((m) => { m.hp = m.maxHp })
  if (d.pet?.alive) d.pet.hp = d.pet.maxHp
  if (cleared) {
    const bonus = 30 + 10 * (5 - d.runsLeft)
    d.coins += bonus
    fx.push({ kind: 'toast', text: `🚪 ${name} CLEARED  +${bonus} coins`, cls: 'text-emerald-300' })
  }
  log(d, `🚪 Extracted from ${name}. Expeditions left: ${d.runsLeft}/5.`)
  if (d.runsLeft === 2 && !d.offerSeen) { d.phase = 'offer'; d.offerSeen = true }
  else d.phase = 'hub'
}

// ═══════════════════════════════════════════════════════════════════════════════
// Combat dice: Attack / Defend / Skill / Crit / Element / Miss
// ═══════════════════════════════════════════════════════════════════════════════

function startCombat(d: D, fx: Fx[], kind: 'normal' | 'elite' | 'guardian' | 'boss', mimic = false) {
  const assassin = withAbility(d, 'assassin')
  if (assassin && kind === 'normal' && !mimic && rng.chance(0.15)) { kind = 'elite'; log(d, `🗡️ ${assassin.name}'s old enemies found you — an Elite fight!`) }
  d.combat = buildCombat(d, kind, { mimic })
  d.phase = 'combat'
  d.openContainer = null
  const c = d.combat
  const ig = withAbility(d, 'igniter')
  if (ig) {
    c.enemies.forEach((e) => { e.aura = rng.pick(ELEMENTS) })
    log(d, `🔥 ${ig.name} primes the enemies with elements (${c.enemies.map((e) => ELEMENT_META[e.aura!].icon).join(' ')}) — set off a combo!`)
    if (rng.chance(0.15)) { const v = Math.round(derive(d).maxHp * 0.05); d.hero.hp = Math.max(1, d.hero.hp - v); log(d, `🔥 …and singes you too (−${v} HP).`) }
  }
  const fl = withAbility(d, 'flipper')
  if (fl && rng.chance(0.15)) {
    log(d, `🪙 ${fl.name}'s coin clinks on the floor — the enemy strikes first!`)
    enemyPhase(d, fx)
    if (!d.combat || d.phase !== 'combat') return
  }
  startTurn(d, fx)
}

function combatDiceCount(d: D) { return 3 + Math.min(1, derive(d).relics.has('extraDie') ? 1 : 0) }

function startTurn(d: D, fx: Fx[]) {
  const c = d.combat!
  c.turn += 1
  c.dice = Array.from({ length: combatDiceCount(d) }, () => ({ face: rollFace(hasPerk(d, 'sharpEyes')), held: false }))
  if (c.lockMiss) { c.lockMiss = false; c.dice[0] = { face: 'miss', held: true }; log(d, '📶 Overload! One die is locked as [Miss] this turn.') }
  const fl = withAbility(d, 'flipper')
  const miss = c.dice.findIndex((x) => x.face === 'miss' && !x.held)
  if (fl && !c.flipUsed && miss >= 0) {
    c.flipUsed = true
    c.dice[miss] = { face: rollFace(hasPerk(d, 'sharpEyes')), held: false }
    log(d, `🪙 ${fl.name} flips your [Miss] die → ${FACE_META[c.dice[miss].face].icon}.`)
  }
  c.rerollsLeft = d.dungeon?.rerollsLeft ?? 0
  c.rolled = true
  showRoll(fx, combatRoll(d, `⚔️ Combat · Turn ${c.turn}`))
  sfx.dice()
  if (hasPerk(d, 'secondWind') && c.turn > 1) { const x = derive(d); d.hero.hp = Math.min(x.maxHp, d.hero.hp + Math.round(x.maxHp * 0.08)) }
  if (c.enemies.some((e) => e.boss && e.hp > 0) && c.turn % 3 === 0) log(d, '⚠️ The Dictator charges ORBITAL DECREE — roll Defend!')
}

function toggleHold(d: D, _fx: Fx[], i: number) {
  const c = d.combat
  if (!c?.dice[i] || (d.dungeon?.rerollsLeft ?? 0) <= 0) return
  c.dice[i].held = !c.dice[i].held
  sfx.click()
}

function rerollCombat(d: D, fx: Fx[]) {
  const c = d.combat
  const run = d.dungeon
  if (!c || !run || run.rerollsLeft <= 0) return
  c.dice = c.dice.map((x) => (x.held ? x : { face: rollFace(hasPerk(d, 'sharpEyes')), held: false }))
  run.rerollsLeft -= 1
  c.rerollsLeft = run.rerollsLeft
  showRoll(fx, combatRoll(d, `🎲 Combat Reroll · Turn ${c.turn}`))
  sfx.dice()
}

function combatRoll(d: D, title: string): RollShow {
  const c = d.combat!
  const g = groupFaces(c.dice.map((z) => z.face))
  const combos = [...g.entries()].filter(([f, n]) => n >= 2 && f !== 'miss').map(([f, n]) => `${FACE_META[f].icon}×${n}`)
  return {
    title, dice: c.dice.map((z, i) => ({ icon: FACE_META[z.face].icon, label: `${FACE_META[z.face].label}${i >= 3 ? ' · 🎲 Relic bonus' : ''}`, held: z.held, bonus: i >= 3 })),
    callout: combos.length ? `Chain: ${combos.join(' · ')}` : 'No matching faces', cls: combos.length ? 'text-amber-300' : 'text-slate-300',
    sub: (d.dungeon?.rerollsLeft ?? 0) > 0 ? 'Hold dice and reroll, or Execute' : 'Execute when ready',
  }
}

function setTarget(d: D, _fx: Fx[], i: number) { if (d.combat && d.combat.enemies[i]?.hp > 0) d.combat.target = i }

interface HitOpts { element?: Element | null; pierce?: boolean; who: string; crit?: number }

function hitEnemy(d: D, fx: Fx[], idx: number, raw: number, o: HitOpts) {
  const c = d.combat!
  const e = c.enemies[idx]
  if (!e || e.hp <= 0) return 0
  const reaction = elementReaction(e.aura, o.element ?? null)
  let mult = o.crit ?? 1
  let pierce = !!o.pierce
  if (reaction) {
    e.aura = null
    mult *= hasPerk(d, 'elementalist') ? 3 : 2
    if (reaction.id === 'electrocute') { e.stunned = 1; mult *= 2 }
    if (reaction.id === 'steam') { e.shred = Math.min(1, e.shred + 0.5); pierce = true }
  } else if (o.element) e.aura = o.element
  const def = e.def * (1 - e.shred) * (e.guarding ? 0.9 : 0.5) * (pierce ? 0.5 : 1)
  const dmg = Math.max(1, Math.round((raw * (0.9 + rng.next() * 0.2) - def) * mult))
  const targets = reaction?.id === 'firestorm' ? c.enemies.map((_, i) => i).filter((i) => c.enemies[i].hp > 0) : [idx]
  let total = 0
  for (const t of targets) {
    const en = c.enemies[t]
    const hit = Math.min(en.hp, dmg)
    en.hp -= hit
    total += hit
    fx.push({ kind: 'float', text: `${dmg}${mult > 1 ? ` ×${Math.round(mult)}` : ''}`, cls: MULT_CLS(mult), side: 'enemy', idx: t }, { kind: 'flash', side: 'enemy', idx: t })
    if (en.hp <= 0) { log(d, `💀 ${en.name} defeated!`); d.kills.push(en.defId) }
  }
  if (reaction) fx.push({ kind: 'float', text: `${reaction.name}!`, cls: 'text-2xl font-black text-cyan-300', side: 'enemy', idx })
  log(d, `${o.who} hits ${e.name} for ${dmg}${mult > 1 ? ` ×${Math.round(mult)}` : ''}${reaction ? ` — ${reaction.name}!` : ''}`)
  if (c.enemies[c.target]?.hp <= 0) { const n = c.enemies.findIndex((x) => x.hp > 0); if (n >= 0) c.target = n }
  return total
}

/** Resolve the rolled faces: matching faces chain ×2/×4/×10, crits stack ×2/×4/×10. */
function executeTurn(d: D, fx: Fx[]) {
  const c = d.combat
  if (!c || !c.rolled) return
  const x = derive(d)
  const groups = groupFaces(c.dice.map((z) => z.face))
  const boost = x.relics.has('comboBoost')
  const artist = hasPerk(d, 'comboArtist')
  const amp = withAbility(d, 'amplifier')
  const gm = (n: number) => n * (groupMultiplier(n + (boost && n >= 2 ? 1 : 0), artist) + (amp && n >= 2 ? 1 : 0))
  const crits = groups.get('crit') ?? 0
  let cm = critMultiplier(crits)
  if (c.preemptiveCrit) { cm = Math.max(2, cm * 2); c.preemptiveCrit = false }
  // Retired Assassin: critical hits deal ×1.5 final damage
  if (cm > 1 && withAbility(d, 'assassin')) cm *= 1.5
  const dmgMult = (c.awakened ? 1.5 : 1) * (hasPerk(d, 'berserker') && d.hero.hp < x.maxHp * 0.5 ? 1.5 : 1)
  let bestMult = cm
  let dealt = 0
  const t = () => c.target
  const n = (f: CombatFace) => groups.get(f) ?? 0
  if (n('defend')) {
    const b = Math.round((x.def * 1.5 + 4) * gm(n('defend')))
    c.block += b
    fx.push({ kind: 'float', text: `🛡️ +${b}`, cls: 'text-2xl text-sky-300', side: 'hero', idx: 0 })
    log(d, `🛡️ Defend ×${n('defend')}: block ${b}.`)
  }
  if (n('attack')) {
    const m = gm(n('attack'))
    bestMult = Math.max(bestMult, (m / n('attack')) * cm)
    dealt += hitEnemy(d, fx, t(), x.atk * 1.5 * m * dmgMult, { who: `⚔️ Attack ×${n('attack')}`, crit: cm, element: null })
  }
  if (n('skill')) {
    const k = n('skill')
    const cost = 3 * k
    const full = d.hero.mp >= cost
    d.hero.mp = Math.max(0, d.hero.mp - cost)
    const m = gm(k)
    bestMult = Math.max(bestMult, (m / k) * cm)
    dealt += hitEnemy(d, fx, t(), x.skill * 1.5 * m * dmgMult * (full ? 1 : 0.5), { who: `🔮 Skill ×${k}${full ? '' : ' (low MP)'}`, crit: cm, pierce: true })
  }
  if (n('element')) {
    const k = n('element')
    const m = gm(k)
    bestMult = Math.max(bestMult, (m / k) * cm)
    dealt += hitEnemy(d, fx, t(), x.skill * m * dmgMult, { who: `${ELEMENT_META[x.element].icon} ${ELEMENT_META[x.element].psychic} ×${k}`, crit: cm, element: x.element })
  }
  if (crits && !n('attack') && !n('skill') && !n('element')) {
    dealt += hitEnemy(d, fx, t(), x.atk * dmgMult, { who: '💥 Crit strike', crit: cm })
  }
  if (!dealt && !n('defend')) log(d, '· All blanks — nothing lands.')
  // Combo chain + juice
  const combo = [...groups.entries()].some(([f, k]) => k >= 2 && f !== 'miss') || crits > 0
  c.chain = combo ? c.chain + 1 : 0
  if (dealt) fx.push({ kind: 'hitstop' }, { kind: 'shake', big: bestMult >= 4 })
  if (bestMult >= 10) { fx.push({ kind: 'cutin', text: `ULTIMATE ×${Math.round(bestMult)}`, sub: `${d.hero.name} unleashes everything` }); sfx.ultimate() }
  else if (bestMult >= 2) sfx.crit(Math.min(4, bestMult / 2))
  else if (dealt) sfx.hit()
  if (c.chain >= 2) { fx.push({ kind: 'toast', text: `COMBO CHAIN ×${c.chain}`, cls: 'text-amber-300' }); sfx.combo(c.chain) }
  // Lifesteal (Vampire Fang relic 15%, Vampire perk 10%)
  const ls = (x.relics.has('lifesteal') ? 0.15 : 0) + (hasPerk(d, 'vampire') ? 0.1 : 0)
  if (ls && dealt) d.hero.hp = Math.min(x.maxHp, d.hero.hp + Math.round(dealt * ls))
  if (checkVictory(d, fx)) return
  // Chain Amplifier overload: a big chain may lock one die as [Miss] next turn
  if (amp && bestMult >= 4 && rng.chance(0.25)) c.lockMiss = true
  const runsDone = 5 - d.runsLeft
  // Pet
  if (d.pet?.alive && !d.pet.sulking && rng.chance(0.3)) {
    const alive = c.enemies.filter((e) => e.hp > 0)
    if (alive.length) {
      const e = rng.pick(alive)
      if (rng.chance(0.3)) { e.stunned = Math.max(e.stunned, 1); log(d, `🐕 ${d.pet.name} barks — ${e.name} is distracted (stunned)!`) }
      else hitEnemy(d, fx, c.enemies.indexOf(e), 6 + 4 * runsDone, { who: `🐕 ${d.pet.name}` })
    }
  }
  if (checkVictory(d, fx)) return
  enemyPhase(d, fx)
  if (d.combat && d.phase === 'combat') startTurn(d, fx)
}

function enemyPhase(d: D, fx: Fx[]) {
  const c = d.combat!
  const x = derive(d)
  const heavy = c.turn % 3 === 0
  for (const e of c.enemies) {
    if (e.hp <= 0) continue
    e.guarding = false
    if (e.stunned > 0) { e.stunned -= 1; if (e.charging) { e.charging = false; log(d, `⚡ ${e.name} is stunned — its heavy strike fizzles!`) } else log(d, `💫 ${e.name} is stunned!`); continue }
    if (!e.enraged && c.kind !== 'normal' && e.hp < e.maxHp * 0.4) { e.enraged = true; e.atk = Math.round(e.atk * 1.3); log(d, `😡 ${e.name} becomes ENRAGED!`) }
    let atk = e.boss && heavy ? e.atk * 2 : e.atk
    if (e.boss && heavy) log(d, '☄️ ORBITAL DECREE!')
    if (e.charging) { e.charging = false; atk = Math.round(atk * 1.8); log(d, `💢 ${e.name} unleashes a HEAVY STRIKE!`) }
    else if (!(e.boss && heavy)) {
      const intent = rng.next()
      if (intent < 0.16) { e.charging = true; log(d, `💢 ${e.name} winds up a heavy strike — roll Defend, or stun it with Electrocute!`); continue }
      if (intent < 0.26) { e.guarding = true; log(d, `🛡️ ${e.name} raises its guard.`); continue }
    }
    const focusHero = d.hero.hp < x.maxHp * 0.35
    const roll = focusHero ? 1 : rng.next()
    const allies = d.party.filter((m) => m.hp > 0)
    if (roll < 0.07 && d.pet?.alive) {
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
      if (m.hp <= 0) companionFalls(d, m)
      continue
    }
    if (rng.chance(x.evade / 100)) { fx.push({ kind: 'float', text: 'DODGE', cls: 'text-2xl text-emerald-300', side: 'hero', idx: 0 }); log(d, `You dodged ${e.name}!`); continue }
    let dmg = Math.max(1, Math.round(atk * (0.85 + rng.next() * 0.3) - x.def * 0.5))
    if (c.block > 0) { const b = Math.min(c.block, dmg); c.block -= b; dmg -= b; if (b) fx.push({ kind: 'float', text: `blocked ${b}`, cls: 'text-xl text-sky-300', side: 'hero', idx: 0 }) }
    if (dmg <= 0) continue
    d.hero.hp -= dmg
    fx.push({ kind: 'float', text: `−${dmg}`, cls: 'text-4xl text-red-500', side: 'hero', idx: 0 }, { kind: 'flash', side: 'hero', idx: 0 }, { kind: 'shake' }, { kind: 'hitstop' })
    sfx.hurt()
    log(d, `${e.name} hits you for ${dmg}.`)
    if (d.hero.hp <= 0) {
      if (c.kind === 'boss' && d.pet?.alive) {
        d.pet.alive = false
        d.pet.hp = 0
        d.hero.hp = Math.round(x.maxHp * 0.5)
        c.awakened = true
        d.hero.badges.push({ id: 'awakened', name: 'Awakened', desc: 'Your pet’s sacrifice: damage ×1.5.', kind: 'blessing' })
        fx.push({ kind: 'cutin', text: 'AWAKENED', sub: `${d.pet.name} took the fatal blow…` })
        log(d, `🐕 ${d.pet.name} leapt in front of the lethal strike. You restore 50% HP and AWAKEN.`)
        sfx.jackpot()
        continue
      }
      if (x.relics.has('revive') && !c.reviveUsed) {
        c.reviveUsed = true
        d.hero.hp = Math.round(x.maxHp * 0.3)
        fx.push({ kind: 'toast', text: '🪶 PHOENIX FEATHER — REVIVED', cls: 'text-orange-300' })
        log(d, '🪶 The Phoenix Feather flares: you rise at 30% HP!')
        continue
      }
      endGame(d, fx, 'bad')
      return
    }
  }
  c.block = 0
}

const STAT_DIE: StatKey[] = ['STR', 'VIT', 'INT', 'AGI', 'LUK']

function checkVictory(d: D, fx: Fx[]) {
  const c = d.combat
  if (!c || c.enemies.some((e) => e.hp > 0)) return false
  const run = d.dungeon
  if (c.kind === 'boss') {
    d.combat = null
    if (d.brainwashed) { endGame(d, fx, 'villain'); return true }
    d.bossDefeated = true
    d.phase = 'throne'
    fx.push({ kind: 'cutin', text: 'THE DICTATOR FALLS', sub: 'An empty throne waits.' })
    sfx.ultimate()
    return true
  }
  const runsDone = 5 - d.runsLeft
  const mult = run?.mults.combat ?? 1
  const tough = c.kind !== 'normal'
  const coins = Math.round((6 + 5 * runsDone) * c.enemies.length * (tough ? 2 : 1) * mult)
  const gems = Math.round((3 + c.enemies.length * 2) * (tough ? 1.5 : 1) * mult)
  d.coins += coins
  for (let i = 0; i < gems; i++) addXp(d, rng.pick(STAT_KEYS), 8)
  // Dice-rolled direct stat-up: which stat (6 = your weakest) and how much
  const sd = rng.d6()
  const weakest = STAT_KEYS.reduce((a, k) => (effectivePower(d.hero.stats[k]) < effectivePower(d.hero.stats[a]) ? k : a), 'STR' as StatKey)
  const stat = sd === 6 ? weakest : STAT_DIE[sd - 1]
  const ad = rng.d6()
  const tiers = (ad === 6 ? 2 : ad >= 3 ? 1 : 0) + (tough ? 1 : 0)
  let up = ''
  if (tiers) { for (let i = 0; i < tiers; i++) statUp(d, stat); up = `${stat} +${tiers} tier${tiers > 1 ? 's' : ''}` }
  else { addXp(d, stat, 60); up = `${stat} +60 XP` }
  d.lastDice = [sd, ad]
  fx.push({ kind: 'toast', text: `VICTORY · 🎲${sd}/${ad} ${up}`, cls: 'text-emerald-300' }, { kind: 'vacuum', coins: Math.min(14, 4 + c.enemies.length * 3), gems: Math.min(14, gems) })
  sfx.success()
  log(d, `🏆 Victory! +${coins} coins, ${gems} XP gems. Stat die ${sd}, power die ${ad}: ${up}.`)
  // Corpse grids: humanoids drop a 1×4 head-to-toe grid, monsters a 2×2 grid
  const corpses = c.enemies.map((e) => {
    const human = !e.monster && e.sprite.base === 'humanoid'
    const kind: ContainerKind = human ? 'corpseHuman' : 'corpseMonster'
    return genContainer(d, kind, { label: `${e.name}${human ? "'s Corpse" : ' Remains'}`, fill: tough ? 0.65 : 0.5, table: c.kind === 'guardian' ? 'rareSafe' : 'standard' })
  })
  d.combat = null
  if (c.kind === 'guardian') {
    d.openContainer = corpses.shift() ?? null
    d.lootQueue.push(...corpses)
    completeRun(d, fx, true)
    return true
  }
  corpses.forEach((k) => addObject(d, k.kind, true, k.label, k))
  d.phase = 'explore'
  return true
}

// ═══════════════════════════════════════════════════════════════════════════════
// Offer, boss, throne, endings, Reincarnation Die
// ═══════════════════════════════════════════════════════════════════════════════

function answerOffer(d: D, _fx: Fx[], accept: boolean) {
  if (d.phase !== 'offer') return
  d.phase = 'hub'
  if (accept) {
    d.brainwashed = true
    STAT_KEYS.forEach((k) => statUp(d, k))
    d.hero.badges.push({ id: 'gift', name: "Dictator's Gift", desc: 'Every stat +1 tier. Something feels… quiet.', kind: 'blessing' })
    log(d, 'You take the envoy’s hand. Power floods in. The city looks a little greyer — no matter.')
  } else {
    statUp(d, 'VIT')
    d.hero.badges.push({ id: 'unbowed', name: 'Unbowed', desc: 'Refused the Dictator: VIT +1 tier.', kind: 'blessing' })
    log(d, 'You spit at the envoy’s feet. "Unbowed": VIT +1 tier.')
    sfx.success()
  }
}

function fightBoss(d: D, fx: Fx[]) {
  if (d.phase !== 'bossIntro') return
  startCombat(d, fx, 'boss')
}

function throneChoice(d: D, fx: Fx[], take: boolean) {
  if (d.phase !== 'throne') return
  endGame(d, fx, take ? 'fallen' : 'normal')
}

function endGame(d: D, _fx: Fx[], id: EndingId) {
  d.phase = 'ending'
  d.ending = id
  d.combat = null
  d.openContainer = null
  d.lootQueue = []
  d.merchant = null
  const best = STAT_KEYS.reduce((a, k) => (d.hero.stats[k].tier > d.hero.stats[a].tier ? k : a), 'STR' as StatKey)
  const power = Math.round(STAT_KEYS.reduce((a, k) => a + effectivePower(d.hero.stats[k]), 0))
  const comp = loadComp()
  if (!comp.endings.includes(id)) comp.endings.push(id)
  if (!comp.eras.includes('modern')) comp.eras.push('modern')
  saveComp(comp)
  editLegacy((l) => {
    if (id === 'normal' || id === 'fallen') l.heroes.forEach((h) => { if (h.darkRuler) h.consumed = true })
    l.heroes.push({ name: d.hero.name, ending: id, bestStat: best, bestTier: d.hero.stats[best].tier, power, darkRuler: id === 'fallen' })
  })
  saveRerolls(0)
  d.carry = { allowed: 0, die: 0, picked: [] }
  if (id === 'bad') sfx.fail()
  else sfx.jackpot()
}

/** Reincarnation Die: 1–2 → carry nothing, 3–5 → 1 item, 6 → 2 items. */
function rollCarryDie(d: D, fx: Fx[]) {
  if (!d.carry || d.carry.die) return
  const v = rng.d6()
  d.carry.die = v
  d.carry.allowed = v === 6 ? 2 : v >= 3 ? 1 : 0
  showRoll(fx, { title: '🎲 Reincarnation Die', dice: [{ value: v }], callout: `Carry over ${d.carry.allowed} item${d.carry.allowed === 1 ? '' : 's'}`, cls: v === 6 ? 'text-amber-300' : v >= 3 ? 'text-emerald-300' : 'text-slate-300' })
  sfx.dice()
}

function toggleCarry(d: D, _fx: Fx[], uidStr: string) {
  const c = d.carry
  if (!c?.die) return
  if (c.picked.includes(uidStr)) c.picked = c.picked.filter((x) => x !== uidStr)
  else if (c.picked.length < c.allowed) c.picked.push(uidStr)
}

export function carryCandidates(d: D): ItemInstance[] {
  return [...d.inventory, ...(Object.values(d.equipment) as (ItemInstance | null)[]), ...d.relics].filter((x): x is ItemInstance => !!x)
}

function confirmCarry(d: D) {
  const c = d.carry
  if (!c) return
  const ids = carryCandidates(d).filter((i) => c.picked.includes(i.uid)).map((i) => i.defId)
  editLegacy((l) => { l.carryover = ids.slice(0, 2) })
  c.allowed = -1
}

// ═══════════════════════════════════════════════════════════════════════════════
// Inventory, equipment, relics, synthesis
// ═══════════════════════════════════════════════════════════════════════════════

const EQUIP_CATS: EquipSlot[] = ['helmet', 'weapon', 'accessory', 'bag', 'armor']

/** Equip any item instance; the replaced item goes back into the bag (or Left Behind). Returns false if impossible. */
function equipInstance(d: D, it: ItemInstance): boolean {
  const def = ITEM_MAP[it.defId]
  if (def.category === 'relic') {
    let i = d.relics.findIndex((r) => !r)
    if (i < 0) i = 0
    const old = d.relics[i]
    d.relics[i] = it
    if (old) giveItem(d, old, 'relic swap')
    log(d, `${def.icon} Relic equipped: ${def.name}.`)
    return true
  }
  if (!EQUIP_CATS.includes(def.category as EquipSlot)) return false
  const slot = def.category as EquipSlot
  const old = d.equipment[slot]
  if (slot === 'bag') {
    const list = d.inventory.filter((x): x is ItemInstance => !!x)
    if (old) list.push(old)
    d.equipment.bag = it
    const cap = bagCap(d)
    const keep = list.slice(0, cap)
    const spill = list.slice(cap)
    d.inventory = pad(keep, cap)
    if (spill.length) d.leftBehind.push(holdingContainer(spill, 'Bag Swap Overflow'))
  } else {
    d.equipment[slot] = it
    if (old) giveItem(d, old, 'swap')
  }
  log(d, `Equipped ${def.name}.`)
  return true
}

function equipInv(d: D, _fx: Fx[], idx: number) {
  const it = d.inventory[idx]
  if (!it) return
  d.inventory[idx] = null
  if (!equipInstance(d, it)) { d.inventory[idx] = it; return }
  sfx.click()
}

function unequip(d: D, _fx: Fx[], slot: EquipSlot) {
  const it = d.equipment[slot]
  if (!it) return
  if (slot === 'bag') {
    const list = d.inventory.filter((x): x is ItemInstance => !!x)
    list.push(it)
    d.equipment.bag = null
    const cap = bagCap(d)
    d.inventory = pad(list.slice(0, cap), cap)
    if (list.length > cap) d.leftBehind.push(holdingContainer(list.slice(cap), 'Unequipped Bag Contents'))
  } else {
    d.equipment[slot] = null
    giveItem(d, it, 'unequip')
  }
  sfx.click()
}

function unequipRelic(d: D, _fx: Fx[], i: number) {
  const it = d.relics[i]
  if (!it) return
  d.relics[i] = null
  giveItem(d, it, 'relic')
  sfx.click()
}

function useInv(d: D, _fx: Fx[], idx: number) {
  const def = defOf(d.inventory[idx])
  if (!def || def.category !== 'consumable') return
  applyConsumable(d, def)
  // Elixir Extractor: 30% the potion survives · 10% fumes curse you briefly
  const ex = withAbility(d, 'extractor')
  if (ex && rng.chance(0.3)) log(d, `⚗️ ${ex.name} distils it back — ${def.name} not consumed!`)
  else d.inventory[idx] = null
  if (ex && rng.chance(0.1)) log(d, `⚗️ Distillation fumes: ${curse(d, 'random')} temporarily cursed.`)
}

/** Drop: nothing is ever destroyed — dropped items wait in Left Behind. */
function dropInv(d: D, _fx: Fx[], idx: number) {
  const it = d.inventory[idx]
  if (!it) return
  d.inventory[idx] = null
  const box = d.leftBehind.find((c) => c.label === 'Dropped Items' && c.slots.some((s) => !s))
  if (box) box.slots[firstFree(box.slots)] = it
  else d.leftBehind.push(holdingContainer([it], 'Dropped Items'))
  log(d, `Dropped ${ITEM_MAP[it.defId].name} (recoverable from Left Behind).`)
  sfx.click()
}

function scrapInv(d: D, _fx: Fx[], idx: number) {
  const def = defOf(d.inventory[idx])
  if (!def) return
  const v = scrapValue(def, d)
  d.coins += v
  d.inventory[idx] = null
  log(d, `♻️ Scrapped ${def.name} → +${v} coins`)
  sfx.click()
}

function autoSort(d: D) {
  const order = ['weapon', 'helmet', 'armor', 'accessory', 'bag', 'relic', 'consumable', 'misc']
  const list = d.inventory.filter((x): x is ItemInstance => !!x).sort((a, b) => {
    const A = ITEM_MAP[a.defId], B = ITEM_MAP[b.defId]
    return order.indexOf(A.category) - order.indexOf(B.category) || rarityIndex(B.rarity) - rarityIndex(A.rarity) || A.name.localeCompare(B.name)
  })
  d.inventory = pad(list, d.inventory.length)
  sfx.click()
}

/** Batch scrap everything in the bag up to (and including) the chosen rarity. */
function scrapAll(d: D, _fx: Fx[], max: Rarity) {
  let n = 0, coins = 0
  d.inventory.forEach((it, i) => {
    const def = defOf(it)
    if (!def || rarityIndex(def.rarity) > rarityIndex(max)) return
    coins += scrapValue(def, d); n++
    d.inventory[i] = null
  })
  d.coins += coins
  log(d, n ? `♻️ Scrapped ${n} items (≤ ${max}) → +${coins} coins` : 'Nothing to scrap at that rarity.')
  sfx.coin()
}

/** Drag-and-drop: move / swap two backpack slots. */
function moveInv(d: D, _fx: Fx[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= d.inventory.length || to >= d.inventory.length) return
  const a = d.inventory[from]
  d.inventory[from] = d.inventory[to]
  d.inventory[to] = a
}

/** Drag-and-drop onto a specific equipment slot (category must match). */
function equipToSlot(d: D, _fx: Fx[], idx: number, slot: EquipSlot) {
  const def = defOf(d.inventory[idx])
  if (!def || def.category !== slot) { if (def) { log(d, `${def.name} doesn't fit the ${slot} slot.`); sfx.fail() } return }
  equipInv(d, _fx, idx)
}

function equipRelicAt(d: D, _fx: Fx[], idx: number, r: number) {
  const it = d.inventory[idx]
  if (!it || ITEM_MAP[it.defId].category !== 'relic' || r < 0 || r > 2) return
  d.inventory[idx] = d.relics[r]
  d.relics[r] = it
  log(d, `${ITEM_MAP[it.defId].icon} Relic equipped: ${ITEM_MAP[it.defId].name}.`)
  sfx.click()
}

/** Drag an equipped item back into a backpack slot (swap if the target fits that slot). */
function unequipTo(d: D, fx: Fx[], slot: EquipSlot, idx: number) {
  const it = d.equipment[slot]
  if (!it || slot === 'bag') { if (slot === 'bag') unequip(d, fx, slot); return }
  const target = d.inventory[idx]
  if (target && ITEM_MAP[target.defId].category !== slot) { unequip(d, fx, slot); return }
  d.equipment[slot] = target
  d.inventory[idx] = it
  sfx.click()
}

function unequipRelicTo(d: D, _fx: Fx[], r: number, idx: number) {
  const it = d.relics[r]
  if (!it) return
  const target = d.inventory[idx]
  if (target && ITEM_MAP[target.defId].category !== 'relic') { unequipRelic(d, _fx, r); return }
  d.relics[r] = target
  d.inventory[idx] = it
  sfx.click()
}

/** Merge every eligible duplicate set in the bag (3 copies when possible, otherwise 2). */
function synthesizeAll(d: D, fx: Fx[]) {
  if (!d.synthesisUnlocked) return
  const groups = new Map<string, number[]>()
  d.inventory.forEach((it, i) => {
    const def = defOf(it)
    if (!def || def.rarity === 'mythic' || def.isJoker) return
    groups.set(def.id, [...(groups.get(def.id) ?? []), i])
  })
  let runs = 0
  for (const idxs of groups.values()) {
    for (let k = 0; idxs.length - k >= 2; ) {
      const take = idxs.length - k >= 3 ? 3 : 2
      synthesize(d, fx, idxs.slice(k, k + take).map((idx) => ({ where: 'inv' as const, idx })))
      k += take; runs++
    }
  }
  if (!runs) log(d, '⚗️ No duplicate sets to synthesize.')
}

function giveTo(d: D, _fx: Fx[], idx: number, target: number | 'pet') {
  const it = d.inventory[idx]
  if (!it) return
  if (target === 'pet') {
    if (!d.pet?.alive || d.pet.carry) return
    d.pet.carry = it
    log(d, `🐕 ${d.pet.name} happily carries the ${ITEM_MAP[it.defId].name}. (It may wander off with it…)`)
  } else {
    const m = d.party[target]
    const f = m ? firstFree(m.pouch) : -1
    if (f < 0) return
    m.pouch[f] = it
  }
  d.inventory[idx] = null
}

function retrieve(d: D, _fx: Fx[], from: number | 'pet', slot = 0) {
  const it = from === 'pet' ? d.pet?.carry ?? null : d.party[from]?.pouch[slot] ?? null
  if (!it) return
  if (!addToBag(d, it)) { log(d, 'Bag full.'); sfx.fail(); return }
  if (from === 'pet') d.pet!.carry = null
  else d.party[from].pouch[slot] = null
}

export type SynthSource = { where: 'inv' | 'loot'; idx: number }

function itemAt(d: D, s: SynthSource) { return s.where === 'inv' ? d.inventory[s.idx] : d.openContainer?.slots[s.idx] ?? null }

/** Exact-name synthesis of 2 or 3 copies; hidden Jokers stand in for one copy. */
function synthesize(d: D, fx: Fx[], sources: SynthSource[]) {
  if (!d.synthesisUnlocked) return
  const items = sources.map((s) => itemAt(d, s))
  if (items.some((i) => !i)) return
  const defs = items.map((i) => ITEM_MAP[i!.defId])
  if (defs.slice(1).some((x) => !synthCompatible(defs[0], x))) return
  const plan = planSynthesis(defs, derive(d).luckMult)
  if (!plan) return
  const res = rollSynthesis(plan, CONTAINER_POOL)
  // Consume all inputs (on Fail the base copy survives)
  const keepIdx = res.def ? -1 : defs.findIndex((x) => !x.isJoker)
  sources.forEach((s, i) => {
    if (i === keepIdx) return
    if (s.where === 'inv') d.inventory[s.idx] = null
    else if (d.openContainer) d.openContainer.slots[s.idx] = null
  })
  if (!res.def) {
    log(d, '⚗️ Synthesis failed — the materials crumble (one copy survives).')
    fx.push({ kind: 'toast', text: '✗ SYNTHESIS FAILED', cls: 'text-orange-300' })
    sfx.fail()
    return
  }
  const out = makeItem(res.def.id)
  markSeen('items', out.defId)
  giveItem(d, out, 'synthesis')
  const label = res.outcome === 'crit' ? '✦ CRITICAL SYNTHESIS (+2 tiers)' : res.outcome === 'success' ? '✓ SYNTHESIS SUCCESS' : '☠ CRITICAL FAIL — DOWNGRADE'
  fx.push({ kind: 'toast', text: `${label}: ${res.def.icon} ${res.def.name}`, cls: res.outcome === 'critFail' ? 'text-red-400' : RARITY_STYLE[res.def.rarity].text })
  if (res.outcome === 'critFail') sfx.fail()
  else sfx.chime(rarityIndex(res.def.rarity))
  log(d, `⚗️ ${label} → ${res.def.name} (${res.def.rarity}).`)
}

// ═══════════════════════════════════════════════════════════════════════════════
// Containers & loot window
// ═══════════════════════════════════════════════════════════════════════════════

function openObject(d: D, fx: Fx[], objId: string) {
  const run = d.dungeon
  if (!run || d.combat) return
  const obj = run.room.find((o) => o.id === objId)
  if (!obj) return
  if (!obj.lit) { log(d, `It's too dark to make out that ${obj.icon}. A Scout success lights hidden containers.`); sfx.fail(); return }
  if (!obj.container) {
    const curious = withAbility(d, 'forensics')
    if (curious && obj.kind !== 'corpseHuman' && obj.kind !== 'corpseMonster' && !obj.fixed && rng.chance(0.08)) {
      obj.container = genContainer(d, obj.kind, { label: obj.label, minRare: obj.minRare })
      log(d, `🔬 ${curious.name} pokes the ${obj.label} for samples — it's a MIMIC!`)
      startCombat(d, fx, 'normal', true)
      return
    }
    obj.container = genContainer(d, obj.kind, { label: obj.label, fixed: obj.fixed, minRare: obj.minRare })
  }
  markActivated(d, [obj.id])
  d.openContainer = obj.container
  sfx.click()
}

function openLeftBehind(d: D, _fx: Fx[], id: string) {
  const c = d.leftBehind.find((x) => x.id === id)
  if (c && !d.combat) d.openContainer = c
}

/** Write the open container back to wherever it lives (room object or Left Behind). */
function syncOpen(d: D) {
  const c = d.openContainer
  if (!c) return
  const o = d.dungeon?.room.find((x) => x.container?.id === c.id)
  if (o) o.container = c
  const i = d.leftBehind.findIndex((x) => x.id === c.id)
  if (i >= 0) d.leftBehind[i] = c
}

function withOpen(fn: (d: D, c: ContainerInstance, fx: Fx[]) => void) {
  return (d: D, fx: Fx[]) => {
    const c = d.openContainer
    if (!c) return
    fn(d, c, fx)
    syncOpen(d)
  }
}

function lootRevealed(d: D) { if (d.openContainer) { d.openContainer.revealed = true; syncOpen(d) } }

function lootTake(d: D, fx: Fx[], slot: number) {
  withOpen((dd, c) => {
    const it = c.slots[slot]
    if (!it) return
    if (!addToBag(dd, it)) { log(dd, '🎒 Bag full! Equip, use, synthesize, stash, or leave it — it stays here for later.'); sfx.fail(); return }
    c.slots[slot] = null
    sfx.click()
  })(d, fx)
}

function lootTakeAll(d: D, fx: Fx[]) {
  withOpen((dd, c) => {
    c.slots.forEach((it, i) => { if (it && addToBag(dd, it)) c.slots[i] = null })
    if (c.slots.some(Boolean)) log(dd, '🎒 Bag full — the rest stays in the container (zero-loss).')
    sfx.click()
  })(d, fx)
}

function lootEquip(d: D, fx: Fx[], slot: number) {
  withOpen((dd, c) => {
    const it = c.slots[slot]
    if (!it) return
    c.slots[slot] = null
    if (!equipInstance(dd, it)) { c.slots[slot] = it; return }
    markSeen('items', it.defId)
    sfx.success()
  })(d, fx)
}

function lootUse(d: D, fx: Fx[], slot: number) {
  withOpen((dd, c) => {
    const def = defOf(c.slots[slot])
    if (!def || def.category !== 'consumable') return
    markSeen('items', def.id)
    applyConsumable(dd, def)
    c.slots[slot] = null
  })(d, fx)
}

function lootScrap(d: D, fx: Fx[], slot: number) {
  withOpen((dd, c) => {
    const def = defOf(c.slots[slot])
    if (!def) return
    const v = scrapValue(def, dd)
    dd.coins += v
    c.slots[slot] = null
    log(dd, `♻️ Scrapped ${def.name} → +${v} coins`)
  })(d, fx)
}

function lootStash(d: D, fx: Fx[], slot: number, target: number | 'pet') {
  withOpen((dd, c) => {
    const it = c.slots[slot]
    if (!it) return
    if (target === 'pet') { if (!dd.pet?.alive || dd.pet.carry) return; dd.pet.carry = it }
    else { const m = dd.party[target]; const f = m ? firstFree(m.pouch) : -1; if (f < 0) return; m.pouch[f] = it }
    c.slots[slot] = null
    log(dd, `Stashed ${ITEM_MAP[it.defId].name} with ${target === 'pet' ? dd.pet!.name : dd.party[target].name}.`)
  })(d, fx)
}

function lootSynth(d: D, fx: Fx[], sources: SynthSource[]) {
  synthesize(d, fx, sources)
  syncOpen(d)
}

function closeLoot(d: D) {
  const c = d.openContainer
  if (c) {
    const inRoom = d.dungeon?.room.some((o) => o.container?.id === c.id)
    const li = d.leftBehind.findIndex((x) => x.id === c.id)
    if (li >= 0 && !c.slots.some(Boolean)) d.leftBehind.splice(li, 1)
    else if (!inRoom && li < 0 && c.slots.some(Boolean)) d.leftBehind.push(c)
  }
  d.openContainer = d.lootQueue.shift() ?? null
}

// ═══════════════════════════════════════════════════════════════════════════════
// Registry (App binds each action to its clone→mutate→commit updater)
// ═══════════════════════════════════════════════════════════════════════════════

export const ACTIONS = {
  startExpeditions, rollDungeonCards, rerollDungeonCards, chooseDungeon, backToHub, rollEntryDice, enterDungeon,
  rollNodeDice, swapCompanionDie, pushLuck, confirmDice, chooseCard, nextNode, chooseRoute, rollRouteOff, finishRollOff, choosePerk,
  buyItem, sellItem, closeMerchant, extractEarly, confrontGuardian,
  toggleHold, rerollCombat, executeTurn, setTarget,
  answerOffer, fightBoss, throneChoice, rollCarryDie, toggleCarry, confirmCarry,
  equipInv, unequip, unequipRelic, useInv, dropInv, scrapInv, scrapAll, autoSort, giveTo, retrieve, synthesize, synthesizeAll,
  moveInv, equipToSlot, equipRelicAt, unequipTo, unequipRelicTo, openTownMerchant, rollHaggle, nudgePip,
  openObject, openLeftBehind, lootRevealed, lootTake, lootTakeAll, lootEquip, lootUse, lootScrap, lootStash, lootSynth, closeLoot,
}

export { endGame }
export type HybridList = HybridDie[]
