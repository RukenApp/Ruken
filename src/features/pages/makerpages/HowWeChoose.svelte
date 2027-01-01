<!-- How a game gets on Ruken (public.html #choose): one calm column. Reference: Linktree. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
  import { aiLooksFirst } from "../check.ts";
  import Close from "../Close.svelte";
  import type { MenuLink } from "../frame/menu.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import PlayNote from "../PlayNote.svelte";
  import Steps from "../Steps.svelte";
  import Ticks from "../Ticks.svelte";
  import type { SentBackNotes } from "./notes.ts";

  let { notes, aiFirst = aiLooksFirst }: { notes: SentBackNotes; aiFirst?: boolean } = $props();
  const { choose: w } = pickMakerPagesWords(getWords().locale);
  const games: MenuLink = { label: w.see, href: "/feed" };
</script>

<div class="read" data-state="ready">
  <PageTop title={w.headline} line={w.intro} ways={[games]} />
  <div>
    <Idea title={w.path}><Steps steps={aiFirst ? w.steps.ai : w.steps.person} /></Idea>
    <Idea title={w.getsIn}><Ticks lines={w.reasons} /></Idea>
    <Idea title={w.sentBack} line={w.notes}>
      <div class="notes">
        <div class="first">
          <PlayNote title={w.notYet} text={notes.not_good_enough} example={w.example} line={w.exampleNote} />
        </div>
        {#each [notes.breaks, notes.wont_start, notes.ads, notes.not_listed] as text (text)}<PlayNote {text} />{/each}
      </div>
    </Idea>
    <Idea title={w.again} text={w.fix} />
    <Idea title={w.tools} text={w.anyTools} />
  </div>
  <Close title={w.close} ways={[games, { label: w.send, href: "/for-makers" }]} />
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
  .notes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
    width: 100%;
  }
  .first {
    grid-column: 1 / -1;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .notes {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
