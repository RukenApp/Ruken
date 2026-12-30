<!-- Held: what our checks stopped, for a person to decide (staff.html #holdp). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import CareCards from "./CareCards.svelte";
  import FlaggedPosts from "./FlaggedPosts.svelte";
  import HeldClip from "./HeldClip.svelte";
  import HeldCard from "./HeldCard.svelte";
  import HiddenPosts from "./HiddenPosts.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import type { HeldQueue, HeldRow, HeldShow, OnPostAsk, PostAsk } from "./rooms/held.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { harmOfPost } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "loading" | "ready" | "empty" | "failed" | "more" | "more-failed";
  type Go = "show" | "keep-out" | "lock";
  type Result = "done" | "gone" | "own" | "no_file" | "limited" | "failed";
  /** `bar`: asked for from the row of buttons over the list, and not from a card. */
  type Ask = { go: Go; rows: HeldRow[]; bar: boolean };
  let {
    view,
    onback,
    sample,
  }: {
    view: HeldQueue;
    onback?: () => void;
    sample?: {
      clip?: "back";
      phase?: Phase;
      ask?: Go;
      picked?: number;
      clear?: boolean;
      results?: Result[];
      said?: string;
      post?: PostAsk;
    };
  } = $props();
  const {
    held: w,
    queue,
    shell,
    secondYes,
    failed: unsure,
    down,
    reason: whyDown,
    reasons,
  } = pickStaffWords(getWords().locale);
  const shows = [
    { value: "everything", label: w.filters.everything },
    { value: "pictures", label: w.filters.pictures },
    { value: "links", label: w.filters.links },
    { value: "posts", label: w.filters.posts },
  ] satisfies { value: HeldShow; label: string }[];
  const notes = { done: "", gone: w.gone, own: w.own, no_file: w.noFile, limited: shell.limited, failed: unsure };

  const harmOf = ({ kind }: HeldRow) => (kind !== "link" ? w.harm.card : view.owner ? w.harm.linkOwner : w.harm.link);
  const start = untrack(() => ({ view, sample }));
  /** The posts that wait, over the pictures and links. */
  let top = $state.raw<Pick<HeldQueue, "care" | "posts" | "flagged" | "clips">>(start.view);
  let pickingClip = $state(start.sample?.clip ? start.view.clips?.[0]?.id : undefined);
  const flags = $derived(top.flagged.posts.length + top.flagged.labels.length + top.flagged.floods.length),
    onTop = $derived((top.clips?.length ?? 0) + top.care.cards.length + top.posts.length + flags > 0);
  /** A post that is taken down or locked asks first, on a card over the whole page, and is answered here. */
  let postAsk = $state.raw<{ about: PostAsk; answer: (reason: string | null) => void } | undefined>(
    start.sample?.post && { about: start.sample.post, answer: () => {} },
  );
  let why = $state(start.sample?.post && "why" in start.sample.post ? start.sample.post.why : "");
  const onask: OnPostAsk = (about, answer) => {
    if ("why" in about) why = about.why;
    postAsk = { about, answer };
  };
  function answerPost(reason: string | null) {
    const answer = postAsk?.answer;
    postAsk = undefined;
    answer?.(reason);
  }
  let { rows, next, now } = $state(start.view),
    show = $state<string>(start.view.show);
  let phase = $state<Phase>(start.sample?.phase ?? (start.view.rows.length ? "ready" : "empty"));
  let picked = $state(start.view.rows.slice(0, start.sample?.picked ?? 0).map(({ id }) => id));
  let ask = $state.raw<Ask | undefined>(
    start.sample?.ask && {
      go: start.sample.ask,
      rows: start.view.rows.slice(0, start.sample.picked || 1),
      bar: !!start.sample.picked,
    },
  );
  let results = $state<Record<string, Result>>(
    Object.fromEntries((start.sample?.results ?? []).map((result, i) => [start.view.rows[i]!.id, result])),
  );
  /** The pictures that were opened here. Nobody can say that one they never saw is fine. */
  let seen = $state<string[]>([]);
  let sending = $state<string[]>([]),
    going = $state.raw<Omit<Ask, "rows"> | undefined>();
  let toast = $state.raw<{ message: string; kind: "plain" | "note" | "failed"; retry?: () => void } | undefined>(
    start.sample?.said ? { message: start.sample.said, kind: "plain" } : undefined,
  );
  let list: HTMLElement | undefined = $state(),
    barHeight = $state(0);
  let opener: HTMLElement | null = null,
    request = 0;

  const barState = (go?: Go) => (!going ? "rest" : going.bar && going.go === go ? "busy" : "disabled");
  const cards = $derived(picked.flatMap(id => rows.find(row => row.id === id) ?? []));

  /** Moves the control with the focus clear of the row of buttons. WebKit doesn't always do it by itself. */
  function clearOfBar() {
    const focused = document.activeElement;
    if (focused !== list && list?.contains(focused)) focused?.scrollIntoView({ block: "nearest" });
  }
  // The row comes up over the list, so a button that had the focus there moves too.
  $effect(() => {
    if (barHeight) clearOfBar();
  });

  /** Puts the focus on the card now at this place, or the last one, so keys and the pad go on from where they were. */
  async function focusCard(at: number) {
    await tick();
    const all = [...(list?.querySelectorAll<HTMLElement>("[data-held]") ?? [])];
    giveFocus((all[at] ?? all.at(-1))?.querySelector<HTMLElement>("button, a") ?? list);
  }

  async function load(more = false) {
    const mine = ++request,
      before = more ? rows.length : 0;
    phase = more ? "more" : "loading";
    if (!more) picked = [];
    try {
      const asked = new URLSearchParams({ show, ...(more && next && { after: next }) });
      const response = await timedFetch("/api/staff/held?" + asked);
      if (!response.ok) throw new Error();
      const page: HeldQueue = await response.json();
      if (mine !== request) return;
      // One decided since this was read, or while it was on its way, isn't waiting any more.
      const waits = page.rows.filter(({ id }) => results[id] !== "done" && !(more && rows.some(row => row.id === id)));
      rows = more ? [...rows, ...waits] : waits;
      if (!more) top = page;
      ({ next, now } = page);
      if (!rows.length && next) return await load(true);
      phase = rows.length ? "ready" : "empty";
      if (more) await focusCard(before);
    } catch {
      if (mine === request) phase = more ? "more-failed" : "failed";
    }
  }

  /** WebKit gives a clicked button no focus, so the one pressed is remembered and not the one focused. */
  const press = (event: MouseEvent) => {
    opener = event.currentTarget as HTMLElement;
  };
  function open(event: MouseEvent, go: Go, about: HeldRow[], bar = false) {
    press(event);
    ask = { go, rows: about, bar };
  }
  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(opener);
  }

  async function post(row: HeldRow, go: Go, reason: string): Promise<Result> {
    try {
      const { status } = await send(
        "/api/staff/held/" + row.id,
        { method: "POST", body: go === "keep-out" ? { do: go, reason } : { do: go } },
        timedFetch,
      );
      if (status === 404 && row.own) return "own";
      return ({ 204: "done", 409: "gone", 422: "no_file", 429: "limited" } as const)[status] ?? "failed";
    } catch {
      return "failed";
    }
  }

  /** Says at the foot what became of a press. One about several that has some to send again offers that. */
  function tell(go: Go, many: boolean, how: (...of: Result[]) => HeldRow[], reason: string) {
    const all = go === "show" ? w.allShown : w.allKept,
      done = how("done").length,
      unsure = how("failed").length,
      not = how("limited", "no_file", "own").length,
      again = how("failed", "limited");
    const one = { show: w.shown, "keep-out": w.kept, lock: view.owner ? w.lockedOwner : w.locked }[go];
    const message = many
      ? [done && all(done), unsure && w.unsure(unsure), not && queue.someFailed(not)].filter(Boolean).join(" ")
      : done
        ? one
        : "";
    if (!message) return;
    toast =
      many && again.length
        ? {
            message,
            kind: "failed",
            retry: () => {
              opener = null;
              decide(go, again, reason);
            },
          }
        : { message, kind: not ? "note" : "plain" };
  }
  /** Sends one press for each, a few at a time. Each has its own line in the record, and one that fails stops no other. */
  async function decide(go: Go, about: HeldRow[], reason = "", bar = false) {
    if (sending.length) return;
    const place = rows.findIndex(({ id }) => id === about[0]!.id),
      asked = request;
    ask = toast = undefined;
    sending = about.map(({ id }) => id);
    going = { go, bar };
    const said: Result[] = [];
    for (let i = 0; i < about.length; i += 4)
      said.push(...(await Promise.all(about.slice(i, i + 4).map(row => post(row, go, reason)))));
    about.forEach(({ id }, i) => {
      results[id] = said[i]!;
    });
    const how = (...of: Result[]) => about.filter((_, i) => of.includes(said[i]!));
    rows = rows.filter(({ id }) => results[id] !== "done");
    picked = picked.filter(id => !sending.includes(id));
    sending = [];
    going = undefined;
    tell(go, about.length > 1, how, reason);
    // A list still on its way, or one that didn't load, sets its own state. One asked for meanwhile keeps the focus where
    // that press left it.
    if (phase === "loading" || phase === "more" || phase === "failed") return;
    const stayed = asked === request;
    if (!rows.length && next) await load();
    else if (!rows.length) phase = "empty";
    if (!stayed) return;
    await tick();
    // Someone who went on to something else meanwhile stays there. The list itself is nowhere: WebKit puts the focus
    // there when a button in it is clicked.
    const at = document.activeElement,
      card = at?.closest<HTMLElement>("[data-held]")?.dataset.held;
    if (at && at !== document.body && at !== list && !about.some(({ id }) => id === card)) return;
    // Back to the button pressed, when it is still there to press again.
    if (opener?.isConnected) giveFocus(opener);
    else await focusCard(place);
  }
</script>

<StaffPage
  title={w.title}
  room="held"
  back="/staff/desk"
  phase={phase === "empty" && onTop ? "ready" : phase}
  {onback}
  blocked={!!ask || !!postAsk}
>
  <Chips
    label={w.title}
    chips={shows}
    bind:value={
      () => [show],
      ([value]) => {
        if (value) show = value;
      }
    }
    onpick={() => load()}
  />
  <div
    class="list"
    tabindex="-1"
    bind:this={list}
    onfocusin={clearOfBar}
    style:--bar-height={cards.length ? `${barHeight / 16}rem` : undefined}
  >
    {#if phase !== "loading" && phase !== "failed"}
      {#if top.care.cards.length}<CareCards care={top.care} {now} owner={view.owner} locks={view.locks} {onask} />{/if}
      {#if top.posts.length}<HiddenPosts posts={top.posts} {now} owner={view.owner} locks={view.locks} {onask} />{/if}
      {#each top.clips ?? [] as clip (clip.id)}<HeldClip {clip} bind:pickingClip />{/each}
      {#if flags}<FlaggedPosts flagged={top.flagged} {now} owner={view.owner} locks={view.locks} {onask} />{/if}
    {/if}
    {#if phase === "loading"}<Skeleton />
    {:else if phase === "failed"}<FailedState onretry={() => load()} />
    {:else if phase === "empty" && onTop}<!-- The posts above are what waits. -->
    {:else if phase === "empty"}<EmptyState
        icon="check"
        title={queue.done}
        line={show === "everything" || show === "posts" ? w.none : undefined}
      />
    {:else}
      <p class="line">{w.line}</p>
      <div class="cards">
        {#each rows as row, i (row.id)}
          <HeldCard
            {row}
            {now}
            picked={picked.includes(row.id)}
            seen={seen.includes(row.id)}
            clear={start.sample?.clear && !i}
            gone={results[row.id] === "gone"}
            harm={harmOf(row)}
            note={notes[results[row.id] ?? "done"]}
            press={sending.includes(row.id) ? "busy" : sending.length ? "disabled" : "rest"}
            going={going?.bar ? undefined : going?.go}
            onseen={() => {
              if (!seen.includes(row.id)) seen.push(row.id);
            }}
            onpick={() => (picked = picked.includes(row.id) ? picked.filter(id => id !== row.id) : [...picked, row.id])}
            onshow={event => {
              if (row.own) return open(event, "show", [row]);
              press(event);
              decide("show", [row]);
            }}
            onkeep={event => open(event, "keep-out", [row])}
            onlock={event => open(event, "lock", [row])}
          />
        {/each}
      </div>
      {#if next}<LoadMore
          now={phase === "more" ? "loadingMore" : phase === "more-failed" ? "moreFailed" : "ready"}
          onmore={() => load(true)}
          onretry={() => load(true)}
        />{/if}
    {/if}
  </div>
  {#if cards.length}
    <div class="bar" bind:offsetHeight={barHeight}>
      <b role="status">{queue.picked(cards.length)}</b>
      <Button variant="plain" state={barState()} onclick={() => (picked = [])}>{shell.clear}</Button>
      <Button
        variant="quiet"
        state={cards.some(({ id, picture }) => picture && !seen.includes(id)) ? "disabled" : barState("show")}
        busyWord={shell.saving}
        onclick={event => open(event, "show", cards, true)}
      >
        {w.showAll}
      </Button>
      <Button
        state={barState("keep-out")}
        busyWord={shell.saving}
        onclick={event => open(event, "keep-out", cards, true)}
      >
        {w.keepAll}
      </Button>
    </div>
  {/if}
</StaffPage>
{#if ask}
  {@const { go, rows: about, bar } = ask}
  {@const alone = about.some(({ own }) => own) ? [secondYes.solo] : []}
  {@const many = about.length > 1}
  {@const links = about.every(({ kind }) => kind === "link")}
  <ReasonCard
    title={go === "show" ? shell.sure : go === "lock" ? w.locking : w.keeping}
    onclose={close}
    onpick={reason => decide(go, about, reason, bar)}
    lines={[
      many ? queue.picked(about.length) : w[about[0]!.kind](about[0]!.name),
      ...(go === "show" ? [] : go === "lock" ? [w.lockLine, view.owner ? w.lockNextOwner : w.lockNext] : [w.keepLine]),
      ...alone,
    ]}
    warning={go !== "keep-out" ? undefined : links ? harmOf(about[0]!) : many ? w.harm.many : w.harm.one}
    go={go === "lock" ? w.lockYes : go === "show" ? (many ? w.showAll : w.show) : many ? w.keepAll : w.keep}
    reasons={go !== "keep-out"
      ? undefined
      : Object.entries(w.reasons)
          .map(([value, title]) => ({ value, title }))
          .filter(({ value }) => value !== "unsafe" || links)}
  />
{/if}
{#if postAsk}
  {#if "lock" in postAsk.about}
    <ReasonCard
      title={w.locking}
      lines={[
        postAsk.about.lock,
        postAsk.about.picture ? w.lockLine : w.lockPost,
        view.owner ? w.lockNextOwner : w.lockNext,
      ]}
      go={w.lockYes}
      onpick={answerPost}
      onclose={() => answerPost(null)}
    />
  {:else if "message" in postAsk.about}
    <ReasonCard
      title={w.care.sending}
      lead={w.care.private}
      lines={postAsk.about.message}
      go={w.care.send}
      onpick={answerPost}
      onclose={() => answerPost(null)}
    />
  {:else}
    {@const { beside } = postAsk.about}
    <ReasonCard
      title={whyDown}
      lines={[w.flags.tell]}
      warning={beside === "picture" ? w.harm.one : view.locks ? w.harm.post : harmOfPost(w.harm, view, beside)}
      go={down}
      reasons={Object.entries(beside === "link" || beside === "picture" ? w.reasons : reasons)
        .map(([value, title]) => ({ value, title }))
        .filter(({ value }) => value !== "unsafe" || beside !== "picture")}
      bind:reason={why}
      onpick={answerPost}
      onclose={() => answerPost(null)}
    />
  {/if}
{/if}
{#key toast}{#if toast}<Toast
      message={toast.message}
      kind={toast.kind}
      place={cards.length ? "top" : "bottom"}
      onretry={toast.retry}
      stays={!!start.sample?.said}
    />{/if}{/key}

<style>
  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    outline: none;
  }
  .line {
    margin: 0;
  }
  /* A control that takes the focus stays clear of the top row and of the row of buttons under it. */
  .list :global(:is(button, a)) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(var(--bar-height, 0rem) + var(--space-2));
  }
  /* Room to scroll the last buttons out from under a message at the foot, while it shows. */
  :global(body:has(.toast:not(.top))) .list {
    padding-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  .cards {
    display: grid;
    gap: var(--space-4);
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
  }
  .bar {
    position: sticky;
    bottom: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) 0;
    background: var(--felt);
  }
  .bar b {
    flex: 1 1 auto;
    font-weight: var(--weight-strong);
  }
  @media (max-width: 37.5rem) {
    .bar {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .bar :global(button) {
      padding-inline: var(--space-2);
      font-size: var(--text-md);
      line-height: var(--line-tight);
    }
    .bar :global(.plain) {
      justify-self: end;
    }
  }
</style>
