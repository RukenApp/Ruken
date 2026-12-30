// The press manifest (staff spec, section 3.2): every staff press there is. Each unit keeps its own rows in its own file.
// tests/staff-rules.test.ts holds the rows to the handlers.
import { presses as b } from "./presses/b.ts";
import { presses as c } from "./presses/c.ts";
import { presses as d } from "./presses/d.ts";
import { presses as e } from "./presses/e.ts";
import { presses as f } from "./presses/f.ts";
import { presses as g } from "./presses/g.ts";
import { presses as h } from "./presses/h.ts";
import { presses as i } from "./presses/i.ts";
import { presses as j } from "./presses/j.ts";
import { presses as k } from "./presses/k.ts";
import { presses as l } from "./presses/l.ts";
import { presses as m } from "./presses/m.ts";
import { presses as help } from "./presses/help.ts";
import { presses as money } from "./presses/money.ts";
import { presses as store } from "./presses/store.ts";

export const presses = [
  ...b,
  ...c,
  ...d,
  ...e,
  ...f,
  ...g,
  ...h,
  ...i,
  ...j,
  ...k,
  ...l,
  ...m,
  ...help,
  ...money,
  ...store,
];
