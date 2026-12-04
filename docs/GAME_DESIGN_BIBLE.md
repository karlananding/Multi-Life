# Multi-Life — Game Design Bible

Deterministic, JSON rule-based TRPG roguelite. All rules live in `src/data/modernData.ts`,
`src/utils/engine.ts` and `src/game/rules.ts` / `src/game/actions.ts`. Zero runtime AI/LLM calls.

## Run structure

1. **Tutorial** — the bedroom (fixed loot).
2. **Hub (Safehouse)** — 5 expeditions, then the Secret Fortress (boss) once they run out.
3. **Expedition** — 7 turns (rooms), then the guardian. Early extraction unlocks after room 4.
   3 dice rerolls per dungeon (only Unique+ potions restore them).

## Hub: dice-rolled 3-card expedition selection

There is no scrolling dungeon list. Expeditions are chosen with the same center-stage 3-card UI as
in-dungeon encounters:

1. **Roll 3D6** in the center stage (3D pixel dice).
2. **3 Dungeon Cards** are dealt side by side (`drawDungeonCards` in `rules.ts`):
   - Standard zones (Hospital, Police, Subway, Lab, Ruins) are weighted toward the zone tier that suits
     your progress: target tier = `1 + 0.6 × expeditionsDone + (sum − 10.5) / 6`, weight `e^−|tier − target|`.
     High rolls lean deeper.
   - **High-Risk zones** (Military Base, Bio Lab, Area 51) only appear from **expedition 3**:
     one card on a roll of **12+**, two on **16+** (the final expedition needs only **9+**).
   - **Any triple** turns one card into a **🌀 Anomaly** (danger +1 → container upgrades and more fights,
     loot luck ×1.25). **6-6-6** may make that Anomaly a High-Risk zone even on expeditions 1–2.
   - Measured over 20,000 draws: High-Risk in the draw 0.4% (exp. 1–2, 6-6-6 only) · 37% (exp. 3–4) · 74% (exp. 5);
     Anomaly ≈2.8%.
3. **Each card shows** name, tier, a risk border glow (Suitable / Risky / Deadly / High Risk / Anomaly),
   **7 Turns**, primary **loot focus** and **stat focus**, and a **hazard warning** (foes + threat multiplier).
   - Loot focus: 30% of drops are re-picked from the focus categories at **exactly the same rarity** (never upgrades).
   - Stat focus: +25% XP for that stat while inside.
4. **Reroll** the 3 cards: spends **1 of the next dungeon's 3 rerolls** (you enter with 3 − spent).
   Going back from the entry screen keeps the same draw (no free rerolls).

## Dice rolls: full-screen overlay

Every roll — exploration (Stage 1 hybrid dice and Stage 2 card checks), combat turns and rerolls, the hub
expedition draw, entry dice, merchant haggle, party roll-offs and the Reincarnation Die — plays in
`RollOverlay` (`src/components/RollOverlay.tsx`):

- A fixed full-viewport layer (`position: fixed; inset: 0; z-index: 50`) fades in over **~150 ms**. The screen
  behind is dimmed and desaturated with `backdrop-filter: grayscale(85%) brightness(0.45)`; the layout underneath
  never moves.
- All dice render at **192 px** (64×64 pixel art ×3) in full colour, dead centre, wrapping onto more rows for
  5+ dice. Bonus dice (relic die, companion die) carry a **BONUS** chip and a label; the spare 4th die (lowest pip,
  deals no card) is dimmed. The outcome callout and the maths sit below.
- **Click anywhere or press Space / Enter** to finish the roll at once (≈150 ms fade back). Otherwise it closes by
  itself ≈1.5–2 s after the tumble settles. Rolls fired by one action queue up (at most 3 waiting).
- Actions emit `{ kind: 'roll', roll: RollShow }` effects; the App queues them in `rollStore`.
- The in-stage Stage 1 panel (swap / nudge / push your luck / Draw Cards) stays, and shrinks to 128 px dice that
  wrap when 4+ dice are on the table, so it never clips either.

## Encounters: dice → cards, strictly 1:1

- **Symbol weights** on every hybrid die (`SYMBOL_WEIGHT`): Combat 1 · Scout 1.2 · **Train 0.5** · Fortune 1.2 ·
  Rest 0.9 · Misfortune 0.8 (≈ 17.9 / 21.4 / 8.9 / 21.4 / 16.1 / 14.3%). Rooms that offer a Train card drop from
  42% to **≈24%**. Synergy odds on 3 dice: pair ≈43.4%, triple ≈3.3%.
- **1:1 dealing** (`dealCards`): the 3 dice that count for Stage 2 (highest pips; with a 4th die the lowest is the
  spare) each deal one card of **exactly** their symbol, in die order — [🔍, 🔍, 🏋️] → [Scout, Scout, Train].
  Duplicate cards are avoided while the symbol's pool allows. Heavy Patrols no longer swaps a card: it turns one
  die into ⚔️ (35% of rolls without one), so the cards still match the dice.
- **Training stat weights** (`TRAIN_STAT_WEIGHT`): STR / VIT / AGI / INT 1.0 · **LUCK 0.35**. Used to pick Train
  cards and for random stat-ups from Train cards and the 🏋️×3 synergy (measured: LUCK cards ≈0.4× a combat stat).
- **Pool**: 54 encounters — Combat 8 · Scout 10 · Train 7 · Fortune 14 · Rest 8 · Misfortune 7. Non-stat street
  events include Street Brawl, Protection Racket, Scavenger Crew, Black-Market Rumor, Abandoned Car, Lost & Found,
  Strange Anomaly, Street Incident, Glitching Vending Machine, The Informant, Graffiti Prophecy, Kid with a Stolen
  Wallet, Black-Market Pop-Up, Rooftop Rest Stop, 24h Convenience Store, Laundromat Hideout, Collapsing Floor,
  Pickpocket and Anomalous Static.

## Loot

### Drop tables (per item, LUCK F)

| Table | Common | Rare | Epic | Unique | Legendary | Mythic |
| --- | --- | --- | --- | --- | --- | --- |
| standard | 53.5 | 23 | 15 | 7 | 1 | 0.5 |
| highRarity (High-Risk zones) | 20 | 30 | 22.5 | 14 | 10 | 3.5 |
| secret (6-6-6 vault) | 0 | 22 | 25 | 25 | 18 | 10 |
| mythic (Mythic Box) | 0 | 0 | 0 | 0 | 0 | 100 |

(`rareSafe` is a legacy entry; no container uses it any more.)

### Containers: slot-count scaling only

Every ordinary container — Common to Legendary, corpses included — rolls **every slot on the dungeon's base table**
(standard, or highRarity in High-Risk zones). There is no per-container rarity boost: bigger containers are worth
more only because they have more slots.

| Container | Grid | Slots |
| --- | --- | --- |
| Pile of Clothes (Common) | 1×1 | 1 |
| Bag / Drawer / Desk | 1×2 / 2×1 | 2 |
| Rare Safe / Weapon Crate | 2×2 | 4 |
| Unique Cabinet | 2×3 | 6 |
| Legendary Cabinet | 3×3 | 9 |
| Corpse (head to toe) / Monster Remains | 1×4 / 2×2 | 4 |

Special: the **Mythic Box** (1×1, its own mythic table) spawns in a flat **0.5%** of rooms (`MYTHIC_BOX_CHANCE`) and
is **never multiplied by LUCK** (measured 0.52% at LUCK F and 0.54% at S+). The 6-6-6 **Secret Vault** (3×3) keeps the
secret table. Standard rooms add a Rare Safe in 10% of rooms (`STD_RARE_SAFE_CHANCE`); the dark route and danger
upgrade containers one size (more slots, same table).

### Container activation (Scout)

Rooms are furnished with dark, background-blended containers. A Scout card's `reveal` activates **0–3** of them by
roll quality (`scoutActivations`), once per card:

| Roll | Activated |
| --- | --- |
| 1-1-1 (Critical Fail) | 0 (plus the fumble penalty) |
| Low (Normal / Fail) | 1 |
| Solid (Success) | 2 |
| High (total ≥ DC + 4, any 2-2-2…5-5-5, or 6-6-6) | 3 (6-6-6 entry also opens the Secret Room) |

Treasure Hunter adds +1 (still max 3; never turns a 1-1-1 into 1). Activated and opened object ids are recorded per
expedition in `DungeonRun.activated`, so a container that was activated or looted can **never be activated again**.

### LUCK (diminishing returns, 1.8× cap)

- Loot multiplier `L` by grade: **F 1.00 · E 1.20 · D 1.36 · C 1.50 · B 1.61 · A 1.70 · S 1.75 · S+ 1.80** (hard cap),
  linear between those anchors (`LUCK_ANCHORS`). It is decoupled from the exponential combat power curve (`2^(tier/3)`).
- `L` is applied **only as a multiplicative weight factor** (`adjustedTable`): Legendary & Mythic ×L,
  Unique & Epic ×√L; the remaining share is renormalised over Common/Rare. Never added flatly.
- Modifiers: Blood Moon ×1.5, 6-6-6 / Anomaly loot boost ×1.25, reroll cracks ×0.75/0.6/0.45 — the total is still capped at 1.8.
- **Synthesis**: LUCK moves at most **+5** points from Fail to Success (`SYNTH_LUCK_MAX`, reached at 1.8×).

### Verified rates (Vite SSR simulation, `genRoom` + `genContainer`, 40k rooms each)

| Scenario | Common | Rare | Epic | Unique | Legendary | Mythic |
| --- | --- | --- | --- | --- | --- | --- |
| Standard @ F (L 1.00) | 53.5% | 22.9% | 15.1% | 7.0% | 1.0% | 0.5% |
| Standard @ D (L 1.36) | 51.4% | 21.9% | 16.6% | 8.1% | 1.4% | 0.7% |
| Standard @ S+ (L 1.80) | 48.7% | 20.9% | 18.5% | 9.4% | 1.8% | 0.9% |
| Bio Lab @ S+ (L 1.80) | 14.1% | 21.2% | 21.5% | 18.8% | 18.1% | 6.3% |

### Fixed-rarity sources (intentional jackpots)

5-5-5 (Legendary item) · 🍀×3 Fortune synergy (Legendary item) · 🔍×3 Scout synergy (High-Tier Vault) ·
Psychic Lottery card success/crit (Legendary/Mythic) · Glowing Stone crit (Legendary relic) · 6-6-6 Secret Room.

## Companions: 2 slots

- `PARTY_MAX = 2`: at most **2 active companions** (relic-style passives — every pick matters). A recruit into a full
  party tips 15 coins instead.
- **Migration**: `syncParty` runs after every action; a state with a larger cap or 3–5 companions is trimmed to 2 (the
  extras part ways and their pouch items return to you). Saved legacy data never stores a party, so old saves load as-is.
- **Leadership** (Blessing) no longer raises the cap: companions get **+30% HP & ATK** instead.
- The left panel shows 2 companion slots (empty slots are dashed placeholders) plus the pet.

## Left panel (zero scroll)

Fits 100vh at 1920×1080 and 1600/1440×900 with no vertical scrollbar, even with 2 companions + pet,
curses, a full 24-slot bag and the selected-item card open:
hero (HP/MP, inline blessing & curse chips) · 1×5 stats + equipped die · Equipment doll with the **3 relics
as a 1×3 column to its right** · one-row party (2 slots) & pet · 4×6 backpack (sort / synthesis / scrap in its header).
The selected-item card floats beside the panel and Left Behind opens from the 📦 button, so neither takes panel height.
