<!-- Xbox Game Pass account switch, studio.html#games.switchp -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import Face from "../../../lib/ui/Face.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import { press, wrongOf } from "./press.ts";
  import type { StudioRow } from "../../studios/studios.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import "./team.css";

  let {
    visit = (path: string) => location.assign(path),
    studios,
    adult,
  }: { visit?: (path: string) => void; studios: StudioRow[]; adult: boolean } = $props();
  const w = pickStudiosWords(getWords().locale),
    { switch: s } = w;
  let busy = $state(false),
    problem = $state("");

  async function pick({ id, now }: StudioRow) {
    if (busy) return;
    if (now) return visit("/make");
    busy = true;
    problem = "";
    const said = await press("", { studio: id }, "PUT");
    // It stays busy until that studio's games are there.
    if (said.done) return visit("/make");
    problem = wrongOf(said.problem, w);
    busy = false;
  }
</script>

<svelte:window
  onpageshow={({ persisted }) => {
    if (persisted) location.reload();
  }}
/>

<RoomTop href="/make" label={w.team.back} />
<section class="studio studios rk-solid" data-studio-switch data-state={busy ? "busy" : problem ? "failed" : "ready"}>
  <div class="group">
    <h1>{s.title}</h1>
    <p class="hint">{s.line}</p>
  </div>
  {#if problem}<FieldError text={problem} />{/if}
  <ul class="panel">
    {#each studios as studio (studio.id)}
      <li>
        {#if studio.paused && studio.id && studio.role}
          <a class="pick" data-paused href={resolve("/studio/team/[studio=id]", { studio: studio.id })}>
            <Face name={studio.name} src={studio.photo ?? undefined} />
            <span class="words"><b>{studio.name}</b><span class="hint">{w.paused.row(w.role[studio.role])}</span></span>
            <Icon name="next" size="small" />
          </a>
        {:else}
          <button
            type="button"
            class="pick"
            aria-pressed={studio.now}
            data-now={studio.now ? "" : undefined}
            onclick={() => pick(studio)}
          >
            <Face name={studio.name} src={studio.photo ?? undefined} />
            <span class="words">
              <b>{studio.name}</b><span class="hint">
                {s.row(studio.role ? w.role[studio.role] : s.own, studio.games)}
              </span>
              {#if studio.now}<span class="here"><Icon name="check" size="small" />{s.now}</span>{/if}
            </span>
            <Icon name="next" size="small" />
          </button>
        {/if}
        {#if studio.id && !studio.paused}<a
            class="team"
            href={resolve("/studio/team/[studio=id]", { studio: studio.id })}
          >
            {s.team(studio.name)}
          </a>{/if}
      </li>
    {/each}
  </ul>
  {#if adult}<Button wide variant="quiet" onclick={() => visit("/studio/new")}>{s.start}</Button>{:else}<p class="hint">
      {w.start.young}
    </p>{/if}
</section>

<style>
  li {
    display: grid;
    gap: var(--space-1);
    padding-block: var(--space-2);
  }
  .pick {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target-big);
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--chalk);
    font: inherit;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .pick:hover {
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  .words {
    display: grid;
    gap: var(--space-1);
  }
  .words .hint {
    font-size: var(--text-sm);
  }
  .here {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--pay-light);
    font-size: var(--text-sm);
    font-weight: var(--weight-strong);
  }
  .team {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    min-height: var(--target-small);
    margin-left: calc(var(--face) + var(--space-3) + var(--space-2));
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
</style>
