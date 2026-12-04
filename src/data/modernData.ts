import type {
  CompanionDef, ContainerDef, ContainerKind, DungeonDef, DungeonModifier, EncounterCard, EnemyDef, ItemDef, OverlayKey,
  Palette, Perk, Route, SpriteBase,
} from '../types/game'

// ─── 12x12 pixel matrices ('.' = transparent) ──────────────────────────────────

export const SPRITE_GRIDS: Record<SpriteBase, string[]> = {
  humanoid: [
    '....hhhh....',
    '...hhhhhh...',
    '...hssssh...',
    '...sesses...',
    '....ssss....',
    '..bbbbbbbb..',
    '.sbbbbbbbbs.',
    '.sbbbbbbbbs.',
    '...pppppp...',
    '...pp..pp...',
    '...pp..pp...',
    '..fff..fff..',
  ],
  blob: [
    '............',
    '....gggg....',
    '..gggggggg..',
    '.gggggggggg.',
    '.ggeggggegg.',
    '.gggggggggg.',
    'gggggmmggggg',
    'ggggmmmmgggg',
    'gggggggggggg',
    '.gggggggggg.',
    '..gg.gg.gg..',
    '.gg..gg..gg.',
  ],
  drone: [
    '............',
    'mm........mm',
    '.mmm....mmm.',
    '...m....m...',
    '...dddddd...',
    '..dddddddd..',
    '..ddeddedd..',
    '..dddddddd..',
    '...dddddd...',
    '....d..d....',
    '...d....d...',
    '............',
  ],
  dog: [
    '............',
    '............',
    '.o..o.......',
    '.oooo.......',
    '.eoeo.....o.',
    '.ooooo...oo.',
    '.nooooooooo.',
    '..ooooooooo.',
    '..owwwwwoo..',
    '..oo.oo.oo..',
    '..oo.oo.oo..',
    '............',
  ],
}

/** Equipment overlays drawn on the humanoid base. 'm' = item colour, 'k' = dark, 'q' = accent. */
export const OVERLAY_GRIDS: Record<OverlayKey, string[]> = {
  bat: ['', '', '...........m', '...........m', '...........m', '..........m.', '..........m.', '..........k.'],
  blade: ['', '...........m', '...........m', '...........m', '...........m', '..........m.', '.........qkq', '..........k.'],
  gun: ['', '', '', '', '', '', '..........mm', '..........mk', '..........k.'],
  vest: ['', '', '', '', '', '...mmmmmm...', '..mqmmmmqm..', '..mmmmmmmm..'],
  coat: ['', '', '', '', '', '..mmmmmmmm..', '..mmkmmkmm..', '..mmmmmmmm..', '..mm....mm..', '..m......m..'],
  glasses: ['', '', '', '...kkkkkk...'],
  crown: ['...q.qq.q...', '...qqqqqq...'],
  cap: ['...mmmmmm...', '..mmmmmmmm..'],
}

export const OVERLAY_DEFAULT: Record<OverlayKey, string> = {
  bat: '#a16207', blade: '#e5e7eb', gun: '#374151', vest: '#4b5563', coat: '#1e293b', glasses: '#0f172a', crown: '#facc15', cap: '#dc2626',
}

const skin = '#f2c79e'
export const HERO_PALETTES: Palette[] = [
  { h: '#3f2a1d', s: skin, e: '#111827', b: '#2563eb', p: '#1f2937', f: '#e5e7eb' },
  { h: '#111827', s: '#e8b48a', e: '#111827', b: '#dc2626', p: '#334155', f: '#111827' },
  { h: '#a855f7', s: skin, e: '#111827', b: '#0d9488', p: '#1e293b', f: '#f8fafc' },
  { h: '#f59e0b', s: '#d6a07a', e: '#111827', b: '#4d7c0f', p: '#27272a', f: '#78350f' },
]

export const HERO_SHEETS = ['Adam', 'Alex', 'Amelia', 'Ash', 'Bob', 'Dan', 'Lucy', 'Molly']
export const HUB_SCENE = 'Japanese_Home_1'
export const DESCENDANT_SHEET = 'Pier'

export const HERO_NAMES = ['Min-jun', 'Seo-yeon', 'Alex Park', 'Ji-ho', 'Riley Kim', 'Ha-eun', 'Jordan Lee', 'Do-yun', 'Sam Choi', 'Yuna']

export const RECRUIT_SHEETS = ['Ash', 'Bob', 'Dan', 'Lucy', 'Molly', 'Amelia', 'Rob', 'Kid_Mitty', 'Chef_Lucy', 'Kid_Abby']
export const MERCHANT_SHEET = 'Fishmonger_1'
export const RECRUIT_NAMES = ['Office Worker Kim', 'Delivery Rider Park', 'Night-Shift Nurse Lee', 'Retired Boxer Choi', 'Café Owner Han', 'Streamer Jung', 'Taxi Driver Oh', 'Student Council Yoon', 'Ex-Cop Seo', 'Street Busker Kang']

// ─── Containers (MW4 DMZ-style grids) ──────────────────────────────────────────

export const CONTAINERS: Record<ContainerKind, ContainerDef> = {
  clothes: { kind: 'clothes', label: 'Pile of Clothes', cols: 1, rows: 1, icon: '👕', table: 'standard' },
  bag: { kind: 'bag', label: 'Standard Bag', cols: 1, rows: 2, icon: '🎒', table: 'standard' },
  drawer: { kind: 'drawer', label: 'Standard Drawer', cols: 2, rows: 1, icon: '🗄️', table: 'standard' },
  rareSafe: { kind: 'rareSafe', label: 'Rare Safe', cols: 2, rows: 2, icon: '🧰', table: 'standard' },
  uniqueCabinet: { kind: 'uniqueCabinet', label: 'Unique Cabinet', cols: 2, rows: 3, icon: '🗃️', table: 'standard' },
  legendaryCabinet: { kind: 'legendaryCabinet', label: 'Legendary Cabinet', cols: 3, rows: 3, icon: '🗄️', table: 'standard' },
  mythicBox: { kind: 'mythicBox', label: 'Mythic Box', cols: 1, rows: 1, icon: '🎁', table: 'mythic' },
  vault: { kind: 'vault', label: 'Secret Vault', cols: 3, rows: 3, icon: '🔐', table: 'secret' },
  corpseHuman: { kind: 'corpseHuman', label: 'Corpse (head to toe)', cols: 1, rows: 4, icon: '🧍', table: 'standard' },
  corpseMonster: { kind: 'corpseMonster', label: 'Monster Remains', cols: 2, rows: 2, icon: '🦴', table: 'standard' },
}

/** Chance that any room spawns a hidden 1×1 Mythic Box. */
export const MYTHIC_BOX_CHANCE = 0.005

// ─── Items (Supernatural Modern era, 6 tiers) ──────────────────────────────────

type I = Omit<ItemDef, 'era'>
const ITEM_LIST: I[] = [
  // Weapons
  { id: 'bat', name: 'Baseball Bat', category: 'weapon', rarity: 'common', icon: '🏏', desc: 'Dented aluminium.', atk: 4, overlay: 'bat', color: '#a16207' },
  { id: 'pipe', name: 'Rusty Pipe', category: 'weapon', rarity: 'common', icon: '🔧', desc: 'Tetanus included.', atk: 5, overlay: 'bat', color: '#78716c' },
  { id: 'katana', name: 'Replica Katana', category: 'weapon', rarity: 'rare', icon: '🗡️', desc: 'Surprisingly sharp.', atk: 9, overlay: 'blade', color: '#e5e7eb' },
  { id: 'taser', name: 'Police Taser', category: 'weapon', rarity: 'rare', icon: '🔫', desc: 'Lightning element.', atk: 8, element: 'lightning', overlay: 'gun', color: '#facc15' },
  { id: 'hose', name: 'Pressure Hose', category: 'weapon', rarity: 'rare', icon: '🚿', desc: 'Water element.', atk: 8, element: 'water', overlay: 'gun', color: '#38bdf8' },
  { id: 'molotov', name: 'Molotov Launcher', category: 'weapon', rarity: 'epic', icon: '🍾', desc: 'Fire element.', atk: 14, element: 'fire', overlay: 'gun', color: '#ea580c' },
  { id: 'psiblade', name: 'Psi-Edge Blade', category: 'weapon', rarity: 'epic', icon: '🔪', desc: 'Focuses psychic force.', atk: 15, bonus: { INT: 1 }, overlay: 'blade', color: '#c084fc' },
  { id: 'flamer', name: 'Improvised Flamethrower', category: 'weapon', rarity: 'unique', icon: '🔥', desc: 'Fire element.', atk: 21, element: 'fire', overlay: 'gun', color: '#f97316' },
  { id: 'blower', name: 'Industrial Leaf Blower', category: 'weapon', rarity: 'unique', icon: '🌪️', desc: 'Wind element.', atk: 20, element: 'wind', overlay: 'gun', color: '#22c55e' },
  { id: 'railgun', name: 'Prototype Railgun', category: 'weapon', rarity: 'legendary', icon: '⚡', desc: 'Lightning element.', atk: 32, element: 'lightning', overlay: 'gun', color: '#a78bfa' },
  { id: 'slayer', name: 'Dictator-Slayer', category: 'weapon', rarity: 'mythic', icon: '⚔️', desc: 'Fire element. Forged for one purpose.', atk: 48, element: 'fire', bonus: { STR: 2 }, overlay: 'blade', color: '#f43f5e' },
  // Helmets
  { id: 'cap', name: 'Baseball Cap', category: 'helmet', rarity: 'common', icon: '🧢', desc: 'Keeps the sun out.', def: 1, overlay: 'cap', color: '#dc2626' },
  { id: 'bikehelm', name: 'Bike Helmet', category: 'helmet', rarity: 'rare', icon: '⛑️', desc: 'Safety first.', def: 3, overlay: 'cap', color: '#f8fafc' },
  { id: 'riothelm', name: 'Riot Helmet', category: 'helmet', rarity: 'epic', icon: '🪖', desc: 'Visor down.', def: 5, bonus: { VIT: 1 }, overlay: 'cap', color: '#1e3a8a' },
  { id: 'tachelm', name: 'Tactical Helmet', category: 'helmet', rarity: 'unique', icon: '🪖', desc: 'Night-vision mount.', def: 8, bonus: { AGI: 1 }, overlay: 'cap', color: '#14532d' },
  { id: 'psicrown', name: 'Psionic Crown', category: 'helmet', rarity: 'legendary', icon: '👑', desc: 'Amplifies thought.', def: 12, bonus: { INT: 3 }, overlay: 'crown', color: '#a855f7' },
  { id: 'halo', name: 'Halo of Will', category: 'helmet', rarity: 'mythic', icon: '😇', desc: 'Unbreakable resolve.', def: 18, bonus: { VIT: 2, LUK: 2 }, overlay: 'crown', color: '#fde047' },
  // Armor
  { id: 'hoodie', name: 'Hoodie', category: 'armor', rarity: 'common', icon: '🧥', desc: 'Comfort is armour.', def: 2, overlay: 'coat', color: '#6b7280' },
  { id: 'padded', name: 'Padded Jacket', category: 'armor', rarity: 'common', icon: '🧥', desc: 'Stops a punch.', def: 3, overlay: 'vest', color: '#0ea5e9' },
  { id: 'riot', name: 'Riot Vest', category: 'armor', rarity: 'rare', icon: '🦺', desc: 'Property of the precinct.', def: 6, overlay: 'vest', color: '#1e3a8a' },
  { id: 'hazmatsuit', name: 'Hazmat Suit', category: 'armor', rarity: 'epic', icon: '🥼', desc: 'Sealed and sturdy.', def: 10, bonus: { VIT: 1 }, overlay: 'coat', color: '#facc15' },
  { id: 'kevlar', name: 'Kevlar Suit', category: 'armor', rarity: 'unique', icon: '🥋', desc: 'Stops most bullets.', def: 15, bonus: { VIT: 1 }, overlay: 'vest', color: '#14532d' },
  { id: 'exo', name: 'Exo-Frame', category: 'armor', rarity: 'legendary', icon: '🤖', desc: 'Servo-assisted plating.', def: 22, bonus: { STR: 2 }, overlay: 'coat', color: '#94a3b8' },
  { id: 'aegis', name: 'Aegis Nanoweave', category: 'armor', rarity: 'mythic', icon: '🛡️', desc: 'All stats up.', def: 32, bonus: { STR: 1, VIT: 2, INT: 1, AGI: 1, LUK: 1 }, overlay: 'coat', color: '#fde047' },
  // Accessories
  { id: 'watch', name: 'Cheap Watch', category: 'accessory', rarity: 'common', icon: '⌚', desc: 'Always 3 minutes fast.', bonus: { AGI: 1 } },
  { id: 'ring', name: 'Lucky Ring', category: 'accessory', rarity: 'rare', icon: '💍', desc: 'Found in a fountain.', bonus: { LUK: 2 } },
  { id: 'talisman', name: 'Storm Talisman', category: 'accessory', rarity: 'epic', icon: '🧿', desc: 'Wind element. AGI up.', bonus: { AGI: 2 }, element: 'wind' },
  { id: 'glasses', name: 'Smart Glasses', category: 'accessory', rarity: 'unique', icon: '🕶️', desc: 'HUD overlay: INT up.', bonus: { INT: 3 }, overlay: 'glasses' },
  { id: 'hydro', name: 'Hydro Core', category: 'accessory', rarity: 'legendary', icon: '🌊', desc: 'Water element. INT up.', bonus: { INT: 4 }, element: 'water' },
  { id: 'heart', name: 'Heart of the City', category: 'accessory', rarity: 'mythic', icon: '💖', desc: 'Every stat surges.', bonus: { STR: 3, VIT: 3, INT: 3, AGI: 3, LUK: 3 } },
  // Bags (Pocket 4 → 8 → 12 → 14 → 16 → 20 → 24)
  { id: 'backpack', name: 'Backpack', category: 'bag', rarity: 'common', icon: '🎒', desc: '8 slots.', bagSlots: 8 },
  { id: 'tacvest', name: 'Tactical Vest', category: 'bag', rarity: 'rare', icon: '🦺', desc: '12 slots.', bagSlots: 12 },
  { id: 'duffel', name: 'Duffel Bag', category: 'bag', rarity: 'epic', icon: '👜', desc: '14 slots.', bagSlots: 14 },
  { id: 'rucksack', name: "Hiker's Rucksack", category: 'bag', rarity: 'unique', icon: '🎒', desc: '16 slots.', bagSlots: 16 },
  { id: 'subspace', name: 'Subspace Pouch', category: 'bag', rarity: 'legendary', icon: '🌀', desc: 'Bigger inside. 20 slots.', bagSlots: 20 },
  { id: 'pocketdim', name: 'Pocket Dimension', category: 'bag', rarity: 'mythic', icon: '🌌', desc: '24 slots.', bagSlots: 24 },
  // Relics (3 relic slots)
  { id: 'pebble', name: 'Lucky Pebble', category: 'relic', rarity: 'common', icon: '🪨', desc: 'LUK +1.', bonus: { LUK: 1 }, relic: 'luck' },
  { id: 'coin', name: 'Two-Headed Coin', category: 'relic', rarity: 'rare', icon: '🪙', desc: 'LUK +2.', bonus: { LUK: 2 }, relic: 'luck', diceAura: 'gold' },
  { id: 'fourthdie', name: 'The Fourth Die', category: 'relic', rarity: 'legendary', icon: '🎲', desc: 'Roll +1 die (exploration and combat).', relic: 'extraDie', diceAura: 'psychic' },
  { id: 'fang', name: 'Vampire Fang', category: 'relic', rarity: 'epic', icon: '🦷', desc: 'Heal 15% of damage dealt.', relic: 'lifesteal' },
  { id: 'charm', name: 'Combo Charm', category: 'relic', rarity: 'unique', icon: '📿', desc: 'Every combo chain multiplier +1 step.', relic: 'comboBoost' },
  { id: 'barrier', name: 'Psi Barrier Core', category: 'relic', rarity: 'unique', icon: '🔰', desc: 'Start each fight with a barrier.', relic: 'shield' },
  { id: 'feather', name: 'Phoenix Feather', category: 'relic', rarity: 'legendary', icon: '🪶', desc: 'Revive once per fight at 30% HP.', relic: 'revive' },
  { id: 'key', name: 'Key of Liberation', category: 'relic', rarity: 'legendary', icon: '🗝️', desc: 'A key to no door in this world.', bonus: { LUK: 3 }, relic: 'liberation', diceAura: 'gold' },
  { id: 'loaded', name: 'Loaded Die of Fate', category: 'relic', rarity: 'mythic', icon: '🎲', desc: 'Roll +1 die. LUK +6.', bonus: { LUK: 6 }, relic: 'extraDie', diceAura: 'mythic' },
  // Consumables
  { id: 'energy', name: 'Energy Drink', category: 'consumable', rarity: 'common', icon: '🥤', desc: 'Restores 20 HP.', heal: 20 },
  { id: 'bandage', name: 'Bandage', category: 'consumable', rarity: 'common', icon: '🩹', desc: 'Restores 30 HP. Treats injuries.', heal: 30 },
  { id: 'medkit', name: 'Medkit', category: 'consumable', rarity: 'rare', icon: '💊', desc: 'Restores 70 HP.', heal: 70 },
  { id: 'psitonic', name: 'Psi Tonic', category: 'consumable', rarity: 'epic', icon: '🧃', desc: 'Restores 40 MP and 60 HP.', heal: 60, mp: 40 },
  { id: 'stim', name: 'Combat Stim', category: 'consumable', rarity: 'unique', icon: '💉', desc: 'Restores 150 HP, 30 MP and +1 dungeon reroll.', heal: 150, mp: 30, rerolls: 1 },
  { id: 'panacea', name: 'Panacea', category: 'consumable', rarity: 'legendary', icon: '🧪', desc: 'Full heal, cleanses every curse (even deep ones), restores all rerolls.', heal: 9999, cleanse: true, rerolls: 99 },
  { id: 'phoenix', name: 'Phoenix Serum', category: 'consumable', rarity: 'mythic', icon: '🐦‍🔥', desc: 'Full heal, cleanses every curse, restores all rerolls, +1 tier to every stat.', heal: 9999, cleanse: true, rerolls: 99 },
  // Fish (Compendium)
  { id: 'carp', name: 'Sewer Carp', category: 'consumable', subtype: 'fish', rarity: 'common', icon: '🐟', desc: 'Edible. Probably.', heal: 15 },
  { id: 'catfish', name: 'Han River Catfish', category: 'consumable', subtype: 'fish', rarity: 'common', icon: '🐟', desc: 'A local legend.', heal: 20 },
  { id: 'eel', name: 'Neon Eel', category: 'consumable', subtype: 'fish', rarity: 'rare', icon: '🐍', desc: 'Glows in the dark.', heal: 35, mp: 10 },
  { id: 'koi', name: 'Glowing Koi', category: 'consumable', subtype: 'fish', rarity: 'epic', icon: '🎏', desc: 'Psychic scales.', heal: 50, mp: 25 },
  { id: 'piranha', name: 'Mutant Piranha', category: 'consumable', subtype: 'fish', rarity: 'unique', icon: '🐡', desc: 'Bites back.', heal: 80 },
  // Dishes (Compendium)
  { id: 'ramen', name: 'Instant Ramen', category: 'consumable', subtype: 'dish', rarity: 'common', icon: '🍜', desc: 'Restores 25 HP.', heal: 25 },
  { id: 'tteok', name: 'Tteokbokki', category: 'consumable', subtype: 'dish', rarity: 'common', icon: '🍢', desc: 'Spicy. +30 HP.', heal: 30 },
  { id: 'kimchi', name: 'Kimchi Stew', category: 'consumable', subtype: 'dish', rarity: 'rare', icon: '🍲', desc: 'Soul food. +50 HP.', heal: 50 },
  { id: 'bulgogi', name: 'Bulgogi Plate', category: 'consumable', subtype: 'dish', rarity: 'epic', icon: '🥩', desc: '+80 HP, +20 MP.', heal: 80, mp: 20 },
  { id: 'samgye', name: 'Samgyetang', category: 'consumable', subtype: 'dish', rarity: 'unique', icon: '🍗', desc: 'Restorative. +150 HP.', heal: 150 },
  // Misc (hidden Jokers — unlisted effect)
  { id: 'gem', name: 'Mysterious Gem', category: 'misc', rarity: 'epic', icon: '💎', desc: 'It hums softly.', isJoker: true },
  { id: 'lottery', name: 'Winning Lottery Ticket', category: 'misc', rarity: 'unique', icon: '🎟️', desc: 'Nobody ever cashed it in.', isJoker: true },
  { id: 'junk', name: 'Shiny Junk', category: 'misc', rarity: 'common', icon: '🥫', desc: 'Your pet seems proud of it.' },
]

export const ITEMS: ItemDef[] = ITEM_LIST.map((i) => ({ ...i, era: 'modern' }))
export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]))
/** Items that can drop from containers (pet junk excluded). */
export const LOOT_POOL: ItemDef[] = ITEMS.filter((i) => i.id !== 'junk')
export const FISH = ITEMS.filter((i) => i.subtype === 'fish')
export const DISHES = ITEMS.filter((i) => i.subtype === 'dish')
export const RELICS = ITEMS.filter((i) => i.category === 'relic')

/** Merchant base prices by rarity. Haggling sets ×0.8 / ×1.0 / ×1.2; selling pays ×0.3; scrapping pays ×0.2. */
export const BASE_PRICE = { common: 12, rare: 30, epic: 60, unique: 125, legendary: 300, mythic: 750 } as const

// ─── Enemies ───────────────────────────────────────────────────────────────────

const H = (b: string, s: string, h = '#1f2937', p = '#1f2937'): Palette => ({ h, s, e: '#ef4444', b, p, f: '#111827' })

type E = Omit<EnemyDef, 'era'>
const ENEMY_LIST: E[] = [
  { id: 'zombie', name: 'Feral Patient', maskName: 'Frightened Patient', hp: 55, atk: 11, def: 2, sprite: { base: 'humanoid', sheet: 'Zombie', palette: H('#e2e8f0', '#84cc16', '#365314', '#94a3b8') } },
  { id: 'orderly', name: 'Rogue Orderly', maskName: 'Hospital Orderly', hp: 65, atk: 13, def: 4, element: 'water', sprite: { base: 'humanoid', sheet: 'Doctor_2', palette: H('#5eead4', skin, '#111827', '#5eead4') } },
  { id: 'cop', name: 'Corrupt Cop', maskName: 'Honest Officer', hp: 80, atk: 15, def: 6, element: 'lightning', sprite: { base: 'humanoid', sheet: 'Bouncer', palette: H('#1e3a8a', skin), overlays: ['gun'] } },
  { id: 'riotdrone', name: 'Riot Drone', hp: 60, atk: 16, def: 8, element: 'lightning', monster: true, sprite: { base: 'drone', palette: { m: '#94a3b8', d: '#334155', e: '#f87171' } } },
  { id: 'mutant', name: 'Lab Mutant', hp: 100, atk: 18, def: 5, element: 'water', monster: true, sprite: { base: 'blob', palette: { g: '#a855f7', e: '#fef08a', m: '#3b0764' } } },
  { id: 'labdrone', name: 'Containment Drone', hp: 75, atk: 19, def: 9, element: 'fire', monster: true, sprite: { base: 'drone', palette: { m: '#fbbf24', d: '#7c2d12', e: '#22d3ee' } } },
  { id: 'shark', name: 'Loan Shark', maskName: 'Bank Clerk', hp: 90, atk: 19, def: 7, element: 'water', sprite: { base: 'humanoid', sheet: 'Conference_man', palette: H('#111827', skin, '#d4d4d8', '#111827'), overlays: ['glasses'] } },
  { id: 'wraith', name: 'Debt Wraith', hp: 85, atk: 21, def: 4, element: 'wind', monster: true, sprite: { base: 'blob', palette: { g: '#64748b', e: '#22d3ee', m: '#0f172a' } } },
  { id: 'rat', name: 'Tunnel Ratking', hp: 95, atk: 18, def: 5, element: 'water', monster: true, sprite: { base: 'blob', palette: { g: '#57534e', e: '#ef4444', m: '#1c1917' } } },
  { id: 'thug', name: 'Subway Thug', maskName: 'Commuter', hp: 85, atk: 20, def: 6, element: 'fire', sprite: { base: 'humanoid', sheet: 'Prisoner_3', palette: H('#78350f', skin, '#111827', '#292524') } },
  { id: 'soldier', name: 'Rogue Super-Soldier', maskName: 'Conscript', hp: 210, atk: 38, def: 18, element: 'fire', sprite: { base: 'humanoid', sheet: 'Prisoner_1', palette: H('#3f6212', skin, '#3f6212', '#365314'), overlays: ['vest', 'gun'] } },
  { id: 'mech', name: 'Sentry Mech', hp: 240, atk: 42, def: 24, element: 'lightning', monster: true, sprite: { base: 'drone', palette: { m: '#ef4444', d: '#3f3f46', e: '#fde047' } } },
  { id: 'biomutant', name: 'Bio-Hazard Abomination', hp: 270, atk: 40, def: 14, element: 'water', monster: true, sprite: { base: 'blob', palette: { g: '#65a30d', e: '#f43f5e', m: '#1a2e05' } } },
  { id: 'hazmat', name: 'Hazmat Enforcer', maskName: 'Lab Technician', hp: 220, atk: 38, def: 20, element: 'fire', sprite: { base: 'humanoid', sheet: 'Butcher', palette: H('#facc15', '#fde68a', '#facc15', '#ca8a04') } },
  { id: 'grey', name: 'Grey Visitor', maskName: 'Lost Tourist', hp: 260, atk: 46, def: 16, element: 'lightning', sprite: { base: 'humanoid', sheet: 'Witch', palette: { h: '#9ca3af', s: '#9ca3af', e: '#020617', b: '#475569', p: '#334155', f: '#1e293b' } } },
  { id: 'saucer', name: 'Probe Saucer', hp: 230, atk: 50, def: 20, element: 'wind', monster: true, sprite: { base: 'drone', palette: { m: '#a3e635', d: '#64748b', e: '#4ade80' } } },
  { id: 'mimic', name: 'Mimic Chest', hp: 120, atk: 26, def: 10, monster: true, sprite: { base: 'blob', palette: { g: '#a16207', e: '#fde047', m: '#451a03' } } },
  { id: 'guard', name: 'Psychic Praetorian', maskName: 'Resistance Fighter', hp: 700, atk: 70, def: 34, element: 'lightning', sprite: { base: 'humanoid', sheet: 'Prisoner_2', palette: H('#7f1d1d', skin, '#111827', '#111827'), overlays: ['vest', 'blade'] } },
  // Balanced so the average effective stat must be ≈ A-rank (32× F) to win.
  { id: 'dictator', name: 'The World Dictator', maskName: 'Resistance Leader', hp: 3200, atk: 105, def: 48, element: 'fire', boss: true, sprite: { base: 'humanoid', sheet: 'Edward', palette: H('#7f1d1d', '#e7c6a0', '#e5e7eb', '#0f172a'), overlays: ['coat', 'crown'] } },
]
export const ENEMIES: EnemyDef[] = ENEMY_LIST.map((e) => ({ ...e, era: 'modern' }))
export const ENEMY_MAP: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((e) => [e.id, e]))

// ─── Companions: rolled recruits + rare copyright-safe homage heroes ───────────

export const HOMAGE_HEROES: CompanionDef[] = [
  { id: 'supo', name: 'Supo-Man', title: 'The Caped Commuter', hp: 220, atk: 34, element: 'wind', trait: 'reckless', homage: true, sprite: { base: 'humanoid', sheet: 'Bruce', palette: { h: '#111827', s: skin, e: '#111827', b: '#1d4ed8', p: '#dc2626', f: '#dc2626' } } },
  { id: 'meow', name: 'Meow-Man', title: 'Night Prowler', hp: 160, atk: 30, element: 'lightning', trait: 'lucky', homage: true, sprite: { base: 'humanoid', sheet: 'Roki', palette: { h: '#18181b', s: '#18181b', e: '#facc15', b: '#27272a', p: '#18181b', f: '#18181b' } } },
  { id: 'spider', name: 'Spider-Hero', title: 'Friendly Neighbourhood Wall-Crawler', hp: 170, atk: 30, element: 'wind', trait: 'loud', homage: true, sprite: { base: 'humanoid', palette: { h: '#dc2626', s: '#dc2626', e: '#f8fafc', b: '#1d4ed8', p: '#dc2626', f: '#dc2626' } } },
  { id: 'ironsuit', name: 'Iron-Suit', title: 'Genius Tinkerer in Armour', hp: 200, atk: 36, element: 'fire', trait: 'dicer', homage: true, sprite: { base: 'humanoid', palette: { h: '#b91c1c', s: '#fbbf24', e: '#67e8f9', b: '#b91c1c', p: '#b91c1c', f: '#fbbf24' } } },
  { id: 'yi', name: 'General Yi Sun-sin', title: 'Turtle-Ship Admiral', hp: 210, atk: 32, element: 'water', trait: 'steady', homage: true, sprite: { base: 'humanoid', sheet: 'Samuel', palette: { h: '#111827', s: skin, e: '#111827', b: '#991b1b', p: '#1e293b', f: '#111827' }, overlays: ['blade'] } },
  { id: 'arthur', name: 'King Arthur', title: 'Once and Future King', hp: 230, atk: 33, element: 'lightning', trait: 'steady', homage: true, sprite: { base: 'humanoid', sheet: 'Old_man_Josh', palette: { h: '#fde047', s: skin, e: '#111827', b: '#94a3b8', p: '#1e3a8a', f: '#111827' }, overlays: ['blade', 'crown'] } },
  { id: 'saintess', name: 'The Saintess', title: 'Healer of the Faithful', hp: 150, atk: 22, element: 'water', trait: 'lucky', homage: true, sprite: { base: 'humanoid', sheet: 'Nurse_1', palette: { h: '#fef3c7', s: skin, e: '#111827', b: '#f8fafc', p: '#f8fafc', f: '#fde047' } } },
  { id: 'princess', name: 'Princess of Wisdom', title: 'Wielder of the Golden Triangle (inspired)', hp: 160, atk: 30, element: 'wind', trait: 'dicer', homage: true, sprite: { base: 'humanoid', palette: { h: '#fde047', s: skin, e: '#1d4ed8', b: '#e879f9', p: '#f8fafc', f: '#78350f' }, overlays: ['crown'] } },
  { id: 'plumber', name: 'Mustache Plumber Bro', title: 'Mushroom-Kingdom Hero (inspired)', hp: 180, atk: 28, element: 'fire', trait: 'lucky', homage: true, sprite: { base: 'humanoid', palette: { h: '#dc2626', s: skin, e: '#111827', b: '#dc2626', p: '#1d4ed8', f: '#78350f' }, overlays: ['cap'] } },
  { id: 'joan', name: 'Joan the Maid', title: 'Historical Warrior Saint', hp: 200, atk: 31, element: 'fire', trait: 'steady', homage: true, sprite: { base: 'humanoid', palette: { h: '#78350f', s: skin, e: '#111827', b: '#cbd5e1', p: '#1e3a8a', f: '#111827' }, overlays: ['blade'] } },
  { id: 'wukong', name: 'Monkey King', title: 'Great Sage Equal to Heaven', hp: 190, atk: 35, element: 'wind', trait: 'reckless', homage: true, sprite: { base: 'humanoid', palette: { h: '#a16207', s: '#fcd34d', e: '#111827', b: '#dc2626', p: '#facc15', f: '#111827' }, overlays: ['crown'] } },
  { id: 'holmes', name: 'Detective Holmes', title: 'Consulting Detective', hp: 140, atk: 24, element: 'lightning', trait: 'lucky', homage: true, sprite: { base: 'humanoid', palette: { h: '#57534e', s: skin, e: '#111827', b: '#78716c', p: '#44403c', f: '#111827' }, overlays: ['cap'] } },
]

export const PET_SPRITE = { base: 'dog' as const, palette: { o: '#f59e0b', e: '#111827', n: '#111827', w: '#fef3c7' } }
export const PET_NAME = 'Bori the Shiba'

// ─── Dungeons (Supernatural Modern) ────────────────────────────────────────────

const STD_POOL = [
  { kind: 'clothes' as const, label: 'Pile of Clothes', icon: '👕' },
  { kind: 'bag' as const, label: 'Fabric Bag', icon: '🎒' },
  { kind: 'drawer' as const, label: 'Drawer', icon: '🗄️' },
  { kind: 'drawer' as const, label: 'Desk', icon: '🗄️' },
]
/** Standard rooms only occasionally hold a Rare Safe (one 4-slot safe would otherwise outweigh the whole room). */
export const STD_RARE_SAFE_CHANCE = 0.1
const HR_POOL = [
  { kind: 'rareSafe' as const, label: 'Weapon Crate', icon: '📦' },
  { kind: 'uniqueCabinet' as const, label: 'Unique Cabinet', icon: '🗃️' },
  { kind: 'legendaryCabinet' as const, label: 'Legendary Cabinet', icon: '🗄️' },
  { kind: 'rareSafe' as const, label: 'Ammo Safe', icon: '🧰' },
  { kind: 'bag' as const, label: 'Field Pack', icon: '🎒' },
]

type D = Omit<DungeonDef, 'era' | 'objectPool'> & { objectPool?: DungeonDef['objectPool'] }
const DUNGEON_LIST: D[] = [
  { id: 'bedroom', name: "Protagonist's Bedroom", icon: '🛏️', level: 0, highRisk: false, tutorial: true, backdrop: 'from-indigo-950 via-slate-900 to-amber-950', scene: 'Generic_Home_1', decor: '🪟 🖥️ 🛏️ 📚', blurb: 'Where it all begins. Again.', enemies: [], guardian: 'zombie' },
  { id: 'hospital', name: 'General Hospital', icon: '🏥', level: 1, highRisk: false, backdrop: 'from-teal-950 via-slate-900 to-emerald-950', scene: 'Museum_room_4', decor: '🚑 💉 🛏️ 🩺', blurb: 'Patients who never left.', enemies: ['zombie', 'orderly'], guardian: 'orderly', focus: { cats: ['consumable', 'armor'], stat: 'VIT', label: 'Medical supplies & armor' }, hazard: 'Zombies and rogue orderlies swarm the wards.' },
  { id: 'police', name: 'Police Precinct', icon: '🚓', level: 2, highRisk: false, backdrop: 'from-blue-950 via-slate-900 to-slate-950', scene: 'Shooting_Range_Design', decor: '🚨 📁 🔦 🚔', blurb: 'Who polices the police?', enemies: ['cop', 'riotdrone'], guardian: 'cop', focus: { cats: ['weapon', 'helmet'], stat: 'STR', label: 'Weapons & helmets' }, hazard: 'Corrupt cops and riot drones patrol in groups.' },
  { id: 'subway', name: 'Underground Subway', icon: '🚇', level: 2, highRisk: false, backdrop: 'from-stone-950 via-zinc-900 to-amber-950', scene: 'Condominium_Design_2', decor: '🚇 🚧 🐀 🕯️', blurb: 'The last train never left.', enemies: ['thug', 'rat'], guardian: 'rat', focus: { cats: ['bag', 'accessory'], stat: 'AGI', label: 'Bags & accessories' }, hazard: 'Pitch-dark tunnels full of thugs and giant rats.' },
  { id: 'lab', name: 'Underground Lab', icon: '🧪', level: 3, highRisk: false, backdrop: 'from-violet-950 via-slate-950 to-fuchsia-950', scene: 'Tv_Studio_Design', decor: '🧫 🧬 ⚗️ 🔬', blurb: 'Experiments gone loose.', enemies: ['mutant', 'labdrone'], guardian: 'mutant', focus: { cats: ['relic', 'consumable'], stat: 'INT', label: 'Relics & potions' }, hazard: 'Escaped mutants and lab drones roam the halls.' },
  { id: 'ruins', name: 'Financial Ruins', icon: '🏦', level: 3, highRisk: false, backdrop: 'from-amber-950 via-stone-900 to-slate-950', scene: 'Condominium_Design', decor: '📉 💸 🏚️ 💼', blurb: 'The market crashed. Literally.', enemies: ['shark', 'wraith'], guardian: 'shark', focus: { cats: ['accessory', 'misc'], stat: 'LUK', label: 'Accessories & valuables' }, hazard: 'Loan sharks and wraiths stalk the collapsed vaults.' },
  { id: 'military', name: 'Military Base', icon: '🪖', level: 6, highRisk: true, backdrop: 'from-lime-950 via-stone-900 to-zinc-950', scene: 'Gym', decor: '🚁 💣 📡 🛡️', blurb: 'HIGH RISK — weapon crates & vaults.', enemies: ['soldier', 'mech'], guardian: 'mech', focus: { cats: ['weapon', 'armor'], stat: 'STR', label: 'High-Rarity weapons & armor' }, hazard: 'HIGH RISK: soldiers and mechs.' },
  { id: 'biolab', name: 'Bio Lab', icon: '☣️', level: 6, highRisk: true, backdrop: 'from-green-950 via-zinc-950 to-lime-950', scene: 'Ice_Cream_Shop_Design', decor: '☣️ 🧪 🦠 🧯', blurb: 'HIGH RISK — weapon crates & vaults.', enemies: ['biomutant', 'hazmat'], guardian: 'biomutant', focus: { cats: ['relic', 'consumable'], stat: 'VIT', label: 'High-Rarity relics & serums' }, hazard: 'HIGH RISK: bio-mutants and hazmat squads.' },
  { id: 'area51', name: 'Area 51', icon: '👽', level: 7, highRisk: true, backdrop: 'from-slate-950 via-emerald-950 to-black', scene: 'Museum_room_1', decor: '🛸 👽 📡 🌵', blurb: 'HIGH RISK — weapon crates & vaults.', enemies: ['grey', 'saucer'], guardian: 'saucer', focus: { cats: ['relic', 'accessory'], stat: 'INT', label: 'High-Rarity relics (Mythic 3.5%)' }, hazard: 'HIGH RISK: greys and saucers.' },
  { id: 'fortress', name: "World Dictator's Secret Fortress", icon: '🏯', level: 9, highRisk: true, boss: true, backdrop: 'from-red-950 via-black to-rose-950', scene: 'Museum_entrance', decor: '🏯 🚩 🔥 👁️', blurb: 'The final stronghold.', enemies: ['guard'], guardian: 'dictator' },
]
export const DUNGEONS: DungeonDef[] = DUNGEON_LIST.map((d) => ({ ...d, era: 'modern', objectPool: d.objectPool ?? (d.highRisk ? HR_POOL : STD_POOL) }))
export const DUNGEON_MAP: Record<string, DungeonDef> = Object.fromEntries(DUNGEONS.map((d) => [d.id, d]))

/** Bedroom tutorial: desk, closet and bed are always highlighted. */
export const TUTORIAL_ROOM = [
  { id: 'desk', label: 'Desk', icon: '🗄️', kind: 'drawer' as const, x: 22, y: 55, fixed: ['bat', 'energy'] },
  { id: 'closet', label: 'Closet', icon: '🚪', kind: 'bag' as const, x: 78, y: 48, fixed: ['backpack', 'hoodie'] },
  { id: 'bed', label: 'Bed', icon: '🛏️', kind: 'clothes' as const, x: 52, y: 70, fixed: ['cap'] },
]

/** Entry-dice modifiers (by 3D6 sum); 666 additionally opens the Secret Room. */
export const MODIFIERS: { min: number; max: number; mod: DungeonModifier }[] = [
  { min: 3, max: 5, mod: { id: 'blackout', name: 'Blackout', icon: '🌑', desc: 'Scout checks DC +2.' } },
  { min: 6, max: 8, mod: { id: 'patrols', name: 'Heavy Patrols', icon: '🚨', desc: 'Each hero die has a 15% chance to land on ⚔️ Combat.' } },
  { min: 9, max: 12, mod: { id: 'quiet', name: 'Quiet Night', icon: '🌙', desc: 'No modifier.' } },
  { min: 13, max: 15, mod: { id: 'supply', name: 'Supply Drop', icon: '📦', desc: 'Rooms hold 1 extra container.' } },
  { min: 16, max: 18, mod: { id: 'bloodmoon', name: 'Blood Moon', icon: '🩸', desc: 'Enemies +25% stronger, loot luck ×1.5.' } },
]

export const ROUTES: Route[] = [
  { id: 'lit', name: 'Lit Corridor', icon: '💡', desc: 'Safer. Fewer fights, fewer containers.', danger: -1 },
  { id: 'dark', name: 'Dark Passage', icon: '🕳️', desc: 'Riskier. More fights, richer containers.', danger: 1 },
  { id: 'vents', name: 'Maintenance Vents', icon: '🧱', desc: 'Sneaky. More scouting, more traps.', danger: 0 },
]

// ─── Blessings (rare: 0.5% per room, Mythic odds) ─────────────────────────────────────────────

export const PERKS: Perk[] = [
  { id: 'ironSkin', name: 'Iron Skin', icon: '🪨', desc: 'DEF +25%.' },
  { id: 'berserker', name: 'Berserker', icon: '😤', desc: 'Damage ×1.5 below 50% HP.' },
  { id: 'comboArtist', name: 'Combo Artist', icon: '🎰', desc: 'Pair ×3, triple ×6.' },
  { id: 'treasureHunter', name: 'Treasure Hunter', icon: '🗺️', desc: 'Scout reveals +1 container.' },
  { id: 'fortune', name: "Fortune's Favour", icon: '🍀', desc: 'LUK +2 tiers.' },
  { id: 'secondWind', name: 'Second Wind', icon: '🌬️', desc: 'Heal 8% HP every turn.' },
  { id: 'elementalist', name: 'Elementalist', icon: '🌈', desc: 'Elemental reactions ×3 (not ×2).' },
  { id: 'sharpEyes', name: 'Sharp Eyes', icon: '🎯', desc: 'Combat [Miss] faces become [Attack].' },
  { id: 'gambler', name: 'Gambler', icon: '🎲', desc: '+1 dice reroll per expedition.' },
  { id: 'haggler', name: 'Haggler', icon: '💬', desc: 'Merchant prices −30% on top of haggling.' },
  { id: 'vampire', name: 'Vampire', icon: '🧛', desc: 'Heal 10% of damage dealt.' },
]

// ─── 6-symbol encounter cards (with card rarity) ───────────────────────────────

export const CARDS: EncounterCard[] = [
  // ⚔️ Combat
  { id: 'patrol', symbol: 'combat', rarity: 'common', title: 'Hunt a Patrol', icon: '👊', text: 'Take the fight to them.', stat: 'STR', dc: 12, effects: { critSuccess: [{ t: 'combat' }, { t: 'statUp', stat: 'STR' }], success: [{ t: 'combat' }, { t: 'coins', v: 8 }], normal: [{ t: 'combat' }], fail: [{ t: 'combat', elite: true }] } },
  { id: 'pedestrian', symbol: 'combat', rarity: 'common', title: 'Rescue a Pedestrian', icon: '🙋', text: 'Someone is getting beaten up in an alley.', stat: 'STR', dc: 11, effects: { critSuccess: [{ t: 'combat' }, { t: 'recruit' }], success: [{ t: 'combat' }, { t: 'coins', v: 10 }], normal: [{ t: 'combat' }], fail: [{ t: 'hp', v: -10 }, { t: 'combat' }] } },
  { id: 'ambush', symbol: 'combat', rarity: 'common', title: 'Set an Ambush', icon: '🗡️', text: 'Strike first from the shadows.', stat: 'AGI', dc: 12, effects: { critSuccess: [{ t: 'combat' }, { t: 'xp', stat: 'AGI', v: 40 }], success: [{ t: 'combat' }], normal: [{ t: 'combat' }], fail: [{ t: 'injury' }, { t: 'combat' }] } },
  { id: 'elite', symbol: 'combat', rarity: 'rare', title: 'Elite Bounty', icon: '💰', text: 'A dangerous foe with a fat reward.', stat: 'STR', dc: 14, effects: { critSuccess: [{ t: 'combat', elite: true }, { t: 'item', rarity: 'unique' }], success: [{ t: 'combat', elite: true }, { t: 'coins', v: 30 }], normal: [{ t: 'combat', elite: true }], fail: [{ t: 'hp', v: -15 }, { t: 'combat', elite: true }] } },
  { id: 'arena', symbol: 'combat', rarity: 'epic', title: 'Underground Psychic Arena', icon: '🏟️', text: 'Win and your power awakens.', stat: 'INT', dc: 14, effects: { critSuccess: [{ t: 'combat', elite: true }, { t: 'statUp', stat: 'random' }, { t: 'statUp', stat: 'random' }], success: [{ t: 'combat', elite: true }, { t: 'statUp', stat: 'random' }], normal: [{ t: 'combat', elite: true }], fail: [{ t: 'injury' }, { t: 'combat', elite: true }] } },
  // 🔍 Scout / Loot
  { id: 'sweep', symbol: 'scout', rarity: 'common', title: 'Room Sweep', icon: '🔦', text: 'Methodically search every corner.', stat: 'INT', dc: 12, effects: { critSuccess: [{ t: 'reveal' }, { t: 'coins', v: 15 }], success: [{ t: 'reveal' }], normal: [{ t: 'reveal' }], fail: [{ t: 'hp', v: -6 }] } },
  { id: 'vents', symbol: 'scout', rarity: 'common', title: 'Crawl the Vents', icon: '🕳️', text: 'Better view from above.', stat: 'AGI', dc: 13, effects: { critSuccess: [{ t: 'reveal' }, { t: 'spawn', container: 'rareSafe' }], success: [{ t: 'reveal' }], normal: [{ t: 'reveal' }, { t: 'hp', v: -5 }], fail: [{ t: 'hp', v: -10 }] } },
  { id: 'corpse', symbol: 'scout', rarity: 'common', title: 'Search the Fallen', icon: '💀', text: 'Someone got here first. Their gear stayed.', stat: 'LUK', dc: 12, effects: { critSuccess: [{ t: 'spawn', container: 'uniqueCabinet' }], success: [{ t: 'spawn', container: 'bag' }, { t: 'reveal' }], normal: [{ t: 'spawn', container: 'clothes' }], fail: [{ t: 'curse', stat: 'LUK' }] } },
  { id: 'glowstone', symbol: 'scout', rarity: 'rare', title: 'Glowing Stone on the Roadside', icon: '💠', text: 'It pulses with psychic light.', stat: 'LUK', dc: 13, effects: { critSuccess: [{ t: 'item', rarity: 'legendary', category: 'relic' }], success: [{ t: 'item', rarity: 'epic', category: 'relic' }], normal: [{ t: 'xp', stat: 'INT', v: 40 }], fail: [{ t: 'curse', stat: 'random' }] } },
  { id: 'cctv', symbol: 'scout', rarity: 'rare', title: 'Hack the CCTV', icon: '📹', text: 'Tap the security feed.', stat: 'INT', dc: 14, effects: { critSuccess: [{ t: 'reveal' }, { t: 'reveal' }, { t: 'advance' }], success: [{ t: 'reveal' }, { t: 'reveal' }], normal: [{ t: 'reveal' }], fail: [{ t: 'combat' }] } },
  { id: 'records', symbol: 'scout', rarity: 'common', title: 'Patient Records', icon: '📋', text: 'Notes mention an experimental purge.', stat: 'INT', dc: 11, dungeons: ['hospital'], effects: { critSuccess: [{ t: 'blessing' }, { t: 'reveal' }], success: [{ t: 'reveal' }, { t: 'spawn', container: 'rareSafe' }], normal: [{ t: 'reveal' }], fail: [{ t: 'hp', v: -6 }] } },
  // 🏋️ Train / Growth
  { id: 'workout', symbol: 'train', rarity: 'common', title: 'Go Work Out', icon: '💪', text: 'One more rep. And one more.', stat: 'STR', dc: 11, effects: { critSuccess: [{ t: 'xp', stat: 'STR', v: 90 }], success: [{ t: 'xp', stat: 'STR', v: 60 }], normal: [{ t: 'xp', stat: 'STR', v: 30 }], fail: [{ t: 'xp', stat: 'STR', v: 10 }] } },
  { id: 'cardio', symbol: 'train', rarity: 'common', title: 'Stairwell Cardio', icon: '🫀', text: 'Run the stairs until your lungs burn.', stat: 'VIT', dc: 11, effects: { critSuccess: [{ t: 'xp', stat: 'VIT', v: 90 }], success: [{ t: 'xp', stat: 'VIT', v: 60 }], normal: [{ t: 'xp', stat: 'VIT', v: 30 }], fail: [{ t: 'hp', v: -8 }] } },
  { id: 'study', symbol: 'train', rarity: 'common', title: 'Psychic Meditation', icon: '🧠', text: 'Push your mind past its limits.', stat: 'INT', dc: 12, effects: { critSuccess: [{ t: 'xp', stat: 'INT', v: 90 }], success: [{ t: 'xp', stat: 'INT', v: 60 }], normal: [{ t: 'xp', stat: 'INT', v: 30 }], fail: [{ t: 'mp', v: -10 }] } },
  { id: 'parkour', symbol: 'train', rarity: 'common', title: 'Rooftop Parkour', icon: '🧗', text: 'Leap between buildings.', stat: 'AGI', dc: 12, effects: { critSuccess: [{ t: 'xp', stat: 'AGI', v: 90 }, { t: 'advance' }], success: [{ t: 'xp', stat: 'AGI', v: 60 }], normal: [{ t: 'xp', stat: 'AGI', v: 30 }], fail: [{ t: 'injury' }] } },
  { id: 'sensei', symbol: 'train', rarity: 'rare', title: 'Retired Esper Sensei', icon: '🧓', text: 'An old psychic offers a lesson.', stat: 'INT', dc: 13, effects: { critSuccess: [{ t: 'statUp', stat: 'random' }, { t: 'statUp', stat: 'random' }], success: [{ t: 'statUp', stat: 'random' }], normal: [{ t: 'xp', stat: 'INT', v: 50 }], fail: [{ t: 'hp', v: -10 }] } },
  { id: 'awakening', symbol: 'train', rarity: 'epic', title: 'Esper Awakening Chamber', icon: '⚗️', text: 'Dangerous. Transformative.', stat: 'VIT', dc: 14, effects: { critSuccess: [{ t: 'statUp', stat: 'random' }, { t: 'statUp', stat: 'random' }, { t: 'statUp', stat: 'random' }], success: [{ t: 'statUp', stat: 'random' }, { t: 'statUp', stat: 'random' }], normal: [{ t: 'statUp', stat: 'random' }, { t: 'injury' }], fail: [{ t: 'curse', stat: 'random' }, { t: 'injury' }] } },
  // 🍀 Fortune / Event
  { id: 'merchant', symbol: 'fortune', rarity: 'common', title: 'Dungeon Merchant', icon: '🧑‍💼', text: 'A wandering trader sets up shop.', stat: 'LUK', dc: 9, effects: { critSuccess: [{ t: 'merchant' }, { t: 'coins', v: 20 }], success: [{ t: 'merchant' }], normal: [{ t: 'merchant' }], fail: [{ t: 'merchant' }] } },
  { id: 'fishing', symbol: 'fortune', rarity: 'common', title: 'Fishing Spot', icon: '🎣', text: 'Murky water, but something moves.', stat: 'LUK', dc: 11, effects: { critSuccess: [{ t: 'fish' }, { t: 'fish' }, { t: 'fish' }], success: [{ t: 'fish' }, { t: 'fish' }], normal: [{ t: 'fish' }], fail: [{ t: 'hp', v: -5 }] } },
  { id: 'wallet', symbol: 'fortune', rarity: 'common', title: 'Dropped Wallet', icon: '👛', text: 'Finders keepers?', stat: 'LUK', dc: 10, effects: { critSuccess: [{ t: 'coins', v: 60 }], success: [{ t: 'coins', v: 30 }], normal: [{ t: 'coins', v: 12 }], fail: [{ t: 'combat' }] } },
  { id: 'stranger', symbol: 'fortune', rarity: 'common', title: 'Stranger in Need', icon: '🤝', text: 'A cornered survivor waves at you.', stat: 'LUK', dc: 11, effects: { critSuccess: [{ t: 'recruit', homage: true }], success: [{ t: 'recruit' }], normal: [{ t: 'coins', v: 8 }], fail: [{ t: 'hp', v: -8 }] } },
  { id: 'workshop', symbol: 'fortune', rarity: 'rare', title: 'Abandoned Workshop', icon: '⚒️', text: 'A psychic crafting bench still hums. You learn to SYNTHESIZE.', stat: 'INT', dc: 9, requires: 'synthesisLocked', effects: { critSuccess: [{ t: 'unlockSynthesis' }, { t: 'coins', v: 30 }], success: [{ t: 'unlockSynthesis' }], normal: [{ t: 'unlockSynthesis' }], fail: [{ t: 'unlockSynthesis' }, { t: 'hp', v: -5 }] } },
  { id: 'stray', symbol: 'fortune', rarity: 'rare', title: 'Stray Shiba', icon: '🐕', text: 'A scruffy dog follows you, tail wagging.', stat: 'LUK', dc: 9, requires: 'noPet', effects: { critSuccess: [{ t: 'pet' }, { t: 'item' }], success: [{ t: 'pet' }], normal: [{ t: 'pet' }], fail: [{ t: 'pet' }] } },
  { id: 'legend', symbol: 'fortune', rarity: 'rare', title: 'Echoes of a Past Life', icon: '🕯️', text: 'Someone here remembers a hero who looked like you…', stat: 'LUK', dc: 10, requires: 'legacy', effects: { critSuccess: [{ t: 'legacy' }, { t: 'legacy' }], success: [{ t: 'legacy' }], normal: [{ t: 'legacy' }], fail: [{ t: 'xp', stat: 'LUK', v: 20 }] } },
  { id: 'lottery', symbol: 'fortune', rarity: 'epic', title: 'Psychic Lottery', icon: '🎰', text: 'Bet on your gut.', stat: 'LUK', dc: 14, effects: { critSuccess: [{ t: 'item', rarity: 'mythic' }], success: [{ t: 'item', rarity: 'legendary' }], normal: [{ t: 'coins', v: 20 }], fail: [{ t: 'coins', v: -30 }] } },
  // 💤 Rest / Maintenance
  { id: 'nap', symbol: 'rest', rarity: 'common', title: 'Barricaded Nap', icon: '🛌', text: 'Shove a cabinet against the door and sleep.', stat: 'VIT', dc: 10, effects: { critSuccess: [{ t: 'hp', v: 80 }, { t: 'mp', v: 40 }], success: [{ t: 'hp', v: 50 }, { t: 'mp', v: 20 }], normal: [{ t: 'hp', v: 25 }], fail: [{ t: 'combat' }] } },
  { id: 'cook', symbol: 'rest', rarity: 'common', title: 'Cook a Meal', icon: '🍳', text: 'A gas stove and some ingredients.', stat: 'INT', dc: 10, effects: { critSuccess: [{ t: 'dish' }, { t: 'dish' }], success: [{ t: 'dish' }], normal: [{ t: 'hp', v: 15 }], fail: [{ t: 'hp', v: -5 }] } },
  { id: 'clinic', symbol: 'rest', rarity: 'common', title: 'Field Clinic', icon: '🩺', text: 'Patch up wounds and gear.', stat: 'VIT', dc: 11, effects: { critSuccess: [{ t: 'hp', v: 100 }, { t: 'blessing' }], success: [{ t: 'hp', v: 60 }], normal: [{ t: 'hp', v: 30 }], fail: [{ t: 'hp', v: 5 }] } },
  { id: 'shrine', symbol: 'rest', rarity: 'rare', title: 'Hidden Shrine', icon: '⛩️', text: 'A Blessing lifts cursed burdens (×0.5 only).', stat: 'LUK', dc: 12, effects: { critSuccess: [{ t: 'blessing' }, { t: 'hp', v: 60 }], success: [{ t: 'blessing' }], normal: [{ t: 'hp', v: 30 }], fail: [{ t: 'curse', stat: 'random' }] } },
  { id: 'purify', symbol: 'rest', rarity: 'rare', title: 'Experimental Purification', icon: '🏥', text: 'A dusty machine promises to purge anomalies.', stat: 'VIT', dc: 11, dungeons: ['hospital'], effects: { critSuccess: [{ t: 'blessing' }, { t: 'hp', v: 80 }], success: [{ t: 'blessing' }], normal: [{ t: 'hp', v: 30 }], fail: [{ t: 'injury' }] } },
  // 💀 Misfortune (traps, ambushes, curses)
  { id: 'trap', symbol: 'misfortune', rarity: 'common', title: 'Tripwire', icon: '🪤', text: 'Click.', stat: 'AGI', dc: 12, effects: { critSuccess: [{ t: 'xp', stat: 'AGI', v: 40 }], success: [], normal: [{ t: 'hp', v: -10 }], fail: [{ t: 'hp', v: -20 }, { t: 'injury' }] } },
  { id: 'cursedmirror', symbol: 'misfortune', rarity: 'common', title: 'Cursed Mirror', icon: '🪞', text: 'Your reflection grins without you.', stat: 'INT', dc: 13, effects: { critSuccess: [{ t: 'item', rarity: 'epic' }], success: [], normal: [{ t: 'mp', v: -20 }], fail: [{ t: 'curse', stat: 'random' }] } },
  { id: 'gas', symbol: 'misfortune', rarity: 'common', title: 'Gas Leak', icon: '☁️', text: 'Hold your breath.', stat: 'VIT', dc: 12, effects: { critSuccess: [{ t: 'xp', stat: 'VIT', v: 40 }], success: [{ t: 'hp', v: -5 }], normal: [{ t: 'hp', v: -15 }], fail: [{ t: 'hp', v: -25 }, { t: 'petHurt', v: 4 }] } },
  { id: 'ambushed', symbol: 'misfortune', rarity: 'rare', title: 'Ambushed!', icon: '🫣', text: 'They were waiting for you.', stat: 'AGI', dc: 14, effects: { critSuccess: [{ t: 'combat' }], success: [{ t: 'combat' }], normal: [{ t: 'injury' }, { t: 'combat' }], fail: [{ t: 'injury' }, { t: 'combat', elite: true }] } },
  // ── Non-stat street events (dilute stat training; every symbol gets more variety) ──
  // ⚔️ Combat
  { id: 'mugging', symbol: 'combat', rarity: 'common', title: 'Street Mugging', icon: '🦹', text: 'Someone is being robbed in an alley.', stat: 'STR', dc: 12, effects: { critSuccess: [{ t: 'combat' }, { t: 'coins', v: 30 }], success: [{ t: 'combat' }, { t: 'coins', v: 15 }], normal: [{ t: 'combat' }], fail: [{ t: 'hp', v: -10 }, { t: 'coins', v: -15 }] } },
  { id: 'turfwar', symbol: 'combat', rarity: 'common', title: 'Gang Turf War', icon: '🚬', text: 'Two crews clash. Pick off the stragglers.', stat: 'AGI', dc: 13, effects: { critSuccess: [{ t: 'coins', v: 40 }, { t: 'item' }], success: [{ t: 'coins', v: 20 }], normal: [{ t: 'combat' }], fail: [{ t: 'combat', elite: true }] } },
  { id: 'bountyboard', symbol: 'combat', rarity: 'rare', title: 'Black-Market Bounty Board', icon: '📌', text: 'A wanted poster with your next target.', stat: 'INT', dc: 12, effects: { critSuccess: [{ t: 'combat', elite: true }, { t: 'item' }], success: [{ t: 'combat' }, { t: 'coins', v: 25 }], normal: [{ t: 'combat' }], fail: [{ t: 'injury' }, { t: 'combat' }] } },
  { id: 'rogue-drone', symbol: 'combat', rarity: 'common', title: 'Rogue Delivery Drone', icon: '🛸', text: 'It still has a package clamped underneath.', stat: 'AGI', dc: 11, effects: { critSuccess: [{ t: 'item' }], success: [{ t: 'coins', v: 15 }, { t: 'item', category: 'consumable' }], normal: [{ t: 'combat' }], fail: [{ t: 'hp', v: -8 }] } },
  // 🔍 Scout
  { id: 'rumor', symbol: 'scout', rarity: 'common', title: 'Black-Market Rumor', icon: '🗣️', text: 'A fence whispers where the good stuff is hidden.', stat: 'INT', dc: 12, effects: { critSuccess: [{ t: 'reveal' }, { t: 'spawn', container: 'rareSafe' }], success: [{ t: 'reveal' }, { t: 'coins', v: 10 }], normal: [{ t: 'reveal' }], fail: [{ t: 'coins', v: -10 }] } },
  { id: 'scavengers', symbol: 'scout', rarity: 'common', title: 'Rival Scavengers', icon: '🧤', text: 'Another crew is picking the place clean.', stat: 'AGI', dc: 12, effects: { critSuccess: [{ t: 'reveal' }, { t: 'item' }], success: [{ t: 'reveal' }], normal: [{ t: 'reveal' }, { t: 'combat' }], fail: [{ t: 'combat' }] } },
  { id: 'anomaly', symbol: 'scout', rarity: 'rare', title: 'Strange Anomaly', icon: '🌀', text: 'The air shimmers. Objects float and fall.', stat: 'LUK', dc: 13, effects: { critSuccess: [{ t: 'reveal' }, { t: 'item', category: 'relic' }], success: [{ t: 'reveal' }, { t: 'mp', v: 20 }], normal: [{ t: 'reveal' }, { t: 'mp', v: -10 }], fail: [{ t: 'curse', stat: 'random' }] } },
  { id: 'lockbox', symbol: 'scout', rarity: 'common', title: 'Rusted Lockbox', icon: '🔒', text: 'Bolted under a desk, lock half rusted away.', stat: 'AGI', dc: 11, effects: { critSuccess: [{ t: 'spawn', container: 'uniqueCabinet' }], success: [{ t: 'spawn', container: 'bag' }], normal: [{ t: 'reveal' }], fail: [{ t: 'injury' }] } },
  { id: 'blueprints', symbol: 'scout', rarity: 'common', title: 'Building Blueprints', icon: '📐', text: 'Floor plans pinned to a corkboard.', stat: 'INT', dc: 11, effects: { critSuccess: [{ t: 'reveal' }, { t: 'advance' }], success: [{ t: 'reveal' }], normal: [{ t: 'reveal' }], fail: [{ t: 'hp', v: -5 }] } },
  // 🏋️ Train / Growth (non-stat)
  { id: 'mentor', symbol: 'train', rarity: 'common', title: "Street Mentor's Advice", icon: '🧓', text: 'An old survivor shares hard-won tricks.', stat: 'INT', dc: 11, effects: { critSuccess: [{ t: 'item' }, { t: 'mp', v: 30 }], success: [{ t: 'mp', v: 30 }, { t: 'hp', v: 15 }], normal: [{ t: 'hp', v: 10 }], fail: [{ t: 'mp', v: -10 }] } },
  { id: 'dojo', symbol: 'train', rarity: 'common', title: 'Abandoned Dojo', icon: '🥋', text: 'Racks of dusty gear and a first-aid box.', stat: 'STR', dc: 11, effects: { critSuccess: [{ t: 'item', category: 'weapon' }], success: [{ t: 'item', category: 'consumable' }], normal: [{ t: 'coins', v: 10 }], fail: [{ t: 'injury' }] } },
  { id: 'manual', symbol: 'train', rarity: 'rare', title: 'Black-Market Field Manual', icon: '📕', text: 'Smuggled tactics, half the pages missing.', stat: 'INT', dc: 13, effects: { critSuccess: [{ t: 'item', category: 'accessory' }], success: [{ t: 'coins', v: 20 }, { t: 'mp', v: 15 }], normal: [{ t: 'mp', v: 15 }], fail: [{ t: 'coins', v: -20 }] } },
  { id: 'sparring', symbol: 'train', rarity: 'common', title: 'Sparring Partner', icon: '🤼', text: 'A wandering fighter wants a match.', stat: 'AGI', dc: 12, effects: { critSuccess: [{ t: 'recruit' }], success: [{ t: 'hp', v: 20 }, { t: 'coins', v: 10 }], normal: [{ t: 'hp', v: -5 }], fail: [{ t: 'injury' }] } },
  // 🍀 Fortune
  { id: 'vending', symbol: 'fortune', rarity: 'common', title: 'Broken Vending Machine', icon: '🥤', text: 'One good kick might do it.', stat: 'LUK', dc: 10, effects: { critSuccess: [{ t: 'item', category: 'consumable' }, { t: 'coins', v: 10 }], success: [{ t: 'item', category: 'consumable' }], normal: [{ t: 'coins', v: 5 }], fail: [{ t: 'hp', v: -5 }] } },
  { id: 'busker', symbol: 'fortune', rarity: 'common', title: 'Street Performer', icon: '🎸', text: 'A busker bets you can name the song.', stat: 'LUK', dc: 11, effects: { critSuccess: [{ t: 'coins', v: 40 }], success: [{ t: 'coins', v: 15 }], normal: [], fail: [{ t: 'coins', v: -10 }] } },
  { id: 'courier', symbol: 'fortune', rarity: 'common', title: 'Lost Courier Package', icon: '📦', text: 'Addressed to someone who will never collect it.', stat: 'LUK', dc: 12, effects: { critSuccess: [{ t: 'item' }], success: [{ t: 'coins', v: 25 }], normal: [{ t: 'coins', v: 8 }], fail: [{ t: 'combat' }] } },
  { id: 'pawnshop', symbol: 'fortune', rarity: 'rare', title: 'Pawnshop Owner', icon: '💍', text: 'Still open. Still buying. Still selling.', stat: 'INT', dc: 10, effects: { critSuccess: [{ t: 'merchant' }, { t: 'coins', v: 20 }], success: [{ t: 'merchant' }], normal: [{ t: 'coins', v: 10 }], fail: [{ t: 'coins', v: -15 }] } },
  { id: 'rations', symbol: 'fortune', rarity: 'common', title: 'Share Your Rations?', icon: '🥫', text: 'A starving family watches you eat.', stat: 'VIT', dc: 11, effects: { critSuccess: [{ t: 'recruit' }], success: [{ t: 'hp', v: 20 }, { t: 'coins', v: 20 }], normal: [{ t: 'hp', v: -10 }, { t: 'coins', v: 10 }], fail: [{ t: 'hp', v: -15 }] } },
  // 💤 Rest
  { id: 'safehouse', symbol: 'rest', rarity: 'common', title: 'Hidden Safehouse', icon: '🏚️', text: 'A locked room nobody has found yet.', stat: 'VIT', dc: 10, effects: { critSuccess: [{ t: 'hp', v: 80 }, { t: 'mp', v: 40 }], success: [{ t: 'hp', v: 50 }], normal: [{ t: 'hp', v: 25 }], fail: [{ t: 'combat' }] } },
  { id: 'rooftop', symbol: 'rest', rarity: 'common', title: 'Rooftop Garden', icon: '🌿', text: 'Someone kept tomatoes alive up here.', stat: 'INT', dc: 10, effects: { critSuccess: [{ t: 'dish' }, { t: 'hp', v: 40 }], success: [{ t: 'hp', v: 35 }, { t: 'mp', v: 20 }], normal: [{ t: 'hp', v: 20 }], fail: [{ t: 'hp', v: -5 }] } },
  { id: 'pirateradio', symbol: 'rest', rarity: 'rare', title: 'Pirate Radio Broadcast', icon: '📻', text: 'A voice reads the names of the missing. Yours is not one of them.', stat: 'INT', dc: 11, effects: { critSuccess: [{ t: 'coins', v: 20 }, { t: 'mp', v: 40 }], success: [{ t: 'mp', v: 30 }], normal: [{ t: 'mp', v: 10 }], fail: [{ t: 'mp', v: -10 }] } },
  { id: 'conbini', symbol: 'rest', rarity: 'common', title: '24h Convenience Store', icon: '🏪', text: 'The lights still hum. The register is open.', stat: 'LUK', dc: 10, effects: { critSuccess: [{ t: 'item', category: 'consumable' }, { t: 'hp', v: 30 }], success: [{ t: 'hp', v: 30 }], normal: [{ t: 'coins', v: -5 }, { t: 'hp', v: 20 }], fail: [{ t: 'coins', v: -15 }] } },
  // 💀 Misfortune
  { id: 'pickpocket', symbol: 'misfortune', rarity: 'common', title: 'Pickpocket', icon: '🫳', text: 'A hand slips into your pocket.', stat: 'AGI', dc: 12, effects: { critSuccess: [{ t: 'coins', v: 20 }], success: [], normal: [{ t: 'coins', v: -15 }], fail: [{ t: 'coins', v: -30 }] } },
  { id: 'collapse', symbol: 'misfortune', rarity: 'common', title: 'Ceiling Collapse', icon: '🧱', text: 'Plaster rains down. Then concrete.', stat: 'AGI', dc: 13, effects: { critSuccess: [], success: [{ t: 'hp', v: -5 }], normal: [{ t: 'hp', v: -15 }], fail: [{ t: 'injury' }, { t: 'hp', v: -10 }] } },
  { id: 'psyecho', symbol: 'misfortune', rarity: 'rare', title: 'Psychic Echo', icon: '👁️', text: "Someone else's memories flood your head.", stat: 'INT', dc: 13, effects: { critSuccess: [{ t: 'mp', v: 30 }], success: [], normal: [{ t: 'mp', v: -20 }], fail: [{ t: 'curse', stat: 'random' }] } },
  { id: 'sinkhole', symbol: 'misfortune', rarity: 'common', title: 'Sinkhole Ambush', icon: '🕳️', text: 'The floor gives way into a nest.', stat: 'VIT', dc: 12, effects: { critSuccess: [{ t: 'coins', v: 15 }], success: [{ t: 'combat' }], normal: [{ t: 'hp', v: -10 }, { t: 'combat' }], fail: [{ t: 'combat', elite: true }] } },
]

export const ENDING_META = {
  bad: { title: 'Bad Ending', sub: 'Fallen in Battle', color: 'text-red-400' },
  normal: { title: 'Normal Ending', sub: 'The Dictator Falls', color: 'text-amber-300' },
  villain: { title: "Villain's Side", sub: 'The Truth Behind the Illusion', color: 'text-fuchsia-400' },
  fallen: { title: 'Fallen Hero', sub: 'The New Dark Ruler', color: 'text-violet-300' },
  meta: { title: 'Hidden Ending', sub: '"Let Me Go"', color: 'text-cyan-300' },
} as const

/** Compendium sets: completing one grants a permanent title + stat bonus on every future life. */
export const COMPENDIUM_SETS = [
  { id: 'hunter', title: 'Monster Hunter', tab: 'Monsters', stat: 'STR' as const, desc: 'Defeat every Modern-era monster type.' },
  { id: 'curator', title: 'Relic Curator', tab: 'Relics', stat: 'INT' as const, desc: 'Find every Modern-era relic.' },
  { id: 'gourmet', title: 'Gourmet', tab: 'Dishes', stat: 'VIT' as const, desc: 'Cook every Modern-era dish.' },
  { id: 'angler', title: 'Master Angler', tab: 'Fish', stat: 'LUK' as const, desc: 'Catch every Modern-era fish.' },
]
