<!-- Linktree, studio.html#sharesyes, and #shares.asked for whoever asked -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import type { AskedSharer, ShareAskView, ShareReply } from "../../money/money.browser.ts";
  import { ask as send, HOME, payday, signInTo } from "./ask.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    visit = (path: string) => location.assign(path),
    ask: loaded,
    pool,
    begun = false,
    paid = false,
    open = false,
    sample,
  }: {
    pool?: number;
    visit?: (path: string) => void;
    ask: ShareAskView;
    /** The month its shares start in has come. */ begun?: boolean;
    /** Someone can be paid by now. */ paid?: boolean;
    /** Shares are open: there is a public page, and whoever asked may change what they ask for. */ open?: boolean;
    /** For the catalogue: what they pressed last, and what it was answered. */ sample?: {
      pressed?: ShareReply;
      outcome?: string;
      changing?: boolean;
    };
  } = $props();
  const words = getWords(),
    { locale } = words,
    w = pickMoneyPageWords(locale),
    { answer, shares } = w,
    { waiting } = shares;
  const percents = new Intl.NumberFormat(locale, { style: "percent" }),
    list = new Intl.ListFormat(locale);

  /** The ask as the page got it, and after a press as the answer brings it: what the others said meanwhile is in there too. */
  let ask = $derived(loaded);
  let pressed = $state(untrack(() => sample?.pressed)),
    outcome = $state(untrack(() => sample?.outcome ?? "")),
    busy = $state(false);
  /** They answered, and look at the question again. Nothing changes until they press. */
  let changing = $state(untrack(() => !!sample?.changing)),
    heading = $state<HTMLElement>();

  const own = $derived(ask.people.find(({ you }) => you)),
    others = $derived(ask.people.filter(({ you }) => !you));
  /** An ask that was taken back is gone for everyone but whoever asked, so for the others only this page still knows it. */
  const at = $derived(
    outcome === "missing" || ask.state === "taken_back"
      ? "taken-back"
      : ask.state === "agreed"
        ? "agreed"
        : ask.yours
          ? "yes"
          : changing || !own || own.says === "waiting"
            ? "mine-to-answer"
            : own.says,
  );
  const failed = $derived(outcome === "offline" || outcome === "failed");
  /** What anyone can see of theirs on the studio's page. */
  const seen = $derived.by(() => {
    const { seen: say } = shares,
      studio = asker,
      who = ask.seen.friends ? say.friends(studio) : say.anyone;
    return (ask.seen.out ? say.now : say.later)(who, ask.adult ? say.named : say.share, studio);
  });
  const problem = $derived(
    failed
      ? answer.failed
      : outcome === "many"
        ? w.limited
        : outcome === "gone"
          ? w.add.gone
          : outcome === "changed"
            ? shares.wrong.changed
            : outcome === "over" && !ask.yours
              ? shares.wrong.over
              : "",
  );

  const nameOf = (name: string | null) => name ?? w.statement.left,
    asker = $derived(nameOf(ask.asker));
  const names = (people: AskedSharer[]) => list.format(people.map(({ name }) => nameOf(name)));
  const refused = $derived(names(others.filter(({ says }) => says === "no"))),
    waitsFor = $derived(names(others.filter(({ says }) => says !== "yes")));
  const percent = (whole: number) => percents.format(whole / 100);
  const day = $derived(payday(ask.from + "-01", locale));
  /** The shares from before aren't the ones that count now. */
  const past = $derived(begun || ask.replaced);
  /** Money opens for whoever asked, and for whoever this ask names or gives a share. For anyone else it isn't there, so the way back is Studio. */
  const onMoney = $derived(ask.yours || (at !== "taken-back" && !ask.replaced && (!begun || !!own?.percent)));
  /** What came of it, in one line that is always on the page, so a screen reader hears it change. */
  const line = $derived.by(() => {
    switch (at) {
      case "taken-back":
        return answer.gone;
      case "agreed":
        return ask.replaced ? answer.replaced : begun ? shares.agreed : answer.agreed(day);
      case "yes":
        return ask.stuck
          ? answer.stuck
          : !ask.yours
            ? answer.saidYes(waitsFor)
            : !refused
              ? shares.oldStay
              : ask.again
                ? waiting.wait(refused, payday(ask.again, locale))
                : waiting.refused(refused);
      case "no":
        return ask.stuck ? answer.stuck : answer.saidNo(asker);
      default:
        return ask.stuck ? answer.stuck : "";
    }
  });
  /** Only the main button turns into "Try again". Any other keeps its words, so nobody sends a no that they take for a yes. */
  const look = (reply: ShareReply, main = false) =>
    busy ? (pressed === reply ? "busy" : "disabled") : main && failed && pressed === reply ? "failed" : "rest";

  /** They can ask everyone again by now. */
  const again = $derived(!!refused && !ask.again && !ask.stuck);

  async function press(reply: ShareReply) {
    if (busy) return;
    busy = true;
    pressed = reply;
    outcome = "";
    const said = await send("PUT", "shares/" + ask.id, {
      answer: reply,
      ...(reply === "again" && { seen: ask.people.map(({ says }) => says) }),
    });
    if (said.ask) {
      ask = said.ask;
      changing = false;
    }
    outcome = said.outcome;
    busy = false;
    await giveLostFocus(() => heading);
  }
  async function change() {
    changing = true;
    outcome = "";
    await giveLostFocus(() => heading);
  }
</script>

{#snippet back()}<Button wide onclick={() => visit(onMoney ? HOME : "/studio")}>
    {onMoney ? w.back : w.studio}
  </Button>{/snippet}

<RoomTop href={onMoney ? HOME : "/studio"} label={onMoney ? w.title : w.studioName} say={onMoney ? w.back : w.studio} />
<section class="studio rk-solid" data-ask={at} data-state={busy ? "busy" : problem ? "failed" : "ready"}>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">
      {at === "agreed" ? shares.title : ask.yours ? shares.edit.title : answer.title(asker)}
    </h1>
    {#if !ask.yours && ask.handle}<p class="hint">{"@" + ask.handle}</p>{/if}
    {#if at !== "taken-back" && at !== "agreed"}
      <p>{ask.asker === null ? shares.oldStay : answer.line(ask.asker)}</p>
      {#if pool !== undefined}<p>{pool ? w.pool.before(day, percent(pool)) : w.pool.stops(day)}</p>{/if}
      {#if at === "mine-to-answer" && ask.asker !== null}<p class="hint">{answer.what(ask.asker)}</p>{/if}
      {#if !paid}<p class="hint">{answer.today}</p>{/if}
    {/if}
  </div>
  {#if at !== "taken-back"}
    <ul class="panel group" aria-label={past ? answer.listPast : answer.list} data-people>
      {#each ask.people as { name, you, had, percent: gets }, index (index)}
        <li class="row">
          <span>{you ? w.statement.you(nameOf(name)) : nameOf(name)}</span><strong>
            {#if had === gets}{answer.same(percent(gets))}{:else}<span aria-hidden="true">
                {answer.from(percent(had), percent(gets))}
              </span><span class="unseen">
                {(past ? answer.fromSaidPast : answer.fromSaid)(percent(had), percent(gets))}
              </span>{/if}
          </strong>
        </li>
      {/each}
    </ul>
  {/if}
  {#if ask.yours && at === "yes"}
    <div class="panel group" data-waiting>
      <h2>{waiting.title}</h2>
      <ul class="group">
        {#each ask.people as { name, you, says }, index (index)}
          <li class="row">
            <span>{you ? w.statement.you(nameOf(name)) : nameOf(name)}</span><strong class:no={says === "no"}>
              {says === "yes" ? waiting.yes : says === "no" ? waiting.no : waiting.none}
            </strong>
          </li>
        {/each}
      </ul>
    </div>
  {:else if at === "mine-to-answer" && !ask.stuck}
    {#if !own?.percent}<p class="hint">{answer.lose}</p>
      <!-- While shares are shut nobody can see a split, so the page says nothing of who can. -->
    {:else if open}
      <p class="hint">{seen}</p>
      {#if !ask.adult}<p class="hint">{shares.seen.member}</p>{/if}
    {/if}
  {/if}
  <div class="note" class:none={!line}>
    {#if !ask.yours && !ask.stuck && (at === "yes" || at === "no")}<Icon name="check" />{/if}
    <div>
      <p role="status">{line}</p>
      {#if !ask.yours && !ask.stuck && (at === "yes" || at === "no")}<Button variant="link" onclick={change}>
          {answer.change}
        </Button>{/if}
      {#if ask.yours && again}<p class="hint">{waiting.againLine}</p>{/if}
    </div>
  </div>
  <div class="group">
    {#if problem}<FieldError text={problem} />{/if}
    {#if outcome === "gone"}
      <Button wide onclick={() => visit(signInTo("/studio/money/shares/" + ask.id))}>{words.common.signIn}</Button>
    {:else if at === "mine-to-answer" && !ask.stuck}
      <Button wide state={look("yes", true)} busyWord={answer.sending} onclick={() => press("yes")}>
        {answer.yes}
      </Button>
      <Button wide variant="plain" state={look("no")} busyWord={answer.sending} onclick={() => press("no")}>
        {answer.no}
      </Button>
    {:else if ask.yours && at === "yes"}
      {#if again}<Button wide state={look("again", true)} busyWord={answer.sending} onclick={() => press("again")}>
          {waiting.again}
        </Button>{:else}{@render back()}{/if}
      {#if (refused || ask.stuck) && open}<Button
          wide
          variant="plain"
          state={busy ? "disabled" : "rest"}
          onclick={() => visit("/studio/money/shares")}
        >
          {shares.change}
        </Button>{/if}
      <Button
        wide
        variant="plain"
        state={look("take_back")}
        busyWord={answer.sending}
        onclick={() => press("take_back")}
      >
        {waiting.back}
      </Button>
    {:else}
      {@render back()}
    {/if}
  </div>
</section>

<style>
  ul {
    margin: 0;
    list-style: none;
  }
  ul:not(.panel) {
    padding: 0;
  }
  li strong {
    text-align: end;
  }
  .no {
    color: var(--wrong);
  }
  .note {
    display: flex;
    gap: var(--space-2);
  }
  .note div {
    min-width: 0;
  }
  /* The line is there and empty. It takes no room of its own, nor the gap above it. */
  .none {
    margin-top: calc(-1 * var(--space-5));
  }
  .unseen {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    clip-path: inset(50%);
  }
  .note :global(.button) {
    padding-inline: 0;
  }
</style>
