<!-- Set up (staff.html #switches and #upnow): whether each part of Ruken works. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { SERVICES, type SetUpView } from "./rooms/set-up.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { timeOf } from "./views.ts";

  let { view, onback, onagain, sample }: {
    view: SetUpView; onback?: () => void; /** Reads the room again. */ onagain: () => Promise<void>; /** For the catalogue. */ sample?: { checking?: boolean };
  } = $props();
  const { locale } = getWords(), w = pickStaffWords(locale), { up } = w.setUp;
  let checking = $state(untrack(() => !!sample?.checking));
  async function again() {
    checking = true;
    try { await onagain(); } finally { checking = false; }
  }
</script>

<StaffPage {onback} title={w.rooms.set_up} room="set_up" back="/staff/desk" phase={checking ? "loading" : "ready"}>
  <Tile title={up.title}>
    <div data-up>{#each SERVICES as name (name)}<Row title={up[name]} line={up[view.up.services[name]]} />{/each}</div>
    <small role="status">{up.checked(timeOf(view.up.checkedAt, locale))}</small>
    <Button wide variant="quiet" state={checking ? "busy" : "rest"} busyWord={w.shell.loading} onclick={again}>{up.again}</Button>
  </Tile>
</StaffPage>
