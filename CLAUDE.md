# Multi-Life

## Tech Stack

- **Vite** (build tool / dev server)
- **React** + **TypeScript**
- **Tailwind CSS** (v4, via `@tailwindcss/vite`; imported with `@import "tailwindcss";` in `src/index.css`)

The game is a **deterministic, JSON rule-based TRPG roguelike**. All game logic runs from
JSON rule data and seeded randomness in the client. There are **zero runtime calls to external
LLM APIs** (or any other AI service) — do not add any.

## Game rules at a glance

Full reference: `docs/GAME_DESIGN_BIBLE.md` (keep it in sync with rule changes).

- **Hub expedition selection is a dice-rolled 3-card choice in the center stage** (no dungeon list):
  roll 3D6 → `drawDungeonCards` deals 3 Dungeon Cards weighted by the roll and progress (High-Risk zones
  only from expedition 3 on 12+/16+, triples add an 🌀 Anomaly). Each card shows name, risk glow, 7 Turns,
  loot/stat focus and a hazard warning. Rerolling the cards spends 1 of the next dungeon's 3 rerolls.
- **Every dice roll plays in the full-screen `RollOverlay`** (fixed, z-50, ~150ms fade, backdrop
  `grayscale(85%) brightness(0.45)`, 192px dice that wrap for 5+; click / Space / Enter skips). Actions emit
  `{ kind: 'roll' }` effects — never draw roll animations inside a panel.
- **Encounter cards match the dice 1:1** (`dealCards`): the 3 counted dice each deal one card of exactly their
  symbol. Train is a rarer die face (`SYMBOL_WEIGHT` 0.5); Train stat weights STR/VIT/AGI/INT 1.0, LUCK 0.35.
- Loot: per-item drop tables in `engine.ts` (`DROP_TABLES`); LUCK is a multiplicative weight factor with
  diminishing returns (F 1.0× · D 1.36× · B 1.61× · S+ **1.8× cap**) applied in `adjustedTable` only; synthesis
  LUCK bonus max +5%. Standard rooms ≈ Common 53.5% / Rare 23%.
- Containers scale by **grid slots only** (1×1 → 1×2 → 2×2 → 2×3 → 3×3); every slot rolls the dungeon's base table.
  The Mythic Box is a flat 0.5% per room, never multiplied by LUCK.
- Scout activates **0–3** room containers by roll (1-1-1 → 0, low → 1, solid → 2, high / 6-6-6 → 3); activated or
  looted ids are tracked in `DungeonRun.activated` and never activate twice.
- **Party: 2 companion slots** (`PARTY_MAX`); `syncParty` trims older 3–5 companion states. Leadership = +30% HP/ATK.
- Left panel must fit 100vh at 1080p/900p with no vertical scrollbar (relics are a 1×3 column beside the equipment doll).

## Asset Pipeline

1. Edit source art in `raw_assets/**/*.aseprite` (or `.ase`), e.g. `raw_assets/characters/hero.aseprite`.
2. Run `npm run export:assets` locally. `scripts/export-aseprite.js` finds Aseprite
   (`ASEPRITE_PATH` env var first, then standard Program Files / Steam locations, including Steam
   library folders) and exports each file as a packed sprite sheet + JSON array data
   (with tags, layers and slices) to `public/assets/`, mirroring the subfolders:
   `public/assets/characters/hero.png` + `hero.json`.
3. **Commit the generated `public/assets/*.png` and `*.json` files.** The build never runs
   Aseprite (no prebuild/postinstall hook), so CI/Vercel only uses the committed exports.

Pixel art rules:

- Always render pixel art with `image-rendering: pixelated` (applied globally to `img` and
  `canvas` in `src/index.css`; a `pixelated` Tailwind utility is also available).
- Always scale sprites by **integer** factors (2x, 3x, 4x…), never fractional.

## Deployment

Pushing to the GitHub `main` branch (`karlananding/Multi-Life`) triggers an automatic
deployment on **Vercel** (`npm run build`, output `dist/`).

## npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |
| `npm run export:assets` | Export Aseprite sources to `public/assets/` (local only, needs Aseprite) |

## Folder layout

```
raw_assets/          Aseprite source files (characters/, items/, tiles/)
public/assets/       Exported sprite sheets (.png) + data (.json) — committed
scripts/             Tooling (export-aseprite.js)
docs/                GAME_DESIGN_BIBLE.md (rules, dice overlay, encounters, drop tables, containers, party)
src/                 React + TypeScript app (main.tsx, App.tsx, index.css)
index.html           Vite entry
vite.config.ts       Vite config (React + Tailwind plugins)
```
