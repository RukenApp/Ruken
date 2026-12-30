import { expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { StatementPage } from "../../../src/features/money/month.ts";
import { statementFile } from "../../../src/features/studio/money/statement-file.ts";
import { moneyFormat } from "../../../src/features/studio/money/written.ts";
import { pickMoneyWords } from "../../../src/lib/words/money/index.ts";

const w = pickMoneyWords(),
  page: StatementPage = {
    id: "statement",
    month: toMonth("2026-09"),
    studio: "=Fern",
    finalOn: "2026-10-10",
    paid: null,
    coming: null,
    overdue: false,
    cents: -4,
    fake: 0,
    lines: [
      { key: "sales:one", cents: 123_456, sales: 1, gameId: "one", game: '+HYPERLINK("http://x.example")' },
      { key: "ruken:one", cents: -123_455, gameId: "one", game: "Moss, Garden", percents: [30] },
      { key: "fix:one", cents: -5, says: "-1 was a test", aboutPeriod: toMonth("2026-08") },
    ],
    mayAsk: false,
    questions: [],
    people: [
      { key: "person:0", name: "@Mia", you: true, percent: 60, cents: -3, way: null, mine: null, waits: null },
      { key: "person:1", name: null, you: false, percent: 40, cents: -1, way: null, mine: null, waits: null },
    ],
  };

it("puts every line, the total and each person in the file, to the cent, and no cell a spreadsheet would run", () => {
  expect(statementFile(page, w, moneyFormat("en"))).toEqual({
    name: "ruken-money-2026-09.csv",
    body:
      "\uFEFF" +
      [
        '"Line","Game","US dollars","Why"',
        `"Extras sold · 1 sale","'+HYPERLINK(""http://x.example"")",1234.56,""`,
        '"Ruken keeps 30%","Moss, Garden",-1234.55,""',
        `"A fix to August 2026","",-0.05,"'-1 was a test"`,
        `"'=Fern's money","",-0.04,""`,
        `"'@Mia · 60%","",-0.03,""`,
        '"Someone who left · 40%","",-0.01,""',
      ]
        .map(line => line + "\r\n")
        .join(""),
  });
});
