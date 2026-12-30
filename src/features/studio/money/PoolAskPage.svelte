<!-- Linktree, studio.html#cpool -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import type { PoolAskPage, PoolReply } from "../../money/creator-pool.ts";
  import type { PoolDeal } from "../../money/creators.ts";
  import { ask as send, HOME, reasonOf, signInTo } from "./ask.ts";
  import { moneyFormat } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    page,
    opens = true,
    paid = false,
    visit = (path: string) => location.assign(path),
  }: {
    page: PoolAskPage;
    opens?: boolean;
    paid?: boolean;
    visit?: (path: string) => void;
  } = $props();
  const words = getWords(),
    w = pickMoneyPageWords(words.locale),
    { pool, answer } = w,
    f = moneyFormat(words.locale);
  const ask = $derived(page.ask),
    path = $derived(HOME + "/creators/" + ask.id);
  const nameOf = (name: string | null) => name ?? w.statement.left;
  const describe = (deal: PoolDeal | null) =>
    deal?.percent
      ? f.percent(deal.percent) + " · " + pool.parts(f.percent(deal.clips), f.percent(100 - deal.clips))
      : pool.off;
  const day = $derived(f.day(ask.from + "-01")),
    maker = $derived(nameOf(ask.asker));
  const own = $derived(ask.people.find(person => person.you)?.says);
  const waiting = $derived(
    f.list(ask.people.filter(person => person.says !== "yes").map(person => nameOf(person.name))),
  );
  const refused = $derived(
    f.list(ask.people.filter(person => person.says === "no").map(person => nameOf(person.name))),
  );
  let busy = $state<PoolReply>(),
    changing = $state(false),
    problem = $state(""),
    heading = $state<HTMLElement>();
  const open = $derived(ask.state === "open" && problem !== "missing");
  const look = (reply: PoolReply) => (busy === reply ? "busy" : busy ? "disabled" : "rest");

  async function press(reply: PoolReply) {
    if (busy) return;
    busy = reply;
    problem = "";
    const said = await send("PUT", "creators/" + ask.id, { answer: reply });
    if (said.outcome === "taken_back") return visit(HOME + "/creators");
    // Read again after the press so the last yes always shows the month the database chose.
    if (["open", "agreed", "over", "stuck"].includes(said.outcome)) return visit(path);
    problem = said.outcome;
    busy = undefined;
    await giveLostFocus(() => heading);
  }
</script>

<RoomTop href={opens ? HOME : "/studio"} label={opens ? w.title : w.studioName} say={opens ? w.back : w.studio} />
<section
  class="studio rk-solid"
  data-pool={ask.yours ? "asked" : "to-answer"}
  data-state={busy ? "busy" : problem && problem !== "missing" ? "failed" : "ready"}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{open && !ask.yours ? pool.wants(maker) : pool.title}</h1>
    {#if open}<p>{pool.first}</p>{/if}
    {#if !paid}<p class="hint">{answer.today}</p>{/if}
  </div>
  {#if !open}
    {#if ask.state === "agreed"}
      <div class="panel group">
        <h2>{describe(ask.deal)}</h2>
        <p>{pool.agreed(day)}</p>
      </div>
    {:else}<p role="status">{answer.gone}</p>{/if}
  {:else}
    <div class="panel sheet">
      <div class="split"><span>{pool.now}</span><strong>{describe(page.now)}</strong></div>
      {#if describe(page.next) !== describe(page.now)}
        <div class="split"><span>{pool.from(day)}</span><strong>{describe(page.next)}</strong></div>
      {/if}
      <div class="split"><span>{pool.wanted}</span><strong>{describe(ask.deal)}</strong></div>
      <p>{pool.starts(day)}</p>
    </div>
    <div class="panel group">
      <h2>{pool.shares(day)}</h2>
      {#each page.shares as part (part)}
        <div class="split"><span>{nameOf(part.name)}</span><strong>{f.percent(part.percent)}</strong></div>
      {/each}
    </div>
    {#if ask.stuck}<p>{answer.stuck}</p>{/if}
    {#if problem}<FieldError text={reasonOf({ outcome: problem }, w)} />{/if}
    {#if problem === "gone"}
      <Button wide onclick={() => visit(signInTo(path))}>{words.common.signIn}</Button>
    {:else if ask.yours}
      <p role="status">{refused ? pool.refused(refused) : pool.waiting(waiting)}</p>
      {#if page.again}<p>{pool.again(f.day(page.again))}</p>{/if}
      <Button wide variant="quiet" state={look("take_back")} onclick={() => press("take_back")}>
        {w.shares.waiting.back}
      </Button>
    {:else if own === "waiting" || changing}
      <div class="group">
        {#if !ask.stuck}<Button wide state={look("yes")} onclick={() => press("yes")}>{answer.yes}</Button>{/if}
        <Button wide variant="plain" state={look("no")} onclick={() => press("no")}>{answer.no}</Button>
      </div>
    {:else}
      <p role="status">{own === "no" ? pool.no(maker) : answer.saidYes(waiting)}</p>
      <Button
        wide
        variant="quiet"
        onclick={() => {
          changing = true;
          void giveLostFocus(() => heading);
        }}
      >
        {answer.change}
      </Button>
    {/if}
  {/if}
</section>
