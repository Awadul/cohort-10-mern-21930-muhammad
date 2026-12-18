# Landing page — goal, design mechanisms, state

Scope: `frontend/src/pages/LandingPage.tsx`, `LandingPage.module.css`, `frontend/src/components/landing/*` (including `LandingHeroScene.tsx`), `frontend/index.html`, `frontend/public/og-image.png`, `frontend/public/robots.txt`.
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
- **Layout:** max `1160px` content width, page flow is hero (with the header inside it) → feature tabs → how it works → pinned CTA → footer with `PinnateMark`. On the landing page the sticky `64px` header is submerged in the hero (`PublicTopNav variant="night"`): transparent over the navy at the top with a light mark and light links, then a navy glass bar after scroll. The header overlaps the hero with a negative bottom margin, and `heroSticky` adds top padding for it.
- **Hero scene layout:** `.heroSticky`/`.heroTrack` set the scroll frame at `100svh`. `.deskStage` sits at the bottom-right inside the hero (`bottom: 72px`). The hero is a clean navy night scene built in code (`LandingHeroScene.tsx`): navy vertical gradient, a wide low horizon glow, seeded twinkling stars, and rare shooting stars (after 21st.dev "Starry Sky Background"). It has no grid, no round glow discs, and no grain. Hero copy, buttons, and the card read-out are light on navy. A short bottom gradient (`64px`) fades only the bottom edge of the navy into the page paper so there is no hard bottom edge, and all hero content stays above it (`heroSticky` bottom padding `104px` desktop, `88px` mobile) so text is never washed out. Below `768px`, the page stacks normally with the same navy scene.
- **Signature figure** (`LandingCardStack.tsx`): three pastel cards (sage/sand/lavender) in a fanned rest pose. Pointer hover or click lifts a card and parts its neighbours. The stagger slider sets the spread (0.4 / 0.8 / 1.2). A read-out shows `card N: label` or `rest`.
- **Motion:** framer-motion with `MotionConfig reducedMotion="user"` and `EASE_TACTILE` (`cubic-bezier(0.16, 1, 0.3, 1)`). Only three motions remain: the hero entrance, the scroll thread, and the tab switch (a direct reply to a click). How-it-works and the pinned CTA are static, with no scroll fade-ins. With reduced motion, the card stack stays in its static rest pose and skips the tab order.
- **Anti-slop pass (frontend-design skill):** plain copy without stacked em dashes; how-it-works is a flat three-column sequence with a top ink rule and no repeated white cards; the pinned CTA has only the pin (the decorative tape is removed); feature preview frames use `radius-md` and `--shadow-sm`; middle-dot meta strings use plain commas.
- **Accessibility:** card stack is a `group` with `button` cards (`aria-pressed`, names like "To Do, card 1 of 3"). Keyboard: Tab, Enter/Space to lift or release, arrow keys/Home/End to move focus. The read-out is `aria-live="polite"`. Decorative mint card and dock preview are `aria-hidden`. Tabs, CTAs, and links have 2px ink `:focus-visible` rings. Icon stroke is 1.5 and sizes are 14–16px.
- **Performance:** `BoardVisual`, `ProgressVisual`, and `CommandsVisual` load through `React.lazy` and `Suspense` (separate `LandingVisuals` chunk). `LandingInteractiveScratchpad` stays eager because the landing test finds its input right after a tab click.
- **SEO and sharing** (`frontend/index.html`): meta description, theme colour, Open Graph tags, Twitter card tags, and a 1200×630 share image at `public/og-image.png`. `og:image` and `twitter:image` currently use the relative path `/og-image.png`; there is no `og:url` until a production domain exists. `public/robots.txt` allows crawlers.
- **Font loading:** Google Fonts CSS is preloaded and loaded without blocking first paint, with a `<noscript>` fallback.
- **Guardrails:** global `overflow-x: clip`, no `transition: all`, 4px spacing grid, `overflow-wrap: break-word`, `min-width: 0` on headings. Plain Pinnate vocabulary only (no "Desk", "Tack", "Cloud Desk").

## State (after the night header and anti-slop pass)

- The plan docs, robots.txt, font loading fix, and Lighthouse results are committed and pushed to `origin/develop`. The navy night hero replaces the generated scene image.
- Frontend build (tsc + vite) passes. `LandingPage.test.tsx` and `PinnateMark.test.tsx` pass (4/4).
- Lighthouse on the production build (`vite preview`, mobile emulation, before the night hero change): performance 76, accessibility 100, best practices 100, SEO 100. Metrics: FCP 2.8 s, LCP 3.3 s, TBT 430 ms, CLS 0.001.
- The hero, submerged header, feature tabs, how-it-works columns, and pinned CTA were viewed in the browser at 1280px. The mobile layout and reduced-motion state were not viewed.
- Keyboard steps and the share image preview on social platforms were not tested in a browser or a scraper.

## How far along

Plan items: **6 done, 1 decided, 1 partial, 1 blocked on material, 1 not started (optional).**

| Plan | What | Status |
|---|---|---|
| P1 | Signature card-stack figure in hero | Done (`99931ef`, keyboard added in `c870b51`) |
| P2 | Scene-hero layout | Done: layout (`d72744b`); navy night hero scene in code (`LandingHeroScene.tsx`) with bottom fade into paper |
| P3 | Social proof slot | Blocked: needs real count, one named quote, and 2–3 logos |
| P4 | Tabs vs alternating sections | Decided: keep tabs (test stays intact); no analytics to compare |
| P5 | Mobile hero simplification | Done (`b1ae7f1`) |
| P6 | Focus and keyboard polish | Done (`b1ae7f1`); card stack keyboard added (`c870b51`) |
| P7 | Copy audit | Done: no change needed; new copy stays within product truths |
| P8 | Reduced-motion parity | Done (`99931ef`) |
| P9 | Story video | Not started; optional, needs a user decision |
| P10 | Performance | Partial: visuals code-split (`48d2826`), fonts non-blocking, `robots.txt` added, Lighthouse run (perf 76, a11y/BP/SEO 100); scratchpad and hero stack stay eager |

Extra work completed outside P1–P10:

- Unslop polish pass (`b50909e`).
- Hallmark floor fixes (`ce1902d` and earlier).
- How-it-works section, footer brand mark, mobile footer fix (`dcc3085`, `2867cb4`).
- Landing plan docs (`adb5495`, `f916d9c`, `7496476`, `82b125f`, `3453523`).
- Keyboard support and SEO/social share tags (`c870b51`).
- Navy night hero scene (replaces the generated image), submerged night header, anti-slop pass across all sections, `robots.txt`, non-blocking fonts, Lighthouse run.

Rough progress: core landing work is about 80% done. The remaining gap needs outside input or is optional: real proof material (P3), a decision on the story video (P9), the production URL for absolute share tags, and two performance options that touch the landing test or slow connections (P10).

## Remaining plan details

### P2 — Scene hero (done)
The generated image was removed because it did not match the site theme. The scene is now built in code in `LandingHeroScene.tsx` with navy night colours, stars, and rare shooting stars. The header sits inside the hero, and `.heroTrack` fades to paper at the bottom so there is no hard border.

### P3 — Social proof (blocked)
Add a quiet proof row only when real data exists. Ask for: real customer count, one quote with a name, and 2–3 logos the user may show. Do not fabricate.

### P9 — Story video (optional)
Create a short shareable story only if the user wants one. No code impact.

### P10 — Performance (left)
Lighthouse mobile on the production build: performance 76, accessibility 100, best practices 100, SEO 100 (FCP 2.8 s, LCP 3.3 s, TBT 430 ms, CLS 0.001). Done: non-blocking Google Fonts, `robots.txt`, lazy visuals. Left: lazy-loading the hero card stack on slow connections, and lazy-loading `LandingInteractiveScratchpad` (needs user approval to change `LandingPage.test.tsx`).

## Decision points for the user
1. Provide real proof material for P3, or skip the section.
2. Decide on the P9 story video.
3. Provide the production URL so `og:image` and `og:url` can be full URLs.
4. Approve a change to `LandingPage.test.tsx` if the scratchpad should lazy-load.

## Out of scope (per DESIGN.md / product truths)
- Custom stage names, due dates, reminders, streaks (not implemented).
- Dark mode (DESIGN.md defines only light paper/ink).
- Custom themes beyond Calm Pinboard.
- Inventing metrics, testimonials, or logos.
