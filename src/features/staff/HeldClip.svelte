<!-- Xbox Game Pass tiles, staff.html #fanclips, in Held. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import ReviewClip from "./ReviewClip.svelte";
  import type { HeldClip } from "./rooms/held.browser.ts";

  let { clip, pickingClip = $bindable() }: { clip: HeldClip; pickingClip: string | undefined } = $props();
  const { locale } = getWords(),
    { heldClip: w, report } = pickCreatorDeskWords(locale),
    staff = pickStaffWords(locale);
  const title = $derived(report.title.clip(clip.game));
  const picking = $derived(pickingClip === clip.id);
  let clear = $state(untrack(() => picking));
  let opener: HTMLElement | null = null;
  let busy = $state(false),
    done = $state(false),
    line = $state(""),
    news = $state<HTMLElement>();

  function pick(event: MouseEvent) {
    opener = event.currentTarget as HTMLElement;
    pickingClip = clip.id;
  }

  async function close() {
    pickingClip = undefined;
    await tick();
    giveFocus(opener);
  }

  async function answer(reason?: string) {
    if (busy || done) return;
    busy = true;
    pickingClip = undefined;
    try {
      const body = { state: "waiting", do: reason ? "send-back" : "show-clip", reason };
      const { status } = await send("/api/staff/held/" + clip.id, { method: "POST", body }, ((url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      done = status === 204 || status === 409 || status === 404;
      line =
        status === 204
          ? reason
            ? w.sent
            : w.shown
          : done
            ? report.changed
            : status === 429
              ? staff.shell.limited
              : staff.failed;
    } catch {
      line = staff.failed;
    }
    busy = false;
    await tick();
    giveFocus(news);
  }
</script>

<article data-state={done ? "done" : busy ? "saving" : picking ? "reasons" : line ? "failed" : "ready"}>
  <Tile {title}>
    {#if line}<p role="status" tabindex="-1" bind:this={news}>{line}</p>{/if}
    {#if !done}
      <div class="pair">
        <div>
          <ReviewClip
            {title}
            video={clip.video}
            caption={clip.caption}
            poster={clip.poster}
            active={!picking}
            bind:clear
          />
        </div>
        <div>
          <p>{w.by(clip.name)}</p>
          <p>{report.unsure}</p>
          <Button wide state={busy || !clear ? "disabled" : "rest"} onclick={() => answer()}>{w.show}</Button>
          <Button wide variant="plain" state={busy || !clear ? "disabled" : "rest"} onclick={pick}>{w.back}</Button>
        </div>
      </div>
    {/if}
  </Tile>
</article>
{#if picking}
  <Card open look="solid" scrolls title={w.back} onclose={close}>
    {#each Object.entries(w.why) as [key, label] (key)}
      <Row title={label} line={report.why[key as keyof typeof w.why].hint} onclick={() => answer(key)} />
    {/each}
  </Card>
{/if}

<style>
  .pair,
  .pair > div {
    display: grid;
    gap: var(--space-3);
    align-content: start;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  @media (min-width: 43.75rem), (orientation: landscape) {
    .pair {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
