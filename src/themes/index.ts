// The themes the campus can wear. Each one repaints the world (its palette), the UI floating over
// it (CSS variables in themes.css, scoped to .app.theme-<id>), and can dress the layout with its
// own furniture, as long as every room, desk and door stays where it is (see layout.test.ts).

import { type Layout, dreamHouse } from "../office/layout";
import type { Dept } from "../campus/departments";

export type ThemeId = "pink-venom" | "dream" | "euphoria" | "midnight" | "summer";

export interface ThemeDef {
  id: ThemeId;
  name: string;
  tagline: string;
  /** A few colours that sum the theme up, for the picker. */
  swatches: string[];
  /** The chief of staff's name tag. */
  cosTag: string;
  /** Who works here: people, or Summer's golden retrievers. */
  figures: "people" | "dogs";
  /** Built as the IDOLVERSE campus (see campus/layout.ts), or as the office. */
  campus: boolean;
  /** The theme's own furniture, on top of the office's rooms and desks, given each room's department. */
  dress: (l: Layout, depts: Map<string, Dept>) => Layout;
}


export const THEMES: ThemeDef[] = [
  {
    id: "pink-venom",
    name: "PINK VENOM",
    tagline: "Bubblegum pink, black lacquer, silver and neon.",
    swatches: ["#ff4fa3", "#1e1a22", "#c9c5cf", "#f6b3d0"],
    cosTag: "#e2397f",
    figures: "people",
    campus: true,
    dress: (l) => l,
  },
  {
    id: "dream",
    name: "DREAM",
    tagline: "Lavender, pearl, blush and icy blue.",
    swatches: ["#9d88d0", "#fbf9fe", "#f3b9cf", "#c6def3"],
    cosTag: "#7d66c2",
    figures: "people",
    campus: true,
    dress: (l) => l,
  },
  {
    id: "euphoria",
    name: "EUPHORIA",
    tagline: "Soft pink, cream, pastel blue and rose gold.",
    swatches: ["#f6c6cf", "#fff9f1", "#bcd7ee", "#c48d7e"],
    cosTag: "#b8786a",
    figures: "people",
    campus: true,
    dress: (l) => l,
  },
  {
    id: "midnight",
    name: "MIDNIGHT",
    tagline: "Deep navy, violet, silver and electric blue.",
    swatches: ["#1a1c3d", "#7a5cf0", "#c6c9e2", "#3e74ff"],
    cosTag: "#3e74ff",
    figures: "people",
    campus: true,
    dress: (l) => l,
  },
  {
    id: "summer",
    name: "SUMMER",
    tagline: "The pink dream house, with a pool and golden retrievers.",
    swatches: ["#f7b7d2", "#fff4f8", "#f6dc8a", "#ecb86c"],
    cosTag: "#c95b8f",
    figures: "dogs",
    campus: false,
    dress: (l) => dreamHouse(l),
  },
];

export const DEFAULT_THEME: ThemeId = "dream";

export function themeDef(id: string): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
}
