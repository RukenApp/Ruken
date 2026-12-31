<!-- The way to the asks to look again, over a room's own list (staff.html #desk .krow). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { LOOK_AGAIN, type LooksWaiting } from "./rooms/appeals.browser.ts";

  let { n, others }: LooksWaiting = $props();
  const w = pickStaffWords(getWords().locale);
</script>

<div data-look-again-row>
  <Row
    icon="restart"
    title={w.lookAgain.title}
    line={[w.desk.waiting(n), others && (others === n ? w.lookAgain.allOthers : w.lookAgain.others(others))]
      .filter(Boolean)
      .join(" · ")}
    href={LOOK_AGAIN}
  />
</div>
