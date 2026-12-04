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

## Loot

### Drop tables (per item, LUCK F)

| Table | Common | Rare | Epic | Unique | Legendary | Mythic |
| --- | --- | --- | --- | --- | --- | --- |
| standard | 56.5 | 21.5 | 14 | 6.5 | 1 | 0.5 |
| rareSafe | 0 | 63 | 25 | 10.4 | 1.2 | 0.4 |
| highRarity (High-Risk zones) | 20 | 30 | 22.5 | 14 | 10 | 3.5 |
| secret (6-6-6 vault) | 0 | 22 | 25 | 25 | 18 | 10 |
| mythic (Mythic Box) | 0 | 0 | 0 | 0 | 0 | 100 |

Standard rooms are furnished from clothes / bag / drawer / desk, plus a Rare Safe in 10% of rooms
(`STD_RARE_SAFE_CHANCE`). A whole standard room therefore lands on the **design table**:
**Common ≈53.5% · Rare ≈23%** · Epic ≈14.5% · Unique ≈6.5% · Legendary ≈1% · Mythic ≈0.5% at LUCK F.

### LUCK

- Loot multiplier `L` is **linear in grade**: F 1.0× · B 1.7× · A 2.4× · S+ **3.2× hard cap** (D ≈ 1.35×).
  It is decoupled from the exponential combat power curve (`2^(tier/3)`).
- `L` is applied **only as a multiplicative weight factor** (`adjustedTable`): Legendary & Mythic ×L,
  Unique & Epic ×√L; the remaining share is renormalised over Common/Rare. Never added flatly.
- Modifiers: Blood Moon ×1.5, 6-6-6 / Anomaly loot boost ×1.25, reroll cracks ×0.75/0.6/0.45 — the total is still capped at 3.2.

### Verified rates (Vite SSR simulation, `genRoom` + `genContainer`)

| Scenario | Common | Rare | Epic | Unique | Legendary | Mythic |
| --- | --- | --- | --- | --- | --- | --- |
| Standard @ F (200k drops) | 53.8% | 23.5% | 14.5% | 6.6% | 1.0% | 0.6% |
| Standard @ D (200k drops) | 51.8% | 22.3% | 16.0% | 7.8% | 1.4% | 0.8% |
| Standard @ S+ (200k drops) | 43.9% | 18.5% | 20.8% | 11.8% | 3.2% | 1.7% |
| Bio Lab @ S+ (200k drops) | 7.1% | 10.7% | 14.2% | 24.8% | 32.0% | 11.2% |

First room of a standard dungeon at LUCK D (300k rooms, ≈5 drops/room): ≥3 Legendaries **0.0027%**,
≥3 Legendary-or-Mythic **0.0087%** (target < 0.01%).

### Fixed-rarity sources (intentional jackpots)

5-5-5 (Legendary item) · 🍀×3 Fortune synergy (Legendary item) · 🔍×3 Scout synergy (High-Tier Vault) ·
Psychic Lottery card success/crit (Legendary/Mythic) · Glowing Stone crit (Legendary relic) · 6-6-6 Secret Room.

## Left panel (zero scroll)

Fits 100vh at 1920×1080 and 1600/1440×900 with no vertical scrollbar, even with 5 companions + pet,
curses, a full 24-slot bag and the selected-item card open:
hero (HP/MP, inline blessing & curse chips) · 1×5 stats + equipped die · Equipment doll with the **3 relics
as a 1×3 column to its right** · one-row party & pet · 4×6 backpack (sort / synthesis / scrap in its header).
The selected-item card floats beside the panel and Left Behind opens from the 📦 button, so neither takes panel height.
