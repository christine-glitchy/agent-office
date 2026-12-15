# Spec: slim inbox and a Fit that makes room for panels (D36)

Approved 2026-12-16 ("Both"). Resolves DESIGN-SYSTEM decision 10. Owner: Agent 03.

## Slim inbox

- The "Needs you" / "Finished" inbox (`.waiting`, `src/ui/Hud.tsx`) is **collapsed by default**: a slim
  card, same width and place, showing the heading with a count ("Needs you · 4", plus "Finished · n"
  when any) and the first item only (the most urgent: needs-you before finished, same order as today).
- It **expands** to today's full panel on click of the card, on hover (with a short ~150 ms intent
  delay, so passing the mouse over doesn't flicker it), or Enter/Space on its focused heading button
  (`aria-expanded`). It collapses on mouse leave (if opened by hover), on Escape when it has focus, or
  by clicking the heading again. Expanded state is UI-only (not persisted).
- Everything in the panel keeps working exactly as now when expanded: opening an agent, Mark all read,
  dismissing, unread handling. Clicking the first item in the slim card opens that agent directly.
- **N is unchanged** (go to the next person waiting on you). The panel's existing "N" hint stays.
- Hidden when empty, as today; hidden behind wide dialogs, as today (D35).
- Reduce Motion: expand/collapse without animation.

## Fit makes room for open panels

- `fitScale` (pure, `src/office/layout.ts`) gains an optional list of panel rectangles (in CSS px, in
  the area under the top bar). For each panel it considers two free areas: **beside** it (width minus
  the panel's span from its edge) and **below** it (height minus the panel's bottom); it fits the map
  into the best rectangle that avoids every panel and returns that scale plus the rectangle's centre,
  so the camera centres the map in the free area. With no panels it behaves exactly as today.
- So a slim inbox (short) usually costs only a little height, and an expanded inbox or the Team panel
  (tall) takes width.
- Panels counted: the inbox (current collapsed or expanded size, measured) and the Team panel when open.
  Not dialogs (they come and go) and not toasts.
- Only Fit changes. If the view is at Fit when a panel opens, closes, expands or collapses, it eases to
  the new fit (instant under Reduce Motion); if the user has zoomed or scrolled away from Fit, nothing
  moves. Hover-expanding the inbox must **not** re-fit (it would make the campus jump under the mouse):
  Fit counts the inbox at its collapsed size unless it was expanded by click or keyboard.
- The compact-label threshold (1.25) is unchanged.

## Acceptance

`tsc`, `vitest` (new unit tests for the panel-aware `fitScale`: no panels = today's value; a tall right
panel takes width; a short one takes height; two panels), `build`; screenshots at 1280×800, 1512×900,
1728×1117 in DREAM and MIDNIGHT: slim inbox, expanded inbox (by click), Team open, both; nothing of the
campus under a panel at Fit; keyboard: Tab to the inbox heading, Enter expands, Escape collapses, N
still goes to the next person.
