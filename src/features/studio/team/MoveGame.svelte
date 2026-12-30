<!-- Linktree page setup, from the pieces of studio.html#games.switchp and .leavep. The move itself isn't drawn. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMovesWords } from "../../../lib/words/moves/index.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import type { MoveView } from "../../studios/studios.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import { press, wrongOf } from "./press.ts";
  import "../studio.css";
  import "./team.css";

  let {
    visit = (path: string) => location.assign(path),
    games,
    studios,
    to = null,
    sample,
  }: MoveView & {
    visit?: (path: string) => void;
    /** The studio they came from. */ to?: string | null;
    /** For the catalogue. */ sample?: { open?: boolean; problem?: string };
  } = $props();
  const { locale } = getWords(),
    w = pickMovesWords(locale),
    s = pickStudiosWords(locale);
  const can = $derived(games.filter(({ stays }) => !stays));
  let slug = $state(untrack(() => (can.length === 1 ? can[0]!.slug : "")));
  let id = $state(
    untrack(
      () =>
        (
          studios.find(studio => studio.id === to) ??
          studios.find(({ now }) => now) ??
          (studios.length === 1 ? studios[0] : undefined)
        )?.id ?? "",
    ),
  );
  let open = $state(untrack(() => !!sample?.open)),
    problem = $state(untrack(() => sample?.problem ?? "")),
    busy = $state(false);
  const game = $derived(games.find(one => one.slug === slug)),
    studio = $derived(studios.find(one => one.id === id));
  const said = $derived(
    Object.hasOwn(w.stays, problem) ? w.stays[problem as keyof typeof w.stays] : wrongOf(problem, s),
  );

  async function move() {
    if (busy || !game || !studio) return;
    busy = true;
    problem = "";
    const answer = await press(`/${studio.id}`, { do: "move", game: game.slug });
    // It stays busy until that studio's games are there.
    if (answer.done) return visit(`/make?moved&as=${studio.id}`);
    problem = answer.problem ?? "failed";
    busy = false;
  }
</script>

<RoomTop href="/make" label={w.back} />
<section
  class="studio studios rk-solid"
  data-move-game
  data-state={!games.length ? "none" : !studios.length ? "no-studio" : busy ? "busy" : problem ? "failed" : "ready"}
>
  <div class="group">
    <h1>{w.title}</h1>
    <p class="hint">{!games.length ? w.noGames : studios.length ? w.line : w.noStudio}</p>
  </div>
  {#if games.length && !studios.length}
    <Button wide onclick={() => visit("/studio/new")}>{w.start}</Button>
  {:else if games.length}
    <div class="group">
      <h2>{w.which}</h2>
      <ChoiceList
        choices={games.map(({ slug, name, stays }) => ({
          value: slug,
          title: name,
          line: stays ? w.stays[stays] : undefined,
          off: !!stays,
        }))}
        bind:value={slug}
        label={w.which}
      />
    </div>
    {#if can.length}
      <div class="group">
        <h2>{w.where}</h2>
        <ChoiceList
          choices={studios.map(({ id, name }) => ({ value: id, title: name }))}
          bind:value={id}
          label={w.where}
        />
      </div>
      <div class="panel group">
        <h2>{w.what}</h2>
        {#each Object.values(w.changes) as line (line)}<p>{line}</p>{/each}
      </div>
      <Button
        wide
        state={game && studio ? "rest" : "disabled"}
        onclick={() => {
          problem = "";
          open = true;
        }}
      >
        {w.go}
      </Button>
    {/if}
  {/if}
</section>

{#if game && studio}
  <ConfirmCard
    danger
    bind:open
    question={w.ask(game.name, studio.name)}
    line={w.askLine}
    yes={w.go}
    keep={w.keep}
    error={said || undefined}
    state={busy ? "busy" : "rest"}
    busyWord={w.busy}
    onyes={move}
  />
{/if}

<style>
  .group {
    gap: var(--space-3);
  }
  h1,
  h2,
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
</style>
