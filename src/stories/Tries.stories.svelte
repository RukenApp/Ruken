<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { TryFirst } from "../features/studio/studio.browser.ts";
  const { Story } = defineMeta({ title: "Studio/Try it first" });
  const link = "https://ruken.io/try/m7kq2abcde";
  const first = { slug: "moss-runner", name: "Moss Runner", link, stopped: false, playtesters: true };
  // The longest name a game may have.
  const long = "Thunderstorm Lighthouse Adventures and the Boxes of Midnight!";
</script>

<Story asChild name="preview"><TryFirst {...first} /></Story>
<Story asChild name="preview for the maker alone"><TryFirst {...first} playtesters={false} /></Story>
<Story asChild name="preview for a studio"><TryFirst {...first} studio /></Story>
<Story asChild name="preview old"><TryFirst {...first} stopped /></Story>
<Story asChild name="preview long"><TryFirst {...first} name={long} /></Story>
