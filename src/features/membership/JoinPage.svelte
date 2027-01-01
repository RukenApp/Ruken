<!-- Xbox Game Pass plan selection. -->
<script lang="ts">
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { onMount, tick, untrack } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Note from "../../lib/ui/Note.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  import GameLink, { type Game } from "./GameLink.svelte";
  import GameWall, { type WallClip } from "./GameWall.svelte";
  import JoinFrame from "./JoinFrame.svelte";
  import PlanPicker from "./PlanPicker.svelte";
  import WhatYouGet from "./WhatYouGet.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import TermsLine from "../../lib/ui/TermsLine.svelte";

  let {
    next,
    clips,
    onback,
    signedOut = false,
    member = false,
    game = null,
    asking = false,
    from = null,
    sample,
  }: {
    next: string;
    onback: () => void;
    clips: WallClip[];
    signedOut?: boolean;
    member?: boolean;
    game?: Game;
    asking?: boolean;
    /** The maker whose link this is: their Ruken address, and what the page says of it. */ from?: {
      handle: string;
      line: string;
      pays: string;
    } | null;
    sample?: "joining" | "failed" | "offline";
  } = $props();
  const { locale } = getWords(),
    settings = pickSettingsWords(locale),
    w = pickJoiningWords(locale);
  /** The maker stays in the address while someone signs in. */
  const here = $derived((from ? "/join/@" + from.handle : "/join") + "?next=" + encodeURIComponent(next));
  let ask = $state(untrack(() => asking));

  let phase = $state<"pick" | "joining" | "failed" | "offline">(untrack(() => sample ?? "pick"));
  let actions = $state<HTMLDivElement>();
  let key: string;
  const controller = new AbortController();
  onMount(() => {
    key = crypto.randomUUID();
    return () => controller.abort();
  });

  async function join() {
    if (signedOut) {
      ask = true;
      return;
    }
    if (phase === "joining") return;
    phase = "joining";
    try {
      const response = await fetch("/api/membership/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idempotencyKey: key, next, from: from?.handle }),
        signal: waitOrLeave(controller.signal),
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) return location.replace(here);
      const result = response.ok ? await response.json().catch(() => null) : null;
      if (controller.signal.aborted) return;
      if (result?.ok === true && typeof result.location === "string") return location.replace(result.location);
      phase = "failed";
    } catch {
      if (controller.signal.aborted) return;
      phase = "offline";
    }
    await tick();
    giveFocus(actions?.querySelector("button"));
  }

  function account(path: "/sign-in" | "/sign-up") {
    ask = false;
    void goto(resolve(`${path}?next=${encodeURIComponent(here)}`), {
      shallow: true,
      reset: false,
      state: { account: true },
    });
  }
</script>

<JoinFrame {onback} busy={ask} {signedOut} onsignin={() => (ask = true)}>
  <main data-join data-state={member ? "member" : signedOut ? "signed-out" : phase}>
    <div class="intro">
      <GameWall {clips} />
      <strong>{w.membership}</strong>
      <h1>{member ? w.member : w.title}</h1>
      {#if !member}<p>{w.intro}</p>{/if}
    </div>
    {#if member}
      <Tile title={w.any}>
        <p>{w.all}</p>
        <GameLink {game} />
      </Tile>
    {:else}
      <Tile title={w.pick}>
        {#if from}<p data-from>{from.line}</p>{/if}
        <PlanPicker />
        <div class="actions" bind:this={actions}>
          {#if phase === "failed" || phase === "offline"}
            <FieldError text={phase === "offline" ? w.joinOffline : w.joinFailed} />
          {/if}
          <div class="legal"><Note><TermsLine button={w.free} /></Note></div>
          <Button
            data-pad-first=""
            onclick={join}
            busyWord={w.joining}
            state={phase === "joining" ? "busy" : phase === "failed" || phase === "offline" ? "failed" : "rest"}
          >
            {w.free}
          </Button>
          <Button variant="quiet" state={phase === "joining" ? "disabled" : "rest"} onclick={onback}>{w.notNow}</Button>
        </div>
        {#if from}<Note>{from.pays}</Note>{/if}
      </Tile>
      <WhatYouGet />
    {/if}
    <div class="legal"><a href={resolve("/(public)/about")}>{settings.about}</a></div>
  </main>
</JoinFrame>

<SignInAskCard
  bind:open={ask}
  line={w.return}
  onsignin={() => account("/sign-in")}
  onmake={() => account("/sign-up")}
/>

<style>
  .intro {
    display: grid;
    gap: var(--space-3);
  }
  /* A capital with an accent stands taller, clear of the top row. */
  h1:not(:lang(en)) {
    padding-top: var(--space-1);
  }
  strong {
    color: var(--pay-light);
    text-transform: uppercase;
    font-size: var(--text-xs);
  }
  p {
    color: var(--sage);
    font-size: var(--text-lg);
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-3);
  }
  .actions :global(p) {
    grid-column: 1 / -1;
  }
  .actions :global(.quiet) {
    background: var(--felt);
  }
  .legal {
    text-align: center;
  }
  .legal :global(:is(.link, a)) {
    font-size: inherit;
    font-weight: var(--weight-strong);
    padding-inline: 0;
  }
  .legal :global(a) {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
  }
  main {
    grid-template-columns: minmax(0, 1fr);
    overflow-wrap: anywhere;
  }
  @media (min-width: 30rem) and (orientation: landscape) {
    main {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    }
    main[data-state="member"] {
      align-items: center;
      min-height: calc(100dvh - var(--top-row-height));
    }
  }
  @media (max-width: 37.5rem) {
    .intro {
      display: contents;
    }
    .intro :global(.wall) {
      order: 5;
    }
    .intro p,
    .intro strong {
      display: none;
    }
    .actions :global(.button) {
      padding-inline: var(--space-3);
      font-size: var(--text-md);
    }
  }
  @media (max-height: 31.25rem) {
    .intro {
      gap: var(--space-2);
    }
    .actions {
      position: sticky;
      bottom: 0;
      background: var(--pg-card);
      padding-block: var(--space-2);
    }
    .actions :global(.button) {
      min-height: var(--target-small);
    }
    .actions :global(.quiet) {
      padding-inline: var(--space-3);
    }
    main :global(.tile) {
      padding: var(--space-3);
      gap: var(--space-2);
    }
    p {
      font-size: var(--text-sm);
    }
  }
</style>
