import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import ts from "typescript-eslint";

export default ts.config(
  {
    ignores: [
      ".svelte-kit/",
      "storybook-static/",
      "node_modules/",
      "docs/",
      ".claude/",
      "cloudflare/",
      "apps/desktop/",
      "test-results/",
      ".wrangler/",
      "**/generated/",
      "apps/phone/www/",
      "apps/phone/android/",
      "apps/phone/ios/",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  { files: ["**/*.svelte", "**/*.svelte.ts"], languageOptions: { parserOptions: { parser: ts.parser } } },
  // A function that takes more than 30 paths is split, one part for each kind of thing it does. One that can't be says why beside it.
  { files: ["src/**/*.{ts,svelte}"], rules: { complexity: ["error", 30] } },
  // French has a no-break space before : ; ! ? and inside « ».
  { files: ["src/lib/words/**/fr.ts"], rules: { "no-irregular-whitespace": ["error", { skipTemplates: true }] } },
);
