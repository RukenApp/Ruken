<!-- Xbox Game Pass, studio.html#r-ach -->
<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { LOOKS, rowOf, type MyAward } from "./awards.ts";
  import "./studio.css";

  let { visit = (path: string) => location.assign(path), slug, name, awards, off = false }: {
    visit?: (path: string) => void; slug: string; name: string; /** Null when they didn't load. */ awards: MyAward[] | null;
    /** Their game is off Ruken, so they can only be read. */ off?: boolean;
  } = $props();
  const { locale } = getWords(), w = pickSellingWords(locale), { few } = pickMakerWords(locale).numbers, percent = new Intl.NumberFormat(locale, { style: "percent" });
  const base = $derived("/make/" + slug);
  const add = () => visit(base + "/achievements/new");
  let trying = $state(false);
  async function retry() {
    trying = true;
    await invalidateAll();
    trying = false;
  }
</script>

<section class="studio rk-solid" data-achievements-room data-state={!awards ? "failed" : awards.length ? "ready" : "empty"}>
  <a href={resolve(base)}><Icon name="back" />{name}</a>
  <div class="split">
    <h1>{w.achievements.title}</h1>
    {#if awards?.length && !off}<Button onclick={add}>{w.achievements.add}</Button>{/if}
  </div>
  {#if off}<p class="panel" data-closed>{w.achievements.gameOff}</p>{/if}
  {#if !awards}
    <FailedState title={w.achievements.failed} line={w.connection} {trying} onretry={retry} />
  {:else if !awards.length}
    <EmptyState icon="star" title={w.achievements.empty} line={w.achievements.emptyLine} />
    {#if !off}<div class="split middle"><Button onclick={add}>{w.achievements.add}</Button></div>{/if}
  {:else}
    <p class="hint">{w.achievements.line}</p>
    <a href={resolve(base + "/kit?achievements")}>{w.achievements.how}</a>
    <div class="panel awards">
      {#each awards as award (award.id)}
        {@const row = rowOf(award, w)}
        <div class="award" role="group" aria-label={award.name} data-listing={LOOKS[award.state][0]}>
          {#snippet picture()}
            <span class="rare">{#if award.percent === null}<b>{w.achievements.fresh}</b>{:else}<b class:few={award.percent === "few"}>{award.percent === "few" ? few : percent.format(award.percent / 100)}</b><small>{w.achievements.have}</small>{/if}</span>
          {/snippet}
          {#snippet line()}
            {@const copies = award.codeFixed && award.state !== "retired"}
            <span class="said">{row.line + (copies ? " · " : "")}{#if copies}<code>{award.code}</code>{/if}</span>
            <span class="pills">
              <StatePill kind={LOOKS[award.state][1]} word={award.words} />
              {#if award.change}<StatePill kind={LOOKS[award.change.state][1]} word={w.extra.change + ": " + award.change.words} />{/if}
            </span>
          {/snippet}
          <Row title={row.title} {line} {picture} href={resolve(base + "/achievements/" + award.id)} />
          <!-- Until it is sent, its code still follows its name, and nobody new can earn a retired one. -->
          {#if award.codeFixed && award.state !== "retired"}<div class="copy"><CopyButton label={w.copy} text={award.code} /></div>{/if}
          {#if award.why}<p class="why" data-why>{award.why}</p>{/if}
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  .awards { display: grid; padding: var(--space-3); }
  .award { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 var(--space-3); }
  .award + .award { border-top: var(--thin-line) solid var(--wash); }
  .awards :global(.row) { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr) auto; gap: var(--space-3); border-top: 0; padding: var(--space-3) var(--space-2); }
  .awards :global(:is(.words, .title)) { min-width: 0; }
  .rare { display: grid; justify-items: center; color: var(--chalk); }
  .rare b { font-size: var(--text-lg); }
  .rare .few { font-size: var(--text-sm); text-align: center; }
  .rare small { color: var(--sage); font-size: var(--text-sm); font-weight: var(--weight-text); }
  .middle { justify-content: center; }
  .said { display: block; }
  .pills { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
  .why { grid-column: 1 / -1; padding: 0 var(--space-2) var(--space-3); }
  @media (max-width: 37.5rem) {
    .award { grid-template-columns: minmax(0, 1fr); }
    .copy { padding: 0 var(--space-2) var(--space-3); }
  }
</style>
