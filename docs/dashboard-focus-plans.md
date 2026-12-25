# Dashboard focus plan — less distraction, more focus

Scope: `/dashboard` in `frontend/src/pages/DashboardPage.tsx`, `DashboardPage.module.css`, and the parts it uses: `Layout.tsx` / `Layout.module.css`, `BentoStatsBar.tsx`, `ExportImportActions.tsx`, `ViewModeToggle.tsx`, `SearchBar.tsx`, `QuickAddBar.tsx`, `NoteCard.tsx` / `NoteCard.module.css`, `UndoToast.tsx`, `MobileNavDock.tsx`, `TagFilterBar.tsx`.
Locked design system: `DESIGN.md` ("Calm Pinboard"). Existing tests must stay green unless the user approves a change.

## Goal

The dashboard must help the user add a note or continue one task, with little between them and their notes.

1. **Fewer rows above the notes.** The page title, controls, notices, and stats must not push the notes far down the page.
2. **One clear next action.** New note and quick add are easy to find. They are not repeated in two places at once.
3. **Quiet notices.** Errors are clear. Routine messages do not steal focus or shift the page.
4. **No time pressure.** Undo is calm and does not tick down in front of the user.
5. **A focus mode the user controls.** The user can hide the side chrome when they want to work on notes only.
6. **Keep the brand promise.** No streaks, guilt counters, pop-ups, sound, or attention tricks.

## Standards used

These are the international rules and guides for low-distraction interfaces. Each plan item cites the part it uses.

- **WCAG 2.2 AA** (W3C, also the base of **EN 301 549** for public sector software in the EU): https://www.w3.org/TR/WCAG22/
  - 2.2.2 Pause, Stop, Hide: moving or auto-updating content needs a pause, stop, or hide control.
  - 2.3.3 Animation from Interactions: motion caused by a click must be possible to turn off.
  - 1.4.13 Content on Hover or Focus: hover content must be dismissible, hoverable, and persistent.
  - 2.4.3 Focus Order, 2.4.7 Focus Visible, 2.4.11 Focus Not Obscured.
  - 2.4.6 Headings and Labels, 3.2.1 On Focus, 3.2.2 On Input.
- **W3C COGA: Making Content Usable for People with Cognitive and Learning Disabilities** — Objective 5 "Help Users Focus": https://www.w3.org/TR/coga-usable/design_guide.html and https://www.w3.org/WAI/WCAG2/supplemental/objectives/o5-user-focus
  - Patterns used here: *Limit Interruptions*, *Make Short Critical Paths*, *Avoid Too Much Content*, *Provide Information So a User Can Complete and Prepare for a Task*.
  - Core rule: do not use content or elements that distract or interrupt, and remove content the user does not need.
- **ISO 9241-110:2020, Interaction principles** (ergonomics of human-system interaction): https://www.iso.org/standard/75258.html
  - *Suitability for the task*, *Controllability*, *Suitability for individualisation* (the user can adapt the interface to their needs), *Conformity with expectations*.
- **ISO 9241-210:2019, Human-centred design for interactive systems**: https://www.iso.org/standard/77520.html
  - Test changes with users, including users who are easily distracted, before calling them done.

## What the dashboard does now (audit, December 2026)

Order of content in `DashboardPage.tsx` before the first note card:

1. Page heading (`All Notes`, `#folder`, or `Pinned Notes`).
2. Offline / pending-sync bar (only when offline).
3. Status notice banner (`role="status"` or `role="alert"`) with action and Dismiss.
4. Controls row: SearchBar, ViewModeToggle (Grid / Stream / Board, three shown labels), Select button, More menu (Commands, Export, Import).
5. Mobile folder strip (below `768px`).
6. Selection bar (only in selection mode, after the first pick).
7. Quiet stats line: note count, pinned count, folder count. Two of these are also filter buttons.
8. Error banner (only on error).
9. Pinned heading and cards, then "Recent notes" heading and cards.
10. Floating Quick add pill (expands to input with a "Add to board" chip and board stage select).

Other chrome around the page:

- Sidebar: brand, collapse button, All Notes, Folders list with Add folder, Scratchpad, Progress, Archive, user name and email, Help (`?`), Log out. The sidebar can already collapse to an 80px rail; the state is saved in `localStorage`.
- Top bar: page title (shows the same title as the page heading), Help, New Note, avatar link to Profile.
- Mobile: bottom dock (Notes, Scratchpad, New note, Progress, Archive) plus top bar New Note and Help.
- Transitions: `FogTransitionOverlay` on route change; short motion on menus, modals, the editor, the undo toast, and card pin. Pinned cards swing once for 360ms when pinned. Loading skeleton pulses while notes load.
- Undo toast (`UndoToast.tsx`): `role="alert"`, 5s default, shows a `5s` countdown badge that updates every second, closes itself when it reaches zero.

Main problems:

- **Too many rows before the notes.** At least five rows (heading, controls, stats, section headings) sit above the first card. On a phone the folder strip adds one more.
- **Duplicated actions.** New Note is in the top bar and in the mobile dock. Help is in the sidebar, top bar (mobile), and keyboard help. The page heading repeats the top bar title.
- **Noisy controls.** Select and More sit in the main row with equal weight to Search and view mode. View mode shows three labels all the time.
- **Interruptive undo toast.** It is an alert, it ticks every second, and it removes the undo option after 5 seconds. That adds time pressure and a moving number (COGA *Limit Interruptions*; WCAG 2.2.2 for the auto-updating number).
- **Notice banners push content down** when they appear.
- **No focus mode** beyond collapsing the sidebar. The top bar, dock, and stats stay visible.

## Plan

Status: **P1, P3, P4, P5, P6, P8, P9 done. P2 and P7 needed no change (already true in the code). P10 needs user time.** Order is priority order.

### P1 — One compact top area before the notes (done)
**What:** Put the page title and the quiet stats on one line. Move Select into the More actions menu as "Select notes". Keep Search and ViewModeToggle in the main row. On phones, keep the folder strip. Keep the first note within one screen at 390px and 1280px.
**Why:** COGA *Avoid Too Much Content*; ISO 9241-110 *Suitability for the task* (the task is notes, not chrome). Fewer equal-weight controls means a shorter critical path.
**Files:** `DashboardPage.tsx`, `DashboardPage.module.css`, `BentoStatsBar.tsx`, `ExportImportActions.tsx`.
**Risk:** `DashboardPage.test.tsx` checks the heading and folder links, not Select, so it should stay green. `ExportImportActions.test.tsx` covers the menu and needs a check.

### P2 — Remove duplicate actions (done, no code change)
**What:** Remove the top bar "New Note" button below `768px` (the dock center button already does this). Hide the top bar Help button on desktop where the sidebar Help is visible. Do not remove the page heading: it is the `<h1>` landmark and tests use it. Keep `#folder` in the heading.

**Result:** `Layout.module.css` already hides `.newNoteButton` below `768px` and keeps `.mobileHelpBtn` hidden above `768px`. No change was needed.
**Why:** COGA *Make Short Critical Paths* and *Avoid Too Much Content*; one control per action.
**Files:** `Layout.tsx`, `Layout.module.css`.
**Risk:** `Layout.test.tsx` and `MobileNavDock.test.tsx` must stay green.

### P3 — Calm, single notices (done)
**What:** Show only the most important notice at a time: error > offline > status. Make routine status notices auto-clear after 6s and stay dismissible. Keep `role="alert"` for errors only; use `role="status"` for routine text. Keep the offline bar visible while offline. Do not stack banners.
**Why:** COGA *Limit Interruptions*: avoid interruptions that the user did not start. Errors still get attention.
**Files:** `DashboardPage.tsx`, `DashboardPage.module.css`.
**Risk:** Low. Check that the guest sync notice test paths still pass.

### P4 — Undo toast without pressure (done, test approved)
**What:** Change `UndoToast` from `role="alert"` to a polite announcement (`aria-live="polite"`, `aria-atomic="true"`). `role="status"` was dropped because ScratchpadPage has its own `role="status"` notice bar and its existing test expects one. Remove the per-second countdown badge and ticking. Pause the timer while the pointer or keyboard focus is on the toast. Raise the default to 10s. For delete and archive undo, keep the Undo button until the toast closes on its own or by Dismiss. Keep `durationMs` as a prop.
**Why:** WCAG 2.2.1 (time limit with an action must be adjustable or avoidable), 2.2.2 (auto-updating number), COGA *Limit Interruptions* (let the user control timing and extend timeouts).
**Files:** `UndoToast.tsx`, `UndoToast.module.css`, `UndoToast.test.tsx` (user approved).

### P5 — Focus mode (done)
**What:** Add a "Focus mode" toggle. When it is on, hide the sidebar, top bar, mobile dock, stats line, and folder strip. Keep the page title, notices, notes, search, and Quick add. Exit with `Escape` or a small visible "Exit focus mode" button with a 2px focus ring. Save the state in `localStorage` as `notes_focus_mode`. Show the toggle in the More menu and in the sidebar.
**Why:** ISO 9241-110 *Controllability* and *Suitability for individualisation*; COGA *Limit Interruptions* (the user can turn off extra content).
**Files:** `Layout.tsx`, `Layout.module.css`, `DashboardPage.tsx`, `DashboardPage.module.css`, `ExportImportActions.tsx`.
**Risk:** Focus order must stay correct and `Escape` must not clash with the editor, palette, or selection mode (WCAG 2.4.3, 3.2.1). Check existing Escape handlers first.

**Result:** `DashboardPage` owns the focus state and saves it as `notes_focus_mode`. It passes the state and toggle to `Layout` and the More menu in `ExportImportActions`. The sidebar and top bar hide with CSS, and the mobile dock, stats line, and folder strip do not render. `Escape` exits focus mode only when no editor, palette, menu, folder modal, or selection mode is open. Turning focus mode on moves focus to the "Exit focus mode" button.

### P6 — Quiet card actions on pointer devices (done)
**What:** On devices with a fine pointer, show the pin and More buttons at rest only on the focused or hovered card. Always show them on touch and when focused by keyboard. The revealed buttons must stay open while the pointer moves onto them, close with `Escape`, and not be announced late.
**Why:** Less visual noise per card; WCAG 1.4.13 (dismissible, hoverable, persistent); COGA *Avoid Too Much Content*.
**Files:** `NoteCard.module.css` (and small markup changes in `NoteCard.tsx` if needed).
**Risk:** Do not hide controls from keyboard users. `NoteCard.test.tsx` queries buttons by role, which jsdom does not hide with CSS, so it likely stays green. Check in a real browser.

### P7 — Motion audit for the dashboard (done, no code change)
**What:** Confirm the dashboard has no looping animation while idle. The global `prefers-reduced-motion` rule is present. Check `FogTransitionOverlay`, `ViewModeToggle` sliding pill, menu and modal open motion, and the loading skeleton pulse (static under reduced motion). Keep the 360ms one-time pin swing. Remove any motion that loops or runs without a user action.
**Why:** WCAG 2.2.2, 2.3.3; COGA *Limit Interruptions* (distracting backgrounds and moving content).
**Files:** none expected, or small CSS fixes.
**Risk:** Low. `PageTransition.test.tsx` must stay green.

**Result:** The audit found no loop while idle. `FogTransitionOverlay` hides its blobs when reduced motion is on and keeps only a veil fade. The view toggle pill moves only after a click. The loading skeleton pulse is steady and stops under the global `prefers-reduced-motion` rule. The pin swing and pin strike run once. No change was needed.

### P8 — Shortcut access to the main tasks (done)
**What:** Confirm the existing shortcuts (Q/T quick add, `Ctrl/⌘+K` palette, J/D card focus and archive, Z undo, `?` help). Add `/` to focus Search only if it does not clash with typing in inputs. List all shortcuts in `KeyboardHelpModal`.
**Why:** COGA *Make Short Critical Paths*: search, quick add, and new note in one key. WCAG 2.4.6 labels stay clear.
**Files:** hooks under `frontend/src/hooks/`, `KeyboardHelpModal.tsx`.
**Risk:** Single-key shortcuts are already gated by `shortcutPreferences`; keep that guard.

**Result:** All shortcuts already exist and are gated by `shortcutPreferences`. Added `T` next to `Q` in `KeyboardHelpModal` for quick add.

### P9 — Guardrails against new distraction (done)
**What:** Add a short checklist at the end of this doc for future PRs on `/dashboard`: no streaks, no pop-ups, no sound, no auto-updating timers, no new badges or counters that move, no hover-only controls, no content that shifts other content without the user's action. Every planned motion must have a reduced-motion fallback.
**Why:** ISO 9241-210 (keep the human-centred constraints in the cycle); keeps the Calm Pinboard promise.
**Files:** this doc (see the checklist below).

### P10 — Check with users
**What:** After P1–P6 ship, test with 3–5 users, including at least one who says they are easily distracted. Tasks: find a note, add a quick note, undo an archive, turn on focus mode. Ask which controls they noticed first and what broke their focus.
**Why:** ISO 9241-210:2019 requires evaluation with users. WCAG and COGA checks alone do not show whether the page feels calm.
**Risk:** Needs user time; not a code task.

## Success checks

- At 1280px and 390px, the first note card starts within the first screen when there are notes.
- Only one notice banner is visible at a time.
- Undo toast does not tick, pauses on hover/focus, and stays for 10s.
- Focus mode hides chrome, survives reload, exits with `Escape`, and keeps a visible focus ring.
- Keyboard tab order follows the visual order. All controls meet 44×44px on touch.
- With `prefers-reduced-motion: reduce`, no animation plays.
- `npm run build` in `frontend` passes. Related tests pass: `DashboardPage.test.tsx`, `Layout.test.tsx`, `NoteCard.test.tsx`, `UndoToast.test.tsx`, `ExportImportActions.test.tsx`, `ViewModeToggle.test.tsx`, `QuickAddBar.test.tsx`.

## Decision points for the user

1. Focus mode (P5): built. The user asked to build it after the first dashboard review.

## Dashboard distraction checklist (P9)

Use this list for every change to `/dashboard`.

- No streaks, missed-day counts, or guilt copy.
- No pop-ups, sound, or auto-opening panels.
- No auto-updating timers or moving numbers. An undo action must stay long enough and pause while the user points at it or focuses it.
- No new badge or counter that moves on its own.
- No hover-only controls. Controls must also show on keyboard focus and always show on touch (WCAG 1.4.13).
- No content that shifts other content unless the user did it.
- Show one notice at a time. Use `role="alert"` for errors only.
- Every motion needs a reduced-motion fallback (WCAG 2.2.2, 2.3.3).
- Keep the first note near the top of the page. Do not add rows above the notes.
- Check contrast (4.5:1 or better) and the 2px focus ring.

## Out of scope

- New features such as due dates, reminders, streaks, or "today" views (not in DESIGN.md or product truths).
- Dark mode or new themes (DESIGN.md defines only Calm Pinboard).
- Changes to `/insights`, `/scratchpad`, `/archive`, or the landing page.
- Building analytics to measure distraction.

## References

- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- W3C COGA design guide (Objective 5, Help Users Focus): https://www.w3.org/TR/coga-usable/design_guide.html
- WAI Cognitive Accessibility Objective: Help Users Focus: https://www.w3.org/WAI/WCAG2/supplemental/objectives/o5-user-focus
- EN 301 549 (EU accessibility requirements for ICT): https://etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf
- ISO 9241-110:2020 Interaction principles: https://www.iso.org/standard/75258.html
- ISO 9241-210:2019 Human-centred design: https://www.iso.org/standard/77520.html
