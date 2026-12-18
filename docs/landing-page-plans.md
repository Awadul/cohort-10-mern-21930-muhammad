# Landing page — goal, design mechanisms, state

Scope: `frontend/src/pages/LandingPage.tsx`, `LandingPage.module.css`, `frontend/src/components/landing/*`, `frontend/index.html`, `frontend/public/og-image.png`.
Locked design system: `DESIGN.md` ("Calm Pinboard"). Tests in `frontend/src/__tests__/LandingPage.test.tsx` and `PinnateMark.test.tsx` must stay green.

## Goal

The landing page must turn a first-time visitor into a first note or an account, without hype.

1. **Say what Pinnate is in one screen.** A calm place to capture rough thoughts, move plans from To Do to In Progress to Done, and see progress.
2. **Show the product, do not describe it.** The hero card stack, feature tabs, live Scratchpad preview, and how-it-works steps show real behavior.
3. **Give two clear paths.** "Get started" goes to `/signup`; "Try Scratchpad" goes to `/scratchpad` with no account.
4. **Keep the brand promise.** Calm paper-and-ink look. No streaks, guilt, or urgency.
5. **Stay honest.** No invented metrics, quotes, logos, or features that do not exist (fixed three stages, no due dates or reminders).

## Internal design mechanisms

- **Tokens and color rules** (`frontend/src/styles/global.css`, `DESIGN.md`): paper `#fafafa`, ink `#18181b`, pastel note surfaces. Blue means activity and In Progress. Orange means Done only. Red means pushpin on pinned cards only. Text contrast stays at 4.5:1 or better.
- **Type:** Plus Jakarta Sans for headings and body (clamp scales, tight tracking, `text-wrap: balance`). JetBrains Mono for keycaps, read-outs, and numbers (`tabular-nums`).
- **Layout:** max `1160px` content width, sticky `64px` top nav per DESIGN.md, page flow is top nav → hero → feature tabs → how it works → pinned CTA → footer with `PinnateMark`.
- **Hero scene layout:** `.heroSticky`/`.heroTrack` set the scroll frame. `.deskStage` sits at the bottom-right and rises from the bottom edge (`bottom: -48px`). The `--hero-scene-image` CSS variable is the hook for the future scene image. Below `768px`, the page stacks normally.
- **Signature figure** (`LandingCardStack.tsx`): three pastel cards (sage/sand/lavender) in a fanned rest pose. Pointer hover or click lifts a card and parts its neighbours. The stagger slider sets the spread (0.4 / 0.8 / 1.2). A read-out shows `card N · label` or `rest`.
- **Motion:** framer-motion with `MotionConfig reducedMotion="user"` and `EASE_TACTILE` (`cubic-bezier(0.16, 1, 0.3, 1)`). The scroll thread, hero entrance, tabs, and pinned CTA use short settle motion. With reduced motion, the card stack stays in its static rest pose and skips the tab order.
- **Accessibility:** card stack is a `group` with `button` cards (`aria-pressed`, names like "To Do, card 1 of 3"). Keyboard: Tab, Enter/Space to lift or release, arrow keys/Home/End to move focus. The read-out is `aria-live="polite"`. Decorative mint card and dock preview are `aria-hidden`. Tabs, CTAs, and links have 2px ink `:focus-visible` rings. Icon stroke is 1.5 and sizes are 14–16px.
- **Performance:** `BoardVisual`, `ProgressVisual`, and `CommandsVisual` load through `React.lazy` and `Suspense` (separate `LandingVisuals` chunk). `LandingInteractiveScratchpad` stays eager because the landing test finds its input right after a tab click.
- **SEO and sharing** (`frontend/index.html`): meta description, theme colour, Open Graph tags, Twitter card tags, and a 1200×630 share image at `public/og-image.png`. `og:image` and `twitter:image` currently use the relative path `/og-image.png`; there is no `og:url` until a production domain exists.
- **Guardrails:** global `overflow-x: clip`, no `transition: all`, 4px spacing grid, `overflow-wrap: break-word`, `min-width: 0` on headings. Plain Pinnate vocabulary only (no "Desk", "Tack", "Cloud Desk").

## State (after commit `c870b51`)

- Working tree changes are committed and `origin/develop` is up to date at `c870b51`.
- Frontend build (tsc + vite) passes. `LandingPage.test.tsx` and `PinnateMark.test.tsx` pass (4/4).
- The page is visually checked on desktop (1280px) and mobile (375px) for the card stack, how-it-works section, and footer.
- Keyboard steps and the share image preview on social platforms were not tested in a browser or a scraper.

## How far along

Plan items: **5 done, 1 decided, 2 partial, 1 blocked on material, 1 not started.**

| Plan | What | Status |
|---|---|---|
| P1 | Signature card-stack figure in hero | Done (`99931ef`, keyboard added in `c870b51`) |
| P2 | Scene-hero layout | Partial: layout done (`d72744b`); scene image not generated, `--hero-scene-image` hook is ready |
| P3 | Social proof slot | Blocked: needs real count, one named quote, and 2–3 logos |
| P4 | Tabs vs alternating sections | Decided: keep tabs (test stays intact); no analytics to compare |
| P5 | Mobile hero simplification | Done (`b1ae7f1`) |
| P6 | Focus and keyboard polish | Done (`b1ae7f1`); card stack keyboard added (`c870b51`) |
| P7 | Copy audit | Done: no change needed; new copy stays within product truths |
| P8 | Reduced-motion parity | Done (`99931ef`) |
| P9 | Story video | Not started; optional, needs a user decision |
| P10 | Performance | Partial: visuals code-split (`48d2826`); scratchpad stays eager; no Lighthouse run yet |

Extra work completed outside P1–P10:

- Unslop polish pass (`b50909e`).
- Hallmark floor fixes (`ce1902d` and earlier).
- How-it-works section, footer brand mark, mobile footer fix (`dcc3085`, `2867cb4`).
- Landing plan docs (`adb5495`, `f916d9c`, `7496476`, `82b125f`).
- Keyboard support and SEO/social share tags (`c870b51`).

Rough progress: core landing work is about 70% done. The rest needs outside input or is optional: the hero image, real proof material, a decision on the story video, and a Lighthouse measurement.

## Remaining plan details

### P2 — Scene image (left)
Generate one wide calm paper/ink scene image with open space upper-left for the headline. Save it to `frontend/public/`, then set `--hero-scene-image: url('/hero-scene.jpg')` on the landing page. The layout is already in place. Keep reduced-motion and the mobile static stack.

### P3 — Social proof (blocked)
Add a quiet proof row only when real data exists. Ask for: real customer count, one quote with a name, and 2–3 logos the user may show. Do not fabricate.

### P9 — Story video (optional)
Create a short shareable story only if the user wants one. No code impact.

### P10 — Performance (left)
Run Lighthouse on mobile and record the score here. Consider lazy-loading the hero card stack on slow connections. Do not lazy-load `LandingInteractiveScratchpad` without user approval to change `LandingPage.test.tsx`.

## Decision points for the user
1. Retry the P2 hero image and provide any reference photos.
2. Provide real proof material for P3, or skip the section.
3. Decide on the P9 story video.
4. Provide the production URL so `og:image` and `og:url` can be full URLs.

## Out of scope (per DESIGN.md / product truths)
- Custom stage names, due dates, reminders, streaks (not implemented).
- Dark mode (DESIGN.md defines only light paper/ink).
- Custom themes beyond Calm Pinboard.
- Inventing metrics, testimonials, or logos.
