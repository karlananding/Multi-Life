// ─── Core enums (string unions; erasableSyntaxOnly forbids TS enums) ───────────

export type Grade =
  | 'F-' | 'F' | 'F+' | 'E-' | 'E' | 'E+' | 'D-' | 'D' | 'D+' | 'C-' | 'C'
  | 'C+' | 'B-' | 'B' | 'B+' | 'A-' | 'A' | 'A+' | 'S-' | 'S' | 'S+'

export type StatKey = 'STR' | 'VIT' | 'INT' | 'AGI' | 'LUK'

export type Rarity = 'common' | 'rare' | 'unique' | 'legendary' | 'mythic'

export type ItemCategory = 'weapon' | 'armor' | 'bag' | 'accessory' | 'consumable' | 'misc'

export type EquipSlot = 'weapon' | 'armor' | 'accessory' | 'bag'

export type Element = 'fire' | 'water' | 'wind' | 'lightning'

export type ActionSymbol = 'scout' | 'move' | 'rest' | 'train' | 'combat'

export type OutcomeTier = 'critSuccess' | 'success' | 'normal' | 'fail' | 'critFail'

export type DropTableId = 'standard' | 'highRisk' | 'secret'

export type ContainerKind = 'clothes' | 'pouch' | 'backpack' | 'drawer' | 'firstaid' | 'cabinet' | 'vault' | 'corpseHuman' | 'corpseMonster'

export type EndingId = 'bad' | 'normal' | 'corruption' | 'meta'

export type OverlayKey = 'bat' | 'blade' | 'gun' | 'vest' | 'coat' | 'glasses' | 'crown'

export type SpriteBase = 'humanoid' | 'blob' | 'drone' | 'dog'

// ─── Stats ─────────────────────────────────────────────────────────────────────

export interface StatValue {
  /** 0..20 index into GRADES */
  tier: number
  /** Deformed-birth multiplier (2 = mutated, 1 = normal) */
  mult: number
  /** Cursed stats operate at half power until cleansed */
  cursed: boolean
  /** Training progress toward the next tier (0..99) */
  xp: number
}

export type StatBlock = Record<StatKey, StatValue>

export interface Badge {
  id: string
  name: string
  desc: string
  kind: 'curse' | 'blessing'
}

// ─── Sprites ───────────────────────────────────────────────────────────────────

export type Palette = Record<string, string>

export interface SpriteDef {
  base: SpriteBase
  palette: Palette
  overlays?: OverlayKey[]
  /** 48x48 LimeZu character sheet key (public/assets/game/characters/<key>.png) */
  sheet?: string
}

// ─── Items ─────────────────────────────────────────────────────────────────────

export interface ItemDef {
  id: string
  name: string
  category: ItemCategory
  rarity: Rarity
  icon: string
  desc: string
  /** Wildcard merge material. Never mentioned in flavor text. */
  isJoker?: boolean
  atk?: number
  def?: number
  element?: Element
  bonus?: Partial<Record<StatKey, number>>
  bagSlots?: number
  heal?: number
  cleanse?: boolean
  /** Tag used by the hidden meta ending */
  relic?: 'liberation'
  /** Dice tray aura when equipped */
  diceAura?: 'gold' | 'mythic'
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

// ─── Containers & dungeons ─────────────────────────────────────────────────────

export interface ContainerDef {
  kind: ContainerKind
  label: string
  cols: number
  rows: number
  icon: string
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

export interface RoomObject {
  id: string
  label: string
  icon: string
  container: ContainerKind
  /** Position on the stage in percent */
  x: number
  y: number
  /** Fixed loot (tutorial) – item ids per slot, null = empty */
  fixed?: (string | null)[]
  /** Only appears after a 666 entry roll */
  secret?: boolean
}

export interface DungeonDef {
  id: string
  name: string
  icon: string
  level: number
  highRisk: boolean
  boss?: boolean
  tutorial?: boolean
  backdrop: string
  /** 48x48 LimeZu scene preview (public/assets/game/backdrops/<key>.png) */
  scene?: string
  decor: string
  blurb: string
  enemies: string[]
  guardian: string
  objects: RoomObject[]
}

// ─── Encounters ────────────────────────────────────────────────────────────────

export type Effect =
  | { t: 'hp'; v: number }
  | { t: 'mp'; v: number }
  | { t: 'xp'; stat: StatKey; v: number }
  | { t: 'reveal' }
  | { t: 'loot'; container: ContainerKind }
  | { t: 'combat'; elite?: boolean }
  | { t: 'recruit' }
  | { t: 'cleanse' }
  | { t: 'curse'; stat: StatKey }
  | { t: 'shards'; v: number }
  | { t: 'advance' }
  | { t: 'petHurt'; v: number }

export interface EncounterCard {
  id: string
  symbol: ActionSymbol
  title: string
  icon: string
  text: string
  stat: StatKey
  dc: number
  effects: Partial<Record<OutcomeTier, Effect[]>>
  /** Restrict to these dungeons */
  dungeons?: string[]
}

export interface CheckResult {
  dice: number[]
  mod: number
  total: number
  dc: number
  tier: OutcomeTier
}

// ─── Characters ────────────────────────────────────────────────────────────────

export interface EnemyDef {
  id: string
  name: string
  hp: number
  atk: number
  def: number
  element?: Element
  sprite: SpriteDef
  boss?: boolean
}

export interface CompanionDef {
  id: string
  name: string
  title: string
  hp: number
  atk: number
  element: Element
  trait: 'lucky' | 'reckless' | 'steady'
  sprite: SpriteDef
}

export interface CompanionState {
  defId: string
  name: string
  hp: number
  maxHp: number
  atk: number
  element: Element
  trait: CompanionDef['trait']
  sprite: SpriteDef
  pouch: Slots
}

export interface PetState {
  name: string
  hp: number
  maxHp: number
  alive: boolean
  carry: ItemInstance | null
}

export interface Hero {
  name: string
  stats: StatBlock
  hp: number
  mp: number
  badges: Badge[]
  palette: Palette
  sheet: string
}

// ─── Combat ────────────────────────────────────────────────────────────────────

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
  sprite: SpriteDef
  boss: boolean
  /** Telegraphed heavy strike lands on the enemy's next action */
  charging: boolean
  guarding: boolean
  enraged: boolean
}

export interface CombatState {
  enemies: CombatEnemy[]
  target: number
  ap: number
  apDice: number[]
  turn: number
  defending: boolean
  chain: number
  preemptiveCrit: boolean
  awakened: boolean
  kind: 'normal' | 'guardian' | 'boss'
}

// ─── Persistence ───────────────────────────────────────────────────────────────

export interface LegacyHero {
  name: string
  ending: EndingId
  bestStat: StatKey
  bestTier: number
  power: number
  corrupted: boolean
  consumed?: boolean
}

export interface LegacyData {
  heroes: LegacyHero[]
  lostPetItems: string[]
  liberator: boolean
}

export interface CompendiumData {
  items: string[]
  enemies: string[]
  endings: EndingId[]
}

// ─── Run state ─────────────────────────────────────────────────────────────────

export type Phase = 'tutorial' | 'hub' | 'entry' | 'explore' | 'combat' | 'offer' | 'bossIntro' | 'ending'

export interface DungeonRun {
  id: string
  step: number
  maxSteps: number
  revealed: boolean
  secretUnlocked: boolean
  entryDice: number[] | null
  containers: Record<string, ContainerInstance>
  looted: string[]
  cards: EncounterCard[] | null
  lastResult: { card: EncounterCard; check: CheckResult; lines: string[] } | null
  scoutBoost: boolean
}

export interface GameState {
  hero: Hero
  inventory: Slots
  equipment: Equipment
  shards: number
  party: CompanionState[]
  pet: PetState | null
  runsLeft: number
  phase: Phase
  dungeon: DungeonRun | null
  combat: CombatState | null
  openContainer: ContainerInstance | null
  /** Corpse grids waiting to be opened after a fight */
  lootQueue: ContainerInstance[]
  log: string[]
  offerSeen: boolean
  cleansedCurse: boolean
  pendingCombatBuff: boolean
  ending: EndingId | null
  lastDice: number[]
}
