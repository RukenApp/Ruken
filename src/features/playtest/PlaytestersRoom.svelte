<!-- Xbox Game Pass studio room, studio.html#testers, #invitepl and #stopq. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { startCommand } from "../../lib/machines/command.ts";
  import { send } from "../actions/actions.browser.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { InviteFriend, MakerAction, Person, Room } from "./ports.ts";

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

  async function save(action: MakerAction, toast = "") {
    if (saving) {
      checked = room.asking;
      return;
    }
    saving = action;
    failed = false;
    message = "";
    try {
      const method = "asking" in action ? "PATCH" : "action" in action && action.action === "stop" ? "DELETE" : "POST";
      const response = await fetch("/api/make/" + room.slug + "/playtesters", {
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
        room = result;
        stopping = undefined;
        message = toast;
      }
    } catch {
      checked = room.asking;
      failed = true;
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
  data-state={sending ? "sending" : saving ? "saving" : failed ? "failed" : empty ? "empty" : "ready"}
>
  <div inert={inviting || !!stopping || language}>
    <TopRow title={room.name} {onback} onlanguage={() => (language = true)} />
    <main>
      <header>
        <div>
          <h1>{w.title}</h1>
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
          <p>{w.hint}</p>
          {@render invite()}
        </div>
      {/if}
      {#each [room.waiting, room.playing] as people, index (index)}
        {#if people.length}
          <section class="panel">
            <h2>{index ? w.playing : w.asking}</h2>
            {#each people as person (person.id)}
              {@const name = person.name ?? w.someone}
              {@const date = day.format(new Date(person.at))}
              <div class="person">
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
          </section>
        {/if}
      {/each}
    </main>
  </div>
  {#if message}<Toast {message} ongone={() => (message = "")} />{/if}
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
