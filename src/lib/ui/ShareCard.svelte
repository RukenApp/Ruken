<!-- Sharing a game, a talk or a page (components.md section 3): nobody picked → one picked → several → sending →
     sent, with Undo, or didn't send. All friends (with a search), More ways and the QR code open in its place and
     Back returns, as cards stack. Copy link turns into Copied. With no friends yet or signed out, only the link
     and other apps are offered. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import CopyButton from "./CopyButton.svelte";
  import Face from "./Face.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import QRBox from "./QRBox.svelte";
  import SearchField from "./SearchField.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  type Friend = { id: string; name: string; face?: string };
  type View = "share" | "friends" | "ways" | "qr";

  let {
    open = $bindable(false),
    name,
    link,
    friends = [],
    signedIn = true,
    picked = $bindable([]),
    view = $bindable("share"),
    now = "rest",
    onsend,
    onundo,
    onway,
    onsignin,
    onclose,
  }: {
    open?: boolean;
    /** What is shared, as the title says it: "Moss Runner", "this talk". */
    name: string;
    link: string;
    friends?: Friend[];
    signedIn?: boolean;
    picked?: string[];
    view?: View;
    now?: "rest" | "sending" | "sent" | "failed" | "undone";
    onsend?: (ids: string[]) => void;
    onundo?: () => void;
    onway?: (way: string) => void;
    onsignin?: () => void;
    onclose?: () => void;
  } = $props();
  const s = words.share;
  const marks: Record<keyof typeof s.ways, string> = {
    text: "T", email: "@", whatsapp: "W", discord: "D", facebook: "f", x: "X", reddit: "R",
  };
  let looking = $state("");
  const few = $derived(friends.slice(0, 5));
  const found = $derived(looking.trim() === "" ? friends : friends.filter((one) => one.name.toLowerCase().includes(looking.trim().toLowerCase())));
  const first = $derived(friends.find((one) => one.id === picked[0])?.name ?? "");
  const linkOnly = $derived(!signedIn || friends.length === 0);
  const shown = $derived(
    view !== "share"
      ? view
      : !signedIn
        ? "signed-out"
        : friends.length === 0
          ? "no-friends"
          : now !== "rest"
            ? now
            : picked.length === 0
              ? "nobody"
              : picked.length === 1
                ? "one"
                : "several",
  );
  const toggle = (id: string) => (picked = picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id]);
  const sendWord = $derived(picked.length === 0 ? s.pickFriend : picked.length === 1 ? s.sendTo(first) : s.sendToMany(picked.length));
  const sentWord = $derived(picked.length === 1 ? s.sentTo(first) : s.sentToMany(picked.length));
  const back = () => (view = view === "qr" ? "ways" : "share");
</script>

{#snippet sendButton()}
  {#if now === "sent"}
    <Button wide state="disabled"><Icon name="check" size="small" />{sentWord}</Button>
  {:else}
    <Button wide state={now === "sending" ? "busy" : now === "failed" ? "failed" : picked.length === 0 ? "disabled" : "rest"} onclick={() => onsend?.(picked)}>{sendWord}</Button>
  {/if}
{/snippet}

{#if view === "friends"}
  <Card bind:open look="card" title={s.allFriends} onback={back} {onclose}>
    <div class="share" data-state={shown}>
      <SearchField label={s.findFriend} placeholder={s.findFriend} bind:value={looking} search={found.length === 0 ? "nothing" : "idle"} />
      <ul class="list">
        {#each found as friend (friend.id)}
          <li>
            <button type="button" class="friend" class:on={picked.includes(friend.id)} aria-pressed={picked.includes(friend.id)} onclick={() => toggle(friend.id)}>
              <Face name={friend.name} src={friend.face} size="small" /><span class="who">{friend.name}</span>
              {#if picked.includes(friend.id)}<Icon name="check" size="small" />{/if}
            </button>
          </li>
        {/each}
      </ul>
    </div>
    {#snippet actions()}{@render sendButton()}{/snippet}
  </Card>
{:else if view === "ways"}
  <Card bind:open look="card" title={s.moreWays} onback={back} {onclose}>
    <div class="ways" data-state={shown}>
      {#each Object.entries(marks) as [key, mark] (key)}
        <button type="button" class="way" data-app={key} onclick={() => onway?.(key)}><span class="mark" aria-hidden="true">{mark}</span>{s.ways[key as keyof typeof marks]}</button>
      {/each}
      <button type="button" class="way" onclick={() => (view = "qr")}><span class="mark" aria-hidden="true"><Icon name="qr" /></span>{s.qr}</button>
    </div>
  </Card>
{:else if view === "qr"}
  <Card bind:open look="card" title={s.qr} onback={back} {onclose}>
    <div class="qr" data-state={shown}><QRBox {link} {name} /><p>{s.qrInstruction(name)}</p></div>
  </Card>
{:else}
  <Card bind:open look="card" title={s.title(name)} {onclose}>
    <div class="share" data-state={shown}>
      {#if !signedIn}
        <p>{s.linkOnly}</p>
      {:else if friends.length === 0}
        <p>{s.noFriends}</p>
        <p>{s.linkOnly}</p>
      {:else}
        <p>{s.pick}</p>
        <div class="faces">
          {#each few as friend (friend.id)}
            <button type="button" class="face" class:on={picked.includes(friend.id)} aria-pressed={picked.includes(friend.id)} disabled={now === "sending" || now === "sent"} onclick={() => toggle(friend.id)}>
              <span class="pic"><Face name={friend.name} src={friend.face} />{#if picked.includes(friend.id)}<span class="badge"><Icon name="check" size="small" /></span>{/if}</span>
              <span class="who">{friend.name}</span>
            </button>
          {/each}
          <button type="button" class="face" onclick={() => (view = "friends")}><span class="pic all"><Icon name="more" /></span><span class="who">{s.allFriends}</span></button>
        </div>
      {/if}
      {#if now === "failed"}<FieldError text={s.didntSend} />{/if}
      {#if now === "undone"}<p class="quiet" role="status">{s.notSent}</p>{/if}
    </div>
    {#snippet actions()}
      {#if !linkOnly}{@render sendButton()}{/if}
      <div class="two" class:out={!signedIn}>
        <CopyButton text={link} />
        <Button variant="quiet" onclick={() => (view = "ways")}><Icon name="more" size="small" />{s.moreWays}</Button>
      </div>
      {#if now === "sent"}<Button variant="link" onclick={onundo}>{words.common.undo}</Button>{/if}
      {#if !signedIn}<Button variant="quiet" wide onclick={onsignin}>{s.signInToSend}</Button>{/if}
    {/snippet}
  </Card>
{/if}

<style>
  .share { display: grid; gap: var(--space-3); }
  .faces { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .face { display: grid; justify-items: center; gap: var(--space-1); min-width: var(--target); padding: var(--space-1); border: 0; border-radius: var(--radius-chip); background: none; color: var(--chalk); font: var(--weight-strong) var(--text-sm) / 1.2 var(--font-text); cursor: pointer; }
  .pic { position: relative; display: grid; place-items: center; }
  .all { width: var(--target); height: var(--target); border-radius: var(--radius-field); background: var(--felt-raised); }
  .badge { position: absolute; right: calc(var(--space-1) * -1); bottom: calc(var(--space-1) * -1); display: grid; place-items: center; border-radius: var(--radius-round); background: var(--pay); color: var(--chalk); }
  .on .who { color: var(--pay-light); }
  .list { display: grid; gap: var(--space-1); margin: 0; padding: 0; list-style: none; }
  .friend { display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: var(--target); padding: 0 var(--space-3); border: 0; border-radius: var(--radius-chip); background: none; color: var(--chalk); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); text-align: left; cursor: pointer; }
  .friend.on { background: var(--felt-deep); color: var(--pay-light); }
  .who { flex: 1; }
  .ways { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-3) var(--space-2); }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .ways { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  }
  .way { display: grid; justify-items: center; gap: var(--space-2); min-height: var(--target); padding: 0; border: 0; border-radius: var(--radius-field); background: none; color: var(--chalk); font: var(--weight-strong) var(--text-sm) / 1.2 var(--font-text); cursor: pointer; }
  .mark { display: grid; place-items: center; width: var(--menu-item); height: var(--menu-item); border-radius: var(--radius-round); background: var(--chalk); color: var(--felt-deep); font-size: var(--text-lg); }
  .way[data-app="x"] .mark { box-shadow: inset 0 0 0 var(--line) var(--quiet-line); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .mark { width: var(--field-height-phone); height: var(--field-height-phone); }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .mark { width: var(--target-small); height: var(--target-small); }
  }
  .way[data-app] .mark { color: var(--chalk); background: var(--share-app); }
  @media (max-width: 37.5rem), (max-height: 31.25rem) { .way { font-size: var(--feed-tab-small); } }
  .qr { display: grid; place-items: center; text-align: center; gap: var(--space-2); }
  .qr p { margin: 0; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
  .quiet { color: var(--sage); }
  .two.out { grid-template-columns: 1fr; }
  .out :global(.copy) { justify-content: center; min-height: var(--target); font-size: var(--text-lg); }
  @media (orientation: landscape) and (max-height: 22rem) {
    .two.out { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .out :global(.copy[data-state="rest"]) { background: var(--pay); }
</style>
