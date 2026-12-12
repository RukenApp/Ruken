// The gamepad keyboard's keys (components.md section 5): what each key does to the words typed so far.
import { describe, expect, test } from "bun:test";
import { LETTERS, NUMBERS, pressKey, type Typed } from "../../../src/lib/pad/keyboard.ts";

const start: Typed = { value: "", capitals: false, layout: "letters", done: false };

describe("the gamepad keyboard", () => {
  test("draws the mockup's rows: ten keys across, Delete and Done on every layout", () => {
    expect(LETTERS[0]).toHaveLength(10);
    expect(LETTERS[1]).toHaveLength(10);
    for (const rows of [LETTERS, NUMBERS]) {
      const jobs = rows.flat().flatMap((key) => ("job" in key ? [key.job] : []));
      expect(jobs).toContain("delete");
      expect(jobs).toContain("done");
    }
  });

  test("types letters, and Capital letters lasts for one letter", () => {
    let now = pressKey(start, { job: "shift" });
    now = pressKey(now, { type: "s" });
    now = pressKey(now, { type: "a" });
    expect(now.value).toBe("Sa");
    expect(now.capitals).toBe(false);
  });

  test("Space adds a space, Delete takes the last letter off, and an empty field stays empty", () => {
    let now = pressKey({ ...start, value: "hi" }, { job: "space" });
    expect(now.value).toBe("hi ");
    now = pressKey(pressKey(now, { job: "delete" }), { job: "delete" });
    expect(now.value).toBe("h");
    expect(pressKey(start, { job: "delete" }).value).toBe("");
  });

  test("stops at the field's most letters", () => {
    const now = pressKey(pressKey({ ...start, value: "12345" }, { type: "6" }, 6), { type: "7" }, 6);
    expect(now.value).toBe("123456");
  });

  test("123 and ABC switch the layout, and Done says it is done", () => {
    expect(pressKey(start, { job: "numbers" }).layout).toBe("numbers");
    expect(pressKey({ ...start, layout: "numbers" }, { job: "letters" }).layout).toBe("letters");
    expect(pressKey(start, { job: "done" }).done).toBe(true);
  });
});
