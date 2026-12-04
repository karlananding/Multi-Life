import type {
  CompanionDef, ContainerDef, ContainerKind, DungeonDef, EncounterCard, EnemyDef, ItemDef, OverlayKey,
  Palette, SpriteBase,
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
}

export const OVERLAY_DEFAULT: Record<OverlayKey, string> = {
  bat: '#a16207', blade: '#e5e7eb', gun: '#374151', vest: '#4b5563', coat: '#1e293b', glasses: '#0f172a', crown: '#facc15',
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

// ─── Containers ────────────────────────────────────────────────────────────────

export const CONTAINERS: Record<ContainerKind, ContainerDef> = {
  clothes: { kind: 'clothes', label: 'Floor Clothes', cols: 1, rows: 1, icon: '👕' },
  pouch: { kind: 'pouch', label: 'Pouch', cols: 1, rows: 1, icon: '👝' },
  backpack: { kind: 'backpack', label: 'Backpack', cols: 1, rows: 2, icon: '🎒' },
  drawer: { kind: 'drawer', label: 'Desk Drawer', cols: 2, rows: 1, icon: '🗄️' },
  firstaid: { kind: 'firstaid', label: 'First-Aid Kit', cols: 2, rows: 2, icon: '🧰' },
  cabinet: { kind: 'cabinet', label: 'Steel Cabinet', cols: 2, rows: 4, icon: '🗃️' },
  vault: { kind: 'vault', label: 'Secret Vault', cols: 3, rows: 3, icon: '🔐' },
  corpseHuman: { kind: 'corpseHuman', label: 'Corpse (head to toe)', cols: 1, rows: 4, icon: '🧍' },
  corpseMonster: { kind: 'corpseMonster', label: 'Monster Remains', cols: 2, rows: 2, icon: '🦴' },
}

// ─── Items (32 across 5 rarities) ──────────────────────────────────────────────

export const ITEMS: ItemDef[] = [
  // Common
  { id: 'bat', name: 'Baseball Bat', category: 'weapon', rarity: 'common', icon: '🏏', desc: 'Dented aluminium. Reliable.', atk: 4, overlay: 'bat', color: '#a16207' },
  { id: 'pipe', name: 'Rusty Pipe', category: 'weapon', rarity: 'common', icon: '🔧', desc: 'Tetanus included free of charge.', atk: 5, overlay: 'bat', color: '#78716c' },
  { id: 'hoodie', name: 'Hoodie', category: 'armor', rarity: 'common', icon: '🧥', desc: 'Comfort is a kind of armour.', def: 2, overlay: 'coat', color: '#6b7280' },
  { id: 'padded', name: 'Padded Jacket', category: 'armor', rarity: 'common', icon: '🧥', desc: 'Puffy enough to stop a punch.', def: 3, overlay: 'vest', color: '#0ea5e9' },
  { id: 'watch', name: 'Cheap Watch', category: 'accessory', rarity: 'common', icon: '⌚', desc: 'Always 3 minutes fast.', bonus: { AGI: 1 } },
  { id: 'backpack', name: 'Backpack', category: 'bag', rarity: 'common', icon: '🎒', desc: 'School bag. 8 slots.', bagSlots: 8 },
  { id: 'energy', name: 'Energy Drink', category: 'consumable', rarity: 'common', icon: '🥤', desc: 'Restores 15 HP. Heart races.', heal: 15 },
  { id: 'bandage', name: 'Bandage', category: 'consumable', rarity: 'common', icon: '🩹', desc: 'Restores 25 HP.', heal: 25 },
  // Rare
  { id: 'katana', name: 'Replica Katana', category: 'weapon', rarity: 'rare', icon: '🗡️', desc: 'Bought online. Surprisingly sharp.', atk: 9, overlay: 'blade', color: '#e5e7eb' },
  { id: 'taser', name: 'Police Taser', category: 'weapon', rarity: 'rare', icon: '🔫', desc: 'Lightning element.', atk: 7, element: 'lightning', overlay: 'gun', color: '#facc15' },
  { id: 'hose', name: 'Pressure Hose', category: 'weapon', rarity: 'rare', icon: '🚿', desc: 'Water element.', atk: 7, element: 'water', overlay: 'gun', color: '#38bdf8' },
  { id: 'riot', name: 'Riot Vest', category: 'armor', rarity: 'rare', icon: '🦺', desc: 'Property of the precinct.', def: 6, overlay: 'vest', color: '#1e3a8a' },
  { id: 'ring', name: 'Lucky Ring', category: 'accessory', rarity: 'rare', icon: '💍', desc: 'Found in a fountain.', bonus: { LUK: 2 } },
  { id: 'tacvest', name: 'Tactical Vest', category: 'bag', rarity: 'rare', icon: '🦺', desc: 'MOLLE webbing. 12 slots.', bagSlots: 12 },
  { id: 'medkit', name: 'Medkit', category: 'consumable', rarity: 'rare', icon: '💊', desc: 'Restores 50 HP.', heal: 50 },
  { id: 'gem', name: 'Mysterious Gem', category: 'misc', rarity: 'rare', icon: '💎', desc: 'It hums when held near other things.', isJoker: true },
  // Unique
  { id: 'flamer', name: 'Improvised Flamethrower', category: 'weapon', rarity: 'unique', icon: '🔥', desc: 'Fire element.', atk: 14, element: 'fire', overlay: 'gun', color: '#f97316' },
  { id: 'blower', name: 'Industrial Leaf Blower', category: 'weapon', rarity: 'unique', icon: '🌪️', desc: 'Wind element.', atk: 12, element: 'wind', overlay: 'gun', color: '#22c55e' },
  { id: 'kevlar', name: 'Kevlar Suit', category: 'armor', rarity: 'unique', icon: '🥋', desc: 'Stops most bullets.', def: 10, bonus: { VIT: 1 }, overlay: 'vest', color: '#14532d' },
  { id: 'glasses', name: 'Smart Glasses', category: 'accessory', rarity: 'unique', icon: '🕶️', desc: 'HUD overlay: INT up.', bonus: { INT: 3 }, overlay: 'glasses' },
  { id: 'rucksack', name: "Hiker's Rucksack", category: 'bag', rarity: 'unique', icon: '🎒', desc: '16 slots.', bagSlots: 16 },
  { id: 'stim', name: 'Combat Stim', category: 'consumable', rarity: 'unique', icon: '💉', desc: 'Restores 80 HP and 20 MP.', heal: 80 },
  { id: 'lottery', name: 'Winning Lottery Ticket', category: 'misc', rarity: 'unique', icon: '🎟️', desc: 'Nobody ever cashed it in.', isJoker: true },
  // Legendary
  { id: 'railgun', name: 'Prototype Railgun', category: 'weapon', rarity: 'legendary', icon: '⚡', desc: 'Lightning element.', atk: 24, element: 'lightning', overlay: 'gun', color: '#a78bfa' },
  { id: 'exo', name: 'Exo-Frame', category: 'armor', rarity: 'legendary', icon: '🤖', desc: 'Servo-assisted plating.', def: 18, bonus: { STR: 2 }, overlay: 'coat', color: '#94a3b8' },
  { id: 'key', name: 'Key of Liberation', category: 'accessory', rarity: 'legendary', icon: '🗝️', desc: 'A key to no door in this world.', bonus: { LUK: 3 }, relic: 'liberation', diceAura: 'gold' },
  { id: 'hydro', name: 'Hydro Core', category: 'accessory', rarity: 'legendary', icon: '🌊', desc: 'Water element. INT up.', bonus: { INT: 4 }, element: 'water' },
  { id: 'subspace', name: 'Subspace Pouch', category: 'bag', rarity: 'legendary', icon: '🌀', desc: 'Bigger inside. 20 slots.', bagSlots: 20 },
  { id: 'panacea', name: 'Panacea', category: 'consumable', rarity: 'legendary', icon: '🧪', desc: 'Full heal. Cleanses curses.', heal: 9999, cleanse: true },
  // Mythic
  { id: 'slayer', name: 'Dictator-Slayer', category: 'weapon', rarity: 'mythic', icon: '⚔️', desc: 'Fire element. Forged for one purpose.', atk: 40, element: 'fire', overlay: 'blade', color: '#f43f5e' },
  { id: 'aegis', name: 'Aegis Nanoweave', category: 'armor', rarity: 'mythic', icon: '🛡️', desc: 'All stats up.', def: 30, bonus: { STR: 1, VIT: 2, INT: 1, AGI: 1, LUK: 1 }, overlay: 'coat', color: '#fde047' },
  { id: 'loaded', name: 'Loaded Die of Fate', category: 'accessory', rarity: 'mythic', icon: '🎲', desc: 'Fate bends.', bonus: { LUK: 6 }, diceAura: 'mythic' },
  { id: 'pocketdim', name: 'Pocket Dimension', category: 'bag', rarity: 'mythic', icon: '🌌', desc: '24 slots.', bagSlots: 24 },
  { id: 'phoenix', name: 'Phoenix Serum', category: 'consumable', rarity: 'mythic', icon: '🐦‍🔥', desc: 'Full heal, cleanse, rebirth.', heal: 9999, cleanse: true },
]

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]))

// ─── Enemies ───────────────────────────────────────────────────────────────────

const H = (b: string, s: string, h = '#1f2937', p = '#1f2937'): Palette => ({ h, s, e: '#ef4444', b, p, f: '#111827' })

export const ENEMIES: EnemyDef[] = [
  { id: 'zombie', name: 'Feral Patient', hp: 28, atk: 7, def: 1, sprite: { sheet: 'Zombie', base: 'humanoid', palette: H('#e2e8f0', '#84cc16', '#365314', '#94a3b8') } },
  { id: 'orderly', name: 'Rogue Orderly', hp: 34, atk: 8, def: 2, element: 'water', sprite: { sheet: 'Doctor_2', base: 'humanoid', palette: H('#5eead4', skin, '#111827', '#5eead4') } },
  { id: 'cop', name: 'Corrupt Cop', hp: 40, atk: 9, def: 3, element: 'lightning', sprite: { sheet: 'Bouncer', base: 'humanoid', palette: H('#1e3a8a', skin), overlays: ['gun'] } },
  { id: 'riotdrone', name: 'Riot Drone', hp: 30, atk: 10, def: 4, element: 'lightning', sprite: { base: 'drone', palette: { m: '#94a3b8', d: '#334155', e: '#f87171' } } },
  { id: 'mutant', name: 'Lab Mutant', hp: 50, atk: 11, def: 2, element: 'water', sprite: { base: 'blob', palette: { g: '#a855f7', e: '#fef08a', m: '#3b0764' } } },
  { id: 'labdrone', name: 'Containment Drone', hp: 38, atk: 12, def: 5, element: 'fire', sprite: { base: 'drone', palette: { m: '#fbbf24', d: '#7c2d12', e: '#22d3ee' } } },
  { id: 'shark', name: 'Loan Shark', hp: 46, atk: 12, def: 4, element: 'water', sprite: { sheet: 'Conference_man', base: 'humanoid', palette: H('#111827', skin, '#d4d4d8', '#111827'), overlays: ['glasses'] } },
  { id: 'wraith', name: 'Debt Wraith', hp: 42, atk: 14, def: 2, element: 'wind', sprite: { base: 'blob', palette: { g: '#64748b', e: '#22d3ee', m: '#0f172a' } } },
  { id: 'soldier', name: 'Rogue Soldier', hp: 70, atk: 18, def: 8, element: 'fire', sprite: { sheet: 'Prisoner_1', base: 'humanoid', palette: H('#3f6212', skin, '#3f6212', '#365314'), overlays: ['vest', 'gun'] } },
  { id: 'mech', name: 'Sentry Mech', hp: 80, atk: 20, def: 12, element: 'lightning', sprite: { base: 'drone', palette: { m: '#ef4444', d: '#3f3f46', e: '#fde047' } } },
  { id: 'biomutant', name: 'Bio-Hazard Abomination', hp: 90, atk: 19, def: 6, element: 'water', sprite: { base: 'blob', palette: { g: '#65a30d', e: '#f43f5e', m: '#1a2e05' } } },
  { id: 'hazmat', name: 'Hazmat Enforcer', hp: 72, atk: 18, def: 10, element: 'fire', sprite: { sheet: 'Butcher', base: 'humanoid', palette: H('#facc15', '#fde68a', '#facc15', '#ca8a04') } },
  { id: 'grey', name: 'Grey Visitor', hp: 85, atk: 22, def: 8, element: 'lightning', sprite: { sheet: 'Witch', base: 'humanoid', palette: { h: '#9ca3af', s: '#9ca3af', e: '#020617', b: '#475569', p: '#334155', f: '#1e293b' } } },
  { id: 'saucer', name: 'Probe Saucer', hp: 75, atk: 24, def: 10, element: 'wind', sprite: { base: 'drone', palette: { m: '#a3e635', d: '#64748b', e: '#4ade80' } } },
  { id: 'guard', name: 'Fortress Elite', hp: 120, atk: 22, def: 12, element: 'lightning', sprite: { sheet: 'Prisoner_2', base: 'humanoid', palette: H('#7f1d1d', skin, '#111827', '#111827'), overlays: ['vest', 'blade'] } },
  { id: 'dictator', name: 'The World Dictator', hp: 420, atk: 24, def: 12, element: 'fire', boss: true, sprite: { sheet: 'Edward', base: 'humanoid', palette: H('#7f1d1d', '#e7c6a0', '#e5e7eb', '#0f172a'), overlays: ['coat', 'crown'] } },
]
export const ENEMY_MAP: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((e) => [e.id, e]))

// ─── Companions (copyright-safe parody heroes) & pet ───────────────────────────

export const COMPANIONS: CompanionDef[] = [
  { id: 'supo', name: 'Supo-Man', title: 'The Caped Commuter', hp: 60, atk: 9, element: 'wind', trait: 'reckless', sprite: { sheet: 'Bruce', base: 'humanoid', palette: { h: '#111827', s: skin, e: '#111827', b: '#1d4ed8', p: '#dc2626', f: '#dc2626' } } },
  { id: 'meow', name: 'Meow-Man', title: 'Night Prowler', hp: 45, atk: 8, element: 'lightning', trait: 'lucky', sprite: { sheet: 'Roki', base: 'humanoid', palette: { h: '#18181b', s: '#18181b', e: '#facc15', b: '#27272a', p: '#18181b', f: '#18181b' } } },
  { id: 'yi', name: "Admiral Yi's Descendant", title: 'Turtle-Ship Tactician', hp: 55, atk: 8, element: 'water', trait: 'steady', sprite: { sheet: 'Samuel', base: 'humanoid', palette: { h: '#111827', s: skin, e: '#111827', b: '#991b1b', p: '#1e293b', f: '#111827' }, overlays: ['blade'] } },
  { id: 'ajumma', name: 'Iron Ajumma', title: 'Market Street Brawler', hp: 70, atk: 10, element: 'fire', trait: 'reckless', sprite: { sheet: 'Old_woman_Jenny', base: 'humanoid', palette: { h: '#7c2d12', s: '#e8b48a', e: '#111827', b: '#db2777', p: '#7e22ce', f: '#f8fafc' } } },
  { id: 'bulgogi', name: 'Doctor Bulgogi', title: 'Rogue Gastronomist', hp: 40, atk: 7, element: 'fire', trait: 'lucky', sprite: { sheet: 'Chef_Rob', base: 'humanoid', palette: { h: '#e5e7eb', s: skin, e: '#111827', b: '#f8fafc', p: '#334155', f: '#111827' }, overlays: ['glasses'] } },
]

export const PET_SPRITE = { base: 'dog' as const, palette: { o: '#f59e0b', e: '#111827', n: '#111827', w: '#fef3c7' } }
export const PET_NAME = 'Bori the Shiba'

// ─── Dungeons ──────────────────────────────────────────────────────────────────

export const DUNGEONS: DungeonDef[] = [
  {
    id: 'bedroom', name: "Protagonist's Bedroom", icon: '🛏️', level: 0, highRisk: false, tutorial: true,
    backdrop: 'from-indigo-950 via-slate-900 to-amber-950', scene: 'Generic_Home_1', decor: '🪟 🖥️ 🛏️ 📚', blurb: 'Where it all begins. Again.',
    enemies: [], guardian: 'zombie',
    objects: [
      { id: 'desk', label: 'Desk', icon: '🗄️', container: 'drawer', x: 18, y: 58, fixed: ['bat', 'energy'] },
      { id: 'closet', label: 'Closet', icon: '🚪', container: 'backpack', x: 78, y: 50, fixed: ['backpack', 'hoodie'] },
      { id: 'floor', label: 'Floor Clothes', icon: '👕', container: 'clothes', x: 48, y: 82, fixed: ['bandage'] },
    ],
  },
  {
    id: 'hospital', name: 'General Hospital', icon: '🏥', level: 1, highRisk: false,
    backdrop: 'from-teal-950 via-slate-900 to-emerald-950', scene: 'Museum_room_4', decor: '🚑 💉 🛏️ 🩺', blurb: 'Patients who never left.',
    enemies: ['zombie', 'orderly'], guardian: 'orderly',
    objects: [
      { id: 'kit', label: 'First-Aid Kit', icon: '🧰', container: 'firstaid', x: 16, y: 55 },
      { id: 'gurney', label: 'Gurney Clothes', icon: '👕', container: 'clothes', x: 45, y: 80 },
      { id: 'nurse', label: "Nurse's Desk", icon: '🗄️', container: 'drawer', x: 80, y: 60 },
      { id: 'secret', label: 'Morgue Vault', icon: '🔐', container: 'vault', x: 62, y: 30, secret: true },
    ],
  },
  {
    id: 'police', name: 'Police Precinct', icon: '🚓', level: 2, highRisk: false,
    backdrop: 'from-blue-950 via-slate-900 to-slate-950', scene: 'Shooting_Range_Design', decor: '🚨 📁 🔦 🚔', blurb: 'Who polices the police?',
    enemies: ['cop', 'riotdrone'], guardian: 'cop',
    objects: [
      { id: 'evidence', label: 'Evidence Cabinet', icon: '🗃️', container: 'cabinet', x: 14, y: 50 },
      { id: 'locker', label: 'Locker', icon: '🎒', container: 'backpack', x: 50, y: 68 },
      { id: 'desk', label: 'Sergeant Desk', icon: '🗄️', container: 'drawer', x: 82, y: 58 },
      { id: 'secret', label: 'Seized Assets Vault', icon: '🔐', container: 'vault', x: 64, y: 28, secret: true },
    ],
  },
  {
    id: 'lab', name: 'Underground Lab', icon: '🧪', level: 3, highRisk: false,
    backdrop: 'from-violet-950 via-slate-950 to-fuchsia-950', scene: 'Tv_Studio_Design', decor: '🧫 🧬 ⚗️ 🔬', blurb: 'Experiments gone loose.',
    enemies: ['mutant', 'labdrone'], guardian: 'mutant',
    objects: [
      { id: 'specimen', label: 'Specimen Cabinet', icon: '🗃️', container: 'cabinet', x: 18, y: 50 },
      { id: 'kit', label: 'Emergency Kit', icon: '🧰', container: 'firstaid', x: 78, y: 62 },
      { id: 'coat', label: 'Lab Coat Pouch', icon: '👝', container: 'pouch', x: 48, y: 80 },
      { id: 'secret', label: 'Cryo Vault', icon: '🔐', container: 'vault', x: 58, y: 28, secret: true },
    ],
  },
  {
    id: 'ruins', name: 'Financial Ruins', icon: '🏦', level: 3, highRisk: false,
    backdrop: 'from-amber-950 via-stone-900 to-slate-950', scene: 'Condominium_Design', decor: '📉 💸 🏚️ 💼', blurb: 'The market crashed. Literally.',
    enemies: ['shark', 'wraith'], guardian: 'shark',
    objects: [
      { id: 'vault', label: 'Bank Vault', icon: '🔐', container: 'vault', x: 16, y: 48 },
      { id: 'desk', label: 'Teller Drawer', icon: '🗄️', container: 'drawer', x: 80, y: 60 },
      { id: 'brief', label: 'Briefcase', icon: '💼', container: 'backpack', x: 48, y: 78 },
      { id: 'secret', label: 'Offshore Vault', icon: '🔐', container: 'vault', x: 62, y: 28, secret: true },
    ],
  },
  {
    id: 'military', name: 'Military Base', icon: '🪖', level: 5, highRisk: true,
    backdrop: 'from-lime-950 via-stone-900 to-zinc-950', scene: 'Gym', decor: '🚁 💣 📡 🛡️', blurb: 'HIGH RISK — Mythic drops possible.',
    enemies: ['soldier', 'mech'], guardian: 'mech',
    objects: [
      { id: 'armory', label: 'Armory Cabinet', icon: '🗃️', container: 'cabinet', x: 15, y: 50 },
      { id: 'ammo', label: 'Ammo Pouch', icon: '👝', container: 'pouch', x: 45, y: 80 },
      { id: 'vault', label: 'Command Vault', icon: '🔐', container: 'vault', x: 80, y: 52 },
      { id: 'secret', label: 'Black-Ops Vault', icon: '🔐', container: 'vault', x: 55, y: 26, secret: true },
    ],
  },
  {
    id: 'biolab', name: 'Bio Lab', icon: '☣️', level: 5, highRisk: true,
    backdrop: 'from-green-950 via-zinc-950 to-lime-950', scene: 'Ice_Cream_Shop_Design', decor: '☣️ 🧪 🦠 🧯', blurb: 'HIGH RISK — Mythic drops possible.',
    enemies: ['biomutant', 'hazmat'], guardian: 'biomutant',
    objects: [
      { id: 'kit', label: 'Decon Kit', icon: '🧰', container: 'firstaid', x: 18, y: 58 },
      { id: 'cabinet', label: 'Sample Cabinet', icon: '🗃️', container: 'cabinet', x: 50, y: 62 },
      { id: 'vault', label: 'Pathogen Vault', icon: '🔐', container: 'vault', x: 82, y: 48 },
      { id: 'secret', label: 'Patient Zero Vault', icon: '🔐', container: 'vault', x: 38, y: 26, secret: true },
    ],
  },
  {
    id: 'area51', name: 'Area 51', icon: '👽', level: 6, highRisk: true,
    backdrop: 'from-slate-950 via-emerald-950 to-black', scene: 'Museum_room_1', decor: '🛸 👽 📡 🌵', blurb: 'HIGH RISK — Mythic drops possible.',
    enemies: ['grey', 'saucer'], guardian: 'saucer',
    objects: [
      { id: 'hangar', label: 'Hangar Cabinet', icon: '🗃️', container: 'cabinet', x: 14, y: 52 },
      { id: 'crate', label: 'Alien Crate', icon: '🎒', container: 'backpack', x: 50, y: 74 },
      { id: 'vault', label: 'Xeno Vault', icon: '🔐', container: 'vault', x: 82, y: 50 },
      { id: 'secret', label: 'Roswell Vault', icon: '🔐', container: 'vault', x: 58, y: 24, secret: true },
    ],
  },
  {
    id: 'fortress', name: "World Dictator's Secret Fortress", icon: '🏯', level: 7, highRisk: true, boss: true,
    backdrop: 'from-red-950 via-black to-rose-950', scene: 'Museum_entrance', decor: '🏯 🚩 🔥 👁️', blurb: 'The final stronghold.',
    enemies: ['guard'], guardian: 'dictator',
    objects: [],
  },
]
export const DUNGEON_MAP: Record<string, DungeonDef> = Object.fromEntries(DUNGEONS.map((d) => [d.id, d]))

// ─── 3-choice encounter cards (25) ─────────────────────────────────────────────

export const CARDS: EncounterCard[] = [
  // Scout / Search
  { id: 'sweep', symbol: 'scout', title: 'Room Sweep', icon: '🔦', text: 'Methodically search every corner.', stat: 'INT', dc: 12,
    effects: { critSuccess: [{ t: 'reveal' }, { t: 'shards', v: 3 }], success: [{ t: 'reveal' }], normal: [{ t: 'reveal' }, { t: 'hp', v: -4 }], fail: [{ t: 'hp', v: -6 }], critFail: [{ t: 'combat' }] } },
  { id: 'vents', symbol: 'scout', title: 'Crawl the Vents', icon: '🕳️', text: 'Squeeze through the ductwork for a better view.', stat: 'AGI', dc: 13,
    effects: { critSuccess: [{ t: 'reveal' }, { t: 'loot', container: 'pouch' }], success: [{ t: 'reveal' }], normal: [{ t: 'loot', container: 'pouch' }], fail: [{ t: 'hp', v: -8 }], critFail: [{ t: 'hp', v: -12 }, { t: 'petHurt', v: 4 }] } },
  { id: 'corpse', symbol: 'scout', title: 'Search the Fallen', icon: '💀', text: 'Someone got here before you. Their gear stayed.', stat: 'LUK', dc: 12,
    effects: { critSuccess: [{ t: 'loot', container: 'firstaid' }], success: [{ t: 'loot', container: 'backpack' }], normal: [{ t: 'loot', container: 'clothes' }], fail: [{ t: 'curse', stat: 'LUK' }], critFail: [{ t: 'combat' }] } },
  { id: 'cctv', symbol: 'scout', title: 'Hack the CCTV', icon: '📹', text: 'Tap the security feed.', stat: 'INT', dc: 14,
    effects: { critSuccess: [{ t: 'reveal' }, { t: 'advance' }], success: [{ t: 'reveal' }], normal: [{ t: 'xp', stat: 'INT', v: 20 }], fail: [{ t: 'combat' }], critFail: [{ t: 'combat', elite: true }] } },
  { id: 'chart', symbol: 'scout', title: 'Patient Records', icon: '📋', text: 'Old records mention an experimental purge.', stat: 'INT', dc: 11, dungeons: ['hospital'],
    effects: { critSuccess: [{ t: 'cleanse' }, { t: 'reveal' }], success: [{ t: 'reveal' }, { t: 'loot', container: 'firstaid' }], normal: [{ t: 'reveal' }], fail: [{ t: 'hp', v: -5 }], critFail: [{ t: 'combat' }] } },
  // Move
  { id: 'sprint', symbol: 'move', title: 'Sprint Ahead', icon: '🏃', text: 'Cover ground fast and hope nothing notices.', stat: 'AGI', dc: 12,
    effects: { critSuccess: [{ t: 'advance' }, { t: 'xp', stat: 'AGI', v: 25 }], success: [{ t: 'advance' }], normal: [{ t: 'xp', stat: 'AGI', v: 10 }], fail: [{ t: 'hp', v: -8 }], critFail: [{ t: 'combat' }] } },
  { id: 'stranger', symbol: 'move', title: 'Stranger in Need', icon: '🙋', text: 'A cornered survivor waves at you.', stat: 'LUK', dc: 11,
    effects: { critSuccess: [{ t: 'recruit' }, { t: 'shards', v: 4 }], success: [{ t: 'recruit' }], normal: [{ t: 'shards', v: 2 }], fail: [{ t: 'hp', v: -6 }], critFail: [{ t: 'combat' }] } },
  { id: 'stairs', symbol: 'move', title: 'Collapsed Stairwell', icon: '🪜', text: 'Climb the rubble to the next floor.', stat: 'STR', dc: 13,
    effects: { critSuccess: [{ t: 'advance' }, { t: 'loot', container: 'drawer' }], success: [{ t: 'advance' }], normal: [{ t: 'hp', v: -3 }], fail: [{ t: 'hp', v: -10 }], critFail: [{ t: 'hp', v: -14 }, { t: 'petHurt', v: 6 }] } },
  { id: 'detour', symbol: 'move', title: 'Side Corridor', icon: '🚪', text: 'An unmarked door. Probably fine.', stat: 'LUK', dc: 12,
    effects: { critSuccess: [{ t: 'loot', container: 'cabinet' }], success: [{ t: 'loot', container: 'drawer' }], normal: [{ t: 'loot', container: 'clothes' }], fail: [{ t: 'combat' }], critFail: [{ t: 'combat', elite: true }] } },
  { id: 'parkour', symbol: 'move', title: 'Rooftop Parkour', icon: '🧗', text: 'Leap between buildings.', stat: 'AGI', dc: 14,
    effects: { critSuccess: [{ t: 'advance' }, { t: 'xp', stat: 'AGI', v: 40 }], success: [{ t: 'xp', stat: 'AGI', v: 30 }], normal: [{ t: 'xp', stat: 'AGI', v: 10 }], fail: [{ t: 'hp', v: -12 }], critFail: [{ t: 'hp', v: -20 }] } },
  // Rest
  { id: 'nap', symbol: 'rest', title: 'Barricaded Nap', icon: '🛌', text: 'Shove a cabinet against the door and sleep.', stat: 'VIT', dc: 10,
    effects: { critSuccess: [{ t: 'hp', v: 40 }, { t: 'mp', v: 20 }], success: [{ t: 'hp', v: 25 }, { t: 'mp', v: 10 }], normal: [{ t: 'hp', v: 12 }], fail: [{ t: 'hp', v: 4 }], critFail: [{ t: 'combat' }] } },
  { id: 'meal', symbol: 'rest', title: 'Convenience Store Meal', icon: '🍜', text: 'Instant ramen never tasted so good.', stat: 'LUK', dc: 10,
    effects: { critSuccess: [{ t: 'hp', v: 35 }, { t: 'xp', stat: 'VIT', v: 25 }], success: [{ t: 'hp', v: 22 }], normal: [{ t: 'hp', v: 10 }], fail: [{ t: 'hp', v: -4 }], critFail: [{ t: 'curse', stat: 'VIT' }] } },
  { id: 'meditate', symbol: 'rest', title: 'Meditate', icon: '🧘', text: 'Center yourself among the chaos.', stat: 'INT', dc: 12,
    effects: { critSuccess: [{ t: 'cleanse' }, { t: 'mp', v: 30 }], success: [{ t: 'mp', v: 20 }, { t: 'hp', v: 10 }], normal: [{ t: 'mp', v: 10 }], fail: [], critFail: [{ t: 'hp', v: -6 }] } },
  { id: 'purify', symbol: 'rest', title: 'Experimental Purification', icon: '🏥', text: 'A dusty machine promises to purge "anomalies".', stat: 'VIT', dc: 11, dungeons: ['hospital'],
    effects: { critSuccess: [{ t: 'cleanse' }, { t: 'hp', v: 40 }], success: [{ t: 'cleanse' }], normal: [{ t: 'hp', v: 15 }], fail: [{ t: 'hp', v: -10 }], critFail: [{ t: 'curse', stat: 'VIT' }] } },
  { id: 'petplay', symbol: 'rest', title: 'Play with the Pet', icon: '🐕', text: 'A moment of peace with your loyal companion.', stat: 'LUK', dc: 9,
    effects: { critSuccess: [{ t: 'hp', v: 30 }, { t: 'shards', v: 3 }], success: [{ t: 'hp', v: 18 }], normal: [{ t: 'hp', v: 8 }], fail: [], critFail: [{ t: 'petHurt', v: 3 }] } },
  // Train
  { id: 'pushups', symbol: 'train', title: 'Push-up Marathon', icon: '💪', text: 'One more. And one more.', stat: 'STR', dc: 11,
    effects: { critSuccess: [{ t: 'xp', stat: 'STR', v: 60 }], success: [{ t: 'xp', stat: 'STR', v: 40 }], normal: [{ t: 'xp', stat: 'STR', v: 20 }], fail: [{ t: 'xp', stat: 'STR', v: 5 }], critFail: [{ t: 'hp', v: -8 }] } },
  { id: 'cardio', symbol: 'train', title: 'Stairwell Cardio', icon: '🫀', text: 'Run the stairs until your lungs burn.', stat: 'VIT', dc: 11,
    effects: { critSuccess: [{ t: 'xp', stat: 'VIT', v: 60 }], success: [{ t: 'xp', stat: 'VIT', v: 40 }], normal: [{ t: 'xp', stat: 'VIT', v: 20 }], fail: [{ t: 'xp', stat: 'VIT', v: 5 }], critFail: [{ t: 'hp', v: -10 }] } },
  { id: 'study', symbol: 'train', title: 'Study Abandoned Notes', icon: '📚', text: 'Someone left research notes behind.', stat: 'INT', dc: 12,
    effects: { critSuccess: [{ t: 'xp', stat: 'INT', v: 60 }], success: [{ t: 'xp', stat: 'INT', v: 40 }], normal: [{ t: 'xp', stat: 'INT', v: 20 }], fail: [{ t: 'xp', stat: 'INT', v: 5 }], critFail: [{ t: 'curse', stat: 'INT' }] } },
  { id: 'reflex', symbol: 'train', title: 'Dodge Practice', icon: '🤸', text: 'Practice against falling debris.', stat: 'AGI', dc: 12,
    effects: { critSuccess: [{ t: 'xp', stat: 'AGI', v: 60 }], success: [{ t: 'xp', stat: 'AGI', v: 40 }], normal: [{ t: 'xp', stat: 'AGI', v: 20 }], fail: [{ t: 'hp', v: -5 }], critFail: [{ t: 'hp', v: -12 }] } },
  { id: 'gamble', symbol: 'train', title: 'Back-Alley Dice', icon: '🎲', text: 'Fortune favours the bold.', stat: 'LUK', dc: 13,
    effects: { critSuccess: [{ t: 'xp', stat: 'LUK', v: 60 }, { t: 'shards', v: 5 }], success: [{ t: 'xp', stat: 'LUK', v: 40 }], normal: [{ t: 'xp', stat: 'LUK', v: 15 }], fail: [{ t: 'shards', v: -2 }], critFail: [{ t: 'curse', stat: 'LUK' }] } },
  // Combat
  { id: 'ambush', symbol: 'combat', title: 'Set an Ambush', icon: '🗡️', text: 'Strike first from the shadows.', stat: 'AGI', dc: 12,
    effects: { critSuccess: [{ t: 'combat' }, { t: 'xp', stat: 'AGI', v: 20 }], success: [{ t: 'combat' }], normal: [{ t: 'combat' }], fail: [{ t: 'hp', v: -6 }, { t: 'combat' }], critFail: [{ t: 'hp', v: -12 }, { t: 'combat' }] } },
  { id: 'patrol', symbol: 'combat', title: 'Hunt a Patrol', icon: '👊', text: 'Take the fight to them.', stat: 'STR', dc: 12,
    effects: { critSuccess: [{ t: 'combat' }, { t: 'shards', v: 4 }], success: [{ t: 'combat' }], normal: [{ t: 'combat' }], fail: [{ t: 'combat', elite: true }], critFail: [{ t: 'hp', v: -10 }, { t: 'combat', elite: true }] } },
  { id: 'elite', symbol: 'combat', title: 'Elite Bounty', icon: '💰', text: 'A dangerous foe with a fat reward.', stat: 'STR', dc: 14,
    effects: { critSuccess: [{ t: 'combat', elite: true }, { t: 'loot', container: 'firstaid' }], success: [{ t: 'combat', elite: true }, { t: 'shards', v: 6 }], normal: [{ t: 'combat', elite: true }], fail: [{ t: 'combat', elite: true }], critFail: [{ t: 'hp', v: -15 }, { t: 'combat', elite: true }] } },
  { id: 'spar', symbol: 'combat', title: 'Spar with Allies', icon: '🥊', text: 'Practice combos with your party.', stat: 'VIT', dc: 11,
    effects: { critSuccess: [{ t: 'xp', stat: 'STR', v: 30 }, { t: 'xp', stat: 'VIT', v: 30 }], success: [{ t: 'xp', stat: 'STR', v: 20 }], normal: [{ t: 'xp', stat: 'VIT', v: 10 }], fail: [{ t: 'hp', v: -6 }], critFail: [{ t: 'hp', v: -12 }] } },
  { id: 'sabotage', symbol: 'combat', title: 'Sabotage Defenses', icon: '💥', text: 'Rig the turrets to fire on their owners.', stat: 'INT', dc: 13,
    effects: { critSuccess: [{ t: 'shards', v: 6 }, { t: 'reveal' }], success: [{ t: 'combat' }, { t: 'shards', v: 3 }], normal: [{ t: 'combat' }], fail: [{ t: 'hp', v: -10 }], critFail: [{ t: 'combat', elite: true }] } },
]

// ─── Compendium eras ───────────────────────────────────────────────────────────

export const ERAS = [
  { id: 'modern', name: 'Modern World', unlocked: true },
  { id: 'medieval', name: '???', unlocked: false },
  { id: 'martial', name: '???', unlocked: false },
  { id: 'scifi', name: '???', unlocked: false },
]

export const ENDING_META = {
  bad: { title: 'Bad Ending', sub: 'Fallen in Battle', color: 'text-red-400' },
  normal: { title: 'Normal Ending', sub: 'The Dictator Falls', color: 'text-amber-300' },
  corruption: { title: 'Corruption Twist', sub: 'The Next Dictator', color: 'text-fuchsia-400' },
  meta: { title: 'Hidden Ending', sub: '"Let Me Go"', color: 'text-cyan-300' },
} as const
