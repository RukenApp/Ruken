<!-- Xbox Game Pass, studio.html#c-earn -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { EarnedPage } from "../../money/money.browser.ts";
  import { earnedTitle, moneyFormat } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let { page, on, onretry }: { page: EarnedPage | null; on: boolean; onretry?: () => void } = $props();
  const { locale } = getWords(),
    w = pickMoneyWords(locale),
    e = w.earned,
    f = moneyFormat(locale),
    young = w.pay["under-18"];
  const open = (month: string) => resolve("/studio/creator/earned/[month=month]", { month });
  const empty = $derived(
    page &&
      !page.months.length &&
      !page.payments &&
      !page.coming &&
      !page.waits &&
      !page.held.length &&
      page.players === "few",
  );
  const earned = $derived(page?.under18 ? "under-18" : page?.held.length ? "held" : !page || empty ? "none" : "so-far");
</script>

<RoomTop href="/studio/creator" label={e.homeName} say={e.home} />
<section class="studio rk-solid" data-earned={earned} data-state={!page ? "failed" : empty ? "empty" : "ready"}>
  <div class="group">
    <h1>{e.title}</h1>
    <p>{e.line}</p>
  </div>
  {#if !page}
    <FailedState title={w.failed} line={w.connection} {onretry} />
  {:else}
    {#if page.under18}<p>{young.title} {young.line}</p>{/if}
    <div class="panel group">
      {#if !on || (!page.months.length && !page.payments && !page.coming)}<h2>{w.page.none}</h2>
      {:else if page.coming}<h2>{w.page.coming(f.day(page.coming.on))}</h2>
        <strong>{f.price(page.coming.cents)}</strong>{/if}
      {#if page.waits}<p>{e.waits(f.price(page.waits))}</p>{/if}
      <h2>{w.page.soFar(f.month(page.month))}</h2>
      <strong>{page.players === "few" ? w.pool.few : e.atLeast(page.players)}</strong>
      <p class="hint">{w.page.final(f.day(page.final))}</p>
      {#if on}
        <h2>{e.year}</h2>
        <div class="split"><strong>{f.price(page.paid)}</strong><span>{e.payments(page.payments)}</span></div>
        {#if page.shared}<p class="hint">{e.all}</p>{/if}
      {/if}
    </div>
    {#if page.months[0]}
      {@const latest = page.months[0].month}
      <div class="panel group">
        <h2>{e.from(f.month(latest))}</h2>
        {#each page.latest as line (line.key)}
          <Row title={earnedTitle(line, w)} line={f.price(line.cents)} href={open(latest)} />
        {/each}
      </div>
    {/if}
    {#if page.held.length}
      <div class="panel group">
        <h2>{e.held}</h2>
        {#each page.held as hold (hold.key)}
          <Row
            title={w.held.reasons[hold.reason]}
            line={f.monthYear(hold.month) + " · " + f.price(hold.cents)}
            href={open(hold.month)}
          />
        {/each}
      </div>
    {/if}
    {#if on}<Row title={w.ways.title} href={resolve("/studio/money/pay")} />{/if}
    <div class="panel group">
      <h2>{w.statements.title}</h2>
      {#each page.months as one (one.month)}
        {@const month = f.monthYear(one.month)}
        <Row
          title={one.paid ? w.statements.paid(month, f.day(one.paid)) : w.statements.final(month)}
          line={f.price(one.cents)}
          href={open(one.month)}
        />
      {:else}<p>{w.statements.none}</p>{/each}
    </div>
  {/if}
</section>
