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
- Loot: per-item drop tables in `engine.ts` (`DROP_TABLES`); LUCK is a linear multiplicative weight
  factor (1.0× at F → 3.2× cap at S+) applied in `adjustedTable` only. Standard rooms ≈ Common 53.5% / Rare 23%.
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
docs/                GAME_DESIGN_BIBLE.md (rules, drop tables, hub 3-card selection)
src/                 React + TypeScript app (main.tsx, App.tsx, index.css)
index.html           Vite entry
vite.config.ts       Vite config (React + Tailwind plugins)
```
