<!-- How makers are paid (public.html #paid): one calm column, with a round example of each way. Reference: Linktree. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
  import Close from "../Close.svelte";
  import type { MenuLink } from "../frame/menu.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import Questions from "../Questions.svelte";
  import { extra, hours, membership, played } from "./money.ts";
  import MoneySplit from "./MoneySplit.svelte";

  const { makers, paid: w } = pickMakerPagesWords(getWords().locale);
  const send: MenuLink = { label: makers.send, href: "/make" };
  const parts = (labels: readonly string[], cents: readonly number[]) =>
    labels.map((label, at) => ({ label, cents: cents[at]! }));
</script>

<div class="read" data-state="ready">
  <PageTop
    title={w.headline}
    line={w.intro}
    ways={[send, { label: makers.guide, href: "/help/get-your-game-on-ruken" }]}
  />
  <div>
    <Idea title={w.extra.title} line={w.extra.line} text={w.extra.today}>
      <MoneySplit title={w.extra.example} parts={parts(w.extra.parts, extra)} />
    </Idea>
    <Idea title={w.membership.title} line={w.membership.line} text={w.membership.today}>
      <MoneySplit title={w.membership.example} parts={parts(w.membership.parts, membership)} />
    </Idea>
    <Idea title={w.member.title} line={w.member.line}>
      <MoneySplit
        title={w.member.example}
        parts={parts(
          w.member.games.map((game, at) => w.member.played(game, hours[at]!)),
          played,
        )}
        apart
      />
      <p>{w.member.own}</p>
    </Idea>
    <Idea title={w.when.title} line={w.when.line}>
      <ol>
        {#each w.when.days as { day, detail } (day)}<li><b>{day}</b><span>{detail}</span></li>{/each}
      </ol>
    </Idea>
    <Idea title={w.asked}><Questions questions={w.questions} /></Idea>
  </div>
  <Close title={w.close} line={w.closeLine} ways={[send, { label: w.agreement, href: "/legal/maker-agreement" }]} />
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
  p {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  ol {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
    align-content: start;
    padding-top: 0.875rem;
    border-top: var(--space-1) solid var(--pay-light);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    overflow-wrap: break-word;
  }
  b {
    font: var(--weight-text) 1.5rem / var(--line-tight) var(--font-display);
  }
  /* Three beside each other leave a longer word no room on a tablet or a sideways phone. */
  @media (max-width: 60rem) {
    ol:not(:lang(en)) b {
      font-size: 1rem;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    ol {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
