<!-- Xbox Game Pass plan selection. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Note from "../../lib/ui/Note.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import GameLink, { type Game } from "./GameLink.svelte";
  import GameWall, { type WallClip } from "./GameWall.svelte";
  import JoinFrame from "./JoinFrame.svelte";
  import PlanPicker from "./PlanPicker.svelte";
  import WhatYouGet from "./WhatYouGet.svelte";

  let { next, clips, onback, signedOut = false, member = false, game = null, asking = false }: {
    next: string; onback: () => void; clips: WallClip[]; signedOut?: boolean; member?: boolean; game?: Game; asking?: boolean;
  } = $props();
  const { join: w, gettingIn: legal } = getWords();
  let ask = $state(untrack(() => asking));
  let terms = $state(false);

  function account(path: "/sign-in" | "/sign-up") {
    ask = false;
    const destination = "/join?next=" + encodeURIComponent(next);
    void goto(resolve(`${path}?next=${encodeURIComponent(destination)}`), { shallow: true, reset: false, state: { account: true } });
  }
</script>

<JoinFrame {onback} busy={ask || terms} {signedOut} onsignin={() => ask = true}>
  <main data-join data-state={member ? "member" : signedOut ? "signed-out" : "pick"}>
    <div class="intro">
      <GameWall {clips} />
      <strong>{w.membership}</strong>
      <h1>{member ? w.member : w.title}</h1>
      {#if !member}<p>{w.intro}</p>{/if}
    </div>
    {#if member}
      <Tile title={w.any}><p>{w.all}</p><GameLink {game} /></Tile>
    {:else}
      <Tile title={w.pick}>
        <PlanPicker />
        <div class="actions">
          <Button data-pad-first="" onclick={() => signedOut ? ask = true : location.assign("/join/pay?next=" + encodeURIComponent(next))}>{w.continue}</Button>
          <Button variant="quiet" onclick={onback}>{w.notNow}</Button>
        </div>
        <div class="legal"><Note>{legal.terms} <Button variant="link" onclick={() => terms = true}>{legal.termsLink}</Button> {legal.and} <a href={resolve("/privacy")} target="_blank" rel="noopener">{legal.privacy}</a>.</Note></div>
      </Tile>
      <WhatYouGet />
    {/if}
  </main>
</JoinFrame>

<SignInAskCard bind:open={ask} line={w.return} onsignin={() => account("/sign-in")} onmake={() => account("/sign-up")} />
{#if terms}
  <Card open look="solid" title={legal.termsLink} onclose={() => terms = false}>
    {#each legal.termsParts as part (part.title)}<strong>{part.title}</strong><p>{part.line}</p>{/each}
  </Card>
{/if}

<style>
  .intro { display: grid; gap: var(--space-3); }
  strong { color: var(--pay-light); text-transform: uppercase; font-size: var(--text-xs); }
  p { color: var(--sage); font-size: var(--text-lg); }
  .actions { display: grid; grid-template-columns: 1fr auto; gap: var(--space-3); }
  .actions :global(.quiet) { background: var(--felt); }
  .legal { text-align: center; }
  .legal :global(.link), a { font-size: inherit; font-weight: var(--weight-strong); padding-inline: 0; }
  a { display: inline-flex; align-items: center; min-height: var(--target-small); }
  @media (orientation: landscape) {
    main { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); }
    main[data-state="member"] { align-items: center; min-height: calc(100dvh - var(--top-row-height)); }
  }
  @media (max-width: 37.5rem) {
    .intro { display: contents; }
    .intro :global(.wall) { order: 5; }
    .intro p, .intro strong { display: none; }
    .actions :global(.button) { padding-inline: var(--space-3); font-size: var(--text-md); }
  }
  @media (max-height: 31.25rem) {
    .intro { gap: var(--space-2); }
    .actions { position: sticky; bottom: 0; background: var(--pg-card); padding-block: var(--space-2); }
    .actions :global(.button) { min-height: var(--target-small); }
    .actions :global(.quiet) { padding-inline: var(--space-3); }
    main :global(.tile) { padding: var(--space-3); gap: var(--space-2); }
    p { font-size: var(--text-sm); }
  }
</style>
