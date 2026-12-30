// The gamepad keyboard's keys and what each does (components.md section 5, join.html `.padkeys`): our own keyboard,
// never the system one, for typing with a gamepad. The block draws these rows; this file says what a key does to the
// words typed so far, so a test can check it without a screen.

/** One key: a letter or number it types, or one of the keys that do something else. */
export type Key = { type: string } | { job: "shift" | "numbers" | "letters" | "space" | "delete" | "done" };

const typing = (row: string): Key[] => [...row].map(type => ({ type }));

/** The letters, as the mockup draws them: q to p, a to l and a dot, Capital letters and z to m and Delete, 123 and
 * Space and Done. */
export const LETTERS: Key[][] = [
  typing("qwertyuiop"),
  typing("asdfghjkl."),
  [{ job: "shift" }, ...typing("zxcvbnm"), { job: "delete" }],
  [{ job: "numbers" }, { job: "space" }, { job: "done" }],
];

/** The numbers, for a phone number, a code or a card: 1 to 0, then Delete and Done. A field that takes letters too
 * also gets ABC to go back. */
export const NUMBERS: Key[][] = [typing("1234567890"), [{ job: "delete" }, { job: "done" }]];
export const NUMBERS_AND_BACK: Key[][] = [
  typing("1234567890"),
  [{ job: "letters" }, { job: "delete" }, { job: "done" }],
];

export interface Typed {
  value: string;
  capitals: boolean;
  layout: "letters" | "numbers";
  done: boolean;
}

/** What pressing `key` does to what has been typed. Capital letters last for one letter, as on a phone. */
export function pressKey(now: Typed, key: Key, most = Infinity): Typed {
  if ("type" in key) {
    if (now.value.length >= most) return now;
    const letter = now.capitals ? key.type.toUpperCase() : key.type;
    return { ...now, value: now.value + letter, capitals: false };
  }
  switch (key.job) {
    case "shift":
      return { ...now, capitals: !now.capitals };
    case "numbers":
      return { ...now, layout: "numbers" };
    case "letters":
      return { ...now, layout: "letters" };
    case "space":
      return now.value.length >= most ? now : { ...now, value: `${now.value} ` };
    case "delete":
      return { ...now, value: now.value.slice(0, -1) };
    case "done":
      return { ...now, done: true };
  }
}
