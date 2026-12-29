import { fileURLToPath } from "node:url";
import type { StorybookConfig } from "@storybook/sveltekit";

const LONG_WORDS = fileURLToPath(new URL("./long-words.ts", import.meta.url));
// The staff rooms and the legal pages stay in English in every language.
const TRANSLATED = /\/src\/lib\/words\/(?!(?:staff|moneydesk|creatordesk|helpdesk|legal)\/)(?:[a-z]+\/)?en\.ts$/;

const config: StorybookConfig = {
  stories: ["../src/stories/**/*.stories.svelte", "./SoundCue.stories.svelte"],
  framework: { name: "@storybook/sveltekit", options: {} },
  core: { disableTelemetry: true },
  viteFinal: config => ({
    ...config,
    plugins: [...config.plugins ?? [], {
      // Every words file can say itself in the long language, so a story's own words do too, whichever way it got them.
      name: "long-words",
      enforce: "pre" as const,
      transform(code: string, id: string) {
        if (!TRANSLATED.test(id)) return;
        return `import { shown } from ${JSON.stringify(LONG_WORDS)};\n` + code.replace("export const words =", "const english =") + "\nexport const words = shown(english);\n";
      },
    }],
  }),
};
export default config;
