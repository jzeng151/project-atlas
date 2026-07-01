# Mind Atlas

A universe of knowledge. Galaxies are domains, stars are things known, and light is earned mastery — assessment-backed brightness, with darkness as the honest default.

## Run

```sh
npm install
npm run dev
```

`npm test` runs the suite (Vitest); `npm run build` produces the production bundle.

Click a galaxy to dive in; click a body to fly into its assessment encounter. Esc (or the button) flies one level back out. Drag to orbit, scroll/pinch to zoom; on touch, first tap magnifies and second tap dives. The `tuning` panel (top right) exposes spring, framing, magnify, and bloom parameters live.

## What's built (all six phases)

1. **Foundation** — universe view, cinematic dive in/out with spatial memory, shared spring system, seeded galaxies.
2. **Tactile** — gravitational hover-magnify (tunable radius/swell/push/spring) on both levels; two-tap touch equivalent.
3. **Meaning** — size = significance; light = derived mastery with provisional dimming for self-ratings; temperature scale (`model/mastery.ts` config); constellation edges; legend with fly-to-level cycling.
4. **Assessment** — fly into a body for a flashcard/quiz encounter drawn only from its approved deck; LLM question drafting (OpenRouter) behind an approve/edit/reject gate; the star brightens/cools live per answer; mastery moves by evidence (EMA, step 0.15); decay cools earned light past a grace period (`model/decay.ts`: 21d grace, 120d half-life, 0.35 floor); false confidence rings the body when evidence contradicts a self-rating.
5. **Substance** — full CRUD (edit panel), IndexedDB persistence behind one write-through choke point (`persist/wire.ts`), versioned JSON export/restore, staging area with ghost bodies drifting at galaxy edges.
6. **Population** — Obsidian/markdown/Notion folder import (notes→candidate bodies, wikilinks→edges, folders/tags→galaxy hints) and LLM gap discovery — all arriving as unconfirmed candidates in staging.

## Architecture notes

- **Browser SPA** (Vite + React 19 + R3F + three), local-first, no server. The OpenRouter key lives in localStorage (settings ⚙) and is only ever sent to api.openrouter.ai.
- **Trust model**: nothing untrusted acts on you until confirmed. Drafted questions can't assess you before approval; imported notes and LLM proposals can't join the universe before confirmation.
- **Brightness is always derived**, never stored: `lightFor(body, now)` applies the temperature scale, provisional dimming, and time decay at read time.
- **One persistence choke point**: every durable mutation flows through the two zustand stores; `persist/wire.ts` diffs record identity and mirrors to IndexedDB. Session state (nav, encounter, magnify, flags) is deliberately not persisted. A sync backend later replaces `persist/`, not the model.
- **Nav machine** (`state/nav.ts`): `universe ⇄ diving ⇄ galaxy ⇄ divingToBody ⇄ body` plus fly-out states; guarded, input frozen mid-flight; every dive awaits `ensureGalaxyLoaded` (hydration).
- **Motion DNA** (`motion/springs.ts` + `motion/useGravity.ts`): one spring integrator drives camera flights, fades, blooms, and the magnify field.

## Known limits (deliberate)

- Decay recomputes per render/mount, not per animation frame — its timescale is days.
- `masterySource: 'decayed'` is never written; decay is derived at read time instead.
- False-confidence rings are session-transient; the dimmed earned mastery is the durable record.
- Cross-galaxy body links from imports are dropped (the edge model is universe|galaxy).
- Hot-swapping primary pointer (hybrid laptops) follows the `(pointer: coarse)` media query.
