<!-- A game's room that isn't there, or didn't load. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  let { missing }: { missing: boolean } = $props();
  const w = pickMakerWords(getWords().locale);
</script>

<RoomTop href="/make" label={w.studio.games} />
<section class="studio rk-solid" data-room={missing ? "missing" : "failed"} data-state="failed">
  <h1 data-state="failed">{missing ? w.questions.missing : w.studio.failed}</h1>
</section>
