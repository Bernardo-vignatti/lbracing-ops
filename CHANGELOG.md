# Changelog

Notable changes to LBracing Ops Deploy. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Contrast ratios quoted below were measured in the browser against the colours
as they actually render, not calculated from a spec.

---

## [0.2.0] — 2026-08-25

**Visual layer rebuild.** Every screen was redrawn on a token system. No
business logic, API call, route, query or database column changed.

### Added

- **`app/tokens.css`** — one source of truth for colour, type, space, radius,
  elevation and motion. Four surfaces instead of three, a `-fg` variant for
  every semantic hue, and an 11px floor on type.
- **`lib/tone.ts`** — derives a safe family from any hue: tint, border, text and
  ink. `onSolid()` picks button ink by luminance instead of assuming black.
- **`components/ui/`** — the shared primitives (`Button`, `Chip`, `Field`,
  `Surface`, icons). The button alone had been written out by hand in about
  twenty places, with three different disabled opacities on three controls that
  meant the same thing.
- **Inter and JetBrains Mono**, self-hosted via `next/font`. Mono is reserved
  for values rather than words — call numbers, elapsed time, pin coordinates —
  so digits hold their column.
- Nine inline SVG icons replacing the emoji that were standing in for icons
  (🗺️ 🔔 🔕 ⏳ × ⤢ + −). Emoji are font-dependent, render differently on every
  OS, and cannot take a colour token.
- A visible focus ring on every interactive element. There was none before.

### Changed

- **Dispatch board hierarchy.** The call number used to carry the heaviest type
  on the row and was painted grey, while what a marshal acts on — the incident
  and the location — competed at the same size. Location is now the loudest
  string, the incident type is its coloured eyebrow, and the number sits in
  mono where the eye can find it without it shouting.
- **The dispatch alert** is now the loudest surface in the product, which is
  what it always should have been. It carries the call number at display size
  and a coloured edge on all four sides.
- **The race banner** carries a rule in the race colour along its top edge, so
  the state reads from a metre away without anyone parsing an 11px word.
  "Change" is a real chip for admins instead of a bold word after a timestamp.
- **The units panel** sticks below the header on large screens instead of
  scrolling away with the board.
- Page width went from 1152px to 1408px. On a 1440 monitor a third of the
  screen was empty while the units panel was squeezed to 300px.
- Radius, spacing and type now follow a scale. The old code mixed `rounded`,
  `-md`, `-lg`, `-xl` and `-2xl` with no rule behind the choice, and reached for
  10px type in eight places.

### Fixed

- **Confirm Dispatch failed AA on crash red.** The button hardcoded black ink,
  which lands at 4.26:1 on `#e11d48`. Ink is now chosen by luminance: crash gets
  white (4.70:1), the other eight hues keep dark. Verified across all nine.
- **Coloured text on a tint of its own hue** dropped as low as 3.9:1 on chips
  the board is covered in. Text now uses a lifted variant of the hue; the worst
  pair in the set measures 5.43:1.
- **The focus ring rendered in the wrong colour.** Tailwind's
  `transition-colors` includes `outline-color`; Chrome tried to animate it away
  from `currentColor` and never arrived, so the ring took the colour of whatever
  text it sat on. Focus feedback is no longer transitioned.
- **The tertiary text token sat at 4.40:1** and was being used for real headings
  rather than for disabled text.
- **Status chips were 36px.** That clears WCAG 2.5.8, but mis-tapping "Closed"
  instead of "On Scene" on a phone at a trackside has a real cost. Every control
  is now at least 44px, except the map zoom trio, which duplicates pinch and
  wheel and stays at 36 under the equivalent-control exception.
- **The units panel slid 19px under the sticky header.**
- The wordmark suffix rendered at 9.9px, below the type floor.

### Accessibility

- Dropped `maximum-scale=1` from the viewport, which blocked user zoom
  (WCAG 1.4.4). Fields are 16px on phones, so iOS still does not jump the
  viewport when one takes focus.
- Sign-in errors announce via `role="alert"`; the board toast announces via
  `aria-live="polite"` without stealing focus from anyone mid-typing.
- Icon-only controls carry accessible names. The map zoom buttons previously
  had only the glyphs `+` and `−`.
- Every route audits clean at 375, 768 and 1440 — including expanded cards,
  both modals and the map editor: no text under AA, nothing below 11px, no
  horizontal scroll.

### Unchanged

Called out because it was the point of the exercise:

- All 63 tracked symbols — ops-API calls, DOM event handlers and Supabase tables
  — are identical before and after. Nothing lost, nothing added.
- No prop, state, handler or exported function was renamed or removed.
- No text or label changed, apart from the emoji noted above.
- `supabase/schema.sql` untouched. No migration needed for this release.

### Known limitations

- `--header-h` is a static 156px. It covers the full header; when no race is
  configured the banner is absent and the sticky panel leaves a small gap.
- Light mode is not implemented. The tokens are structured for it.
- `npm run lint` still does not run — the script exists but no ESLint config
  does, so `next lint` drops into its interactive setup. Predates this release.
  Use `npx tsc --noEmit` and `npm run build`.

---

## [0.1.0]

Initial release: dispatch board, roster, incident log, track map editor, admin
panel, realtime sync, dispatch alerts.
