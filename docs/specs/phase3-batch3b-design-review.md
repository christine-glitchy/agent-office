# Phase 3 batch 3B (seasons and weather): design review

Agent 01 (Creative Director & UI/UX), 2026-12-17. Reviews the uncommitted 3B work against
`phase3-batch3.md` §3B and my proposal `phase3-batch3-design.md` §2–3. Review only: no code changed.

## What I looked at, and how

- The Lead's screenshots in `/private/tmp/claude-501/s/496534639493/scratchpad/b3b/`: the fit shots
  for winter/snow, autumn/leaves and spring/petals on all four campus themes, Pink Venom Year-End
  (summer + sun, winter + snow at 2x), `crop-2x-stage`, `summer-house`, `settings-pink-venom`, and the
  contact sheets `seasons`, `weather-*` (close-ups), `detail-*` (Year-End close-ups).
- My own headless Chrome shots at the fit zoom, 1440 × 900 at device scale 2, cropped with `sips`
  (in `…/b3b/rv/`): winter + Full snow on all four themes; Midnight winter clear and summer clear
  (for comparison); Pink Venom Year-End; Dream sun, Euphoria autumn rain, Pink Venom leaves and
  Midnight fireflies, all Full.
- The code: `src/campus/season-art.ts` (`seasonInk`, drifts, carpet), `src/campus/weather-art.ts`
  (inks, caps, layers), `src/office/world.ts` (outdoor rects, draw order), `src/ui/SettingsDialog.tsx`.
- Colour numbers worked out with a small script: CIE76 ΔE against the status colours (as
  `clearOfStatus` does) and WCAG luminance contrast.
- Not checked: close zoom in the app itself (`&zoom=` only works with `&bench`, so close-ups are from
  the contact sheets), Reduce Motion live, keyboard pass through Settings, motion over time.

## Verdicts on the six questions

### 1. Midnight winter drifts: yes, they read as grey slush. Fix (high).

The Midnight snow is `mix(snow0, sky, 0.25)` with the near-black sky `#060716`, which gives a neutral
mid-grey `#b3b4ba`; its edge `snowLo` and shadow `snowShadow` mix further toward black (about `#9e9fa6`
and `#7f808a`). On Midnight's pale mint lawn (`#53b3a0` family) that grey has a luminance contrast of
only about 1.2:1 and no hue, so at fit the lawn looks patchy and dirty, not snowy (`seasons.png`,
bottom row; `rv/crop-midnight-snowfull.png`). The other three themes are fine.

**Recommendation:** in moonlight, snow goes pale periwinkle, not grey. For Midnight only:

| Ink | Now (approx.) | Use |
| --- | --- | --- |
| `snow` | `#b3b4ba` | `#dce3f7` (the star `#d6e4ff` lifted toward white) |
| `snowLo` | `#9e9fa6` | `#c3c8ea` |
| `snowShadow` | `#7f808a` | `#9a98d0` (violet shade, never toward the black sky) |

All three clear the status colours (ΔE to working blue 25.8, 18.9, 23.8; to everything else > 47), so
`statusSafe` passes. Contrast with the lawn rises from about 1.2:1 to 2:1. Mix toward `s.star` and a
violet (e.g. `P.rugs[5]`/`P.sofa`) rather than toward `s.sky`; the falling flakes (`snowFar`,
`snowNear`) follow automatically because they use `k.snow`.

### 2. Pink Venom Year-End carpet: does not read as needs-you. Keep it. But fix Euphoria's (high) and consider Midnight's.

Pink Venom's carpet is `shade(P.chair, -0.22)` ≈ `#c74681`, a raspberry pink. Against the needs-you
tag `#bf3a2c` it is ΔE 44.5 and a different hue (magenta, not orange-red), it is a long two-tile
runner with gold rope rather than a pill with white text, and it sits in the same family as Pink
Venom's own room plates. At fit (`pink-venom-yearend-winter-snow-2x.png`) and close
(`rv/crop-pv-yearend.png`) it reads as part of the pink theme. **Keep as is.**

The same rule produces poor carpets in two other themes, because it takes `P.chair` rather than the
theme's accent as the spec said:

- **Euphoria (fix):** `P.chair` is powder blue `#bcd7ee`; the first shade (`#93a8ba`) is 15.9 from
  working blue, so `safe()` falls to `#758594`, a slate grey. On the cream path it looks like a drain
  cover or tarmac, not a festive carpet (`detail-euphoria-*-year-end-awards.png`). **Use Euphoria's
  accent, rose gold: `#c48d7e`** (`P.reception.base`, the `--accent` token), `carpetHi` and
  `carpetLo` from it. ΔE to needs-you 27.9, to the tag 44.4: clear.
- **Midnight (optional):** royal blue `#305ac7`. It's Midnight's accent and is far from the light
  working blue in ΔE (57.9), but a big blue block on a blue floor neither celebrates nor stands out.
  **Prefer violet `#7a5cf0`** (`P.rugs[0]`, Midnight's second accent), which reads as an occasion and
  stays far from every status colour.
- **Dream:** dusty mauve `#be90a2`, acceptable. Optionally Dream's lavender accent family for a cleaner
  look; no need.

Simplest change: give the carpet a per-theme source (`chair` for Pink Venom, `reception.base` for
Euphoria, `rugs[0]` for Midnight, `chair` for Dream), then the same `safe()` chain.

### 3. Falling weather at the fit zoom: too faint, not too busy. Make particles legible on the pale themes; drop the half-density idea.

At fit the art pixel is about one CSS pixel, so most particles are 1–2 device pixels. In my Full
shots:

- **Snow:** a few flakes show on Midnight's dark path; on Pink Venom, Dream and Euphoria they vanish
  against the white paths and the white drifts (flake vs Dream path ≈ 1.1:1). Even close up
  (`weather-dream-snow.png`) they are hard to find on the lawn.
- **Rain:** `rgba(mix(sky, white, 0.5), 0.3)` is invisible on Euphoria and Dream at any zoom
  (`weather-euphoria-rain.png`, `rv/crop-eu-rain.png`).
- **Sun shafts:** alpha 0.045/0.055: not visible on Dream or Euphoria at fit, barely close up.
- **Petals, leaves, fireflies:** just visible as specks; fine.

Nothing is busy anywhere, and nothing competes with a badge, so the D42 "half density at fit" rule
isn't needed. The current "per outdoor area under a cap" is the better behaviour; the issue is that
each particle is too faint. **Recommendations:**

1. On the pale themes (Dream, Euphoria) and Pink Venom's white paths, give snow a contrast edge: draw
   `snowShade` as a one-art-pixel shadow under each near flake at 0.5 alpha (now 0.25, and only on
   pale themes), using a theme shadow colour: Dream `#b9a9d6` (lilac), Euphoria `#d9b8a8` (rose
   beige), Pink Venom `#c9c5cf` (silver).
2. At fit (device px per art px < 1.5), draw the near layer of every falling kind at a floor of 2
   device px, so flakes, petals and leaves register as shapes. Still whole device pixels; keep the
   60/150 caps.
3. Rain on the pale themes: take the streak colour from the theme's `sky` itself (Dream `#8579ad`,
   Euphoria `#a3bdd6`) at 0.35–0.4 alpha, through `safe()`, instead of lifting it toward white.
4. Sun shafts: raise to about 0.09 (wide) and 0.12 (core) on Dream and Euphoria, 0.07/0.09 elsewhere.
   They're still and soft, so this adds no motion.
5. Check the cap order: `layer()` stops at `cap` while walking the rects top to bottom. If the cap is
   ever reached before every rect is filled, the lower regions (the Dreamscape terrace) get nothing.
   Agent 06 should test that particles at fit spread over the deck as well as the top path.

The D42 sentence "half density at the whole-campus zoom" should then be replaced in the spec by
"spread per outdoor area under the caps" (Lead Developer to log).

### 4. Contrast of status marks over seasons and weather: passes.

- Weather is masked to grass, path and deck tiles (`outdoorTiles`), drawn after props and people and
  before every plate, tag, badge, bubble and emote (`world.ts`, the weather block sits before the
  screen-space labels). The contact sheets show particles over floors only because they're drawn over
  whole crops; in the app nothing falls indoors (`rv/crop-midnight-snowfull.png`).
- Badges and tags keep their own fills and dark outlines, so their contrast is unchanged over snow;
  the white speech bubbles keep their dark outline against white drifts.
- At fit, in every theme and season I shot, the `?`, `!`, `…`, `✓` badges and red tags remain the
  strongest marks. No weather colour comes near a status colour: autumn litter is ΔE ≥ 24.8 from
  needs-you (`#a85d34`, the closest) and the gold that sat near usage amber already falls back in
  `safe()`; spring blossom uses each theme's own pink or violet; fireflies are pale yellow, ΔE far from
  done green, and twinkle at 1 Hz (well under three a second), lit and still under Reduce Motion.
- No global tint: cloudy is an 8% shade over the outdoor rects only. Acceptable.
- Summer's dream house is untouched (`summer-house.png`).

### 5. Settings → Seasons and weather: good; three small copy changes.

Layout follows the other sections (segmented `.seg` with `aria-pressed`, a quiet line under each
row), sits after Theme, and the hemisphere row hides when both looks and weather are off.
"Automatic (Southern)" usefully shows the guess. Changes:

1. Looks line: say that events are part of it, since turning looks off also drops the Awards
   dressing: "The campus dresses for the time of year (blossom in spring, warm leaves in autumn, snow
   in winter) and for events like the Year-End Awards."
2. Weather line: say what the levels mean, briefly: "Made up on this Mac, one kind a day, outdoors
   only; Gentle is a light sprinkle, Full a little more. It never uses the internet."
3. Reduce Motion line: under Reduce Motion particles still show, frozen, so say so: "Reduce Motion is
   on, so the weather holds still: a few flakes or petals, nothing falling." (Today's "nothing falls"
   is accurate but reads as "nothing shows".)

Keep the label "Seasons follow" (friendlier than "Hemisphere").

### 6. Anything else

- **Autumn lawn tint looks dry** (low): the 20% amber cast over every lawn turns the greens olive and
  khaki in all four themes (`seasons.png`, third column), which reads as dead grass rather than
  "warm leaves", especially on Midnight. Halve it to about 0.1 and let the leaf litter and the trees
  carry autumn.
- Year-End banner, wreaths and bows: on-palette; the AWARDS banner is a pennant with gold lettering,
  not a pill, so it doesn't read as a tag. Fine.
- Shooting star (Midnight and Pink Venom, clear nights, about every 90 s, four steps, none under
  Reduce Motion): fine.
- Nothing in 3B adds a toast, chip or top-bar element. Good.

## Ranked fixes

| # | Owner | Fix |
| --- | --- | --- |
| 1 | Agent 02 | Midnight snow: `snow #dce3f7`, `snowLo #c3c8ea`, `snowShadow #9a98d0`; mix toward the star and a violet, never toward `s.sky` |
| 2 | Agent 02 | Year-End carpet per theme: Euphoria `#c48d7e` (rose gold) instead of slate `#758594`; Midnight violet `#7a5cf0` instead of `#305ac7` (optional); Pink Venom and Dream unchanged |
| 3 | Agent 02 | Snow on pale ground: a one-art-pixel shade under near flakes at 0.5 alpha (Dream `#b9a9d6`, Euphoria `#d9b8a8`, Pink Venom `#c9c5cf`) |
| 4 | Agent 02 | Rain on Dream and Euphoria from the theme's `sky` at 0.35–0.4 alpha, not lifted toward white; sun shafts to about 0.09/0.12 alpha on the pale themes |
| 5 | Agent 02 | At fit (px < 1.5), near-layer particles at a 2-device-px floor; keep the caps; no half-density rule |
| 6 | Agent 03 | Settings copy: the three lines in §5 |
| 7 | Agent 02 | Autumn lawn tint 0.2 → about 0.1 |
| 8 | Agent 06 | Test that at fit particles reach the lower outdoor regions (the cap isn't spent on the top rects) |

After 1–5, I'd like a re-shoot of: Midnight winter at fit; Year-End on Euphoria and Midnight;
Full snow and Full rain at fit on Dream and Euphoria; Dream sun.

## Decisions for the Product Owner

- Replace D42's "half density at the whole-campus zoom" with "spread per outdoor area under the
  caps" (my proposal's line; the reason it existed, clutter at fit, doesn't arise).
- Year-End carpet colour per theme as in fix 2 (the spec said "the theme's accent"; this applies it).

Changes how status is shown: none.
