<!-- Xbox Game Pass's standalone decision card, as HeldPage draws it for a person: a studio Ruken paused, as its team sees it -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import { loadLookAgain, type AppealState } from "../../actions/actions.browser.ts";
  import type { HeldTeam } from "../../studios/studios.browser.ts";
  import { press, wrongOf } from "./press.ts";
  import "../studio.css";
  import "./team.css";

  let {
    visit = (path: string) => location.assign(path),
    team,
    look = null,
  }: {
    visit?: (path: string) => void;
    team: HeldTeam;
    /** Where an Owner's ask for another look stands. Null when there is nothing to ask. */ look?: AppealState | null;
  } = $props();
  const { locale } = getWords(),
    w = pickStudiosWords(locale),
    { paused: p, leave: l } = w;
  let leaving = $state(false),
    busy = $state(false),
    problem = $state("");
  const day = $derived(
    team.until &&
      new Intl.DateTimeFormat(locale, { timeZone: "America/Chicago", dateStyle: "long" }).format(team.until),
  );

  async function leave() {
    if (busy) return;
    busy = true;
    problem = "";
    const said = await press(`/${team.id}`, { do: "leave" });
    if (said.done) return visit("/make");
    problem = wrongOf(said.problem, w);
    busy = false;
  }
</script>

<section class="studio studios rk-solid" data-held-studio data-state={team.reason ? "owner" : "member"}>
  <a href={resolve("/studio/switch")}><Icon name="back" />{w.switch.title}</a>
  <div class="group">
    <h1>{day ? p.title(team.name) : p.closed(team.name)}</h1>
    <p>{day ? p.until(day) : p.forGood}</p>
  </div>
  {#if team.reason}
    <dl class="panel">
      <dt class="hint">{p.why}</dt>
      <dd>{p.reasons[team.reason]}</dd>
    </dl>
  {:else}<p>{p.askOwner}</p>{/if}
  {#if day}<p>{p.stays}</p>{/if}
  {#if team.reason && look}{#await loadLookAgain() then LookAgain}<LookAgain
        kind="hold"
        id={team.id}
        known={look}
        asked={p.asked}
        kept={p.kept}
      />{/await}{/if}
  <Button wide onclick={() => visit("/help")}>{p.help}</Button>
  {#if !team.last}<Button
      variant="remove"
      onclick={() => {
        leaving = true;
      }}
    >
      {w.team.leave(team.name)}
    </Button>{/if}
</section>

<ConfirmCard
  bind:open={leaving}
  question={l.ask(team.name)}
  line={p.leaveLine}
  yes={l.yes}
  keep={l.stay}
  danger
  error={problem || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={l.busy}
  onyes={leave}
/>

<style>
  p,
  dl,
  dd {
    margin: 0;
  }
  dl {
    display: grid;
    gap: var(--space-1);
  }
  dd {
    font-weight: var(--weight-strong);
  }
  section > :global(.button.remove) {
    justify-self: start;
  }
  section:not(:lang(en)) > :global(.button.remove) {
    overflow-wrap: anywhere;
  }
</style>
