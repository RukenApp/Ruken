// The server speaks every language: each of its requests can come from someone else. src/features/shell/languages.ts brings this.
import { addWords } from "./languages.ts";

function files(): Record<string, unknown> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob(["./**/[a-z][a-z].ts", "./**/[a-z][a-z][a-z].ts", "./**/[a-z][a-z]-*.ts", "!./**/en.ts"], { eager: true, import: "words" });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return {};
  }
}

addWords(files());
