// Escape inside a card (QA, 3A): a step that opens after its card did (the decoration picker's
// "A character…" step, inside an already open Characters gallery) still goes back before the card
// closes, because the card asks its steps rather than racing their key listeners.
import { describe, expect, it, vi } from "vitest";
import { addEscapeStep, escapeStep } from "./Dialog";

describe("escape steps", () => {
  it("lets an open step go back first, and only while it's open", () => {
    let open = true;
    const back = vi.fn(() => {
      if (!open) return false;
      open = false;
      return true;
    });
    const remove = addEscapeStep(back);
    expect(escapeStep()).toBe(true);
    expect(open).toBe(false);
    // Closed now: the next Escape is the card's.
    expect(escapeStep()).toBe(false);
    remove();
    open = true;
    expect(escapeStep()).toBe(false);
    expect(back).toHaveBeenCalledTimes(2);
  });

  it("asks the newest step first, and stops at the one that takes it", () => {
    const order: string[] = [];
    const a = addEscapeStep(() => (order.push("outer"), true));
    const b = addEscapeStep(() => (order.push("inner"), true));
    expect(escapeStep()).toBe(true);
    expect(order).toEqual(["inner"]);
    b();
    expect(escapeStep()).toBe(true);
    expect(order).toEqual(["inner", "outer"]);
    a();
    expect(escapeStep()).toBe(false);
  });

  it("removes only its own step, whatever the order of unmounting", () => {
    const one = vi.fn(() => false);
    const two = vi.fn(() => true);
    const r1 = addEscapeStep(one);
    const r2 = addEscapeStep(two);
    r1();
    expect(escapeStep()).toBe(true);
    expect(one).not.toHaveBeenCalled();
    r2();
    expect(escapeStep()).toBe(false);
  });
});
