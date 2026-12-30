<!-- What our AI found on one case, and what it would do (staff.html, the card with class ai on #review1 and #report1). It is
     advice, so it holds no button. With nothing found it is one quiet line under the call, which is then a person's alone. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { AiView } from "./finding.ts";

  let {
    view,
    would,
    title: named,
    reasons = {},
    flat = false,
  }: {
    view: AiView;
    /** The words for what it would do: to a reported post or page, a game sent in, a picture, or a post that just went up. */
    would: "does" | "game" | "media" | "looks";
    /** Another title than the usual one, for a page with two of these. */
    title?: string;
    /** This thing's own words for why, before the ones every report has. */
    reasons?: Record<string, string>;
    /** Without a tile round it, for a card that is one already. */
    flat?: boolean;
  } = $props();
  const staff = pickStaffWords(getWords().locale),
    w = staff.finding;
  /** A code nobody has words for says nothing. */
  const saw = $derived.by(() => {
    const known: Record<string, string> = { ...staff.reasons, ...reasons };
    return "saw" in view && Object.hasOwn(known, view.saw) ? known[view.saw] : undefined;
  });
</script>

{#snippet found()}
  {#if "verdict" in view}
    <span class="sure">{w[view.state]}</span>
    {#if saw}<p><b>{w.saw}</b><br />{saw}</p>{/if}
    <p><b>{w.would}</b><br />{w[would][view.state === "unsure" ? "unsure" : view.verdict]}</p>
    <small>
      {w.advice}{#if would !== "looks"}{" " + w.from}{/if}
    </small>
  {/if}
{/snippet}

{#if "verdict" in view}
  {@const title = named ?? w.title}
  <div class="finding" class:flat data-ai={view.state}>
    {#if flat}<b>{title}</b>{@render found()}{:else}<Tile {title}>{@render found()}</Tile>{/if}
  </div>
{:else}<p class="none" data-ai={view.state === "none" ? "none" : "off"}>
    {view.state === "none" ? w.off : w.rests[view.state]}
  </p>{/if}

<style>
  .finding {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  /* Inside a card, so it is set apart from the words it is about. */
  .flat {
    padding: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
  }
  .sure {
    justify-self: start;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-chip);
    background: var(--felt-deep);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
  }
  p {
    margin: 0;
  }
  /* Last in the column, whatever stands there. */
  .none {
    order: 1;
    color: var(--sage);
    font-size: var(--text-sm);
    line-height: var(--line-text);
  }
  b {
    font-weight: var(--weight-strong);
  }
  small {
    font-size: var(--text-sm);
    color: var(--sage);
  }
</style>
