<!-- Linktree, studio.html#money: "Who gets a share", for one studio. Money places it. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Button from "../../../lib/ui/Button.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { SharesOnMoney } from "../../money/money.browser.ts";
  import { isAlone, moneyFormat, sharesStand } from "./written.ts";
  import "../studio.css";

  let {
    visit = (path: string) => location.assign(path),
    studio,
    open,
    small = false,
    under = [],
  }: {
    visit?: (path: string) => void;
    studio: SharesOnMoney["studios"][number];
    /** The maker may ask for new shares. */ open: boolean;
    /** It stands under a heading of its studio's. */ small?: boolean;
    /** A line under each person's name, in the same order. */ under?: readonly (string | null)[];
  } = $props();
  const { locale } = getWords(),
    w = pickMoneyWords(locale),
    { shares } = w;
  const percents = new Intl.NumberFormat(locale, { style: "percent" }),
    names = new Intl.ListFormat(locale);

  const { people, from, ask, ended, page } = $derived(studio),
    alone = $derived(isAlone(studio)),
    stand = $derived(sharesStand(studio, w, moneyFormat(locale)));
  const nameOf = (name: string | null) => name ?? w.statement.left,
    percent = (whole: number) => percents.format(whole / 100);
</script>

<div class="panel group" data-shares={ask ? "asked" : alone ? "alone" : "shared"} data-state="ready">
  <svelte:element this={small ? "h3" : "h2"}>{shares.title}</svelte:element>
  <ul>
    {#each people as { name, you, percent: now, next, asked }, at (at)}
      {@const who = you ? shares.you : nameOf(name)}
      <li class="row">
        <div>
          <span>{!from && !ask ? who : now ? shares.row(who, percent(now)) : shares.fresh(who)}</span>{#if under[at]}<p
              class="hint"
            >
              {under[at]}
            </p>{/if}
        </div>
        <strong>{percent(asked ?? (from ? next : now))}</strong>
      </li>
    {/each}
  </ul>
  {#if ask}
    <p>{shares.asked(names.format(ask.waitsFor.map(nameOf)))}</p>
    {#if ask.stuck}<p>{w.answer.stuck}</p>{/if}
    <p class="hint">{stand}</p>
    <div><Button variant="quiet" onclick={() => visit("/studio/money/shares/" + ask.id)}>{shares.see}</Button></div>
  {:else}
    <p class="hint">{stand}</p>
    {#if ended}<p data-ended>{shares.ended}</p>{/if}
    {#if studio.yours && open}<div>
        <Button variant="quiet" onclick={() => visit("/studio/money/shares")}>
          {alone ? shares.aloneGo : shares.change}
        </Button>
      </div>{/if}
  {/if}
  {#if page}<p class="hint">
      {(studio.friends ? w.page.openFriends : w.page.open)(nameOf(studio.name))}
      <a href={resolve(page as PathnameWithSearchOrHash)}>{w.page.openGo}</a>
    </p>{/if}
</div>

<style>
  h3 {
    margin: 0;
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  ul {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  strong {
    font-variant-numeric: tabular-nums;
  }
  .panel :global(.button.quiet) {
    background: var(--felt);
  }
</style>
