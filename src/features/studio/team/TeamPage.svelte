<!-- Linktree team settings, studio.html#team, with .invitep, .rolep, .ownerq, .removeq and .leavep as cards -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import Face from "../../../lib/ui/Face.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import Switch from "../../../lib/ui/Switch.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import { pickUsingWords } from "../../../lib/words/using/index.ts";
  import { press, wrongOf, type Said } from "./press.ts";
  import { ROLES, type TeamPerson, type TeamView } from "../../studios/studios.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import "./team.css";

  type Open = "invite" | "role" | "owner" | "remove" | "leave" | "who" | "close";
  let {
    visit = (path: string) => location.assign(path),
    reload,
    team,
    edits = false,
    uses = false,
    sample,
  }: {
    visit?: (path: string) => void;
    /** Reads the team again after a change. */ reload: () => Promise<void>;
    team: TeamView;
    /** Someone can be let edit here. */ edits?: boolean;
    /** They can use Ruken as the studio. */ uses?: boolean;
    /** For the catalogue: the card that is open, whose, and what was wrong. */ sample?: {
      open?: Open;
      who?: string;
      problem?: string;
    };
  } = $props();
  const { locale } = getWords(),
    u = pickUsingWords(locale);
  const w = pickStudiosWords(locale),
    { team: t, invite: i, change: c, leave: l } = w;

  let open = $state<Open | undefined>(untrack(() => sample?.open)),
    problem = $state(untrack(() => sample?.problem ?? "")),
    busy = $state(false),
    told = $state("");
  let who = $state<TeamPerson | undefined>(untrack(() => team.people.find(({ handle }) => handle === sample?.who)));
  let address = $state(""),
    role = $state<string>(untrack(() => (sample?.open === "role" && who?.role) || "numbers")),
    next = $state<string>(untrack(() => team.people.find(person => !person.you && person.mayOwn)?.handle ?? "*keep"));
  let heading = $state<HTMLElement>(),
    saving = $state("");
  const owner = $derived(team.role === "owner"),
    me = $derived(team.people.find(({ you }) => you));
  const said = $derived(wrongOf(problem, w)),
    heirs = $derived(team.people.filter(person => !person.you && person.mayOwn));
  const heir = $derived(heirs.find(({ handle }) => handle === next)),
    name = $derived(who?.name ?? "");
  const given = $derived(
    ROLES.filter(value => value !== "edit" || edits || team.people.some(person => person.role === "edit")),
  );
  const roles = $derived(
    given.toReversed().map(value => {
      const off = value !== "numbers" && open === "role" && !who?.mayOwn;
      return {
        value,
        title: w.role[value],
        line: !off ? can(value) : value === "owner" ? c.notOwner : c.notEditor,
        off,
      };
    }),
  );
  const ends = $derived([
    ...heirs.map(({ handle, name }) => ({ value: handle, title: name, line: l.heir })),
    { value: "*keep", title: l.keep, line: l.keepLine },
    { value: "*off", title: l.off, line: l.offLine },
  ]);

  function show(card: Open, person?: TeamPerson) {
    problem = "";
    who = person;
    if (card === "invite") [address, role] = ["", "numbers"];
    if (card === "role") role = person!.role;
    if (card === "who") next = heirs[0]?.handle ?? "*keep";
    open = card;
  }
  /** One card that makes room for the next closes too, and must not take the next with it. */
  function shut(card: Open, on: boolean) {
    if (!on && open === card) open = undefined;
  }
  /** Sends one press. What came of it is told once the team is read again. */
  async function send(body: object, done: (said: Said) => string) {
    if (busy) return;
    busy = true;
    problem = "";
    const answer = await press(`/${team.id}`, body);
    if (answer.done) {
      await reload();
      open = undefined;
      told = done(answer);
    } else problem = answer.problem ?? "failed";
    busy = false;
    await giveLostFocus(() => heading);
  }
  /** Leaving ends this page, so it stays busy until the next one is there. */
  async function go(body: object) {
    if (busy) return;
    busy = true;
    problem = "";
    const answer = await press(`/${team.id}`, body);
    if (answer.done) return visit("/make");
    // The other Owner left in the meantime, so now this is the only one.
    if (answer.problem === "last") {
      await reload();
      show("who");
    } else problem = answer.problem ?? "failed";
    busy = false;
  }
  function invite(event: SubmitEvent) {
    event.preventDefault();
    void send({ do: "invite", who: address, role }, ({ name }) => i.sent(name ?? address));
  }
  function saveRole() {
    if (role === who!.role) open = undefined;
    else if (role === "owner") show("owner", who);
    else
      void send({ do: "role", who: who!.handle, role }, () => (role === "edit" ? c.saved.edit : c.saved.numbers)(name));
  }
  async function shown(on: boolean) {
    saving = "saving";
    const answer = await press(`/${team.id}`, { do: on ? "show" : "hide" });
    if (answer.done) await reload();
    saving = answer.done ? "" : "failed";
    await tick();
  }
  const can = (level: (typeof ROLES)[number]) => (uses ? u.level[level](team.name) : w.roleLine[level]);
  const seen = (on: boolean) => (on ? t.shown : t.hidden);
</script>

{#snippet face(person: { name: string; photo: string | null })}<Face
    name={person.name}
    src={person.photo ?? undefined}
  />{/snippet}

<RoomTop href="/make" label={t.back} />
<section class="studio studios rk-solid" id="team" data-state="ready">
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{t.title(team.name)}</h1>
    <p class="hint">
      {t.count(team.people.length)} · <a href={resolve("/[handle=at]", { handle: "@" + team.handle })}>{t.page}</a>
    </p>
  </div>
  {#if owner}<Button wide onclick={() => show("invite")}>{t.invite}</Button>{/if}
  <div class="stack" data-people>
    {#each given as level (level)}
      <section class="panel group" data-level={level} aria-labelledby="level-{level}">
        <h2 id="level-{level}">{w.role[level]}</h2>
        <p class="hint">{can(level)}</p>
        <ul>
          {#each team.people.filter(({ role }) => role === level) as person (person.handle)}
            <li>
              {#if person.you}
                <Row title={t.you(person.name)} line={seen(person.shown)}>
                  {#snippet picture()}{@render face(person)}{/snippet}
                </Row>
                {#if person.young}<p class="hint young">{t.young}</p>
                {:else}<Switch
                    checked={person.shown}
                    title={t.show}
                    state={saving === "saving" ? "saving" : saving === "failed" ? "failed" : "rest"}
                    onchange={shown}
                  />{/if}
              {:else if owner}
                <Row title={person.name} line={seen(person.shown)} onclick={() => show("role", person)}>
                  {#snippet picture()}{@render face(person)}{/snippet}
                </Row>
              {:else}
                <Row title={person.name} line={seen(person.shown)}>
                  {#snippet picture()}{@render face(person)}{/snippet}
                </Row>
              {/if}
            </li>
          {/each}
          {#each team.asked.filter(({ role }) => role === level) as person (person.handle)}
            <li class="asked">
              <Row title={person.name} line={t.waiting(w.role[person.role])}>
                {#snippet picture()}{@render face(person)}{/snippet}
              </Row>
              <Button
                variant="quiet"
                state={busy ? "disabled" : "rest"}
                aria-label={t.takeBackOf(person.name)}
                onclick={() => send({ do: "take-back", who: person.handle }, () => i.back(person.name))}
              >
                {t.takeBack}
              </Button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
  {#if problem && !open}<FieldError text={said} />{/if}
  {#if uses && team.role !== "numbers"}<Row
      icon="clock"
      title={u.did.title}
      line={u.did.way}
      href={resolve("/make/studio/did") + "?as=" + team.id}
    />{/if}
  <p class="hint">{t.money}</p>
  {#if me}<Button variant="remove" onclick={() => show(team.last ? "who" : "leave")}>{t.leave(team.name)}</Button>{/if}
</section>

<Card
  bind:open={() => open === "invite", on => shut("invite", on)}
  title={i.title(team.name)}
  {busy}
  holdsWords={!!address.trim()}
>
  <form id="invite" class="card" onsubmit={invite}>
    <TextField
      label={i.address}
      bind:value={address}
      hint={i.example}
      error={problem ? said : undefined}
      autocomplete="off"
      oninput={() => {
        problem = "";
      }}
    />
    <ChoiceList choices={roles} bind:value={role} label={i.role} />
  </form>
  {#snippet actions()}<Button
      wide
      type="submit"
      form="invite"
      state={busy ? "busy" : address.trim() ? "rest" : "disabled"}
      busyWord={i.busy}
    >
      {i.go}
    </Button>{/snippet}
</Card>

<Card bind:open={() => open === "role", on => shut("role", on)} title={c.title(name)} {busy}>
  <ChoiceList choices={roles} bind:value={role} label={c.title(name)} />
  {#snippet actions()}
    {#if problem}<FieldError text={said} />{/if}
    <Button wide state={busy ? "busy" : "rest"} busyWord={c.busy} onclick={saveRole}>{c.save}</Button>
    <Button wide variant="remove" state={busy ? "disabled" : "rest"} onclick={() => show("remove", who)}>
      {c.remove(name)}
    </Button>
  {/snippet}
</Card>

<ConfirmCard
  bind:open={() => open === "owner", on => shut("owner", on)}
  question={c.owner(name)}
  line={c.ownerLine(name)}
  yes={c.ownerYes}
  keep={c.keep}
  error={said || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={c.busy}
  onyes={() => send({ do: "role", who: who!.handle, role: "owner" }, () => c.saved.owner(name))}
/>
<ConfirmCard
  bind:open={() => open === "remove", on => shut("remove", on)}
  question={c.removeAsk(name)}
  line={c.removeLine(name)}
  yes={c.removeYes}
  keep={c.keep}
  danger
  error={said || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={c.busy}
  onyes={() => send({ do: "remove", who: who!.handle }, () => c.removed(name))}
/>
<ConfirmCard
  bind:open={() => open === "leave", on => shut("leave", on)}
  question={l.ask(team.name)}
  line={l.line}
  yes={l.yes}
  keep={l.stay}
  danger
  error={said || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={l.busy}
  onyes={() => go({ do: "leave" })}
/>

<Card bind:open={() => open === "who", on => shut("who", on)} title={l.who(team.name)} {busy}>
  <div class="card">
    <p>{l.whoLine}</p>
    <ChoiceList choices={ends} bind:value={next} label={l.who(team.name)} />
  </div>
  {#snippet actions()}
    {#if problem}<FieldError text={said} />{/if}
    <Button
      wide
      state={busy ? "busy" : "rest"}
      busyWord={l.busy}
      onclick={() => (heir ? go({ do: "hand-over", who: heir.handle }) : show("close"))}
    >
      {heir ? l.go(heir.name) : l.next}
    </Button>
    <Button
      wide
      variant="quiet"
      state={busy ? "disabled" : "rest"}
      onclick={() => {
        open = undefined;
      }}
    >
      {l.stay}
    </Button>
  {/snippet}
</Card>
<ConfirmCard
  bind:open={() => open === "close", on => shut("close", on)}
  question={l.sure(team.name)}
  line={next === "*off" ? l.sureOff : l.sureKeep}
  yes={l.sureYes}
  keep={l.stay}
  danger
  error={said || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={l.busy}
  onyes={() => go({ do: "close", games: next === "*off" ? "off" : "keep" })}
/>

{#if told}<Toast
    message={told}
    ongone={() => {
      told = "";
    }}
  />{/if}

<style>
  /* The people stand in their level's card, each on the page's own colour. */
  li:not(:has(:global(.rk-row))) {
    padding: var(--space-1) var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt);
  }
  li + li {
    margin-top: var(--space-2);
  }
  ul:empty {
    display: none;
  }
  .asked {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .asked :global(.row) {
    flex: 1 1 14rem;
    width: auto;
  }
  .card {
    display: grid;
    gap: var(--space-4);
  }
  p {
    margin: 0;
  }
  .young {
    padding-bottom: var(--space-3);
  }
  section > :global(.button.remove) {
    justify-self: start;
  }
  section:not(:lang(en)) > :global(.button.remove) {
    overflow-wrap: anywhere;
  }
</style>
