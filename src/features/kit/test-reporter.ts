import type { MakeReporter } from "../play/play.browser.ts";

/**
 * Takes what a game reports while its maker tries it (spec slice 9, section 6.4). The page was given the names, so the note shows
 * once for each, also for one nobody has accepted yet, and nothing is sent or kept.
 */
export const createTestReporter =
  (awards: readonly { code: string; title: string }[]): MakeReporter =>
  (_play, tell) => {
    const left = new Map(awards.map(({ code, title }) => [code, title]));
    return {
      earn(code) {
        const title = left.get(code);
        if (title === undefined) return;
        left.delete(code);
        tell({ kind: "achievement", title, percent: null, test: true });
      },
    };
  };
