<!-- Xbox Game Pass game page, game.html#soon and #asked. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { rememberPress, takePress } from "../feed/feed.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import type { PlaytestLook } from "./look.ts";

  let {
    look = $bindable(),
    game,
    soon,
    onplay,
    visit,
    tried = false,
    onseen,
    pending: initialPending = false,
    left: initialLeft = false,
    confirm: initialConfirm = false,
  }: {
    look: PlaytestLook;
    game: { slug: string; maker: string; name: string; signedIn: boolean };
    /** They came by a try link they can't use yet. */
    tried?: boolean;
    /** They have read the card that says so. */ onseen?: () => void;
    soon: boolean;
    onplay?: () => void;
    visit?: (path: string) => void;
    pending?: boolean;
    left?: boolean;
    confirm?: boolean;
  } = $props();
  const words = getWords(),
    w = pickGamePageWords(words.locale).playtestNotes;
  let pending = $derived(initialPending),
    left = $derived(initialLeft),
    confirm = $derived(initialConfirm);
  const picked = $derived(look.action === "play");
  const address = $derived("/g/" + game.slug);
  const shown = $derived(
    pending ? "asking" : left ? "left" : picked ? "picked" : look.action === "ask" ? "can-ask" : look.action,
  );
  const told = $derived(tried && !picked && look.action !== "asked");
  let language = $state(false);
  let notes = $state<HTMLElement>();
  let signin = $state(false),
    failed = $state(false);
  const life = new AbortController();
  onMount(() => {
    const press = takePress();
    if (
      game.signedIn &&
      press?.kind === "playtest" &&
      press.address === address &&
      press.game === game.slug &&
      look.action === "ask"
    )
      void send(false);
    return () => life.abort();
  });
  function cancel() {
    confirm = false;
    failed = false;
  }
  function account(path: string) {
    rememberPress(game.slug, "playtest", address);
    visit?.(path + "?next=" + encodeURIComponent(address));
  }
  /** The card has done its work: they closed it, or did what it asks. */
  function seen() {
    failed = false;
    onseen?.();
    void giveLostFocus(() => notes?.querySelector("button") ?? notes);
  }
  async function send(remove: boolean) {
    if (pending) return;
    if (!game.signedIn) {
      signin = true;
      return;
    }
    pending = true;
    failed = false;
    const leaving = remove && picked;
    try {
      const response = await fetch("/api/playtest/" + game.slug + (leaving ? "?leave" : ""), {
        method: remove ? "DELETE" : "POST",
        signal: waitOrLeave(life.signal),
      });
      if (!response.ok) throw new Error();
      look = await response.json();
      left = leaving && look.action !== "play";
      confirm = false;
      if (tried) seen();
    } catch {
      failed = true;
    } finally {
      pending = false;
    }
  }
</script>

<div class="notes" data-playtest tabindex="-1" bind:this={notes} inert={confirm || signin || told} data-state={shown}>
  {#if picked || look.action === "asked" || look.action === "declined"}
    <div class="note" class:asked={look.action === "asked"}>
      {#if picked}
        <b>{w.picked}</b>{soon ? w.early(game.maker) : w.free}
        <PlayButton kind="startPlaytesting" onclick={onplay} />
      {:else if look.action === "asked"}
        <div><b>{w.asked}</b>{w.tell}</div>
        <Button
          variant="plain"
          onclick={() => {
            failed = false;
            confirm = true;
          }}
        >
          {w.stop}
        </Button>
      {:else}
        <b>{w.declined}</b>{w.other(game.maker)}
      {/if}
    </div>
  {/if}
  {#if look.action === "ask"}
    <Button wide variant="quiet" disabled={pending} state={pending ? "busy" : "rest"} onclick={() => send(false)}>
      <Icon name="pad" />{w.ask}
    </Button>
  {:else if picked}
    <Button
      variant="plain"
      onclick={() => {
        failed = false;
        confirm = true;
      }}
    >
      {w.leave}
    </Button>
  {/if}
  {#if failed && !confirm && !told}<p role="alert">{words.common.didntSave}</p>{/if}
</div>
{#if told}
  {#await import("./TryCard.svelte") then { default: TryCard }}
    <TryCard
      game={game.name}
      maker={game.maker}
      asks={look.action === "ask"}
      {pending}
      {failed}
      onask={() => send(false)}
      onclose={seen}
    />
  {/await}
{/if}
{#if signin}
  <SignInAskCard bind:open={signin} onsignin={() => account("/sign-in")} onmake={() => account("/sign-up")} />
{/if}
{#if confirm}
  <Card
    onlanguage={() => (language = true)}
    bind:open={confirm}
    onclose={cancel}
    look="solid"
    title={picked ? w.leaving : w.question}
  >
    {#if !picked || soon}<p>{picked ? w.later(game.name) : w.again(game.maker)}</p>{/if}
    {#if failed}<p role="alert">{words.common.didntSave}</p>{/if}
    {#snippet actions()}
      <Button wide busyWord={words.common.saving} state={pending ? "busy" : "rest"} onclick={() => send(true)}>
        {picked ? w.leave : w.stop}
      </Button>
      <Button wide variant="quiet" data-pad-first="" onclick={cancel}>{picked ? w.stay : w.keep}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker solid bind:open={language} />{/if}

<style>
  .notes,
  .note {
    display: grid;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  .note :global(.play) {
    min-width: 0;
    padding-inline: var(--space-3);
    font-size: var(--text-xl);
  }
  .notes :global(.button.quiet) {
    min-height: var(--target);
    background: var(--pg-bg);
    color: var(--pg-text);
  }
  .asked {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }
  .asked:not(:lang(en)) {
    grid-template-columns: minmax(0, 1fr);
    justify-items: start;
  }
  .asked b {
    display: block;
    margin-bottom: var(--space-1);
  }
  .asked :global(.button) {
    min-height: var(--target-small);
    padding-inline: var(--space-1);
    font-size: var(--text-md);
    color: var(--pg-accent);
  }
  .note {
    background: var(--pg-bg);
    border-radius: var(--radius-field);
    padding: var(--space-3);
    color: var(--pg-soft);
  }
  b {
    color: var(--pg-text);
    font-size: var(--text-lg);
  }
</style>
