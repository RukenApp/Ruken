<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<MessagePage
  icon="you"
  title={data.title}
  line={data.line}
  action={getWords().feed.back}
  onaction={() => goto(resolve("/feed"))}
/>
