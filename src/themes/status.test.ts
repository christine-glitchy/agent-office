// @ts-expect-error no @types/node here; vitest runs in node. (Vitest blanks CSS imports, even ?raw.)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STATUS } from "./status";

const css: string = readFileSync(new URL("../styles/base.css", import.meta.url), "utf8");

const token = (name: string) => css.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1]?.toLowerCase();

describe("status colours", () => {
  it("the world and the CSS tokens use the same values", () => {
    expect(token("--needs")).toBe(STATUS.needs);
    expect(token("--working")).toBe(STATUS.working);
    expect(token("--done")).toBe(STATUS.done);
    expect(token("--needs-tag")).toBe(STATUS.needsTag);
    expect(token("--done-ink")).toBe(STATUS.doneInk);
  });
});
