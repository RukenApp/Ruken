<!-- Xbox Game Pass tile, staff.html #holdp. Someone who posted more in a day than our AI looks at in full. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import type { Flood } from "./rooms/held.browser.ts";
  import { dayOf } from "./views.ts";

  type Phase = "rest" | "saving" | "failed" | "limited" | "done" | "gone";
  let { flood, now, sample }: { flood: Flood; now: number; sample?: Phase } = $props();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { held: w, shell } = staff;
  let phase = $state<Phase>(untrack(() => sample ?? "rest")),
    said = $state<HTMLElement>(),
    opener: HTMLElement | undefined;
  const over = $derived({ done: w.flags.done, gone: w.flags.seenBy }[phase as string]);
  const title = $derived.by(() => {
    const n = new Intl.NumberFormat(locale).format(flood.n),
      day = dayOf(flood.since, locale);
    return day === dayOf(new Date(now).toISOString(), locale)
      ? w.flags.today(flood.name, n)
      : w.flags.on(flood.name, n, day);
  });

  async function seen({ currentTarget }: MouseEvent) {
    if (phase === "saving") return;
    opener = currentTarget as HTMLElement;
    phase = "saving";
    try {
      const { status } = await send("/api/staff/held/" + flood.id, { method: "POST", body: { do: "seen" } }, ((
        url,
        init,
      ) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      phase =
        status === 204 ? "done" : status === 404 || status === 409 ? "gone" : status === 429 ? "limited" : "failed";
    } catch {
      phase = "failed";
    }
    await tick();
    giveFocus(said ?? opener);
  }
</script>

<article data-flood={flood.id} data-state={phase}>
  <Tile {title}>
    {#if over}<p role="status" tabindex="-1" bind:this={said}>{over}</p>
    {:else}
      <p>{w.flags.floodLine}</p>
      {#if flood.account}<div><Row icon="you" title={staff.openAccount} href={flood.account} /></div>{:else}<p>
          {w.flags.noAccount}
        </p>{/if}
      {#if flood.own}<p>{staff.own[flood.own]}</p>
      {:else}
        {#if phase === "failed" || phase === "limited"}<FieldError
            text={phase === "limited" ? shell.limited : staff.failed}
          />{/if}
        <Button wide state={phase === "saving" ? "busy" : "rest"} busyWord={shell.saving} onclick={seen}>
          {w.flags.seen}
        </Button>
      {/if}
    {/if}
  </Tile>
</article>

<style>
  article {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  [role="status"] {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(var(--bar-height, 0rem) + var(--space-2));
  }
  p {
    margin: 0;
  }
  [role="status"]:focus {
    outline: none;
  }
</style>
