# Multi-Life

Deterministic, JSON rule-based TRPG roguelite (reincarnation loop, 5 × 7-turn expeditions, forced final boss).
**See `docs/GAME_DESIGN_BIBLE.md` for full specs, exact formulas and drop tables** (keep it in sync with code).

## Stack & commands

Vite + React + TypeScript + Tailwind v4 (`@tailwindcss/vite`, `@import "tailwindcss";` in `src/index.css`).

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server at http://127.0.0.1:5173/ (bound to IPv4; preview uses 4173) |
| `npm run build` | `tsc -b` type-check + build to `dist/` (must pass with zero errors) |
| `npm run lint` | oxlint (must pass with zero warnings) |
| `npm run export:assets` | Aseprite → `public/assets/` (local only, needs Aseprite) |

Deploy: pushing to `main` on `karlananding/Multi-Life` auto-deploys on Vercel (`npm run build`, `dist/`).

## Key paths

```
src/utils/engine.ts   grades, dice, checks, DROP_TABLES/adjustedTable, synthesis, combat faces, elements
src/game/rules.ts     derive(), hero birth, containers/rooms, curses, companions, enemies, drawDungeonCards
src/game/actions.ts   every player action (ACTIONS) — fn(d, fx, ...args), bound in game/bind.ts
src/data/             modernData.ts (items, enemies, dungeons, cards, perks), eras.ts
src/types/game.ts     GameState / save shape
src/game/persist.ts   localStorage legacy / compendium / rerolls (hardened loaders)
src/components/       UI (LeftPanel, Stage, Panels, RightWing, DungeonDraw, modals…)
docs/                 GAME_DESIGN_BIBLE.md
```

## Invariants

- **Zero runtime LLM / AI service calls.** All logic is rule data + seeded RNG.
- State updates go through App's `update((d, fx) => …)` (structuredClone → action → `syncParty`); actions mutate
  the draft and push juice into `fx`. New state fields must be optional or migrated (old saves must never crash).
- LUCK is a multiplicative weight factor applied only in `adjustedTable` (diminishing curve, `LUCK_CAP` 1.8×).
- Containers scale by slot count only (every slot rolls the dungeon table); Mythic Box spawn is a flat 0.5%.
- Encounter cards match the 3 Stage-2 dice symbols 1:1. Scout rolls activate 0–3 containers, never twice.
- Party cap is 2 (`PARTY_MAX`). Every dice roll plays in the full-screen `RollOverlay` (fx `roll`); big dice render
  only there (panels use `DieBadge` chips). Checks are the **pure 3D6 sum** vs DC 9–14 — no stat/flat `+N` bonus.
- Hub expedition choice is the dice-rolled 3-card draw in the center stage (no dungeon list).
- UI renders in a fixed **1440×860 frame** scaled by `min(w/1440, h/860)` (`utils/frame.ts`); columns 340 | 760 | 340,
  Main Stage dead-center. No `vh`/`vw` inside the frame (fixed overlays live in frame px; use `toFrame()`). Zero scrollbars.
- oxlint `only-export-components`: keep non-component exports out of `.tsx` component files.
- Pixel art: `image-rendering: pixelated`, **integer** scaling only (in frame px).
- Assets: commit Aseprite exports and the generated `public/assets/game/dice/` + `props/`.
  **Never commit licensed LimeZu art** (`public/assets/sprites/`, other `public/assets/game/*` are git-ignored).
