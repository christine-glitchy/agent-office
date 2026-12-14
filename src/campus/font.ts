// A tiny 3×5 pixel font, for the few words the campus writes in its own pixels: the logo in the
// lobby floor and the activity wall's counters.

type Ctx = CanvasRenderingContext2D;

const GLYPHS: Record<string, string> = {
  "0": "111101101101111",
  "1": "010110010010111",
  "2": "111001111100111",
  "3": "111001111001111",
  "4": "101101111001001",
  "5": "111100111001111",
  "6": "111100111101111",
  "7": "111001010010010",
  "8": "111101111101111",
  "9": "111101111001111",
  A: "010101111101101",
  D: "110101101101110",
  E: "111100110100111",
  I: "111010010010111",
  L: "100100100100111",
  N: "101111111111101",
  O: "111101101101111",
  R: "110101110101101",
  S: "111100111001111",
  V: "101101101010010",
  "+": "000010111010000",
  " ": "000000000000000",
};

/** How wide `text` is, in pixels, at `scale`. */
export const textWidth = (text: string, scale = 1) => (text.length * 4 - 1) * scale;

/** Writes `text` with its top left at x, y. Letters it doesn't know are left as gaps. */
export function pixelText(g: Ctx, text: string, x: number, y: number, color: string, scale = 1) {
  g.fillStyle = color;
  [...text.toUpperCase()].forEach((ch, k) => {
    const glyph = GLYPHS[ch];
    if (!glyph) return;
    for (let i = 0; i < 15; i++) if (glyph[i] === "1") g.fillRect(x + (k * 4 + (i % 3)) * scale, y + Math.floor(i / 3) * scale, scale, scale);
  });
}
