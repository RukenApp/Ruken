<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import MessagePage from "../../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";

  const app = getWords();
  const w = pickHelpWords(app.locale);
</script>

<MessagePage
  icon="search"
  title={page.status === 404 ? w.missing : app.pageBroke.title}
  line={page.status === 404 ? w.moved : app.pageBroke.line}
  action={w.home}
  onaction={() => goto(resolve("/(public)/help"))}
/>
