<!-- Xbox Game Pass, studio.html#s-kit -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { IconName } from "../../lib/ui/icons.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { examplesIn, guideLines, KIT_LINE, type Guide, type KitSetUp } from "./kit-lines.ts";
  import KitSignals from "./KitSignals.svelte";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    slug,
    name,
    kit,
    awards = false,
    shows = awards ? "achievements" : null,
    ask,
  }: {
    slug: string;
    name: string;
    /** Null when it didn't load. */ kit: KitSetUp | null;
    /** They came from the Achievements room, so Back goes there. */ awards?: boolean;
    /** The guide that is open at first. */ shows?: Guide | null;
    /** For the catalogue: what is open under Events for Numbers. */ ask?: "add" | "stop";
  } = $props();
  const { locale } = getWords(),
    all = pickSellingWords(locale),
    w = all.kit;
  const base = $derived("/make/" + slug),
    lines = $derived(guideLines(kit?.codes ?? {}));
  /** Each piece of the kit. `room` is where a maker finds the codes that go in its lines. */
  interface Piece {
    guide: Guide;
    icon: IconName;
    title: string;
    line: string;
    count?: number;
    note?: string | null;
    room?: "/achievements" | "/store";
  }
  const pieces = $derived<Piece[]>([
    ...(kit && kit.achievements !== null
      ? [
          {
            guide: "achievements",
            icon: "star",
            title: all.achievements.title,
            line: w.achievements,
            count: kit.achievements,
            room: "/achievements",
          } as const,
        ]
      : []),
    ...(kit && kit.extras !== null
      ? [
          {
            guide: "card",
            icon: "bag",
            title: w.card,
            line: w.cardLine,
            count: kit.extras,
            note: kit.closed && all.store[kit.closed],
            room: "/store",
          } as const,
        ]
      : []),
    ...(kit && kit.signals !== null
      ? [
          {
            guide: "events",
            icon: "bars",
            title: w.events,
            line: w.eventsLine,
            count: kit.signals.filter(({ stopped }) => !stopped).length,
          } as const,
        ]
      : []),
    { guide: "pause", icon: "pause", title: w.pauses, line: w.pause },
  ]);
  let open = $state(untrack(() => shows)),
    trying = $state(false);
  async function retry() {
    trying = true;
    await invalidateAll();
    trying = false;
  }
</script>

{#snippet code(line: string)}
  <div class="split line"><code>{line}</code><CopyButton label={all.copy} text={line} /></div>
{/snippet}

<RoomTop href={awards ? base + "/achievements" : base} label={awards ? all.achievements.title : name} />
<section class="studio rk-solid" data-kit data-state={kit ? "ready" : "failed"}>
  <h1>{w.title}</h1>
  <p class="hint">{w.line}</p>
  <div class="panel group">
    {@render code(KIT_LINE)}
    <p class="hint">{w.first}</p>
  </div>
  {#if !kit}
    <FailedState title={w.failed} line={all.connection} {trying} onretry={retry} />
  {:else}
    <div class="panel sheet">
      {#each pieces as { guide, icon, title, line, count, note, room } (guide)}
        <div class="row" data-guide={guide}>
          <div class="piece">
            <Icon name={icon} />
            <div class="group">
              <h2>{title}</h2>
              <p class="hint">{count ? w.setUp(count) + " " : ""}{line}</p>
              {#if note}<p class="hint" data-closed>{note}</p>{/if}
            </div>
          </div>
          <Button
            variant="quiet"
            aria-label={w.guideTo(title)}
            aria-expanded={open === guide}
            onclick={() => (open = open === guide ? null : guide)}
          >
            {w.guide}
          </Button>
          {#if open === guide}
            <div class="lines">
              {#each lines[guide] as [call, text] (call)}
                <div class="group" data-call={call}>
                  <p>{w.lines[call]}</p>
                  {@render code(text)}
                </div>
              {/each}
              {#each examplesIn(guide, kit.codes) as example (example)}<p class="hint" data-example>
                  {w.example(example)}
                </p>{/each}
              {#if room}<a href={resolve(base + room)}>{room === "/store" ? w.extraCodes : w.awardCodes}</a>{/if}
              {#if guide === "events" && kit.signals}<KitSignals {slug} signals={kit.signals} {ask} />{/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  .piece {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
  }
  .lines {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    grid-column: 1 / -1;
  }
  .line {
    padding: var(--space-3);
    background: var(--felt);
    border-radius: var(--radius-box);
  }
  .line code {
    flex: 1 1 14rem;
    min-width: 0;
  }
  .studio .line > :global(button.copy:not([data-state="copied"])) {
    background: var(--felt-raised);
  }
  .row > :global(.button) {
    background: var(--felt);
  }
  /* Beside Guide, a phone has no room for the word Achievements. */
  @media (max-width: 30rem) {
    /* While one is added, its Save stays near what is typed. */
    .lines:has(:global([data-signals] form)) [data-example] {
      display: none;
    }
    .studio .row {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
    }
    .row > :global(.button) {
      justify-self: start;
      margin-inline-start: calc(var(--icon) + var(--space-3));
    }
  }
</style>
