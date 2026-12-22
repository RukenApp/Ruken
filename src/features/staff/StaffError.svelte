<!-- What a staff page shows when it cannot open: an account that is gone, too many looks, or anything else that went
     wrong. Reference: Xbox Game Pass's empty page with one way on. -->
<script lang="ts">
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import StaffPage from "./StaffPage.svelte";
  import { visit } from "./views.ts";

  let { status, account, finds = true, onback }: {
    status: number; /** It was an account's page. */ account: boolean; /** May open Look up. */ finds?: boolean; onback?: () => void;
  } = $props();
  const members = getWords(), words = pickStaffWords(members.locale), { gone } = words.account;
  const back = $derived(account && finds ? "/staff/find" : "/staff/desk");
  const says = $derived(status === 429 ? { title: words.find.wait, line: words.shell.limited }
    : status !== 404 ? { title: words.shell.loadFailed, line: words.shell.connection }
    : account ? gone : members.notFound);
</script>

<StaffPage {onback} title={account ? words.rooms.find : words.shell.title} room={account ? "find" : undefined} {back} phase="failed">
  <EmptyState page icon={status === 404 ? "search" : "flag"} title={says.title} line={says.line}
    action={account && finds ? gone.back : words.shell.back} onaction={onback ?? (() => visit(back))} />
</StaffPage>
