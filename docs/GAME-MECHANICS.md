# Game mechanics

Owner: Agent 05 (Game Mechanics Designer). **Nothing here is approved or built.** This document holds
the principles and the events available; proposals are added in Phase 5 for the Product Owner's
approval, then logged in `DECISION-LOG.md`.

## Principles

1. **Never touch the work.** Mechanics never change what agents do, how many run, how much of the
   user's Claude plan they use, the prompts or contract they're given, or how tasks are routed.
2. **Reward what the user does anyway**, or simply being there: handing off a task, reading a brief,
   answering a question, a task finishing, visiting campus places, customising.
3. **Never reward spending**: no XP for usage, for running more agents, or for approving faster.
4. **No pressure**: no punishing absence, no streaks that break, no fear of missing out, no nagging
   notifications. Progress is never lost.
5. **No money, no gambling**: no real-money purchases, loot boxes or randomised paid rewards.
6. **Status first**: game feedback never hides who needs the user.

## Events the app already observes

| Event | Where it comes from |
| --- | --- |
| A request handed off, routed, answered | Chief-of-staff requests (`requests` in `office.json`) |
| An agent hired, finished (`done`), cleared, removed | Agent states and `managed` |
| A brief read, a question answered, a screen opened | `mark_seen`, `answer_ask`, screens |
| A room added; a department chosen | `add_room`, `set_room_style` |
| A theme or look chosen | `set_theme`, `set_look` |
| The user walking to a place | The world (frontend only, not saved today) |

## Candidate areas (to propose in Phase 5)

Quests and missions; XP and levels; achievements and milestones; collection mechanics; rewards and
unlockables (looks, wardrobe items, decorations, companions); daily activities; seasonal themes and
events; balance.

## Data

Any saved progress would be new `Persisted` fields with `#[serde(default)]` (backward compatible),
needing the Product Owner's approval before it's added.
