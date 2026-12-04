# Multi-Life — Game Design Bible (게임 디자인 바이블)

> Master reference for the game's philosophy (근본), mechanics, exact formulas and current state.
> Every number here was read from the code on `feat/modern-world-prototype` (playtest overhaul, Dec 2026).
> When code and this file disagree, **the code wins** — then fix this file.
> 코드와 이 문서가 다르면 코드가 기준이며, 이 문서를 고친다.

Source of truth by topic:

| Topic | File |
| --- | --- |
| Grades, dice, checks, drop tables, synthesis, combat faces, elements | `src/utils/engine.ts` |
| Derived stats, hero birth, containers, rooms, curses, companions, enemies, hub draw | `src/game/rules.ts` |
| Every player action (hub, dungeon, cards, combat, merchant, endings, inventory) | `src/game/actions.ts` |
| Items, enemies, dungeons, cards, perks, endings, containers | `src/data/modernData.ts` |
| Eras | `src/data/eras.ts` |
| Types / save shape | `src/types/game.ts` |
| Cross-life persistence (legacy, compendium, rerolls) | `src/game/persist.ts` |

---

## 1. Core Vision & Loop (게임의 근본)

- **Non-hero protagonist (평범한 주인공).** You are an ordinary person who keeps waking up in the same bedroom.
  Every life is a new random hero (name, birth rarity, stats, psychic element). Death or any ending sends you to
  a new life. This is a reincarnation/regression roguelite (회귀·환생 TRPG 로그라이크).
- **Deterministic, rule-based TRPG.** All logic comes from JSON-like rule data plus a seeded RNG
  (`SEED` per page load). There are **zero runtime AI/LLM calls**.
- **One life (한 생):**
  1. Tutorial bedroom: fixed loot.
  2. **5 expeditions** (dungeons, 7 turns each).
  3. A **forced final boss**: when expeditions run out, the hub offers only the Secret Fortress.
  4. An ending.
- **Cross-life continuity (다회차 유산):**
  - Legacy heroes (ancestor bonus, descendants, a past hero turned boss).
  - Lost companion and pet items resurface.
  - Reincarnation Die carry-over.
  - Compendium titles.
  - The Liberator bonus.
- **4-era roadmap (시대 로드맵)**, in `src/data/eras.ts`. Only Modern is playable (demo).

  | Lore order | Era | Power | Boss | Status |
  | --- | --- | --- | --- | --- |
  | 1 | Martial Arts (Murim, 무협) | Martial arts & Qi | Heavenly Demon | locked |
  | 1 | Medieval Fantasy (중세 판타지) | Magic & Knights | Demon King | locked |
  | 2 | **Supernatural Modern (초능력 현대)** | Psychic powers | **World Dictator** | **playable demo** |
  | 3 | Sci-Fi Future (SF 미래) | Sci-fi psychics & cosmic horror | Cthulhu | locked |

  Release order: Modern demo → Martial Arts → Medieval Fantasy → Sci-Fi Future.

### Endings (엔딩) — `EndingId = bad | normal | villain | fallen | meta`

| Ending | Trigger |
| --- | --- |
| **Bad — Fallen in Battle** | Hero HP reaches 0 in any fight, with no pet sacrifice or Phoenix Feather left. |
| **Normal — The Dictator Falls** | Beat the boss, then walk away from the throne. Marks every past Dark Ruler as consumed. |
| **Fallen Hero — The New Dark Ruler** | Beat the boss and take the throne. Your hero becomes a future life's final boss: "Fallen *name*, the New Dark Ruler", HP 2800 + power×6, ATK 100. |
| **Villain's Side — The Truth Behind the Illusion** | Accept the Dictator's envoy (the offer appears after expedition 3, when 2 are left; it gives every stat +1 tier, "brainwashed"), then beat the boss. Kills are revealed under their true names. |
| **Hidden — "나를 놓아줘 (Let Me Go)"** | In the boss intro, a "Let me go." button appears only if **all three** are true this life: you cleansed a curse (`cleansedCurse`), your pet is alive, and you hold the **Key of Liberation** relic. It plays a 9 s fade, wipes rerolls, legacy and compendium, then grants the permanent **Liberator** (Liberated Soul: every stat +1 tier, LUK +2 more, start with 40 coins + Medkit + Two-Headed Coin). |

After every ending except meta, the **Reincarnation Die** (1d6) sets the carry-over: 1–2 → nothing,
3–5 → 1 item, 6 → 2 items. The items appear in the next life's starting bag.

---

## 2. Stats & Scaling (스탯과 성장)

### 5 core stats

`STR` (attack), `VIT` (HP / DEF), `AGI` (evade / hit), `INT` (MP / skill), `LUK` (loot, card rarity, checks).

### 21-tier grades, exponential combat power

- Grades: `F- F F+ E- E E+ D- D D+ C- C C+ B- B B+ A- A A+ S- S S+` (tier 0–20).
- `tierPower(t) = 2^((t − 1) / 3)`: ×2 per major rank. F = 1×, E = 2×, D = 4×, C = 8×, B = 16×, A = 32×,
  **S = 64×**, **S+ = 80.6×** (F- = 0.79×).
- `effectivePower = tierPower(tier + gear bonus tiers) × mult (×2 mutation) × (cursed ? 0.5 : 1)`.
  A cursed S performs at A and is shown as "S (Cursed)".
- XP: 100 XP = +1 tier (cap S+). Dungeon stat focus gives +25% XP for that stat.
- Derived stats (`derive`):

  | Stat | Formula |
  | --- | --- |
  | maxHP | 40 + 12·VIT |
  | maxMP | 12 + 5·INT |
  | ATK | 4 + 2.5·STR + weapon atk + 2·weapon plus |
  | DEF | round(0.8·VIT) + armor def + helmet def (+plus); Iron Skin ×1.25 |
  | Skill | 6 + 3·INT |
  | Evade | min(45%, 4 + 1.2·AGI) |
  | Hit | min(97, 75 + 0.8·AGI + 0.4·STR) |
  | Dice count | 3 (+1 with The Fourth Die / Loaded Die, max 4) |

- The final boss is balanced around an average of A-rank stats (32× F).

### Hero birth (`rollHero`)

- Birth rarity odds: Common 48 · Rare 26 · Epic 13 · Unique 8 · Legendary 4 · Mythic 1.
- Starting tier range per stat: Common 2–6 · Rare 3–8 · Epic 4–9 · Unique 5–10 · Legendary 6–11 · Mythic 8–12.
- **Mutated birth** (30%): one stat ×2 forever, another ×0.5 cursed (a Blessing can lift it).
- **Cursed S** (8%): a stat born at S (tier 19) but cursed, so it performs at A.
- Legacy bonuses:
  - Liberator: +1 all stats, +2 more LUK.
  - Ancestor's Will: the last non-Dark-Ruler hero's best stat +1.
  - Compendium titles: +1 each.
- Psychic element: one of fire / water / wind / lightning (Pyro / Hydro / Aero / Electrokinesis).

### LUCK — decoupled loot curve (행운 곡선)

- Loot multiplier `L = luckForTier(tier)` has **diminishing returns** (about half the old power) and is
  **decoupled** from the exponential combat curve. It is linear between these anchors:

  | Grade | F | E | D | C | B | A | S | S+ |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | L | 1.00× | 1.20× | 1.36× | 1.50× | 1.61× | 1.70× | 1.75× | **1.80× hard cap** (`LUCK_CAP`) |

- `luckMult = min(1.8, L × crackPenalty × (Blood Moon 1.5) × (loot boost 1.25))`.
  Loot boost comes from a 6-6-6 entry, a 6-6-6 card result or an Anomaly expedition.
- L is applied **only as a multiplicative weight** in `adjustedTable` (see §4). It is never added flatly.
- Other uses of LUK:
  - Card rarity: Epic = 5·L %, Rare = 25·√L %.
  - Blessing chance: 0.5% × L per room.
  - Synthesis bonus, max +5 (see §4).
  - LUK **training** weight is 0.35 (STR / VIT / AGI / INT 1.0): random training stat-ups and stat-training
    card weights use `TRAIN_WEIGHT`, so LUK is trained about a third as often as a combat stat (measured 8.1%).
  - Checks: +0.5·log2(LUK power).

### Elements & combos (원소 반응)

Enemy aura + applied element:

| Reaction | Elements | Effect |
| --- | --- | --- |
| **Firestorm** | fire + wind | ×2, hits **all** enemies |
| **Electrocute** | water + lightning | ×2 ×2 (= ×4) + **stun** 1 turn |
| **Steam Shred** | fire + water | ×2, shred armor 50% + pierce |

The Elementalist perk makes reactions ×3 instead of ×2. Reacting consumes the aura; a non-reacting element applies it.

---

## 3. Dice, Rerolls, Blessings & Curses (주사위·리롤·축복·저주)

### Pixel dice

- 64×64 3D-shaded pixel dice: `public/assets/game/dice/face_1..6.png`, `face_blank.png`, `tumble.png`.
- Shown at integer scales 64 / 128 / 192 only.
- Dice skins and companion element tints are CSS filters.
- LUK grade colours the LUK badge. Relic auras (gold / psychic / mythic) glow the die.

### Dungeon turn = 2 stages

1. **Stage 1, symbols.** Roll 3 hybrid dice (+1 with an extra-die relic). Each die is one of 6 symbols
   (⚔️ combat, 🔍 scout, 🏋️ train, 🍀 fortune, 💤 rest, 💀 misfortune) plus 1–6 pips. A companion die can be
   swapped in once.

   Matching symbols (weighted faces: 2 ≈ 43.4%, 3 ≈ 3.3%):

   | Symbol | ×2 | ×3 |
   | --- | --- | --- |
   | Combat | ×1.5 combat rewards | preemptive crit + ×2 rewards |
   | Scout | Rare Safe appears | High-Tier Vault (Legendary Cabinet) |
   | Train | ×1.5 stat XP | ×3 XP + random stat +1 |
   | Fortune | ×1.5 coins | a Legendary item |
   | Rest | +25% HP | full HP/MP + Blessing |
   | Misfortune | trap −10% HP | deep curse + elite ambush |

2. **Stage 2, cards & pips — strict 1:1.** The 3 dice with the highest pips (stable order) are the Stage-2 dice.
   Each one deals **exactly one card of its own symbol**: rolling [Scout, Scout, Train] always shows
   [Scout card, Scout card, Train card] (verified 5,000 deals, 0 mismatches, including 4-die rolls).
   Card pool: **60 cards** (34 original + 26 non-stat street events: muggings, turf wars, bounty boards,
   black-market rumors, rival scavengers, anomalies, mentors, vending machines, couriers, pawnshops, NPC dilemmas,
   safehouses, pirate radio, pickpockets, collapses, sinkholes…). Inside a symbol, stat-growth cards are diluted:
   weight ×0.5 × training-stat weight for Train cards, ×0.6 elsewhere (non-stat cards ×1). Stat-growth cards are
   now ≈12% of all cards dealt. Because a 🏋️ die always deals a Train card, the die faces themselves are
   weighted (`SYMBOL_WEIGHT`): Combat 1 · Scout 1.2 · **Train 0.5** · Fortune 1.2 · Rest 0.9 · Misfortune 0.8
   (normalised 17.9 / 21.4 / 8.9 / 21.4 / 16.1 / 14.3%), so a room offers a Train card ≈24% of the time
   (uniform faces: 42%). Symbol synergy odds on 3 dice become 2-match ≈43.4%, 3-match ≈3.3%. Card rarity (Common / Rare / Epic) still follows LUK. The best 3 pips resolve
   the chosen card:
   - **Pure dice only:** `total = pip1 + pip2 + pip3` — no stat, LUK or flat `+N` bonus (`resolveCheck(pips, dc)`;
     `CheckResult.mod` is kept at 0 for old saves). Result text is the bare sum:
     `📐 Building Blueprints: 5 + 4 + 3 = 12 vs DC 12 · Success`. The card's `stat` field only names the theme
     (and the training stat); stats matter in combat, HP/MP and XP, not in encounter checks.
   - **DCs are calibrated for 3D6 (avg 10.5): every card is DC 9–14** (route/modifier ±2 still apply:
     Blackout scout +2, Maintenance Vents scout −2). Pure-3D6 odds (Success+Crit / Normal / Fail):
     DC 9 74.5 / 20.8 / 4.6% · DC 10 63.4 / 27.8 / 8.8% · DC 11 50.9 / 33.3 / 15.7% ·
     DC 12 38.4 / 36.1 / 25.5% · DC 13 27.3 / 36.1 / 36.6% · DC 14 17.6 / 33.3 / 49.1%.
   - Outcomes: **6-6-6 = Critical Success** (rewards ×2) · **1-1-1 = Critical Fail** · total ≥ DC = Success ·
     ≥ DC − 3 = Normal · below that = Fail.
   - Triples 2–5 are jackpots, never worse than Success:

     | Triple | Jackpot |
     | --- | --- |
     | 2-2-2 | +40 coins |
     | 3-3-3 | a Rare Safe |
     | 4-4-4 | +1 tier to a stat |
     | 5-5-5 | a Legendary item |
     | 6-6-6 | combat buff + loot boost + either a Jackpot Cache (Rare Safe) or +1 stat tier (50/50) |
     | 1-1-1 | −20% max HP + injury + 50% deep curse, else an elite ambush |

- **Entry roll (3D6)** at each dungeon door sets the modifier:

  | Roll | Modifier |
  | --- | --- |
  | 3–5 | Blackout (scout DC +2) |
  | 6–8 | Heavy Patrols (each hero die 15% → ⚔️ Combat, so combat cards stay 1:1 with the dice) |
  | 9–12 | Quiet Night (no modifier) |
  | 13–15 | Supply Drop (+1 container per room) |
  | 16–18 | Blood Moon (enemies +25%, loot luck ×1.5) |

  **6-6-6** also opens a Secret Room vault (3×3 grid, Mythic 10%) in room 1 and turns on the loot boost.

### Full-screen roll overlay (주사위 연출)

Every roll (exploration, push-luck, card resolution, combat turns and rerolls, entry dice, hub dungeon draw,
merchant haggle, route roll-off, victory stat/power dice, Reincarnation Die) plays in `RollOverlay`:
- a fixed layer (`z-50`) covering the whole 1440×860 frame that fades in over 150 ms;
- an opaque, muted backdrop (`background: rgba(7, 11, 20, 0.88); backdrop-filter: grayscale(90%) blur(2px)`) so
  nothing underneath bleeds through; the layout underneath is untouched;
- result banners (toast / jackpot / cut-in) are **held until the overlay closes**, and a new roll clears any
  banner still on screen;
- 192 px pixel dice (128 px for 9+) in full colour, wrapping for 5+ dice, each with a symbol badge and caption
  (→ card, relic, companion, held), plus the outcome title and a sub-line;
- auto-closes after 1.7 s; **click anywhere or press Space / Enter** to finish instantly (150 ms fade out).

**Single source of dice rendering:** big pixel dice render **only** in `RollOverlay`. Every other screen shows
rolled values as small `DieBadge` chips (`components/common.tsx`):
- Stage 1 → `RolledBar` in the bottom panel: symbol+pip chips (click to swap with the companion die, ±1 for the
  Gambler), the synergy, the 3 cards it deals, the Stage-2 sum, Push-luck / Draw Cards.
- Card result → `5 + 4 + 3 = 12 vs DC 12` with chips; combat → face chips (click to hold) + Reroll / Execute;
  hub draw, merchant haggle (`2 + 3 + 2 = 7 → ×1.2`), party roll-off and the Reincarnation Die → chips.
- The left panel's equipped die is an equipment display, not a roll.

### Rerolls (리롤)

- **3 rerolls per dungeon** (`REROLLS_PER_DUNGEON`; Gambler perk +1). One pool is shared by push-luck
  (reroll all exploration dice; 2+ 💀 → −8% HP) and combat rerolls.
- Restored **only by Unique+ potions**: Combat Stim +1 · Panacea / Phoenix Serum full.
- Hub card rerolls spend from the next dungeon's pool (see §5).
- **Anti-reroll / "Cracked Fate"** (`crackPenalty`):
  - Rerolling a *life* with the Reincarnate button counts up `multilife.rerolls`.
  - From the 3rd reroll the dice crack: loot luck ×0.75 / ×0.6 (4th) / ×0.45 (5th+).
  - From the 4th, a random stat is also cursed.
  - At crack ≥ 2, a natural entry 6-6-6 slips 50% of the time.
  - Cracked Fate is a deep curse; a Blessing mends it (rerolls reset to 2). Rerolls reset to 0 after any ending.
  - There is no separate save-scum "rift" mechanic; the game has no mid-run save to reload.

### Blessings & Curses (축복과 저주)

- **Blessing** chance: **0.5% × luckMult per room.** It shows 3 perks to pick from and also cleanses
  deep curses.
- Perks (12):

  | Perk | Effect |
  | --- | --- |
  | (Leadership was removed — the party is fixed at 2) | |
  | Iron Skin | DEF +25% |
  | Berserker | ×1.5 damage below 50% HP |
  | Combo Artist | pair ×3, triple ×6 |
  | Treasure Hunter | scout reveals +1 |
  | Fortune's Favour | LUK +2 tiers |
  | Second Wind | heal 8% per combat turn and 5% per room |
  | Elementalist | reactions ×3 |
  | Sharp Eyes | Miss faces become Attack |
  | Gambler | +1 reroll |
  | Haggler | prices −30% |
  | Vampire | heal 10% of damage dealt |

- Blessing encounters (Hidden Shrine, Experimental Purification, Deep Sleep) lift **one** ×0.5 curse
  (deep first), then an injury, then Cracked Fate. They never remove a ×2 mutation.
- **Temporary curse:** ×0.5 for **3 rooms** or until you leave the dungeon.
- **Deep curse:** never fades. Only a Blessing or a **Legendary+ potion** cleanses it. A deep curse can
  overwrite a temporary one.
- **Injuries:** −1 tier on STR / AGI / INT / VIT until healed by Bandage / Medkit / Samgyetang or a Blessing.

---

## 4. 6-Tier Rarity, Loot & Economy (등급·전리품·경제)

### Rarities

Common (Gray) · Rare (Green) · Epic (Blue) · Unique (Purple) · Legendary (Gold) · Mythic (Prismatic).

### Drop tables (per item at LUCK F) — `DROP_TABLES`

| Table | Common | Rare | Epic | Unique | Legendary | Mythic |
| --- | --- | --- | --- | --- | --- | --- |
| standard (every ordinary container in standard zones) | 53.5 | 23 | 15 | 7 | 1 | 0.5 |
| highRarity (every container & corpse in High-Risk zones) | 20 | 30 | 22.5 | 14 | 10 | 3.5 |
| secret (6-6-6 vault) | 0 | 22 | 25 | 25 | 18 | 10 |
| mythic (1×1 Mythic Box — **fixed**, not LUCK-scaled) | 51 | 23 | 15 | 7 | 1 | **3** |

(`rareSafe` remains only as a legacy id equal to standard.)

`adjustedTable(table, L)` (all tables except the Mythic Box):
- Legendary & Mythic ×L; Unique ×√L. The top is capped at 95%.
- The remainder is spread over Common / Rare / Epic, with Epic weighted ×√L.

### Containers — slot-count scaling only (칸 수로만 보상 증가)

There is **no per-container rarity boost**. Every slot of every ordinary container (and every corpse, guardians
included) rolls the **same dungeon table**: standard in standard zones, highRarity in High-Risk zones. A
"higher-tier" container only pays more because it has **more grid slots**.

| Container | Grid | Items per container (measured) | Fill per slot |
| --- | --- | --- | --- |
| Pile of Clothes | 1×1 | 1.00 | 90% |
| Bag | 1×2 | 1.30 | 55% |
| Drawer / Desk | 2×1 | 1.30 | 55% |
| Rare Safe | 2×2 | 2.24 | 55% |
| Unique Cabinet | 2×3 | 3.30 | 55% |
| Legendary Cabinet | **3×3** | 4.95 | 55% |
| **Mythic Box** | **1×1** | 1.00 — mythic table (3.0% Mythic) | 100% |
| Secret Vault | 3×3 | — secret table | 75% |
| Human corpse | 1×4 | dungeon table | 50% (elite/guardian 65%) |
| Monster remains | 2×2 | dungeon table | 50% (elite/guardian 65%) |

Per-slot Legendary rate is the same for clothes through Legendary Cabinet (≈1.2–1.4% at LUCK D).
Every container holds at least 1 item.

### Rooms (`genRoom`)

- 3–5 containers (+1 Supply Drop, +1 Dark route).
- **Standard pool:** clothes, bag, drawer, desk, plus a Rare Safe in **10%** of rooms (`STD_RARE_SAFE_CHANCE`).
- **High-Risk pool:** 2 Rare-Safe-size crates, Unique Cabinet, Legendary Cabinet, Field Pack. Every container
  (and corpse) there rolls on **highRarity**.
- **Mythic Box:** flat **0.5%** chance per room (`MYTHIC_BOX_CHANCE`), **never multiplied by LUCK** (measured
  0.525% at F, 0.482% at S+). One slot with a fixed **3.0% Mythic** chance (measured 2.92%).
- Danger > 0 (Dark route / Anomaly) upgrades 30% of containers one size
  (clothes → bag → drawer → Rare Safe → Unique → Legendary Cabinet).
- **Container activation (0–3 by roll, `activationCount`).** Containers start dark (blended into the backdrop).
  Every **Scout** card resolution activates hidden containers by roll quality:

  | Roll | Activated |
  | --- | --- |
  | 1-1-1 (critical fail) | **0** (plus the fumble penalty) |
  | below DC (normal / fail) | **1** |
  | DC or more | **2** |
  | DC + 4 or more, or 6-6-6 | **3** (6-6-6 also opens the Secret Room vault if it isn't open) |

  Treasure Hunter adds +1 (still max 3). **No re-activation:** activated object ids are tracked per run
  (`run.activated`); an object that is lit, opened or already activated is never activated again.

### Verified rates (Vite SSR simulation of `genRoom` + `genContainer`)

| Scenario | Common | Rare | Epic | Unique | Legendary | Mythic |
| --- | --- | --- | --- | --- | --- | --- |
| Standard @ F (200k drops) | 53.5% | 23.0% | 15.0% | 7.1% | 1.0% | 0.5% |
| Standard @ D (200k) | 51.1% | 22.0% | 16.7% | 8.2% | 1.3% | 0.7% |
| Standard @ S+ (200k) | 48.7% | 21.0% | 18.2% | 9.4% | 1.8% | 0.9% |
| Bio Lab @ S+ (200k) | 14.4% | 21.2% | 21.4% | 18.8% | 17.9% | 6.4% |

In the first room of a standard dungeon at LUCK D (300k rooms, all containers opened):
≥3 Legendaries **0.0053%**; ≥3 Legendary-or-Mythic 0.0143%.

### Fixed-rarity sources (intentional jackpots)

- 5-5-5 (Legendary)
- 🍀×3 (Legendary)
- 🔍×3 (Legendary Cabinet)
- Psychic Lottery card (success: Legendary, crit: Mythic)
- Glowing Stone crit (Legendary relic)
- Elite Bounty crit (Unique)
- 6-6-6 vault
- Tier Transmuter (+1 rarity on equipment drops)

### Merchant (상인)

- Stock: **6 items**, rolled on the standard table **capped at Unique** (renormalised).
- Base prices: Common 12 · Rare 30 · Epic 60 · Unique 125 · Legendary 300 · Mythic 750.
- **3D6 haggle** before buying:

  | Roll | Prices |
  | --- | --- |
  | 3–8 | ×1.2 |
  | 9–12 | ×1.0 |
  | 13–18 | ×0.8 |

  Haggler perk ×0.7 on top; Tier Transmuter companion ×2.
- **Sell** for 0.3× base. **Scrap** for 0.2× base coins (×1.2 with a Scrap Collector). Scrap All works by tier.
- The **Town Merchant** restocks once per hub visit and keeps its stock and haggle for that visit.
  Wandering dungeon merchants come from cards.

### Synthesis (합성 — risky)

- Unlocked forever by the Workshop card.
- Merge **2 or 3 exact-name copies** of the same tier (not Mythic) into one item.
- Hidden **Jokers** (Mysterious Gem, Winning Lottery Ticket, Shiny Junk) act as same-tier wildcards.
  Joker + Joker gives a relic one tier up.
- Outcomes: Crit = +2 tiers · Success = +1 · Fail = materials lost except one base copy · Crit Fail = −1 tier.
- Base odds (crit / success / fail / critFail):

  | Input tier | 2 copies | 3 copies |
  | --- | --- | --- |
  | Common | 5 / 75 / 20 / 0 | 10 / 85 / 5 / 0 |
  | Rare | 4 / 60 / 36 / 0 | 8 / 75 / 17 / 0 |
  | Epic | 3 / 45 / 47 / 5 | 6 / 62 / 30 / 2 |
  | Unique | 2 / 32 / 56 / 10 | 4 / 48 / 43 / 5 |
  | Legendary | 0 / 15 / 60 / 25 | 1 / 28 / 56 / 15 |

- **LUK bonus:** `clamp(round((L − 1) × 6.25), 0, 5)` points move from Fail to Success, so the maximum is **+5**
  (reached at the 1.8× cap, S+). F +0 · D +2 · B +4 · S+ +5.

### Item catalogue (Modern)

| Category | Items |
| --- | --- |
| Weapons | bat, pipe (C) · katana, taser⚡, hose💧 (R) · molotov🔥, psiblade (E) · flamer🔥, blower🌪 (U) · railgun⚡ (L) · Dictator-Slayer (M) |
| Helmets | cap → bikehelm → riothelm → tachelm → Psionic Crown → Halo of Will |
| Armor | hoodie, padded → riot → hazmat → kevlar → Exo-Frame → Aegis Nanoweave |
| Accessories | watch → Lucky Ring → Storm Talisman → Smart Glasses → Hydro Core → Heart of the City |
| Bags (slots) | Backpack 8 · Tactical Vest 12 · Duffel 14 · Hiker's Rucksack 16 · Subspace Pouch 20 · Pocket Dimension 24. Pocket without a bag: 4. |
| Relics (3 slots) | Lucky Pebble · Two-Headed Coin · Vampire Fang (15% lifesteal) · Combo Charm (+1 group size) · Psi Barrier Core (start fights with 30% HP block) · The Fourth Die · Phoenix Feather (revive at 30% once per fight) · Key of Liberation (LUK +3, meta ending) · Loaded Die of Fate (extra die, LUK +6) |
| Consumables | Energy Drink · Bandage · Medkit · Psi Tonic · Combat Stim (+1 reroll) · Panacea / Phoenix Serum (full heal, full rerolls, cleanse; Phoenix also +1 all stats) |
| Compendium-only | 5 fish (Fishing Spot card) · 5 dishes (Cook a Meal card / Street Chef) |

---

## 5. Hub: Dice-rolled 3-Card Dungeon Draw (3장 카드 던전 선택)

There is no scrolling dungeon list. The hub uses the same center-stage 3-card UI as encounters:

1. **Roll 3D6** with the pixel dice in the center stage.
2. **3 Dungeon Cards** are dealt by `drawDungeonCards(expeditionsDone, dice)`:
   - Standard zones are weighted `e^−|tier − target|`, with target = `1 + 0.6·done + (sum − 10.5)/6`.
     High rolls lean deeper.
   - **High-Risk zones** (Military Base, Bio Lab, Area 51) appear only from **expedition 3**: 1 card on
     **12+**, 2 on **16+** (the final expedition needs only **9+**).
   - **Any triple** turns a card into an **🌀 Anomaly**: danger +1, loot luck ×1.25. **6-6-6** may make it a
     High-Risk zone even early.
   - Measured: High-Risk in the draw 0.4% (exp. 1–2) · 37% (exp. 3–4) · 74% (exp. 5); Anomaly ≈2.8%.
3. Each card shows the name, tier, **risk border glow** (Suitable / Risky / Deadly / High Risk / Anomaly),
   **7 Turns**, **loot focus**, **stat focus** and a **hazard warning** (foes + threat ×).
   - Loot focus: 30% of drops are re-picked from the focus categories at the same rarity.
   - Stat focus: +25% XP.
4. **Reroll the cards:** each reroll spends 1 of the **next dungeon's 3 rerolls**. Backing out of the entry
   screen keeps the same draw.

### Dungeons

| Zone | Tier | Loot focus | Stat | Foes |
| --- | --- | --- | --- | --- |
| General Hospital | 1 | consumables, armor | VIT | Feral Patient, Rogue Orderly |
| Police Precinct | 2 | weapons, helmets | STR | Corrupt Cop, Riot Drone |
| Underground Subway | 2 | bags, accessories | AGI | Subway Thug, Tunnel Ratking |
| Underground Lab | 3 | relics, potions | INT | Lab Mutant, Containment Drone |
| Financial Ruins | 3 | accessories, valuables | LUK | Loan Shark, Debt Wraith |
| Military Base (HR) | 6 | weapons, armor | STR | Rogue Super-Soldier, Sentry Mech |
| Bio Lab (HR) | 6 | relics, serums | VIT | Bio-Hazard Abomination, Hazmat Enforcer |
| Area 51 (HR) | 7 | relics, accessories | INT | Grey Visitor, Probe Saucer |
| Secret Fortress (boss) | 9 | — | — | Psychic Praetorian + **The World Dictator** (HP 3200) |

### Dungeon run (7 turns)

- Room 4 offers a route:

  | Route | Danger | Effect |
  | --- | --- | --- |
  | Lit Corridor | −1 | safer |
  | Dark Passage | +1 | more fights, bigger containers, +1 container per room |
  | Maintenance Vents | 0 | scout DC −2 |

  A companion with a different preference forces a 1d6 roll-off; Steady companions add +1 to yours.
- Early extraction unlocks after 4 cleared rooms (no clear bonus).
- After room 7, fight the **guardian**. A win clears the dungeon: +30 + 10·expeditionsDone coins, 50% HP back.
  Extracting gives 30%.
- Zero-loss rule: unopened or unfinished lit containers, dropped items and bag overflow go to **Left Behind**,
  which can be reopened any time that life.

---

## 6. Combat (전투)

- Combat dice: 3 (+1 with an extra-die relic). Faces: **Attack, Defend, Skill, Crit ×2, Element, Miss**.
- Hold dice and spend rerolls from the dungeon pool.
- **Matching faces multiply:** pair ×2, triple ×4, four ×10. Combo Artist: ×3 / ×6. Combo Charm: +1 group size.
  Chain Amplifier: +1 to the multiplier.
- **Crit stacking:** 1 → ×2, 2 → ×4, 3+ → ×10. Retired Assassin: crits ×1.5.
- Damage per face:

  | Face | Damage |
  | --- | --- |
  | Attack | 1.5·ATK·mult |
  | Skill | 1.5·Skill·mult, costs 3 MP each, pierces; half damage when short on MP |
  | Element | Skill·mult, applies your element |
  | Defend | block (1.5·DEF + 4)·mult |

  Damage = `(raw × 0.9–1.1 − enemy DEF × 0.5 (×0.9 if guarding) (×0.5 if pierce)) × multipliers`.
- Enemy intents: 16% wind up a heavy strike (×1.8 next turn) · 10% guard · otherwise attack.
  Elites, guardians and bosses enrage below 40% HP (ATK ×1.3).
  The boss uses ORBITAL DECREE (×2) every 3rd turn.
- Enemy scaling: `scale = (1 + 0.4·done + 0.45·highRisk + 0.25·roomProgress + 0.12·danger) × (Blood Moon 1.25)`.
  Enemies: HP ×1.6·scale, ATK ×(0.6 + 0.4·scale). Elite = scale ×1.8, guardian = scale ×1.6.
- Victory gives:
  - coins (6 + 5·done) × enemies (×2 for elite or guardian);
  - XP gems;
  - a **stat die** (1–5 = STR/VIT/INT/AGI/LUK, 6 = your weakest) and a **power die** (6 → +2 tiers,
    3–5 → +1, 1–2 → +60 XP; tough fights +1);
  - corpse grids.
- Pet in combat: 30% chance per turn to act (30% stun, else 6 + 4·done damage). In the boss fight the pet takes
  the fatal blow once: you revive at 50% HP **Awakened** (×1.5 damage).

---

## 7. Relic-Style Companions & Special Pets (동료와 펫)

- Party cap **2** (`PARTY_MAX = 2`, fixed; the Leadership perk was removed). Older states with 3–5 companions
  keep their first two; the rest part ways and hand back their pouch items (`syncParty`). Companions have
  **no gear slots**. Each has exactly
  **1 relic-style passive + 1 TRPG quirk**, chosen by rarity. Abilities don't stack: the first living holder counts.
- Recruit rarity uses the birth odds (48/26/13/8/4/1). Recruit power multipliers:
  Common 1 · Rare 1.3 · Epic 1.6 · Unique 2 · Legendary 2.6 · Mythic 3.4.
- **Traits** are personality only: lucky, reckless, loud, jinx, steady, dicer. They decide route votes;
  steady also gives +1 to roll-offs.

| Rarity | Ability | Passive | Quirk |
| --- | --- | --- | --- |
| Common | 📦 Part-Time Porter | Backpack +2 slots (cap 24) | 10%/room drops one of your items in the room |
| Common | 🔩 Scrap Collector | Scrapping +20% coins | 12%/room fills an empty slot with junk |
| Rare | 🍳 Street Chef | Cooks a healing dish every 3 rooms | 15% burns it: −6% HP |
| Rare | 🪙 Coin Flipper | Auto-rerolls one [Miss] combat die per fight | 15% the enemy strikes first |
| Epic | 🔬 Field Forensics | Scout crit floors unopened containers at Rare+ | 8% opening a container wakes a Mimic |
| Epic | 🔥 Elemental Igniter | Turn 1: primes every enemy with a random element | 15% singes you −5% HP |
| Unique | 🎰 Street Gambler | One free ±1 pip nudge per dungeon | 20% caught: temporary curse |
| Unique | ⚗️ Elixir Extractor | 30% a potion is not consumed | 10% fumes: temporary curse |
| Legendary | 🗡️ Retired Assassin | Crits deal ×1.5 | 15% of normal fights turn Elite |
| Legendary | 📶 Chain Amplifier | Duplicate faces +×1 (pair ×3, triple ×5, four ×11) | after a ×4+ chain, 25% a die locks as [Miss] |
| Mythic | 🌌 Fate Manipulator | Doubles 222–666 triple odds on exploration dice | 1-1-1 penalties doubled |
| Mythic | 💠 Tier Transmuter | Equipment drops +1 rarity (to Mythic) | Merchant prices ×2 |

- **Homage heroes** (8% of recruits, or a critical success on Stranger in Need): 12 of them, each an original parody,
  not a copy of an existing character:

  | Hero | Ability |
  | --- | --- |
  | Supo-Man | Mythic Fate |
  | Meow-Man | Mythic Transmuter |
  | Spider-Hero, Iron-Suit, General Yi Sun-sin, King Arthur, The Saintess, Princess of Wisdom, Mustache Plumber Bro, Joan the Maid, Monkey King, Detective Holmes | Legendary Assassin / Amplifier, alternating by index |

- **Descendants** of legacy heroes: Unique Street Gambler (HP 140, ATK 24).
- Old saves: PR 1 companion `gear` is returned to the bag and an ability is assigned (`syncParty`).
- **Pet: Bori the Shiba** (Stray Shiba card, nudged early: 35% in expeditions 1–2).
  - HP 14. Can carry one item.
  - Each room: 15% fetches junk or loot · 10% sulks (no help that room) · 8% buries its carried item.
  - Buried items and items lost when the pet dies resurface in a future life as keepsakes.
  - It must be alive for the hidden ending.

---

## 8. UI/UX & Asset Rules (UI·에셋 규칙)

- **Fixed-aspect game frame (`src/utils/frame.ts`):** the whole UI renders into a **1440 × 860 virtual canvas**
  (`#game-frame`) centered in a full-viewport shell (`#070b14`, `overflow: clip`). `useFrameScale()` sets
  `scale = min(innerWidth / 1440, innerHeight / 860)` on `resize` / `ResizeObserver` and the frame gets
  `transform: scale(s)` (origin center), so window size and browser zoom never change proportions, and the page
  never scrolls. Verified at 1920×1080 (×1.256), 1366×768 (×0.893), 1280×720 (×0.837), 2560×1080 and
  1000×900: aspect stays 1.674, frame and Main Stage centers equal the viewport center, zero page scrollbars.
  - Because the frame is transformed, every `position: fixed` overlay (roll overlay, modals, tooltip, ending)
    is laid out inside the frame and scales with it. Use frame pixels, never `vh` / `vw`; convert viewport
    rects with `toFrame()` (the hover tooltip does).
  - The frame scale is fractional; sprites stay integer multiples **of frame pixels** (64 / 128 / 192 px dice,
    2× / 3× sprites).
- **Layout inside the frame:** header (48 px, full frame width: MULTI-LIFE, era badge, Expeditions x/5,
  Room x/7, coins, dungeon rerolls, life rerolls, Reincarnate) · then three columns **340 | 760 | 340**:
  - **Left (340):** character panel.
  - **Center (760, the frame's exact horizontal center):** the Main Stage (room view) above the 312 px
    encounter / dice / combat action panel.
  - **Right (340):** run status (dungeon, room, luck ×, dice, rerolls, modifier / route), active blessings &
    curses, the adventure log (newest at the bottom, no scrollbar), and the **bookmark tabs** on the frame's
    right edge (Compendium / Dice Skins / Synthesis / Settings).
- **Zero-scroll left panel** fits the 812 px column with no scrollbar, even in the worst case (2 companions +
  pet, full 24-slot bag). Top to bottom:
  1. Hero: name, birth, element, ATK/DEF/SKL/EVA, **2× HP/MP bars**.
  2. **1×5 stats** + the equipped die (LUK badge, dice count, dungeon rerolls x/3, life rerolls).
  3. **Equipment doll** (helmet / weapon / armor / accessory / bag) with the **3 relics as a 1×3 column** to
     its right.
  4. One-row party (2 slots, empty ones dashed) & pet (click to inspect passives).
  5. **4×6 backpack**, with Sort / Synthesis / Scrap All in its header.

  The selected-item card floats beside the panel; Left Behind opens from the 📦 button.
- **Center stage:** the room backdrop with pixel props **blended into the background** until a Scout success
  lights them (glow by container rarity). Also shows jackpots, cut-ins, and the hub 3-card draw. Dice render
  only in the full-screen roll overlay (§3); the bottom panel shows compact result chips.
- Interaction:
  - drag & drop to move, equip or unequip;
  - drop onto a matching copy to synthesize;
  - double-click to equip;
  - right-click to use;
  - hover for item tooltips.
- Juice: hit-stop, shake and flashes (shake and flashes can be turned off in Settings), floating numbers,
  coin/gem vacuum, a Web Audio synth (no audio files).
- **Pixel art:** always `image-rendering: pixelated` and **integer scaling only** (2×, 3×, 4×… of frame pixels).
- **Assets:**
  - **Original generated art is committed:** `public/assets/game/dice/` and `public/assets/game/props/`
    (`scripts/generate-pixel-assets.py`).
  - Aseprite exports in `public/assets/**` are committed.
  - **Licensed LimeZu art stays local only:** `public/assets/sprites/` and the rest of `public/assets/game/*`
    are git-ignored; the game falls back to procedural sprites when they are missing.
- **Persistence (localStorage):** `multilife.legacy`, `multilife.compendium`, `multilife.rerolls`,
  `multilife.settings`. A run itself is not saved, so a page reload starts a new life (in dev, Vite hot reload
  keeps the run). Every loader is hardened: bad or old data falls back safely.
