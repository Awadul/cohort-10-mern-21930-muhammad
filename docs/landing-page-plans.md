# Landing page plans (Pinnate)

Scope: `frontend/src/pages/LandingPage.tsx`, `LandingPage.module.css`, `frontend/src/components/landing/*`. Locked design system: `DESIGN.md` ("Calm Pinboard"). Tests in `frontend/src/__tests__/LandingPage.test.tsx` must stay green.

## Already done
- Unslop polish pass (icon stroke 1.5, 4px grid, type scale) — commit `b50909e`.
- Hallmark floor: `overflow-x: clip`, no `transition: all`, focus-visible, reduced-motion — commits `ce1902d` and earlier.
- How-it-works 3-step section + hallmark floor polish on heads + brand mark in footer — commit `dcc3085`.
- P5 mobile hero simplification + P6 focus polish — commit `b1ae7f1`.
- P1 signature card-stack figure in hero (React + framer-motion) — commit `99931ef`. (P8 reduced-motion parity included: static rest pose under prefers-reduced-motion.)
- P2 scene-hero layout (mint card + dock rise from bottom edge; image pending generation) — commit `d72744b`.
- P10 performance: code-split Board/Progress/Commands visuals via React.lazy — commit `48d2826`. (Scratchpad kept eager to keep LandingPage test passing.)

## Proposed plans (prioritized)

### P1 — Hairline figure as the hero "moment" (signature)
- **Why:** unslop requires one bright element per screen; current hero has a mint card but no rendered object. Hairline figure is the planned signature detail.
- **Concept (chosen):** a stack of note cards (Riffle answer). Object = a small stack of pastel note cards (sage/sand/lavender). Pointer picks one card; it stands up; neighbours part outward. Read-out: `card 3 · In Progress` (or `rest`). Slider drives the stagger (0.4 / 0.8 / 1.2). Rest pose is a slightly fanned, composed stack (not flat).
- **Build:** follow `hairline-create` skill: write `pinnate.js` in a scratch dir, run `build.mjs`, `validate.mjs`, `look.mjs` (Playwright available). Publish `hairline-pinnate.html` to `frontend/public/` and embed via iframe in `LandingHero` (right column) with a React wrapper that passes `?play=1` optionally.
- **Guardrails:** single self-contained HTML file; no edits to kernel/bench; validate exits 0; look sheet reviewed. Keep iframe `aria-hidden` and provide text fallback.
- **Risk:** medium (new artifact, embedding). Tests unaffected (text unchanged).
- **Effort:** 1-2 sessions.

### P2 — Scene hero (unslop layout)
- **Why:** strongest landing hero per unslop is a full-bleed scene image with headline on calm space and product view rising from bottom.
- **Plan:** generate one wide scene image (paper/ink world, calm empty upper-left for text) via image tool; place as hero background; move the mint card + dock preview to rise from bottom edge (`margin-top: -...`, overflow visible). Keep max 1160px container and sticky 64px nav per DESIGN.md.
- **Guardrails:** only if user approves image generation (cost). Keep `prefers-reduced-motion`. No gradient text.
- **Risk:** medium (layout restructure). Test text unchanged.
- **Effort:** 1 session + image.

### P3 — Social proof slot (needs real material)
- **Why:** hallmark #8 forbids invented metrics/logos/quotes. Currently no proof section.
- **Plan:** add a quiet "Used by / loved by" row only when real data exists. Until then, keep a visibly-marked placeholder `[customer count]` or remove. Ask user for: real customer count, one quote with name, 2-3 logos they may use.
- **Risk:** low. Do not fabricate.
- **Effort:** blocked on user material.

### P4 — Feature tabs → alternating sections (A/B)
- **Why:** current tabs hide 3 of 4 visuals; 21st.dev patterns favor visible, scrollable sections.
- **Plan:** option A keep tabs (current). Option B convert to 4 alternating left/right sections reusing `BoardVisual`, `ProgressVisual`, scratchpad, commands. Measure: which yields higher CTA clicks (needs analytics — out of scope; manual observation).
- **Guardrails:** keep tab test passing or update test with user approval (tests must stay intact — prefer keeping tabs).
- **Risk:** medium (test changes). Default: keep tabs; document as option.

### P5 — Mobile hero simplification
- **Why:** current hero stacks; mint card + dock may be dense on phones.
- **Plan:** on `< 768px`, show only the mint card (hide dock preview) and reduce card padding. Already partial; verify in browser.
- **Risk:** low.
- **Effort:** small.

### P6 — Keyboard/focus polish (hallmark floor)
- **Why:** tab buttons and CTA links need visible focus rings; global `:focus-visible` covers, but landing `.tabBtn` has no `:focus-visible` override (relies on global 2px ink ring — OK). Verify color contrast of focus ring on pastel surfaces.
- **Plan:** add `:focus-visible` to `.tabBtn`, `.primaryCta`, `.secondaryLink` with 2px ink ring + 2px offset; ensure no outline on mouse focus (already global).
- **Risk:** low.
- **Effort:** small.

### P7 — Copy audit (unslop copy pass)
- **Why:** ensure no hype words, trailing periods on short strings, unverified claims.
- **Plan:** review all landing strings against unslop copy rules. Current strings already compliant. Add a lint checklist to PR template. No code change needed unless new copy added.
- **Risk:** none.

### P8 — Hairline + reduced-motion parity
- **Why:** Hairline figure must respect `prefers-reduced-motion` (static rest pose only). Ensure iframe wrapper hides animation under reduced motion or loads a static SVG fallback.
- **Risk:** low (part of P1).

### P9 — Story video (unslop, optional)
- **Why:** optional marketing asset. Build `unslop-story/story.html` + render via `story.mjs`. Only if user wants shareable content.
- **Risk:** none to code. Effort: medium.

### P10 — Performance
- **Why:** framer-motion + lazy? Landing is eager.
- **Plan:** code-split `LandingInteractiveScratchpad` and visuals with `React.lazy` + Suspense; ensure hero renders without JS for first paint (SSR not available — Vite SPA). Defer non-critical. Measure with Lighthouse.
- **Risk:** low-medium. Effort: small.

## Decision points for the user
1. Approve P1 concept (Riffle stack of cards) or pick another object/gesture.
2. Approve P2 image generation (cost) and provide any reference photos.
3. Provide real proof material for P3 (count, quote, logos) — otherwise skip.
4. Choose P4 option (keep tabs vs alternating sections).
5. Confirm push of local commits (`b50909e`, `dcc3085`) to origin/develop.
6. Approve P9 story video.

## Out of scope (per DESIGN.md / product truths)
- Custom stage names, due dates, reminders, streaks (not implemented).
- Dark mode (DESIGN.md defines only light paper/ink).
- Custom themes beyond Calm Pinboard.
- Inventing metrics, testimonials, logos.
