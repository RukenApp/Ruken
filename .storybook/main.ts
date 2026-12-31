import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { StorybookConfig } from "@storybook/sveltekit";

const LONG_WORDS = fileURLToPath(new URL("./long-words.ts", import.meta.url));
// A language Ruken has, to look at by hand: a catalogue built with STORYBOOK_LANGUAGE=ja says a story in it with `&in` in its address.
const LANGUAGE = process.env.STORYBOOK_LANGUAGE;
// The staff rooms and the legal pages stay in English in every language.
const TRANSLATED = /\/src\/lib\/words\/(?!(?:staff|moneydesk|creatordesk|helpdesk|legal)\/)(?:[a-z]+\/)?en\.ts$/;

const config: StorybookConfig = {
  stories: ["../src/stories/**/*.stories.svelte", "./SoundCue.stories.svelte"],
  framework: { name: "@storybook/sveltekit", options: {} },
  core: { disableTelemetry: true },
  viteFinal: config => ({
    ...config,
    plugins: [
      // The catalogue is never given out, so it lists no licenses.
      ...(config.plugins ?? []).filter(one => !(one && "name" in one && one.name === "ruken-licenses")),
      {
        // Every words file can say itself in the long language or a real one, so a story's own words do too, whichever way it got them.
        name: "long-words",
        enforce: "pre" as const,
        transform(code: string, id: string) {
          if (!TRANSLATED.test(id)) return;
          const real = LANGUAGE && existsSync(join(dirname(id), `${LANGUAGE}.ts`));
          return (
            `import { shown } from ${JSON.stringify(LONG_WORDS)};\n${real ? `import { words as picked } from "./${LANGUAGE}.ts";\n` : ""}` +
            code.replace("export const words =", "const english =") +
            `\nexport const words = ${real ? 'new URLSearchParams(location.search).has("in") ? picked : ' : ""}shown(english);\n`
          );
        },
      },
    ],
  }),
};
export default config;
