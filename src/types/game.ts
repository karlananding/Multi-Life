// ═══════════════════════════════════════════════════════════════════════════════
// Core unions (erasableSyntaxOnly forbids TS enums)
// ═══════════════════════════════════════════════════════════════════════════════

export type EraId = 'martial' | 'medieval' | 'modern' | 'scifi'

export type Grade =
  | 'F-' | 'F' | 'F+' | 'E-' | 'E' | 'E+' | 'D-' | 'D' | 'D+' | 'C-' | 'C'
  | 'C+' | 'B-' | 'B' | 'B+' | 'A-' | 'A' | 'A+' | 'S-' | 'S' | 'S+'

export type StatKey = 'STR' | 'VIT' | 'INT' | 'AGI' | 'LUK'

/** Unified 6-tier rarity scale. */
export type Rarity = 'common' | 'rare' | 'epic' | 'unique' | 'legendary' | 'mythic'

export type ItemCategory = 'weapon' | 'helmet' | 'armor' | 'accessory' | 'bag' | 'relic' | 'consumable' | 'misc'

/** 5 humanoid equipment slots. */
export type EquipSlot = 'helmet' | 'weapon' | 'accessory' | 'bag' | 'armor'

export type Element = 'fire' | 'water' | 'wind' | 'lightning'

/** 6-face exploration action symbols. */
export type ActionSymbol = 'combat' | 'scout' | 'train' | 'fortune' | 'rest' | 'misfortune'

/** 6-face combat dice. */
export type CombatFace = 'attack' | 'defend' | 'skill' | 'crit' | 'element' | 'miss'

export type OutcomeTier = 'critSuccess' | 'success' | 'normal' | 'fail' | 'critFail'

export type DropTableId = 'standard' | 'rareSafe' | 'highRarity' | 'secret' | 'mythic'

export type ContainerKind =
  | 'clothes' | 'bag' | 'drawer' | 'rareSafe' | 'uniqueCabinet' | 'legendaryCabinet' | 'mythicBox' | 'vault'
  | 'corpseHuman' | 'corpseMonster'

export type EndingId = 'bad' | 'normal' | 'villain' | 'fallen' | 'meta'

export type OverlayKey = 'bat' | 'blade' | 'gun' | 'vest' | 'coat' | 'glasses' | 'crown' | 'cap'

export type SpriteBase = 'humanoid' | 'blob' | 'drone' | 'dog'

export type RelicEffect = 'extraDie' | 'comboBoost' | 'lifesteal' | 'revive' | 'liberation' | 'luck' | 'shield'

export type PerkId =
  | 'ironSkin' | 'berserker' | 'comboArtist' | 'treasureHunter' | 'fortune' | 'leadership'
  | 'secondWind' | 'elementalist' | 'sharpEyes' | 'gambler' | 'haggler' | 'vampire'

// ═══════════════════════════════════════════════════════════════════════════════
// Stats & badges
// ═══════════════════════════════════════════════════════════════════════════════

export interface StatValue {
  /** 0..20 index into GRADES */
  tier: number
  /** Deformed-birth gift multiplier (2 = mutated ×2, kept forever) */
  mult: number
  /** Cursed ×0.5 penalty — Blessings cleanse only this, never the ×2 gift */
  cursed: boolean
  /** Training progress toward the next tier (0..99) */
  xp: number
}

export type StatBlock = Record<StatKey, StatValue>

export interface Badge {
  id: string
  name: string
  desc: string
  kind: 'curse' | 'blessing' | 'injury'
  /** Temporary curse: rooms left before it fades (also fades on leaving the dungeon) */
  turns?: number
  /** Deep curse: never fades; only a Blessing encounter or a Legendary+ potion cleanses it */
  deep?: boolean
}

// ═══════════════════════════════════════════════════════════════════════════════
// Sprites
// ═══════════════════════════════════════════════════════════════════════════════

export type Palette = Record<string, string>

export interface SpriteDef {
  base: SpriteBase
  palette: Palette
  overlays?: OverlayKey[]
  /** 48x48 LimeZu character sheet key (public/assets/game/characters/<key>.png) */
  sheet?: string
}

// ═══════════════════════════════════════════════════════════════════════════════
// Items
// ═══════════════════════════════════════════════════════════════════════════════

export interface ItemDef {
  id: string
  name: string
  era: EraId
  category: ItemCategory
  rarity: Rarity
  icon: string
  desc: string
  /** Hidden wildcard: counts as 1 copy of any same-tier item during synthesis. Never shown in UI text. */
  isJoker?: boolean
  atk?: number
  def?: number
  element?: Element
  bonus?: Partial<Record<StatKey, number>>
  bagSlots?: number
  heal?: number
  mp?: number
  cleanse?: boolean
  /** Restores dungeon rerolls (Unique+ potions only; 99 = full restore) */
  rerolls?: number
  relic?: RelicEffect
  diceAura?: 'gold' | 'mythic' | 'psychic'
  subtype?: 'fish' | 'dish'
  overlay?: OverlayKey
  color?: string
}

export interface ItemInstance {
  uid: string
  defId: string
  /** Enhancement level bought with shards */
  plus: number
}

export type Slots = (ItemInstance | null)[]

export type Equipment = Record<EquipSlot, ItemInstance | null>

// ═══════════════════════════════════════════════════════════════════════════════
// Containers, rooms & dungeons
// ═══════════════════════════════════════════════════════════════════════════════

export interface ContainerDef {
  kind: ContainerKind
  label: string
  cols: number
  rows: number
  icon: string
  table: DropTableId
}

export interface ContainerInstance {
  id: string
  kind: ContainerKind
  label: string
  cols: number
  rows: number
  table: DropTableId
  slots: Slots
  revealed: boolean
}

/** A clickable object in the current room. Stealthy until a Scout roll illuminates it. */
export interface RoomObject {
  id: string
  label: string
  icon: string
  kind: ContainerKind
  x: number
  y: number
  lit: boolean
  /** Fixed loot (tutorial) – item ids per slot */
  fixed?: (string | null)[]
  container: ContainerInstance | null
  /** Field Forensics: a Scout critical success floors this container's loot at Rare */
  minRare?: boolean
}

export interface ObjectTemplate {
  kind: ContainerKind
  label: string
  icon: string
}

export interface DungeonDef {
  id: string
  era: EraId
  name: string
  icon: string
  level: number
  highRisk: boolean
  boss?: boolean
  tutorial?: boolean
  backdrop: string
  scene?: string
  decor: string
  blurb: string
  enemies: string[]
  guardian: string
  /** Weighted pool of containers rooms are furnished from */
  objectPool: ObjectTemplate[]
  /** Primary loot focus (30% of drops re-picked from these categories at the same rarity) and stat focus (+25% XP) */
  focus?: { cats: ItemCategory[]; stat: StatKey; label: string }
  /** Hazard warning shown on the dungeon card */
  hazard?: string
}

/** One of the 3 dice-drawn expedition cards in the hub. */
export interface DungeonCardPick { id: string; anomaly: boolean }
/** Hub expedition draw: the 3D6 roll, the 3 cards it dealt, and rerolls spent (taken from the next dungeon's 3). */
export interface DungeonDraw { dice: number[]; cards: DungeonCardPick[]; spent: number; rollId: number }

export interface DungeonModifier {
  id: string
  name: string
  icon: string
  desc: string
}

// ═══════════════════════════════════════════════════════════════════════════════
// Dice & encounters
// ═══════════════════════════════════════════════════════════════════════════════

/** One hybrid die: a 6-face action symbol and independent 1–6 pips. */
export interface HybridDie {
  symbol: ActionSymbol
  pip: number
  source: 'hero' | 'companion' | 'relic'
  /** Companion dice carry their owner's element palette */
  tint?: Element
}

export interface Synergy {
  symbol: ActionSymbol | null
  count: number
  label: string | null
}

export type Effect =
  | { t: 'hp'; v: number }
  | { t: 'mp'; v: number }
  | { t: 'xp'; stat: StatKey; v: number }
  | { t: 'statUp'; stat: StatKey | 'random' }
  | { t: 'reveal' }
  | { t: 'spawn'; container: ContainerKind }
  | { t: 'item'; rarity?: Rarity; category?: ItemCategory }
  | { t: 'combat'; elite?: boolean }
  | { t: 'recruit'; homage?: boolean }
  | { t: 'blessing' }
  | { t: 'curse'; stat: StatKey | 'random' }
  | { t: 'injury' }
  | { t: 'shards'; v: number }
  | { t: 'coins'; v: number }
  | { t: 'advance' }
  | { t: 'petHurt'; v: number }
  | { t: 'merchant' }
  | { t: 'perk' }
  | { t: 'fish' }
  | { t: 'dish' }
  | { t: 'unlockSynthesis' }
  | { t: 'pet' }
  | { t: 'legacy' }

export type CardRarity = 'common' | 'rare' | 'epic'

export interface EncounterCard {
  id: string
  symbol: ActionSymbol
  rarity: CardRarity
  title: string
  icon: string
  text: string
  stat: StatKey
  dc: number
  effects: Partial<Record<OutcomeTier, Effect[]>>
  dungeons?: string[]
  /** Only offered while the condition holds */
  requires?: 'noPet' | 'synthesisLocked' | 'legacy'
}

export interface CheckResult {
  dice: number[]
  mod: number
  total: number
  dc: number
  tier: OutcomeTier
  /** Numeric triple (111..666), if rolled */
  triple: number | null
}

// ═══════════════════════════════════════════════════════════════════════════════
// Characters
// ═══════════════════════════════════════════════════════════════════════════════

export interface EnemyDef {
  id: string
  era: EraId
  name: string
  /** Name shown while brainwashed by the villain (the truth is revealed at the ending) */
  maskName?: string
  hp: number
  atk: number
  def: number
  element?: Element
  sprite: SpriteDef
  boss?: boolean
  monster?: boolean
}

export type CompanionTrait = 'lucky' | 'reckless' | 'loud' | 'jinx' | 'steady' | 'dicer'

/** Relic-style companion ability: 1 unique passive + 1 TRPG quirk, scaled by companion rarity. */
export type CompanionAbility =
  | 'porter' | 'scrapper' // Common
  | 'chef' | 'flipper' // Rare
  | 'forensics' | 'igniter' // Epic
  | 'gambler' | 'extractor' // Unique
  | 'assassin' | 'amplifier' // Legendary
  | 'fate' | 'transmuter' // Mythic

export interface CompanionDef {
  id: string
  name: string
  title: string
  hp: number
  atk: number
  element: Element
  trait: CompanionTrait
  sprite: SpriteDef
  /** Rare parody hero with a high multiplier */
  homage?: boolean
}

export interface CompanionState {
  defId: string
  name: string
  title: string
  hp: number
  maxHp: number
  atk: number
  element: Element
  trait: CompanionTrait
  sprite: SpriteDef
  pouch: Slots
  homage: boolean
  /** Companion rarity picks which tier of passive ability they bring */
  rarity: Rarity
  ability: CompanionAbility
  /** Leadership blessing already applied (+30% HP/ATK) */
  led?: boolean
  /** Legacy (PR 1 prototype): companion gear slots — migrated back to the bag on load */
  gear?: Partial<Record<EquipSlot, ItemInstance | null>>
}

export interface PetState {
  name: string
  hp: number
  maxHp: number
  alive: boolean
  carry: ItemInstance | null
  /** Disobeying this room: no fetching, no help in fights */
  sulking?: boolean
}

export interface Hero {
  name: string
  birth: Rarity
  stats: StatBlock
  hp: number
  mp: number
  badges: Badge[]
  palette: Palette
  sheet: string
  /** Innate psychic affinity (Supernatural Modern) — powers the [Element] combat face */
  element: Element
}

export interface Perk {
  id: PerkId
  name: string
  icon: string
  desc: string
}

// ═══════════════════════════════════════════════════════════════════════════════
// Combat
// ═══════════════════════════════════════════════════════════════════════════════

export interface CombatEnemy {
  uid: string
  defId: string
  name: string
  hp: number
  maxHp: number
  atk: number
  def: number
  aura: Element | null
  stunned: number
  shred: number
  sprite: SpriteDef
  boss: boolean
  monster: boolean
  charging: boolean
  guarding: boolean
  enraged: boolean
}

export interface CombatDie {
  face: CombatFace
  held: boolean
}

export interface CombatState {
  enemies: CombatEnemy[]
  target: number
  dice: CombatDie[]
  rerollsLeft: number
  rolled: boolean
  turn: number
  block: number
  chain: number
  preemptiveCrit: boolean
  awakened: boolean
  reviveUsed: boolean
  kind: 'normal' | 'elite' | 'guardian' | 'boss'
  startedAt: number
  /** Coin Flipper: free Miss reroll used this combat */
  flipUsed?: boolean
  /** Chain Amplifier overload: lock one die as Miss next turn */
  lockMiss?: boolean
}

// ═══════════════════════════════════════════════════════════════════════════════
// Persistence
// ═══════════════════════════════════════════════════════════════════════════════

export interface LegacyHero {
  name: string
  ending: EndingId
  bestStat: StatKey
  bestTier: number
  power: number
  /** Became the next run's Final Boss (Fallen Hero) */
  darkRuler: boolean
  consumed?: boolean
}

export interface LegacyData {
  heroes: LegacyHero[]
  /** Keepsakes a Special Pet hid in a past life */
  lostPetItems: string[]
  /** Gear left behind by companions who fell in past lives */
  lostCompanionGear: string[]
  pastCompanions: { defId: string; name: string }[]
  /** Items carried over by the Reincarnation Die */
  carryover: string[]
  liberator: boolean
  synthesisUnlocked: boolean
  titles: string[]
}

export interface CompendiumData {
  items: string[]
  enemies: string[]
  endings: EndingId[]
  eras: EraId[]
}

// ═══════════════════════════════════════════════════════════════════════════════
// Run state
// ═══════════════════════════════════════════════════════════════════════════════

export type Phase = 'tutorial' | 'hub' | 'entry' | 'explore' | 'combat' | 'offer' | 'bossIntro' | 'throne' | 'carryover' | 'ending'

export interface Route {
  id: string
  name: string
  icon: string
  desc: string
  danger: number
}

export interface DungeonRun {
  id: string
  step: number
  maxSteps: number
  danger: number
  secretUnlocked: boolean
  modifier: DungeonModifier | null
  entryDice: number[] | null
  room: RoomObject[]
  dice: HybridDie[] | null
  companionDie: HybridDie | null
  swapUsed: boolean
  pushUsed: boolean
  synergy: Synergy | null
  cards: EncounterCard[] | null
  routes: Route[] | null
  lastResult: { card: EncounterCard; check: CheckResult; lines: string[] } | null
  lootBoost: boolean
  /** Node flow: roll the hybrid dice → read the synergy → pick a card → loot the room */
  stage: 'roll' | 'dice' | 'cards' | 'result'
  /** Stage 1 synergy multipliers for this node */
  mults: { xp: number; coins: number; combat: number }
  /** Route chosen at the last fork */
  route: Route | null
  /** Containers opened in the current room */
  opened: Record<string, ContainerInstance>
  /** Room-object ids already activated (lit) or looted this expedition — never activated twice */
  activated?: string[]
  /** Nodes fully resolved in this dungeon (early extraction unlocks after 5) */
  nodesCleared: number
  /** Dice rerolls left this expedition (3 max; Unique+ potions restore them) */
  rerollsLeft: number
  /** Anomaly expedition (hub triple): danger +1 and loot luck ×1.25 */
  anomaly?: boolean
  /** Street Gambler: the free ±1 pip nudge has been spent this dungeon */
  nudgeUsed?: boolean
}

export interface Merchant {
  /** `price` is the base price; the haggle multiplier applies on top */
  stock: { item: ItemInstance; price: number }[]
  /** Haggle dice (null until rolled): low → ×1.2, mid → ×1.0, high → ×0.8 */
  haggle: number[] | null
  mult: number
  town: boolean
}

export interface RollOff {
  companion: string
  wanted: Route
  chosen: Route
  hero: number | null
  ally: number | null
}

export interface GameState {
  hero: Hero
  inventory: Slots
  equipment: Equipment
  relics: Slots
  shards: number
  coins: number
  party: CompanionState[]
  partyCap: number
  pet: PetState | null
  perks: PerkId[]
  runsLeft: number
  phase: Phase
  dungeon: DungeonRun | null
  combat: CombatState | null
  openContainer: ContainerInstance | null
  /** Corpse / container grids queued to open after a fight */
  lootQueue: ContainerInstance[]
  /** Zero-loss overflow: unfinished containers stay retrievable for the whole life */
  leftBehind: ContainerInstance[]
  merchant: Merchant | null
  perkChoices: Perk[] | null
  rollOff: RollOff | null
  log: string[]
  offerSeen: boolean
  /** Accepted the villain's offer — the world you see is a psychic illusion */
  brainwashed: boolean
  cleansedCurse: boolean
  synthesisUnlocked: boolean
  pendingCombatBuff: boolean
  ending: EndingId | null
  carry: { allowed: number; die: number; picked: string[] } | null
  lastDice: number[]
  /** Life rerolls that produced this hero (anti-reroll crack level) */
  rerolls: number
  /** Enemies slain this life — revealed under their true names in the Villain's Side ending */
  kills: string[]
  /** Throne choice result shown after the boss falls */
  bossDefeated: boolean
  /** Town merchant already restocked for this hub visit */
  townVisited: boolean
  /** Hub: dice-rolled 3-card expedition choice (null until rolled) */
  dungeonDraw?: DungeonDraw | null
}
