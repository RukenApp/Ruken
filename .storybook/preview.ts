import type { Preview } from "@storybook/sveltekit";
import "../src/lib/ui/tokens.css";
import "../src/lib/ui/moves.css";
import "../src/lib/ui/letters.css";
import { startPad } from "../src/lib/pad/pad-focus.ts";
import { watchInputWay } from "../src/lib/pad/input-way.ts";

// The app's shell starts both input listeners once; the catalogue does the same, so every story is driven as the app is.
watchInputWay();
startPad({ canGoBack: () => false });

// The long language stands in for any that isn't English, so a rule for other languages' words holds in it (long-words.ts).
// `&in` shows a story in the language the catalogue was built with (main.ts).
const asked = new URLSearchParams(location.search);
if (asked.has("long") || asked.has("in"))
  document.documentElement.lang = asked.has("in") ? import.meta.env.STORYBOOK_LANGUAGE : "fr";

const preview: Preview = {
  parameters: { layout: "fullscreen", backgrounds: { disable: true } },
};
export default preview;
