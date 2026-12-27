import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelpChatWordsShape } from "./shape.ts";

export type { HelpChatWordsShape };

function folder(): Record<string, HelpChatWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<HelpChatWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, HelpChatWordsShape> = languagesFrom(folder());

export function pickHelpChatWords(wanted: string | readonly string[] = []): HelpChatWordsShape {
  return pickLanguage(languages, en, wanted);
}
