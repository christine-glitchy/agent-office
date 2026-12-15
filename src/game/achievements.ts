// The agency game's catalogue: Agency Firsts, the Concert Tour's stops and cities, and the tour's
// own achievements. The ids are the backend's (see docs/specs/agency-firsts-and-tour.md); names and
// how-to-earn lines are what the Agency Book and the toasts show.

import type { GameView } from "../api";

export interface Achievement {
  id: string;
  name: string;
  /** How to earn it, in plain words, for the Agency Book. */
  how: string;
}

/** One-time Firsts, in the order the Firsts trophy case fills. */
export const FIRSTS: Achievement[] = [
  { id: "debut", name: "Debut", how: "Hand your first task to your chief of staff." },
  { id: "fan-letter", name: "Fan letter", how: "Read an agent's brief." },
  { id: "q-and-a", name: "Q&A", how: "Answer a question from an agent or your chief of staff." },
  { id: "new-studio", name: "New studio", how: "Add a room." },
  { id: "full-line-up", name: "Full line-up", how: "Have a studio in all four department buildings." },
  { id: "makeover", name: "Makeover", how: "Choose a look for someone in the character gallery." },
  { id: "concept-change", name: "Concept change", how: "Change the theme in Settings." },
  { id: "open-house", name: "Open house", how: "Step into all seven areas of the campus." },
];

export const STOPS = ["rehearsal", "recording", "fan-meeting", "showcase", "finale"] as const;
export type StopId = (typeof STOPS)[number];

export interface Stop {
  id: StopId;
  name: string;
  /** The prop kind the show is played at. */
  venue: string;
  /** Where to find it, in plain words. */
  where: string;
}

export const STOP_INFO: Record<StopId, Stop> = {
  rehearsal: { id: "rehearsal", name: "Rehearsal", venue: "choreo-screen", where: "the playback screen in the Performance Centre's rehearsal room" },
  recording: { id: "recording", name: "Recording session", venue: "vocal-booth", where: "a vocal booth in the Sound Lab" },
  "fan-meeting": { id: "fan-meeting", name: "Fan meeting", venue: "karaoke", where: "the karaoke screen in the Artist Lounge" },
  showcase: { id: "showcase", name: "Pop-up showcase", venue: "standee", where: "the standees in the Comeback Café's fan corner" },
  finale: { id: "finale", name: "Finale", venue: "stage", where: "the stage on the Dreamscape terrace" },
};

/** The tour's cities: the four campus themes. Summer has no campus, so no tour. */
export const CITIES: { id: string; name: string }[] = [
  { id: "dream", name: "DREAM" },
  { id: "pink-venom", name: "PINK VENOM" },
  { id: "euphoria", name: "EUPHORIA" },
  { id: "midnight", name: "MIDNIGHT" },
];

export const isCity = (theme: string) => CITIES.some((c) => c.id === theme);

/** Tour achievements, in the order the Tour trophy case fills. */
export const TOUR: Achievement[] = [
  ...STOPS.map((s) => ({ id: `tour-${s}`, name: STOP_INFO[s].name, how: `Press E at ${STOP_INFO[s].where} to perform there, in any city.` })),
  { id: "sold-out", name: "Sold out", how: "Perform at all five stops in one city." },
  { id: "world-tour", name: "World tour", how: "Perform at all five stops in all four cities: DREAM, PINK VENOM, EUPHORIA and MIDNIGHT." },
];

export const ACHIEVEMENTS: Achievement[] = [...FIRSTS, ...TOUR];

export const achievement = (id: string): Achievement | undefined => ACHIEVEMENTS.find((a) => a.id === id);

/** The campus areas a `visit` can name, for Open house. */
export const AREAS = ["lobby", "performance", "sound", "styling", "lounge", "cafe", "dreamscape"] as const;
export type AreaId = (typeof AREAS)[number];

/** How many of a set are earned: what a trophy case shows. */
export const earnedCount = (game: GameView | null | undefined, set: Achievement[]) =>
  game ? set.filter((a) => game.milestones[a.id] != null).length : 0;

/** The stops performed in a city. */
export const stopsDone = (game: GameView | null | undefined, city: string): string[] => game?.tour[city] ?? [];
