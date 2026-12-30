<!-- Xbox Game Pass tile, staff.html #holdp. One person who may want to hurt themselves: what they put up, what a call to 911 needs, and our message. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { careLines, helpIn, pickInboxWords } from "../../lib/words/inbox/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import BlurredPicture from "./BlurredPicture.svelte";
  import HarmLine from "./HarmLine.svelte";
  import { lockPicture, lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import PressError from "./PressError.svelte";
  import type { CareAction, CareCard, CareDetails, OnPostAsk, PostAsk } from "./rooms/held.browser.ts";
  import { postAddress, waited } from "./views.ts";

  /** `sent`, `left` and `done` end the card. The others are about the post alone, and the message can still go. */
  type After = "took" | "locked" | "waits" | "stale";
  type Phase = "rest" | "saving" | "failed" | "limited" | "sent" | "left" | "done" | After;
  let {
    card,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    card: CareCard;
    now: number;
    /** The Owner looks, who reports it themselves. */ owner: boolean;
    /** Staff can lock words. */ locks: boolean;
    sample?: { phase?: Phase; details?: CareDetails };
    onask: OnPostAsk;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    inbox = pickInboxWords(locale),
    { held, shell } = staff,
    w = held.care;
  /** 911 can't send help everywhere we have people. */
  const callFor = $derived(helpIn(inbox, card.country) === inbox.care.help.US ? w : w.abroad);
  let phase = $state<Phase>(untrack(() => sample?.phase ?? "rest")),
    going = $state<CareAction | "take-down" | "lock">("care-write");
  let details = $state.raw<CareDetails | undefined>(untrack(() => sample?.details));
  const isAfter = (to?: Phase): to is After => to === "took" || to === "locked" || to === "waits" || to === "stale";
  /** What became of the post here. */
  let after = $state<After | undefined>(
    untrack(() => {
      const to = sample?.phase;
      return isAfter(to) ? to : undefined;
    }),
  );
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>(),
    facts = $state<HTMLElement>(),
    opener: HTMLElement | undefined,
    pending: { body: string; key: string } | undefined;
  const { post, kind } = $derived(card),
    over = $derived(phase === "sent" || phase === "left" || phase === "done" ? w[phase] : "");
  const what = $derived(
    kind === "photo" || kind === "banner"
      ? held[kind](card.name)
      : [staff.queue.kinds[kind], post?.game].filter(Boolean).join(" · "),
  );
  const postKind = $derived(
    kind === "review" || kind === "answer" || kind === "talk" || kind === "reply" ? kind : undefined,
  );
  /** Where the Owner finds it. Only a post has an address of its own. */
  const at = $derived(postKind ? postAddress({ kind: postKind, id: card.thingId }) : card.account);
  /** It has a lock: a picture that is up always, and words once staff can lock them. An address has none. */
  const words = $derived(kind !== "handle" && !!post?.words),
    lockable = $derived(post?.picture ? post.up : words && locks),
    warned = $derived(words && !locks ? stop : undefined);
  const stateOf = (action: typeof going) => (phase !== "saving" ? "rest" : going === action ? "busy" : "disabled");

  const press = (path: string, body: object, id?: string) =>
    send(path, { method: "POST", id, body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
  /** Runs one press, and moves the focus to what it came to. */
  async function run(action: typeof going, go: () => Promise<Phase>) {
    if (phase === "saving") return;
    going = action;
    phase = "saving";
    try {
      phase = await go();
    } catch {
      phase = "failed";
    }
    if (isAfter(phase)) after = phase;
    await tick();
    giveFocus(phase === "failed" || phase === "limited" ? opener : phase === "rest" ? facts : said);
  }
  const wrong = (status: number): Phase => (status === 429 ? "limited" : "failed");

  const answer = (action: "care-write" | "care-leave") =>
    run(action, async () => {
      const { status } = await press("/api/staff/held/" + card.id, { do: action });
      return status === 204
        ? action === "care-write"
          ? "sent"
          : "left"
        : status === 404 || status === 409
          ? "done"
          : wrong(status);
    });
  const show = () =>
    run("care-details", async () => {
      const response = await press("/api/staff/held/" + card.id, { do: "care-details" });
      if (!response.ok) return response.status === 404 ? "done" : wrong(response.status);
      details = (await response.json()) as CareDetails;
      return "rest";
    });
  /** The same press sent again after a lost answer carries the same key, so it is one press. */
  const take = (reason: string) =>
    run("take-down", async () => {
      const order = { action: "take-down", reason, version: post!.version },
        body = JSON.stringify(order);
      if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
      const { ok, status } = await press("/api/staff/posts/" + kind + "/" + card.thingId, order, pending.key);
      return ok ? "took" : status === 404 || status === 409 ? "stale" : wrong(status);
    });
  const lock = () =>
    run("lock", async () => {
      if (kind === "handle") return "rest";
      const result =
        kind === "photo" || kind === "banner"
          ? await lockPicture(card.thingId)
          : await lockPost({ kind, id: card.thingId, version: post!.version }, "held");
      return result === "gone" ? "stale" : result;
    });
  function ask({ currentTarget }: MouseEvent, about: PostAsk, go: (reason: string) => void) {
    opener = currentTarget as HTMLElement;
    onask(about, async reason => {
      if (reason !== null) return go(reason);
      // The page behind the card is shut away until then.
      await tick();
      giveFocus(opener);
    });
  }
</script>

<!-- A browser can keep a left page to show again on Back, so it is left with nobody's number on it. -->
<svelte:window
  onpagehide={() => {
    details = undefined;
  }}
/>

<article data-care={card.id} data-state={phase}>
  <Tile title={w.who(card.name)}>
    <b>{what}</b>
    {#if over}<p role="status" tabindex="-1" bind:this={said}>{over}</p>
    {:else}
      {#if after}<p role="status" tabindex="-1" bind:this={said}>
          {after === "waits" ? (owner ? held.lockWaitsOwner : held.lockWaits) : w[after]}
        </p>
      {:else if !post}<p>{w.gone}</p>
      {:else}
        {#if post.picture}<BlurredPicture src={post.picture} title={what} />{:else}<p class="words">
            {post.words}
          </p>{/if}
        {#if post.to}<small>{held.flags.to(post.to)}</small>{/if}
        {#if post.changed}<small>{w.changed}</small>{/if}
        {#if !post.up}<small>{w.hidden}</small>{:else if post.address}<div>
            <Row icon="next" title={w.open} href={post.address} />
          </div>{/if}
      {/if}
      <small><time datetime={card.since}>{w.saw(waited(card.since, now, locale))}</time></small>
      {#if card.wroteAt}<small>{w.wrote(waited(card.wroteAt, now, locale))}</small>{/if}
      {#if card.account}<div><Row icon="you" title={staff.openAccount} href={card.account} /></div>{/if}
      {#if card.own}<p>{staff.own[card.own]}</p>
      {:else}
        <div class="danger">
          <b>{callFor.danger}</b>
          {#if details}
            <dl tabindex="-1" bind:this={facts}>
              <div>
                <dt>{w.phone}</dt>
                <dd>{details.phone ?? w.noPhone}</dd>
              </div>
              {#if details.email}<div>
                  <dt>{w.email}</dt>
                  <dd>{details.email}</dd>
                </div>{/if}
              <div>
                <dt>{w.place}</dt>
                <dd>{details.place ?? w.noPlace}</dd>
              </div>
            </dl>
            <p>{callFor.after}</p>
          {:else}<Button
              wide
              variant="quiet"
              state={stateOf("care-details")}
              busyWord={w.showing}
              onclick={event => {
                opener = event.currentTarget as HTMLElement;
                show();
              }}
            >
              {callFor.show}
            </Button>{/if}
        </div>
        {#if phase === "failed" || phase === "limited"}<PressError
            text={phase === "limited" ? shell.limited : staff.failed}
          />{/if}
        <Button
          wide
          state={stateOf("care-write")}
          busyWord={shell.saving}
          onclick={event => ask(event, { message: careLines(inbox, card.country) }, () => answer("care-write"))}
        >
          {w.send}
        </Button>
        <Button
          wide
          variant="quiet"
          state={stateOf("care-leave")}
          busyWord={shell.saving}
          onclick={event => {
            opener = event.currentTarget as HTMLElement;
            answer("care-leave");
          }}
        >
          {post?.up && !after ? staff.leave : w.close}
        </Button>
        {#if post && !after}
          {#if warned}<HarmLine id={warned} {owner} beside={postKind && post.up ? "post" : "other"} address={at} />{/if}
          {#if postKind && post.up}<Button
              wide
              aria-describedby={warned}
              variant="quiet"
              state={stateOf("take-down")}
              busyWord={shell.saving}
              onclick={event => ask(event, { why: "" }, take)}
            >
              {staff.down}
            </Button>{/if}
          {#if lockable}<LockButton
              state={stateOf("lock")}
              onclick={event => ask(event, { lock: what, picture: !!post.picture }, lock)}
            />{/if}
        {/if}
      {/if}
    {/if}
  </Tile>
</article>

<style>
  article {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  [role="status"] {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(var(--bar-height, 0rem) + var(--space-2));
  }
  :is([role="status"], dl):focus {
    outline: none;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  .words {
    font-size: var(--text-xl);
  }
  b {
    font-weight: var(--weight-strong);
  }
  .danger {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-field);
    box-shadow: inset 0 0 0 var(--line) var(--coral);
  }
  dl {
    display: grid;
    gap: var(--space-3);
    margin: 0;
  }
  dt {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  dd {
    margin: 0;
    font-size: var(--text-lg);
    font-weight: var(--weight-strong);
  }
</style>
