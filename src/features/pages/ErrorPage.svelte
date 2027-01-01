<!-- Game Pass frame message for a missing page or a failed load. -->
<script lang="ts">
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../lib/ui/words.ts";

  let {
    status,
    onhome,
    onretry = () => location.reload(),
  }: { status: number; onhome: () => void; onretry?: () => void } = $props();
  const words = getWords();
  const missing = $derived(status === 404);
</script>

<MessagePage
  icon={missing ? "search" : "flag"}
  title={missing ? words.notFound.title : words.pageBroke.title}
  line={missing ? words.notFound.line : words.pageBroke.line}
  action={missing ? words.notFound.home : words.common.tryAgain}
  onaction={missing ? onhome : onretry}
  more={missing ? undefined : { label: words.notFound.home, onclick: onhome }}
/>
