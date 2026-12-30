<!-- Xbox Game Pass, studio.html#live and #live.fanq. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Switch from "../../../lib/ui/Switch.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../lib/words/creators/index.ts";
  import type { FanSetting } from "../../creators/creators.browser.ts";
  import { post } from "../answers.ts";

  let {
    slug,
    name,
    fans,
    away,
    question = false,
  }: {
    slug: string;
    name: string;
    fans: FanSetting;
    away: boolean;
    question?: boolean;
  } = $props();
  const w = pickCreatorsWords(getWords().locale).maker;
  const copy = $derived(w[fans.kind]);
  let asking = $state(untrack(() => question));
  let checked = $state(untrack(() => fans.on));
  let status = $state<"rest" | "saving" | "failed">("rest");
  const off = $derived(fans.kind === "both" && fans.count ? w.both.hidden(fans.count) : copy.isOff);
  const line = $derived(
    away ? w.away(name) : !checked ? off : copy.on(name) + (fans.count === null ? "" : " " + w.up(fans.count)),
  );

  function change(on: boolean) {
    if (on) void save(true);
    else {
      checked = true;
      status = "rest";
      asking = true;
    }
  }
  async function save(on: boolean) {
    if (status === "saving") return;
    status = "saving";
    try {
      const result = await post<{ on: boolean }>(
        "/api/make/" + slug + "/fan-clips",
        { on },
        w.failed,
        undefined,
        "PUT",
      );
      if (result.on !== on) throw new Error(w.failed);
      checked = on;
      asking = false;
      status = "rest";
    } catch {
      checked = !on;
      status = "failed";
    }
  }
</script>

<div data-fan-switch data-state={asking ? "asking" : status !== "rest" ? status : checked ? "on" : "off"}>
  <Switch title={copy.title} {line} bind:checked state={status} onchange={change} />
  {#if checked && !away && fans.kind !== "streams"}<p class="hint">{w.music}</p>{/if}
</div>
<ConfirmCard
  bind:open={asking}
  question={copy.ask}
  line={copy.line(name)}
  yes={w.off}
  keep={w.stay}
  state={status === "saving" ? "busy" : "rest"}
  busyWord={w.off}
  error={status === "failed" ? w.failed : undefined}
  onyes={() => save(false)}
  onclose={() => {
    if (status === "failed") status = "rest";
  }}
/>
