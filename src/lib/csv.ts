const FORMULA = /(^|[;,\t])([\s"']*)(?=[=+\-@＝＋－＠])/g;
/**
 * One cell of words. A spreadsheet runs a cell that starts with one of these signs, so each gets an apostrophe before it. That goes
 * for one after a semicolon or a comma too, because a spreadsheet set up for another language may split there.
 */
export const csvCell = (value: string) => '"' + value.replace(/[\p{Cc}\u2028\u2029]+/gu, " ").replace(FORMULA, "$1$2'").replaceAll('"', '""') + '"';

/** Rows of cells as a file. The mark at the start tells Excel the letters are UTF-8. */
export const csvFile = (rows: readonly (readonly string[])[]) => "\uFEFF" + rows.map(row => row.join(",") + "\r\n").join("");
