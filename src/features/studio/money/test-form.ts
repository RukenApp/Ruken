import type { MoneyPageWords } from "../../../lib/words/moneypages/index.ts";

// The page behind the fakes' bank form and tax form: what the company would ask, and what it would then say. It opens in the frame
// where the real form goes, so it has a look of its own and none of ours.

const STORIES = ["fine", "refused", "back-late"] as const,
  CHECKS = ["passed", "waiting", "failed"] as const,
  TAXES = ["done", "fix"] as const;
export type TestForm = "bank" | "tax";
type Check = (typeof CHECKS)[number];
export type TestAnswer =
  | "leave"
  | { check: Check; bank?: { token: string; last4: string; country: string } }
  | { tax: (typeof TAXES)[number] };

const attributes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>;
const safe = (text: string) => text.replace(/[&<>"]/g, sign => attributes[sign]!);
const picker = <T extends string>(name: string, label: string, choices: readonly T[], said: Record<T, string>) =>
  `<p><label>${safe(label)}<br><select name="${name}">${choices.map(one => `<option value="${one}">${safe(said[one])}</option>`).join("")}</select></label></p>`;

export function testFormPage({ locale, testForm: w }: MoneyPageWords, kind: TestForm, wrong = false) {
  const press = (name: string, label: string) => `<p><button name="press" value="${name}">${safe(label)}</button></p>`;
  const fields =
    kind === "tax"
      ? picker("tax", w.tax, TAXES, w.taxes) + press("send", w.send)
      : `<p><label>${safe(w.end)}<br><input name="end" inputmode="numeric" autocomplete="off" maxlength="4"></label></p>
${picker("story", w.story, STORIES, w.stories)}${picker("check", w.check, CHECKS, w.checks)}${press("save", w.save)}${press("only", w.only)}`;
  return `<!doctype html><html lang="${safe(locale)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(w.title)}</title>
<style>:root { color-scheme: dark; } body { margin: 1rem; font: 1rem/1.4 system-ui; } input, select, button { min-height: 3rem; max-width: 100%; font: inherit; }</style>
<h1>${safe(w.title)}</h1><p>${safe(kind === "tax" ? w.taxLine : w.line)}</p>${wrong && kind === "bank" ? `<p role="alert">${safe(w.wrong)}</p>` : ""}
<form method="post">${fields}${press("leave", w.leave)}</form></html>`;
}

/** What someone chose there, or null when it can't be read. */
export function readTestForm(form: FormData, kind: TestForm): TestAnswer | null {
  const press = form.get("press"),
    end = form.get("end"),
    check = CHECKS.find(one => one === form.get("check")),
    story = STORIES.find(one => one === form.get("story"));
  if (press === "leave") return press;
  if (kind === "tax") {
    const tax = TAXES.find(one => one === form.get("tax"));
    return press === "send" && tax ? { tax } : null;
  }
  if (!check || !story) return null;
  if (press === "only") return { check };
  if (press !== "save" || typeof end !== "string" || !/^\d{4}$/.test(end)) return null;
  return {
    check,
    bank: { token: "fake-bank-" + end + (story === "fine" ? "" : ":" + story), last4: end, country: "US" },
  };
}
