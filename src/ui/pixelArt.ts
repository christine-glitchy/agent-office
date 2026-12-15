// The interface's small pixel art (P5): dialog ornaments and empty-state vignettes, drawn by
// campus/art in the theme's palette and handed to <img> as data URLs. One URL per theme and kind,
// re-taken when the theme changes (the art is drawn for whichever theme is current).
import { emptyArt, ornament } from "../campus/art";
import { currentTheme } from "../office/art";

export type OrnamentKind = "star" | "moon" | "heart";
export type EmptyKind = "inbox" | "team" | "screens" | "book";

const urls = new Map<string, string>();

function url(key: string, draw: () => HTMLCanvasElement): string {
  const k = `${currentTheme() ?? ""}:${key}`;
  let u = urls.get(k);
  if (u === undefined) {
    try {
      u = draw().toDataURL();
    } catch {
      // No canvas (tests): no picture, nothing else changes.
      u = "";
    }
    urls.set(k, u);
  }
  return u;
}

/** Each theme's own ornament: hearts for PINK VENOM and EUPHORIA, the moon for MIDNIGHT, stars
 * for DREAM and Summer. */
export function themeOrnament(): OrnamentKind {
  const t = currentTheme();
  return t === "pink-venom" || t === "euphoria" ? "heart" : t === "midnight" ? "moon" : "star";
}

export const ornamentUrl = (kind: OrnamentKind = themeOrnament()) => url(`ornament:${kind}`, () => ornament(kind));
export const emptyArtUrl = (kind: EmptyKind) => url(`empty:${kind}`, () => emptyArt(kind));
