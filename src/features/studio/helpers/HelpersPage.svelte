<!-- Linktree settings, studio.html#agent, with .makep, .newkey and .removeq2 -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import CopyButton from "../../../lib/ui/CopyButton.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import PasswordField from "../../../lib/ui/PasswordField.svelte";
  import Switch from "../../../lib/ui/Switch.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHelperWords } from "../../../lib/words/helpers/index.ts";
  import type { TeamRole } from "../../accounts/accounts.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import { timedFetch } from "../../../lib/machines/budget.ts";

  interface Key {
    id: string;
    name: string;
    role: TeamRole;
    createdAt: Date;
    lastUsedAt: Date | null;
    stopped: boolean;
  }
  type Problem = keyof typeof wrong;
  let {
    reload,
    name,
    own,
    as,
    role,
    keys,
    github,
    now,
    sample = {},
  }: {
    /** Reads the page again after a change. */ reload: () => Promise<void>;
    name: string;
    /** It is about someone's own games. */ own: boolean;
    /** The studio, or `me`. */ as: string;
    /** What they are there, and so the most a key of theirs may be. */ role: TeamRole;
    keys: Key[];
    github: {
      on: boolean;
      by: string | null;
      /** Their yes to the agreement for makers, without which nothing is sent. */ agreed?: boolean;
    };
    now: number;
    /** For the catalogue. */ sample?: { open?: "make" | "remove"; made?: string; problem?: Problem };
  } = $props();
  const words = getWords(),
    by = words.gettingIn,
    w = pickHelperWords(words.locale),
    wrong = { ...w.wrong, wrongpw: by.wrongpw, locked: by.locked },
    p = w.page,
    g = w.github;
  let making = $state(untrack(() => sample.open === "make")),
    removing = $state(untrack(() => sample.open === "remove")),
    one = $state.raw<Key | undefined>(untrack(() => (sample.open === "remove" ? keys[0] : undefined)));
  let called = $state(""),
    password = $state(""),
    can = $state<string>(untrack(() => (role === "numbers" ? "numbers" : "edit"))),
    busy = $state(false),
    problem = $state(untrack(() => sample.problem ?? "") as Problem | "");
  /** The key itself. It is only ever here, until the page is left. */
  let made = $state.raw<{ key: string } | undefined>(untrack(() => (sample.made ? { key: sample.made } : undefined)));
  let told = $state(untrack(() => (sample.made ? p.made : ""))),
    on = $state(untrack(() => github.on)),
    saving = $state<"rest" | "saving" | "failed">("rest"),
    heading = $state<HTMLElement>();
  const choices = $derived(
    (["edit", "numbers", "owner"] as const)
      .filter(value => role === "owner" || value === "numbers" || value === role)
      .map(value => ({
        value,
        title: w.role[value],
        line: own && value === "edit" ? w.editOwn : own && value === "owner" ? w.ownerOwn : w.roleLine[value],
      })),
  );
  const lineOf = ({ role, stopped, createdAt, lastUsedAt }: Key) =>
    `${w.role[role]} · ${stopped ? p.stopped : lastUsedAt ? p.used(w.ago(now - +lastUsedAt)) : p.unused(w.ago(now - +createdAt))}`;

  async function send(body: object): Promise<{ key?: string } | null> {
    problem = "";
    try {
      const response = await timedFetch("/api/keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ as, ...body }),
      });
      const said = response.ok
        ? await response.json()
        : { problem: response.status === 401 || response.status === 403 ? "signedOut" : "failed" };
      if (!said.problem) return said;
      problem = Object.hasOwn(wrong, said.problem) ? said.problem : "failed";
    } catch {
      problem = "failed";
    }
    return null;
  }
  async function make(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const said = await send({ do: "make", name: called, role: can, password });
    if (said?.key) {
      await reload();
      made = { key: said.key };
      [making, called, password, told] = [false, "", "", p.made];
    }
    busy = false;
    await giveLostFocus(() => heading);
  }
  async function remove({ id }: Key) {
    if (busy) return;
    busy = true;
    if (await send({ do: "remove", id })) {
      await reload();
      // It could be the one that was just made.
      made = undefined;
      [removing, told] = [false, w.remove.done];
    }
    busy = false;
    await giveLostFocus(() => heading);
  }
  async function turn(to: boolean) {
    saving = "saving";
    if (await send({ do: "github", on: to })) {
      await reload();
      saving = "rest";
    } else {
      on = !to;
      problem = "";
      saving = "failed";
    }
  }
  function show(key?: Key) {
    problem = told = "";
    one = key;
    if (key) removing = true;
    else making = true;
  }
</script>

<RoomTop href="/make/studio" label={name} />
<section class="studio rk-solid" id="agent" data-state={busy ? "saving" : made ? "made" : "ready"}>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{p.title}</h1>
    <p class="hint">{p.line}</p>
  </div>
  <div class="panel group">
    <h2>{p.set.title}</h2>
    <p>{p.set.one}</p>
    <div class="cmd"><code>{p.set.signIn}</code><CopyButton text={p.set.signIn} label={p.set.copy} /></div>
    <p>{p.set.two}</p>
    <div class="cmd"><code>{p.set.mcp}</code><CopyButton text={p.set.mcp} label={p.set.copy} /></div>
    <p>{p.set.three}</p>
  </div>
  <div class="panel group">
    <h2>{p.keys}</h2>
    <p class="hint">{p.keysLine(own ? p.own : name)}</p>
    {#if made}<div class="cmd made" data-made>
        <code>{made.key}</code><CopyButton text={made.key} label={p.copy} main />
      </div>{/if}
    {#if keys.length}
      <ul>
        {#each keys as key (key.id)}
          <li>
            <span class="mark"><Icon name="code" size="small" /></span><span class="group">
              <b>{key.name}</b><span class="hint">{lineOf(key)}</span>
            </span>
            <Button variant="quiet" aria-label={p.removeOf(key.name)} onclick={() => show(key)}>{p.remove}</Button>
          </li>
        {/each}
      </ul>
    {:else}<p>{p.none}</p>{/if}
    <div><Button variant="quiet" onclick={() => show()}><Icon name="plus" size="small" />{p.make}</Button></div>
    <p class="hint">{p.script}</p>
    <p class="hint">{p.computers} <a href={resolve("/settings/[section]", { section: "devices" })}>{p.see}</a></p>
  </div>
  <div class="panel" data-github>
    {#if role === "owner"}<Switch
        bind:checked={on}
        title={g.title}
        line={(!on ? g.off : github.agreed === false ? g.agree : g.on) + (on && github.by ? " " + g.by(github.by) : "")}
        state={saving}
        onchange={turn}
      />
    {:else}<b>{g.title}</b>
      <p class="hint">{github.on ? g.on : g.off} {g.only}</p>{/if}
  </div>
</section>

<Card bind:open={making} title={w.make.title} {busy} holdsWords={!!called.trim()}>
  <form id="make-key" class="group" onsubmit={make}>
    <TextField
      label={w.make.name}
      bind:value={called}
      hint={w.make.example}
      most={60}
      autocomplete="off"
      error={problem === "name" || problem === "long" ? w.wrong[problem] : undefined}
      oninput={() => {
        problem = "";
      }}
    />
    <ChoiceList {choices} bind:value={can} label={w.make.can} />
    <PasswordField label={by.yourPassword} bind:value={password} />
    {#if problem && problem !== "name" && problem !== "long"}<FieldError text={wrong[problem]} />{/if}
  </form>
  {#snippet actions()}<Button
      wide
      type="submit"
      form="make-key"
      state={busy ? "busy" : called.trim() ? "rest" : "disabled"}
      busyWord={w.make.busy}
    >
      {w.make.go}
    </Button>{/snippet}
</Card>
<ConfirmCard
  bind:open={removing}
  question={one ? w.remove.ask(one.name) : ""}
  line={w.remove.line}
  yes={w.remove.yes}
  keep={w.remove.keep}
  busyWord={w.remove.busy}
  state={busy ? "busy" : "rest"}
  error={problem ? wrong[problem] : undefined}
  onyes={() => one && remove(one)}
/>
{#if told}{#key told}<Toast message={told} stays={!!sample.made} ongone={() => (told = "")} />{/key}{/if}

<style>
  .cmd {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-box);
    background: var(--felt);
  }
  code {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding-block: var(--space-3);
    overflow-wrap: anywhere;
  }
  li + li {
    border-top: var(--thin-line) solid var(--wash);
  }
  .panel :global(.button.quiet) {
    background: var(--felt);
  }
  li :global(.button.quiet) {
    color: var(--wrong);
  }
  li :global(.button) {
    grid-column: 2;
    justify-self: start;
  }
  @media (min-width: 37.5625rem) {
    li {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }
    li :global(.button) {
      grid-column: 3;
    }
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    background: var(--felt);
    color: var(--pay-light);
  }
</style>
