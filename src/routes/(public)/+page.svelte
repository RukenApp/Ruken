<script lang="ts">
  import { resolve } from "$app/paths";
  import Home from "../../features/pages/home/Home.svelte";
  import { homeFacts } from "../../features/pages/json-ld.ts";
  import PageHead from "../../features/pages/PageHead.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPublicWords } from "../../lib/words/public/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { home: w } = pickPublicWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/" image={data.pick?.clip.poster} facts={homeFacts} />
<Home
  signedIn={data.signedIn === true}
  pick={data.pick}
  games={data.games}
  choose={resolve("/(public)/how-we-choose")}
  makers={resolve("/(public)/for-makers")}
/>
