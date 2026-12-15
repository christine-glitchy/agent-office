# Spec: a compact campus that fits the screen

Approved 2026-12-15 (D32, "Compact + fit"). Owner: Lead Developer.

## Problem

The campus opens at 2 CSS px per art px and must be scrolled. With one studio it is 71 × 50 tiles
(1136 × 800 art px); every studio adds rows to its building, so 4 studios make it 81 tall and 8 make
it 117. The Product Owner's screen is 1512 × 982 pt (Retina, devicePixelRatio 2); the world's usable
area is about 1512 × 800 pt after the top and bottom bars. Today's fit step tops out at 1 CSS px per
art px and shrinks as the campus grows.

## Goal

The whole campus is visible without scrolling, as large as it can be.

1. **Opens fitted.** The world opens at the fit-to-window scale and **refits** whenever the window
   size or the campus's size changes, as long as the user hasn't zoomed. Zooming in (+, scroll,
   pinch) leaves fit mode; zooming out back past the smallest level, or a new "Fit" control on the
   zoom buttons, returns to it. The fit scale is no longer capped at the smallest level: if the campus
   fits at 2.5 device px per art px, it is shown at 2.5 (quarter steps, as now).
2. **Compact, landscape map.** The map is redesigned so its outline stays close to the window's
   shape (about 1.9 : 1) and small:
   - **Target:** with one studio in each department (and with the user's current single studio) the
     campus is at most about **76 × 40 tiles**, so it fits at ≥ 1.25 CSS px per art px on the
     Product Owner's screen (people about 50 pt tall).
   - **Growth goes sideways, not down.** A building with more studios gets wider (studios side by
     side along its corridor) rather than taller, and the map's height stays the same up to at least
     **3 studios per department (12 in all)**. At 8 studios in all, the fitted scale stays ≥ 1 CSS px
     per art px on that screen. Beyond that it may shrink gracefully.
   - **Tighter spacing:** smaller margins and gaps between buildings, a shallower terrace (keep its
     stage, arch, frame, tables, flower beds and lights, rearranged as needed), lawn only where it
     earns its place. Keep the hedge border, paths with doors at both ends, and the overall feel.
3. **Everything else stays.** The same seven areas and their contents (`CAMPUS-ENVIRONMENT.md`):
   the lobby with reception, executive office (start point), management desks, activity wall,
   waiting area and two trophy cases; each department building with its studios (desks three
   across, always a free one), a "+ New studio" plot and its own space (rehearsal room, vocal
   booths, costume storage, karaoke & games); the café with kitchen and fan-corner standees; the
   Dreamscape terrace. Building arrangement may change (e.g. the lobby centred with buildings
   around it) as long as every building still joins the paths through doors.
4. **Summer is untouched** (it uses the original office layout).

## Constraints

- Every invariant in `src/office/layout.test.ts` keeps passing (reachability of every desk, door,
  plot, amenity and piece of furniture; paths ending in doors; buildings joining paths without
  crossing the lawn), as do the tour-stop, trophy-case and staff-spot tests in `src/game/*.test.ts`
  (prop kinds stay the same, so stops, cases and staff should follow the new map automatically).
- Add tests: the size targets above (one studio per department ≤ 76 × 40; height constant from 0 to
  3 studios per department; 8 studios fit at ≥ 1 CSS px per art px for a 1512 × 800 pt area at
  dpr 2), and the fit-mode rules as a pure function (fit on open, refit on resize/layout change while
  fitted, leaving fit mode on zoom).
- Pixel art: whole art pixels; the drawing code for floors, walls, facades and props
  (`src/campus/art.ts`, `src/office/art.ts`) must work with the new shapes; if a facade or edge
  needs new art, list it and the Lead Developer assigns it to Agent 02.
- Performance: no per-frame cost beyond today's.
