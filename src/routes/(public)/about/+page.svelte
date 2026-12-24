<script lang="ts">
  import About from "../../../features/pages/company/About.svelte";
  import floorFifty from "../../../features/pages/company/art/floor-fifty.jpg";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  // The browser names the picture with the host it came from, and a link preview needs ruken.io's.
  const preview = new URL(floorFifty, "https://ruken.io/").pathname;
  const { about: w } = pickCompanyWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/about" image={preview} />
<About signedIn={data.signedIn} />
