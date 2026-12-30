<!-- "Ask us to look again" about one thing of a person's that Ruken took down, refused or paused (studio.html #appealp, .link).
     It shows only when they can still ask or already did, so each place that shows it needs to know nothing. -->
<script lang="ts">
  import { page } from "$app/state";
  import { onMount, tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import AppealCard from "../../lib/ui/AppealCard.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickActionWords } from "../../lib/words/actions/index.ts";
  import { send, type AppealState, type LookKind } from "./actions.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Sample = { open?: boolean; typed?: string; now?: "sending" | "failed"; problem?: string; stuck?: boolean };
  let {
    kind,
    id,
    label,
    to,
    onclose,
    known,
    line: over,
    asked,
    kept,
    phase = $bindable("ready"),
    sample,
  }: {
    kind: LookKind;
    label?: string;
    /** For a strike, a link or a post, which a person has more than one of. */ id?: string;
    /** Sends the words another way, as the Studio does for a game. It answers with why it was refused in words, when it has them. */
    to?: (words: string) => Promise<{ status: number; problem?: string }>;
    /** The card was closed with nothing sent. */
    onclose?: () => void;
    /** Where the ask stands, when the page knows already. Left out, it is asked for. Null is nothing to ask about. */
    known?: AppealState | null;
    /** What is said over the box, once it is sent and once it was kept, where the usual words don't fit. */
    line?: string;
    asked?: string;
    kept?: string;
    phase?: "ready" | "asking" | "asked" | "failed";
    /** For the catalogue. */ sample?: Sample;
  } = $props();
  const words = getWords(),
    w = pickActionWords(words.locale).lookAgain;
  const first = untrack(() => ({ known, sample }));
  let standing = $state(first.known ?? null),
    open = $state(!!first.sample?.open),
    typed = $state(first.sample?.typed ?? "");
  let now = $state<"rest" | "sending" | "failed">(first.sample?.now ?? "rest"),
    problem = $state(first.sample?.problem),
    stuck = $state(!!first.sample?.stuck);
  let line = $state<HTMLElement>();
  $effect.pre(() => {
    phase =
      standing !== "open"
        ? standing === "asked"
          ? "asked"
          : "ready"
        : now === "failed"
          ? "failed"
          : open
            ? "asking"
            : "ready";
  });

  /** Their page or something on it has no id, so the ask says whose page this is: a studio's, or their own. */
  const as = () => (id ? undefined : String(page.data.as ?? "me"));

  onMount(async () => {
    if (known !== undefined) return;
    try {
      const response = await fetch("/api/appeals?" + new URLSearchParams({ kind, ...(id ? { id } : { as: as()! }) }));
      if (response.ok) standing = ((await response.json()) as { state: AppealState }).state;
    } catch {
      /* The page says what happened without it, and offers it the next time it opens. */
    }
  });

  async function ask(why: string) {
    if (now === "sending") return;
    now = "sending";
    problem = undefined;
    stuck = false;
    let status = 0,
      said: string | undefined,
      was: AppealState | undefined;
    try {
      if (to) ({ status, problem: said } = await to(why));
      else {
        const response = await send("/api/appeals", { method: "POST", body: { kind, id, as: as(), words: why } }, ((
          url,
          init,
        ) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
        ({ status } = response);
        if (status === 409) ({ state: was } = (await response.json()) as { state: AppealState });
      }
    } catch {
      /* It may have been sent. A second try then answers 409, which is the same news. */
    }
    if (said || (status !== 200 && status !== 409)) {
      problem = said ?? (status === 429 ? w.later : status === 404 ? w.gone : undefined);
      // A 400 is about the words, so other words may be taken. Every other no stays a no.
      stuck = !!problem && status !== 400 && status < 500;
      now = "failed";
      return;
    }
    now = "rest";
    open = false;
    // Someone can have answered it while this page was open.
    standing = was ?? "asked";
    // The button that had the focus is gone.
    await tick();
    giveFocus(line);
  }
</script>

{#if standing}
  <div data-look-again={standing}>
    {#if standing === "open"}<Button variant="link" inert={open} onclick={() => (open = true)}>
        {label ?? words.appeal.title}
      </Button>
    {:else}<p role="status" tabindex="-1" bind:this={line}>
        {standing === "asked" ? (asked ?? w.asked) : (kept ?? w.kept)}
      </p>{/if}
    <AppealCard
      bind:open
      bind:value={typed}
      {now}
      line={over}
      askedLine={asked}
      {problem}
      {stuck}
      onsend={ask}
      {onclose}
    />
  </div>
{/if}

<style>
  p {
    margin: 0;
    outline: none;
  }
  /* Its words line up with the text over it, and the button keeps its room to press. */
  div > :global(.button.link) {
    margin-inline-start: calc(-1 * var(--space-2));
  }
  /* A maker's own colours, as PostReport.svelte takes them. */
  :global([data-themed="true"]) div {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --felt-deep: var(--pg-text);
    --chalk: var(--pg-text);
    --sage: var(--pg-text);
    --pay-light: var(--pg-card);
    --pay: var(--pg-text);
    --wrong: var(--pg-text);
    --coral: var(--pg-text);
    --ring: var(--pg-text);
  }
  :global([data-themed="true"]) div :global(.button.main:not(.rk-glass-pay)) {
    color: var(--pg-card);
    opacity: 1;
  }
</style>
