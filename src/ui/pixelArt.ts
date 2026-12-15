// The interface's small pixel art (P5): dialog ornaments and empty-state vignettes, drawn by
// campus/art in the theme's palette and handed to <img> as data URLs with their size in art
// pixels. One per theme and kind, re-taken when the theme changes (the art is drawn for whichever
// theme is current).
import { emptyArt, ornament } from "../campus/art";
import { currentTheme } from "../office/art";

export type OrnamentKind = "star" | "moon" | "heart";
export type EmptyKind = "inbox" | "team" | "screens" | "book";

/** A picture as a data URL, and its natural size in art pixels (show it at a whole multiple). */
export type PixelArt = { src: string; w: number; h: number };

const urls = new Map<string, PixelArt>();

function url(key: string, draw: () => HTMLCanvasElement): PixelArt {
  const k = `${currentTheme() ?? ""}:${key}`;
  let u = urls.get(k);
  if (u === undefined) {
    try {
      const c = draw();
      u = { src: c.toDataURL(), w: c.width, h: c.height };
    } catch {
      // No canvas (tests): no picture, nothing else changes.
      u = { src: "", w: 0, h: 0 };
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

export const ornamentArt = (kind: OrnamentKind = themeOrnament()) => url(`ornament:${kind}`, () => ornament(kind));
export const emptyArtPic = (kind: EmptyKind) => url(`empty:${kind}`, () => emptyArt(kind));
/** Just the data URLs (kept for callers that only need the picture). */
export const ornamentUrl = (kind: OrnamentKind = themeOrnament()) => ornamentArt(kind).src;
export const emptyArtUrl = (kind: EmptyKind) => emptyArtPic(kind).src;
