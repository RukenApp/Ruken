import { csvCell, csvFile } from "../../../lib/csv.ts";
import type { MoneyWords } from "../../../lib/words/money/index.ts";
import type { EarnedMonth, StatementPage } from "../../money/money.browser.ts";
import { earnedTitle, lineWords, type MoneyFormat } from "./written.ts";

/** Cents as a plain number, for a spreadsheet to add up: -5.00. No cell of words may start like this one. */
function amount(cents: number) {
  const digits = String(Math.abs(cents)).padStart(3, "0");
  return `${cents < 0 ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

/** A statement as a file any spreadsheet opens: its lines, its total and who got what, with the names people have today. */
export function statementFile(page: StatementPage, w: MoneyWords, f: MoneyFormat): { name: string; body: string } {
  const {
    file: { columns, name },
    total,
    person,
    left,
  } = w.statement;
  const row = (line: string, cents: number, game = "", why = "") => [
    csvCell(line),
    csvCell(game),
    amount(cents),
    csvCell(why),
  ];
  return {
    name: name(page.month),
    body: csvFile([
      [columns.line, columns.game, columns.amount, columns.why].map(csvCell),
      ...page.lines.map(line => row(lineWords(line, w, f).title, line.cents, line.game, line.says)),
      row(total(page.studio ?? left), page.cents),
      ...page.people.map(one => row(person(one.name ?? left, f.percent(one.percent)), one.cents)),
    ]),
  };
}

export function earnedFile(page: EarnedMonth, w: MoneyWords) {
  const { columns, name } = w.statement.file;
  const row = (line: string, cents: number, game = "", studio = "") => [
    csvCell(line),
    csvCell(game),
    csvCell(studio),
    amount(cents),
  ];
  return {
    name: name(page.month),
    body: csvFile([
      [columns.line, columns.game, w.earned.studio, columns.amount].map(csvCell),
      ...page.lines.map(line =>
        line.source === "players-back" || line.source === "players-again"
          ? row(earnedTitle(line, w), line.cents)
          : row(
              w.earned[line.source] +
                " · " +
                w.earned.brought(line.players === "few" ? w.pool.few : w.pool.players(line.players)),
              line.cents,
              line.game ?? w.pool.game,
              line.studio ?? w.statement.left,
            ),
      ),
      row(w.earned.total, page.cents),
      ...page.holds.map(hold => row(w.held.reasons[hold.reason], hold.cents)),
    ]),
  };
}
