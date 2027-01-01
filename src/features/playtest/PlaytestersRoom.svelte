<!-- Xbox Game Pass studio room, studio.html#testers, #invitepl and #stopq. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { startCommand } from "../../lib/machines/command.ts";
  import { send } from "../actions/actions.browser.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { MOST_SHOWN, type InviteFriend, type MakerAction, type Person, type Room } from "./ports.ts";

  let {
    initial,
    origin = "https://ruken.io",
    onback,
    friends = [],
    onchanged,
    inviteFailed = false,
    inviteToken = "",
    stop,
  }: {
    friends?: InviteFriend[];
    onchanged?: () => void;
    inviteFailed?: boolean;
    initial: Room;
    origin?: string;
    onback?: () => void;
    inviteToken?: string;
    stop?: Person;
  } = $props();
  const words = getWords(),
    w = pickMakerWords(words.locale).playtest;
  const day = new Intl.DateTimeFormat(words.locale, { timeZone: "America/Chicago", month: "long", day: "numeric" });
  let room = $derived(initial);
  // The room is keyed by its load data. Reloading after a decision would dismiss its toast.
  const friendIds = $derived(
    new Map([...initial.waiting, ...initial.playing].map(person => [person.handle, person.id])),
  );
  function invited(friend: InviteFriend) {
    const id = friendIds.get(friend.handle);
    return added.includes(friend.handle) || (id ? room.playing.some(person => person.id === id) : friend.invited);
  }
  let checked = $derived(room.asking);
  let token = $derived(inviteToken);
  let stopping = $derived(stop);
  let inviting = $derived(!!inviteToken);
  let language = $state(false),
    made = $state(false),
    message = $state("");
  /** Whose no or stop the toast can take back. */
  let undo = $state<string>();
  /** Whose no or stop couldn't be taken back. Nothing else on the page can, so this stays until it is done or something else is. */
  let undoFailed = $state<string>();
  /** How many of each list are shown, or nothing for as many as a room starts with. */
  let show = $state(0);
  let more = $state<"ready" | "loadingMore" | "moreFailed">("ready");
  let heading = $state<HTMLElement>(),
    box = $state<HTMLElement>();
  const button = (within: string) => box?.querySelector<HTMLElement>(within + " button");
  const LISTS = ["waiting", "playing"] as const;
  type List = (typeof LISTS)[number];
  let saving = $state<MakerAction>(),
    failed = $state(untrack(() => inviteFailed));
  let sending = $state(""),
    added = $state<string[]>([]);
  const empty = $derived(!room.playing.length && !room.waiting.length);
  const life = new AbortController();
  let pending: { handle: string; command: ReturnType<typeof startCommand> } | undefined;
  onDestroy(() => {
    life.abort();
    pending?.command.leave();
  });

  function inviteFriend(handle: string) {
    if (sending || saving) return;
    sending = handle;
    failed = false;
    if (pending?.handle === handle && pending.command.machine.state === "failed") {
      pending.command.retry();
      return;
    }
    pending?.command.leave();
    const command = startCommand(
      async id =>
        (await send("/api/make/" + room.slug + "/playtesters/invite", { method: "POST", id, body: { to: handle } })).ok,
    );
    pending = { handle, command };
    command.machine.subscribe(state => {
      if (state !== "done" && state !== "failed") return;
      sending = "";
      failed = state === "failed";
      if (!failed) {
        added.push(handle);
        if (!inviting) onchanged?.();
      }
    });
    command.tap();
  }

  function closeInvite() {
    inviting = failed = false;
    if (added.length) onchanged?.();
  }

  const address = () => "/api/make/" + room.slug + "/playtesters" + (show ? "?show=" + show : "");

  /** Fifty more of whoever there are more of. */
  async function showMore(list: List) {
    if (more === "loadingMore" || saving) return;
    more = "loadingMore";
    const before = show,
      saves = saved,
      had = new Set(room[list].map(person => person.id));
    show = Math.max(room.waiting.length, room.playing.length) + 50;
    try {
      const response = await fetch(address(), { signal: waitOrLeave(life.signal) });
      if (!response.ok) throw new Error();
      const read: Room = await response.json();
      // What was answered meanwhile came back with the longer lists, and later than these.
      if (saves === saved) room = read;
      more = "ready";
      const first = room[list].find(person => !had.has(person.id));
      if (first) void giveLostFocus(() => rowOf(first.id));
    } catch {
      // An answer given meanwhile brought them after all.
      if (saves !== saved) return void (more = "ready");
      show = before;
      more = "moreFailed";
      void giveLostFocus(() => button(`[data-list="${list}"] .more`));
    }
  }

  const rowOf = (id: string) => button(`[data-person="${CSS.escape(id)}"]`);
  let saved = 0;

  /** Where the maker goes on after an answer: whoever took that person's place in the list, or the person an Undo put back. */
  function nextTo(action: MakerAction, before: Room) {
    if (!("action" in action)) return;
    if (action.action === "undo") return action.id;
    const list = action.action === "stop" ? "playing" : "waiting",
      at = before[list].findIndex(person => person.id === action.id);
    return (room[list][at] ?? room[list].at(-1))?.id;
  }

  async function save(action: MakerAction, toast = "") {
    if (saving) {
      checked = room.asking;
      return;
    }
    saving = action;
    failed = false;
    message = "";
    undo = undoFailed = undefined;
    try {
      const method = "asking" in action ? "PATCH" : "action" in action && action.action === "stop" ? "DELETE" : "POST";
      const response = await fetch(address(), {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(action),
        signal: waitOrLeave(life.signal),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if ("link" in action) {
        token = result.token;
        made = action.link === "new";
        inviting = true;
      } else {
        const before = room;
        saved++;
        room = result;
        stopping = undefined;
        message = toast;
        if ("action" in action && (action.action === "no" || action.action === "stop")) undo = action.id;
        const next = nextTo(action, before);
        void giveLostFocus(() => (next && rowOf(next)) || heading);
      }
    } catch {
      checked = room.asking;
      if ("action" in action && action.action === "undo") {
        undoFailed = action.id;
        void giveLostFocus(() => button(".toast"));
      } else failed = true;
    } finally {
      saving = undefined;
    }
  }
</script>

{#snippet invite()}
  <Button state={saving && "link" in saving && !inviting ? "busy" : "rest"} onclick={() => save({ link: "get" })}>
    <Icon name="plus" />{w.invite}
  </Button>
{/snippet}
<div
  class="room rk-solid"
  data-playtesters
  bind:this={box}
  data-state={sending ? "sending" : saving ? "saving" : failed ? "failed" : empty ? "empty" : "ready"}
>
  <div inert={inviting || !!stopping || language}>
    <TopRow title={room.name} {onback} onlanguage={() => (language = true)} />
    <main>
      <header>
        <div>
          <h1 tabindex="-1" bind:this={heading}>{w.title}</h1>
          <p>{w.line}</p>
        </div>
        {#if !empty}{@render invite()}{/if}
      </header>
      <div class="panel">
        <Switch
          bind:checked
          title={w.switch}
          state={saving && "asking" in saving ? "saving" : "rest"}
          line={room.asking ? w.on(room.name) : w.off}
          onchange={asking => save({ asking })}
        />
      </div>
      {#if failed && !inviting && !stopping}<p role="alert">{words.common.didntSave}</p>{/if}
      {#if empty}
        <div class="empty">
          <Icon name="pad" />
          <h2>{w.empty}</h2>
          <p>{hides("friends") ? w.hintLink : w.hint}</p>
          {@render invite()}
        </div>
      {/if}
      {#each LISTS as list, index (list)}
        {@const people = room[list]}
        {#if people.length}
          <section class="panel" data-list={list}>
            <h2>{index ? w.playing : w.asking}</h2>
            {#each people as person (person.id)}
              {@const name = person.name ?? w.someone}
              {@const date = day.format(new Date(person.at))}
              <div class="person" data-person={person.id}>
                <Face {name} src={person.photo ?? undefined} />
                <div class="who">
                  <b>{index ? name : w.wants(name)}</b>
                  <p>{index ? w.since(date) : date}</p>
                </div>
                <div class="buttons">
                  {#if index}
                    <Button
                      variant="quiet"
                      onclick={() => {
                        failed = false;
                        stopping = person;
                      }}
                    >
                      {w.stop}
                    </Button>
                  {:else}
                    <Button variant="quiet" onclick={() => save({ id: person.id, action: "yes" }, w.let(name))}>
                      {w.yes(name)}
                    </Button>
                    <Button variant="quiet" onclick={() => save({ id: person.id, action: "no" }, w.declined(name))}>
                      {w.no}
                    </Button>
                  {/if}
                </div>
              </div>
            {/each}
            {#if !index}<p>{w.noHint}</p>{/if}
            {#if room.more[list] && people.length < MOST_SHOWN}
              <LoadMore now={more} onmore={() => showMore(list)} onretry={() => showMore(list)} />
            {/if}
          </section>
        {/if}
      {/each}
    </main>
  </div>
  {#if message}
    {@const id = undo}
    <Toast
      {message}
      kind={id ? "undo" : "plain"}
      onundo={() => id && save({ id, action: "undo" })}
      ongone={() => (message = "")}
    />
  {/if}
  {#if undoFailed}
    {@const id = undoFailed}
    <Toast stays kind="failed" message={words.common.didntSave} onretry={() => save({ id, action: "undo" })} />
  {/if}
  {#if language}<LanguagePicker bind:open={language} />{/if}
  {#if inviting}
    {@const address = "ruken.io/p/" + token}
    <Card bind:open={inviting} look="solid" onlanguage={() => (language = true)} title={w.invite} onclose={closeInvite}>
      <div class="link">
        <code>{address}</code>
        {#key token}<CopyButton label={w.copy} text={origin + "/p/" + token} />{/key}
      </div>
      {#if made}<p role="status">{w.made}</p>
      {:else}
        <Button variant="link" state={saving ? "busy" : "rest"} onclick={() => save({ link: "new" })}>
          {w.rotate}
        </Button>
      {/if}
      {#if failed}<p role="alert">{words.common.didntSave}</p>{/if}
      {#if friends.length}
        <h2>{w.friends}</h2>
        {#each friends as friend (friend.handle)}
          <div class="person">
            <Face name={friend.name} src={friend.photoKey ? "/media/" + friend.photoKey : undefined} />
            <div class="who">
              <b>{friend.name}</b>
              <p>@{friend.handle}</p>
            </div>
            {#if invited(friend)}
              <span role="status">{w.invited}</span>
            {:else}
              <Button
                variant="quiet"
                state={sending === friend.handle ? "busy" : sending || saving ? "disabled" : "rest"}
                onclick={() => inviteFriend(friend.handle)}
              >
                {w.inviteFriend}
              </Button>
            {/if}
          </div>
        {/each}
      {/if}
      {#snippet actions()}<Button wide onclick={closeInvite}>{words.common.done}</Button>{/snippet}
    </Card>
  {/if}
  {#if stopping}
    {@const name = stopping.name ?? w.someone}
    {@const id = stopping.id}
    <Card
      open
      look="solid"
      onlanguage={() => (language = true)}
      title={w.question(name)}
      onclose={() => {
        stopping = undefined;
        failed = false;
      }}
    >
      <p>{w.explain(name)}</p>
      {#if failed}<p role="alert">{words.common.didntSave}</p>{/if}
      {#snippet actions()}
        <Button
          wide
          busyWord={words.common.saving}
          state={saving ? "busy" : "rest"}
          onclick={() => save({ id, action: "stop" }, w.stopped(name))}
        >
          {w.stop}
        </Button>
        <Button
          wide
          variant="quiet"
          data-pad-first=""
          onclick={() => {
            stopping = undefined;
            failed = false;
          }}
        >
          {w.keep(name)}
        </Button>
      {/snippet}
    </Card>
  {/if}
</div>

<style>
  .room {
    min-height: 100dvh;
    background: var(--pg-bg);
    color: var(--chalk);
    overflow-wrap: anywhere;
  }
  main {
    max-width: var(--reading-width);
    margin: auto;
    padding: var(--space-4) var(--edge) var(--space-7);
    display: grid;
    gap: var(--space-5);
  }
  header,
  .person,
  .buttons,
  .link {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
  }
  header {
    justify-content: space-between;
  }
  h1,
  h2,
  p {
    margin: 0;
  }
  h1,
  h2 {
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
  h1 {
    font-size: var(--title-lg);
  }
  p {
    color: var(--sage);
    margin-top: var(--space-1);
  }
  section,
  .empty {
    display: grid;
    gap: var(--space-2);
  }
  .empty {
    justify-items: center;
    text-align: center;
    padding-block: var(--space-5);
  }
  .empty p {
    margin-bottom: var(--space-3);
  }
  .panel,
  .link {
    background: var(--felt-raised);
    border-radius: var(--radius-tile);
    padding: var(--space-3) var(--space-4);
  }
  .buttons :global(.button.quiet),
  .link :global(.copy) {
    background: var(--felt);
  }
  code,
  .who {
    flex: 1 1 var(--price-width);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .person {
    border-top: var(--line) solid var(--felt);
    padding-top: var(--space-3);
  }
  .buttons {
    gap: var(--space-2);
  }
  .buttons :global(.button) {
    white-space: normal;
    max-width: 100%;
  }
  @media (max-width: 37.5rem) {
    main {
      padding-inline: var(--space-3);
      gap: var(--space-4);
    }
    header :global(.button),
    .buttons {
      width: 100%;
    }
    .buttons :global(.button:first-child) {
      flex: 1;
    }
    h1 {
      font-size: var(--title-md);
    }
    .link {
      flex-direction: column;
      align-items: stretch;
    }
    code {
      flex: auto;
    }
  }
</style>
