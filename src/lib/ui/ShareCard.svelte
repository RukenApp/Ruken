<!-- Instagram Reels. Sharing a game, a talk or a page (components.md section 3): nobody picked → one picked → several → sending →
     sent, with Undo, or didn't send. All friends (with a search), More ways and the QR code open in its place and
     Back returns, as cards stack. Copy link turns into Copied. With no friends yet or signed out, only the link
     and other apps are offered. -->
<script lang="ts">
  import { Toggle } from "bits-ui";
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
    linkAlone = false,
    signedIn = true,
    picked = $bindable([]),
    view = $bindable("share"),
    now = "rest",
    pick = words.share.pick,
    undoing = words.common.undo,
    notice,
    retryLoad,
    undoFailed = false,
    onpick,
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
    /** It isn't something to send to friends on Ruken, so the card says nothing of them. */
    linkAlone?: boolean;
    signedIn?: boolean;
    picked?: string[];
    view?: View;
    now?: "rest" | "loading" | "sending" | "sent" | "failed" | "undoing" | "undone";
    pick?: string;
    undoing?: string;
    notice?: string;
    retryLoad?: () => void;
    undoFailed?: boolean;
    onpick?: () => void;
    onsend?: (ids: string[]) => void;
    onundo?: () => void;
    onway?: (way: string) => void;
    onsignin?: () => void;
    onclose?: () => void;
  } = $props();
  const s = words.share;
  const marks: Record<keyof typeof s.ways, string> = {
    text: "T",
    email: "@",
    whatsapp: "W",
    discord: "D",
    facebook: "f",
    x: "X",
    reddit: "R",
  };
  let looking = $state("");
  const few = $derived.by(() => {
    // The phone has three places. Keep the latest picks from All friends in those places.
    const latest = picked.slice(-3);
    const priority = (id: string) => (latest.includes(id) ? 2 : picked.includes(id) ? 1 : 0);
    return friends.toSorted((a, b) => priority(b.id) - priority(a.id)).slice(0, 5);
  });
  const query = $derived(looking.trim().toLowerCase());
  const found = $derived(friends.filter(one => one.name.toLowerCase().includes(query) || one.id.includes(query)));
  const first = $derived(friends.find(one => one.id === picked[0])?.name ?? "");
  const linkOnly = $derived(!signedIn || friends.length === 0 || now === "loading");
  const locked = $derived(now === "sending" || now === "sent" || now === "undoing" || undoFailed);
  const shown = $derived.by(() => {
    if (view === "friends") return "all";
    if (view !== "share") return view;
    if (!signedIn) return "signed-out";
    if (now !== "rest") return now;
    if (friends.length === 0) return "no-friends";
    if (picked.length === 0) return "nobody";
    if (picked.length === 1) return "one";
    return picked.length === friends.length ? "all" : "several";
  });
  function toggle(id: string) {
    picked = picked.includes(id) ? picked.filter(one => one !== id) : [...picked, id];
    onpick?.();
  }
  const sendWord = $derived(
    picked.length === 0 ? s.pickFriend : picked.length === 1 ? s.sendTo(first) : s.sendToMany(picked.length),
  );
  const sentWord = $derived(picked.length === 1 ? s.sentTo(first) : s.sentToMany(picked.length));
  /** The phone's own list, with every app they have. Not every browser has it. */
  const own = $derived(view === "ways" && !!navigator.canShare?.({ title: name, url: link }));
  const back = () => (view = view === "qr" ? "ways" : "share");
</script>

{#snippet sendButton()}
  {#if now === "sent" || now === "undoing" || undoFailed}
    <div class="sent" role="status"><Icon name="check" size="small" />{sentWord}</div>
  {:else}
    <Button
      wide
      state={now === "sending" ? "busy" : now === "failed" ? "failed" : picked.length === 0 ? "disabled" : "rest"}
      onclick={() => {
        view = "share";
        onsend?.(picked);
      }}
    >
      {sendWord}
    </Button>
  {/if}
{/snippet}

{#snippet choice(friend: Friend, row: boolean)}
  {@const selected = picked.includes(friend.id)}
  <Toggle.Root
    pressed={selected}
    onPressedChange={() => toggle(friend.id)}
    disabled={locked || (!selected && picked.length >= 50)}
  >
    {#snippet child({ props })}
      <button {...props} class:face={!row} class:friend={row} class:on={selected} aria-label={friend.name}>
        {#if row}
          <Face name={friend.name} src={friend.face} size="small" /><span class="who">{friend.name}</span>
          {#if selected}<Icon name="check" size="small" />{/if}
        {:else}
          <span class="pic">
            <Face name={friend.name} src={friend.face} />{#if selected}<span class="badge">
                <Icon name="check" size="small" />
              </span>{/if}
          </span>
          <span class="who">{friend.name}</span>
        {/if}
      </button>
    {/snippet}
  </Toggle.Root>
{/snippet}

{#if view === "friends"}
  <Card lightFields bind:open look="card" title={s.allFriends} onback={back} {onclose}>
    <div class="share" data-state={shown}>
      <SearchField
        label={s.findFriend}
        placeholder={s.findFriend}
        bind:value={looking}
        search={found.length === 0 ? "nothing" : "idle"}
      />
      <ul class="list">
        {#each found as friend (friend.id)}
          <li>{@render choice(friend, true)}</li>
        {/each}
      </ul>
    </div>
    {#snippet actions()}{#if notice}<p role="status">{notice}</p>{/if}{@render sendButton()}{/snippet}
  </Card>
{:else if view === "ways"}
  <Card bind:open look="card" title={s.moreWays} onback={back} {onclose}>
    <div class="ways" data-state={shown}>
      {#each Object.entries(marks) as [key, mark] (key)}
        <button type="button" class="way" data-app={key} onclick={() => onway?.(key)}>
          <span class="mark" aria-hidden="true">{mark}</span>{s.ways[key as keyof typeof marks]}
        </button>
      {/each}
      <button type="button" class="way" onclick={() => (view = "qr")}>
        <span class="mark" aria-hidden="true"><Icon name="qr" /></span>{s.qr}
      </button>
      {#if own}
        <!-- Closing the list without a pick is no failure. -->
        <button
          type="button"
          class="way"
          onclick={() => void navigator.share({ title: name, url: link }).catch(() => {})}
        >
          <span class="mark" aria-hidden="true"><Icon name="more" /></span>{words.rail.more}
        </button>
      {/if}
    </div>
  </Card>
{:else if view === "qr"}
  <Card bind:open look="card" title={s.qr} onback={back} {onclose}>
    <div class="qr" data-state={shown}>
      <QRBox {link} {name} />
      <p>{s.qrInstruction(name)}</p>
    </div>
  </Card>
{:else}
  <Card bind:open look="card" beside={!linkOnly} title={s.title(name)} {onclose}>
    <div class="share" data-state={shown}>
      {#if now === "loading"}
        <p role="status">{words.common.loading}</p>
      {:else if retryLoad}
        <FieldError text={notice ?? words.common.didntSave} />
        <Button wide onclick={retryLoad}>{words.common.tryAgain}</Button>
      {:else if !signedIn}
        <p>{s.linkOnly}</p>
      {:else if friends.length === 0}
        {#if !linkAlone}<p>{s.noFriends}</p>{/if}
        <p>{s.linkOnly}</p>
      {:else}
        <p>{pick}</p>
        <div class="faces">
          {#each few as friend (friend.id)}
            {@render choice(friend, false)}
          {/each}
          <button type="button" class="face" disabled={locked} onclick={() => (view = "friends")}>
            <span class="pic all"><Icon name="more" /></span><span class="who">{s.allFriends}</span>
          </button>
        </div>
      {/if}
      {#if notice && !retryLoad}<p role="status">{notice}</p>{/if}
      {#if now === "failed" && !retryLoad}<FieldError text={undoFailed ? words.common.didntUndo : s.didntSend} />{/if}
      {#if now === "undone"}<p class="quiet" role="status">{s.notSent}</p>{/if}
    </div>
    {#snippet actions()}
      {#if !linkOnly}{@render sendButton()}{/if}
      <div class="two" class:out={!signedIn}>
        <CopyButton text={link} />
        <Button variant="quiet" onclick={() => (view = "ways")}><Icon name="more" size="small" />{s.moreWays}</Button>
      </div>
      {#if now === "sent" || now === "undoing" || undoFailed}
        <Button variant="link" state={now === "undoing" ? "busy" : "rest"} busyWord={undoing} onclick={onundo}>
          {undoFailed ? words.common.tryAgain : words.common.undo}
        </Button>
      {/if}
      {#if !signedIn}<Button variant="quiet" wide onclick={onsignin}>{s.signInToSend}</Button>{/if}
    {/snippet}
  </Card>
{/if}

<style>
  .share {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  .faces {
    display: flex;
    gap: var(--space-2);
  }
  .face {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    min-width: var(--target);
    padding: var(--space-1);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-sm) / 1.2 var(--font-text);
    cursor: pointer;
  }
  .pic {
    position: relative;
    display: grid;
    place-items: center;
  }
  .all {
    width: var(--target);
    height: var(--target);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .badge {
    position: absolute;
    right: calc(var(--space-1) * -1);
    bottom: calc(var(--space-1) * -1);
    display: grid;
    place-items: center;
    border-radius: var(--radius-round);
    background: var(--pay);
    color: var(--chalk);
  }
  .on .who {
    color: var(--pay-light);
  }
  .list {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .friend {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    text-align: left;
    cursor: pointer;
  }
  .friend.on {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
  .who {
    flex: 1;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .faces .face:not(:last-child) {
    min-width: 0;
    flex: 1;
    max-width: var(--target-big);
    grid-template-columns: minmax(0, 1fr);
  }
  .faces .face:last-child {
    flex: none;
  }
  .faces .face:last-child .who {
    overflow: visible;
  }
  .face.on .pic {
    box-shadow: 0 0 0 var(--ring-width) var(--pay-light);
    border-radius: var(--radius-box);
  }
  [data-state="sent"] .on .pic {
    box-shadow: 0 0 0 var(--ring-width) var(--done);
  }
  [data-state="sent"] .badge {
    background: var(--done);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .faces .face:last-child {
      font-size: var(--feed-tab-small);
    }
    .faces .face:nth-child(n + 4):not(:last-child) {
      display: none;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    :global(.card.beside:has(.share .faces)) {
      width: min(var(--page-width), 100% - var(--space-5));
      --card-beside-actions: calc(6 * var(--target));
    }
    .share {
      gap: var(--space-2);
    }
    .share p {
      font-size: var(--text-sm);
      line-height: var(--line-tight);
    }
    .faces {
      gap: var(--space-1);
    }
    .face {
      font-size: var(--feed-tab-small);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) and (max-width: 50rem) {
    :global(.card.beside:has(.share .faces)) {
      --card-beside-actions: 44%;
    }
    .faces .face:nth-child(n + 4):not(:last-child) {
      display: none;
    }
    .two {
      grid-template-columns: 1fr;
    }
  }
  .two :global(button) {
    justify-content: center;
    padding-inline: var(--space-1);
  }
  .two:not(:lang(en), .out) :global(button) {
    gap: var(--space-1);
    font-size: var(--text-sm);
  }
  .ways {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3) var(--space-2);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .ways {
      grid-template-columns: repeat(8, minmax(0, 1fr));
    }
  }
  .way {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    min-height: var(--target);
    padding: 0;
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-sm) / 1.2 var(--font-text);
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--menu-item);
    height: var(--menu-item);
    border-radius: var(--radius-round);
    background: var(--chalk);
    color: var(--felt-deep);
    font-size: var(--text-lg);
  }
  .way[data-app="x"] .mark {
    box-shadow: inset 0 0 0 var(--line) var(--quiet-line);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .mark {
      width: var(--field-height-phone);
      height: var(--field-height-phone);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .mark {
      width: var(--target-small);
      height: var(--target-small);
    }
  }
  .way[data-app] .mark {
    color: var(--chalk);
    background: var(--share-app);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    .way {
      font-size: var(--feed-tab-small);
    }
  }
  .qr {
    display: grid;
    place-items: center;
    text-align: center;
    gap: var(--space-2);
  }
  .qr p {
    margin: 0;
  }
  .two {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .sent {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--target);
    border-radius: var(--radius-button);
    background: var(--done);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
    overflow-wrap: anywhere;
  }
  .quiet {
    color: var(--sage);
  }
  .two.out {
    grid-template-columns: 1fr;
  }
  .out :global(.copy) {
    justify-content: center;
    min-height: var(--target);
    font-size: var(--text-lg);
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 22rem) {
    .two.out {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .out :global(.copy[data-state="rest"]) {
    background: var(--pay);
  }
</style>
