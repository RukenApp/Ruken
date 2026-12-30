<!-- Linktree, studio.html#cpool -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Chips from "../../../lib/ui/Chips.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import type { PoolPage } from "../../money/creator-pool.ts";
  import type { PoolDeal } from "../../money/creators.ts";
  import { ask, HOME, reasonOf, signInTo, type Said } from "./ask.ts";
  import { moneyFormat } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    page,
    percents,
    splits,
    paid = false,
    visit = (path: string) => location.assign(path),
  }: {
    page: PoolPage;
    percents: readonly number[];
    splits: readonly number[];
    paid?: boolean;
    visit?: (path: string) => void;
  } = $props();
  const words = getWords(),
    { locale } = words,
    w = pickMoneyPageWords(locale),
    p = w.pool,
    f = moneyFormat(locale),
    path = HOME + "/creators";
  const parts = (clips: number) => p.parts(f.percent(clips), f.percent(100 - clips));
  const describe = (deal: PoolDeal | null) =>
    deal?.percent ? p.part(f.percent(deal.percent)) + " · " + parts(deal.clips) : p.off;
  const count = (n: number | "few") => (n === "few" || n < 10 ? p.few : p.players(n));
  const amounts = $derived(percents.map(n => ({ value: String(n), label: n ? f.percent(n) : p.off })));
  const choices = $derived(splits.map(n => ({ value: String(n), title: n === 50 ? p.half : parts(n) })));
  const day = $derived(f.day(page.from + "-01")),
    next = $derived(page.next ?? { percent: 0, clips: 70 });
  let percent = $derived(next.percent),
    clips = $derived(String(next.clips));
  let heading = $state<HTMLElement>();
  let busy = $state(false),
    failed = $state<Said>();
  const changing = $derived(percent !== next.percent || (!!percent && Number(clips) !== next.clips));
  const planned = $derived(describe(page.now) !== describe(next));
  const at = $derived(
    page.shares ? "shares-asked" : page.ask ? "asked" : changing || planned ? "changing" : percent ? "on" : "off",
  );
  const refused = $derived(
    f.list(
      page.ask?.people.filter(person => person.says === "no").map(person => person.name ?? w.statement.left) ?? [],
    ),
  );
  const waiting = $derived(
    f.list(
      page.ask?.people.filter(person => person.says !== "yes").map(person => person.name ?? w.statement.left) ?? [],
    ),
  );
  const problem = $derived.by(() => {
    if (!failed) return "";
    switch (failed.outcome) {
      case "today":
      case "leaving":
      case "same":
        return p[failed.outcome];
      case "shares":
        return p.sharesAsked;
      case "wait":
        return p.again(f.day(failed.from!));
      default:
        return reasonOf(failed, w);
    }
  });

  async function save() {
    if (busy || !changing || page.ask || page.again || page.shares) return;
    failed = undefined;
    busy = true;
    const said = await ask("POST", "creators", { percent, clips: Number(clips) });
    if (said.id) return visit(said.outcome === "agreed" ? path : path + "/" + said.id);
    failed = said;
    busy = false;
    await giveLostFocus(() => heading);
  }
</script>

<RoomTop href={HOME} label={w.title} say={w.back} />
<section class="studio rk-solid" data-pool={at} data-state={busy ? "busy" : failed ? "failed" : "ready"}>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{p.title}</h1>
    <p>{p.line}</p>
    {#if !paid}<p class="hint">{w.answer.today}</p>{/if}
  </div>
  <div class="panel group">
    <h2>{p.now}</h2>
    <p>{describe(page.now)}</p>
    {#if planned}<p>{next.percent ? p.from(day) + " · " + describe(next) : p.stops(day)}</p>{/if}
    {#if page.ended}<p role="status">{p.ended}</p>{/if}
    {#if page.again}<p data-again>{p.again(f.day(page.again))}</p>{/if}
  </div>
  {#if page.shares}
    <p role="status">{p.sharesAsked}</p>
  {:else if page.ask}
    <div class="panel group">
      <h2>{refused ? p.refused(refused) : p.waiting(waiting)}</h2>
      <p>{p.wanted} · {describe(page.ask.deal)}</p>
      <Row title={w.shares.see} href={path + "/" + page.ask.id} />
    </div>
  {:else if !page.again}
    <div class="stack" inert={busy}>
      <div class="group">
        <h2>{p.how}</h2>
        <Chips
          label={p.how}
          chips={amounts}
          value={[String(percent)]}
          onpick={value => {
            percent = Number(value);
            failed = undefined;
          }}
        />
      </div>
      {#if percent}
        <div class="group">
          <h2>{p.split}</h2>
          <ChoiceList
            label={p.split}
            {choices}
            bind:value={
              () => clips,
              value => {
                clips = value;
                failed = undefined;
              }
            }
          />
        </div>
      {/if}
    </div>
    <div class="group">
      {#if changing}
        <p role="status">
          {percent ? p.from(day) + " · " + describe({ percent, clips: Number(clips) }) : p.stops(day)}
        </p>
        {#if page.shared}<p class="hint">{p.needs}</p>{/if}
      {/if}
      {#if problem}<FieldError text={problem} />{/if}
      {#if failed?.outcome === "gone"}<Button wide onclick={() => visit(signInTo(path))}>{words.common.signIn}</Button>
      {:else}<Button wide state={busy ? "busy" : !changing ? "disabled" : "rest"} onclick={save}>
          {page.shared ? p.ask : p.save}
        </Button>{/if}
    </div>
  {/if}
  <div class="panel group">
    <p>{w.statement.more.creators}</p>
    <p>{p.who}</p>
    <p>{p.howShared}</p>
  </div>
  {#each page.games as game (game)}
    {@const showDetails = game.creators.every(person => person.players !== "few" && person.players >= 10)}
    <div class="panel sheet" data-pool-game>
      <h2>{game.game} · {f.monthYear(game.month)}</h2>
      <div class="split">
        <span>{p.payout}</span><strong>{p.paid(f.price(game.cents), game.creators.length)}</strong>
      </div>
      {#if showDetails && game.players !== undefined && game.players >= 10}
        <div data-players>
          <strong>{p.brought}</strong>
          <p>
            {p.players(game.players)}
            {#if game.clips !== undefined}
              · {p.clips(count(game.clips))}{/if}
            {#if game.streams !== undefined}
              · {p.streams(count(game.streams))}{/if}
          </p>
        </div>
      {/if}
      <div class="group">
        <strong>{p.most}</strong>
        {#each game.creators as creator (creator)}
          <div class="split" data-creator>
            <span>{creator.name ?? w.statement.left}</span>
            <span>
              {count(creator.players)}{#if showDetails && creator.cents !== undefined}&#32;·&#32;<strong>
                  {f.price(creator.cents)}
                </strong>{/if}
            </span>
          </div>
        {/each}
      </div>
    </div>
  {/each}
</section>
