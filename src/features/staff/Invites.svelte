<!-- The wait list and the invite links (staff.html #owner, .invq, .invmade): the Owner lets people in one by one, or sends a link that does.
     Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { PLACES, type InviteRow, type InvitesView } from "./rooms/invites.browser.ts";
  import { dayOf } from "./views.ts";

  let {
    view,
    saving,
    says = "",
    onpress,
    onlanguage,
    asking = $bindable(false),
    sample,
  }: {
    view: InvitesView;
    /** What is being sent, or empty. */ saving: string;
    /** Why the last press in the card didn't work. */ says?: string;
    /** Sends a press and reads the room again. `name` is the button the focus goes back to. Answers whether it was done. */
    onpress: (name: string, body: object, said: string) => Promise<boolean>;
    onlanguage: () => void;
    /** The card is open. */ asking?: boolean;
    /** For the catalogue. */ sample?: { places?: string; made?: string };
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    w = words.owner.invites,
    l = words.owner.waiting;
  let places = $state(untrack(() => sample?.places ?? "")),
    made = $state(untrack(() => sample?.made ?? ""));
  const ready = $derived(view.links.find(({ token }) => token === made)),
    left = $derived(view.n - view.waiting.length);
  /** The link as people read it. */
  const shown = $derived(ready && new URL(ready.link).host + new URL(ready.link).pathname);
  const lets = w.people,
    on = ({ off, used, places }: InviteRow) => !off && used < places;

  async function make() {
    const before = new Set(view.links.map(({ token }) => token));
    if (await onpress("invites", { do: "make", places: Number(places) }, ""))
      made = view.links.find(({ token }) => !before.has(token))?.token ?? "";
  }
  function shut() {
    asking = false;
    [places, made] = ["", ""];
  }
</script>

<Tile title={l.title}>
  <p>{view.n ? (view.only ? l.line : l.open) : l.none}</p>
  {#each view.waiting as { id, name, handle, since } (id)}
    <div class="row" data-waiting={id}>
      <span>
        <b>{handle ? name : "—"}</b><small>
          {handle ? l.since("@" + handle, dayOf(since, locale)) : l.new(dayOf(since, locale))}
        </small>
      </span>
      <Button
        variant="quiet"
        data-change={id}
        state={saving === id ? "busy" : saving ? "disabled" : "rest"}
        busyWord={words.shell.saving}
        onclick={() => onpress(id, { do: "let_in", id }, l.done)}
      >
        {handle ? l.go(name) : l.goThem}
      </Button>
    </div>
  {/each}
  {#if left > 0}<small>{l.more(left)}</small>{/if}
</Tile>
<Tile title={w.title}>
  <p>{view.only ? w.only : w.open}</p>
  {#each view.links as row (row.token)}
    <div class="row" data-invite={row.token}>
      <span>
        <small>{w.for(lets(row.places), dayOf(row.madeAt, locale))}</small><b>
          {w.joined(row.used)}{on(row) ? "" : " · " + (row.off ? w.off : w.full)}
        </b>
      </span>
      {#if on(row)}
        <div class="pair">
          <CopyButton text={row.link} label={w.copy} />
          <Button
            variant="quiet"
            data-change={row.token}
            state={saving === row.token ? "busy" : saving ? "disabled" : "rest"}
            busyWord={words.shell.saving}
            onclick={() => onpress(row.token, { do: "end", token: row.token }, w.ended)}
          >
            {w.end}
          </Button>
        </div>
      {/if}
    </div>
  {/each}
  <Button wide data-change="invites" state={saving ? "disabled" : "rest"} onclick={() => (asking = true)}>
    {w.make}
  </Button>
</Tile>
{#if asking}
  <Card open look="solid" title={ready ? w.ready : w.ask} busy={!!saving} {onlanguage} onclose={shut}>
    {#if ready}
      <p class="link"><b>{shown}</b></p>
      <p>{w.lets(lets(ready.places))}</p>
    {:else}
      <div inert={!!saving}>
        <ChoiceList
          label={w.ask}
          choices={PLACES.map(n => ({ value: String(n), title: lets(n) }))}
          bind:value={places}
        />
      </div>
      <p>{w.note}</p>
    {/if}
    {#snippet actions()}
      {#if says}<FieldError text={says} />{/if}
      {#if ready}
        <CopyButton text={ready.link} label={w.copy} main />
        <Button wide variant="quiet" onclick={shut}>{w.done}</Button>
      {:else}
        <Button
          wide
          state={saving ? "busy" : places ? "rest" : "disabled"}
          busyWord={words.shell.saving}
          onclick={make}
        >
          {w.go}
        </Button>
        <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={shut}>{w.back}</Button>
      {/if}
    {/snippet}
  </Card>
{/if}

<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-top: var(--space-3);
    border-top: var(--thin-line) solid var(--wash);
  }
  span {
    display: grid;
    flex: 1 1 12rem;
    min-width: 0;
    gap: var(--space-1);
    overflow-wrap: anywhere;
  }
  .pair {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  b {
    font-weight: var(--weight-strong);
  }
  small {
    color: var(--sage);
  }
  p {
    margin: 0;
  }
  .link {
    overflow-wrap: anywhere;
  }
</style>
