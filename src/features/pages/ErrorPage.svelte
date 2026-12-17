<!-- Game Pass frame message for a missing page or a failed load. -->
<script lang="ts">
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../lib/ui/words.ts";

  let { status, onhome }: { status: number; onhome: () => void } = $props();
  const words = getWords();
  const missing = $derived(status === 404);
</script>

<MessagePage
  icon={missing ? "search" : "flag"}
  title={missing ? words.notFound.title : words.pageBroke.title}
  line={missing ? words.notFound.line : words.pageBroke.line}
  action={words.notFound.home}
  onaction={onhome}
/>
