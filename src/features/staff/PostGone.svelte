<!-- The page of a post with nothing left to read: it was deleted after staff took it down, or it is locked and the Owner's alone. It says
     nothing of who wrote it. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import StaffPage from "./StaffPage.svelte";
  import { visit, type GonePost } from "./views.ts";

  let { view, onback }: { view: GonePost; onback?: () => void } = $props();
  const w = pickStaffWords(getWords().locale);
  const says = $derived(w.held.harm.gone[view.gone]),
    theirs = $derived(view.owner && view.gone === "locked");
</script>

<StaffPage {onback} title={w.reports} room="reports" back="/staff/reports" phase={view.gone}>
  <h1>{w.kind[view.kind]}</h1>
  <Tile title={says.title}>
    <p>{view.owner ? says.owner : says.staff}</p>
    <Button wide onclick={() => visit(theirs ? "/staff/child-safety" : "/staff/reports")}>
      {theirs ? w.rooms.child_safety : w.reports}
    </Button>
  </Tile>
</StaffPage>
