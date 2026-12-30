<!-- Linktree, studio.html#bringfan -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import CopyButton from "../../../lib/ui/CopyButton.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import QRBox from "../../../lib/ui/QRBox.svelte";
  import ShareCard from "../../../lib/ui/ShareCard.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { shareVia } from "../../feed/feed.browser.ts";
  import type { Fans } from "../../money/money.browser.ts";
  import { HOME } from "./ask.ts";
  import { moneyFormat } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    fans,
    origin,
    paid = false,
    sample,
  }: {
    fans: Fans;
    /** Where Ruken is, as the link starts. */ origin: string;
    /** Someone can be paid by now. */ paid?: boolean;
    /** For the catalogue. */ sample?: { sharing?: boolean };
  } = $props();
  const { locale } = getWords(),
    words = pickMoneyWords(locale),
    { fans: w } = words,
    f = moneyFormat(locale);
  let sharing = $state(untrack(() => !!sample?.sharing));

  const link = $derived(fans.handle && origin + "/join/@" + fans.handle),
    newest = $derived(fans.months[0]);
</script>

<RoomTop href={HOME} label={words.title} say={words.back} />
<section class="studio rk-solid" data-fans={fans.count ? "some" : "none"} data-state="ready">
  <div class="group">
    <h1>{w.title}</h1>
    <p>{w.line(fans.studio)}</p>
    {#if !paid}<p class="hint">{w.beta}</p>{/if}
  </div>
  {#if link && fans.handle}
    <div class="panel link" data-link>
      <div class="qr"><QRBox name={w.shareName} {link} size="small" /></div>
      <div class="group">
        <h2>{w.link}</h2>
        <p class="address">{w.address(fans.handle)}</p>
        <div><CopyButton text={link} /></div>
        <Button
          wide
          onclick={() => {
            sharing = true;
          }}
        >
          <Icon name="share" size="small" />{w.share}
        </Button>
      </div>
    </div>
    {#if !fans.count}<div class="panel"><EmptyState icon="you" title={w.none} line={w.noneLine} /></div>{/if}
  {:else}
    <p class="panel" data-no-game>{w.noGame}</p>
  {/if}
  {#if fans.count}
    <div class="panel group" data-brought>
      <h2>{w.brought}</h2>
      <p>
        <span class="hint">{w.count(fans.count)} · {w.from}</span>{#if newest}<br /><strong>
            {w.inMonth(f.price(newest.cents), f.monthYear(newest.month))}
          </strong>{/if}
      </p>
      {#if fans.ended}
        <p><span class="hint">{w.ended(fans.ended)}</span><br /><strong>{w.count(fans.count - fans.ended)}</strong></p>
      {:else if fans.ends}
        <p><span class="hint">{w.ends}</span><br /><strong>{f.dayYear(fans.ends)}</strong></p>
      {/if}
    </div>
    {#if fans.months.length > 1}
      <div class="panel group" data-months>
        <h2>{w.months}</h2>
        <ul>
          {#each fans.months as made (made.month)}<li class="row">
              <span>{f.monthYear(made.month)}</span><strong>{f.price(made.cents)}</strong>
            </li>{/each}
        </ul>
      </div>
    {/if}
  {/if}
  <p class="hint">{together(w.rule, w.who)}</p>
</section>

{#if sharing && link}
  <ShareCard
    open
    name={w.shareName}
    {link}
    linkAlone
    onclose={() => {
      sharing = false;
    }}
    onway={key => shareVia(key, w.message(fans.studio), link)}
  />
{/if}

<style>
  .link {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
  }
  .qr {
    display: none;
  }
  .address {
    font-weight: var(--weight-strong);
  }
  strong {
    font-variant-numeric: tabular-nums;
  }
  ul {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* The code is for another phone's camera, so it is only where there is room to hold one up to it. */
  @media (min-width: 43.75rem) and (min-height: 31.3125rem) {
    .link {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
    }
    .qr {
      display: block;
    }
  }
</style>
