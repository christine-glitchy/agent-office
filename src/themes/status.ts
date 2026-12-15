// The status colours, one set for the whole app. The world draws with these; the same values are
// the `--needs`, `--working`, `--done`, `--needs-tag` and `--done-ink` tokens in src/styles/base.css
// (status.test.ts keeps the two in step).

export const STATUS = {
  /** Needs you: dots, the usage meter at 90%, world screens and ribbons. */
  needs: "#f07b6b",
  /** Working: dots, the usage meter, world screens. Blue in every theme. */
  working: "#7cb9e0",
  /** Done. */
  done: "#8fd6a0",
  /** The needs-you name tag and badge fill (white text on it). */
  needsTag: "#bf3a2c",
  /** The done badge fill (white text on it). */
  doneInk: "#2f7350",
} as const;
