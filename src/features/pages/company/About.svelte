<!-- What Ruken is, who makes the games and what it never does (public.html #about): one calm column. Reference: Linktree. -->
<script lang="ts">
  import { page } from "$app/state";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import { aiLooksFirst } from "../check.ts";
  import Close from "../Close.svelte";
  import type { MenuLink } from "../frame/menu.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import Ticks from "../Ticks.svelte";
  import picture from "./art/floor-fifty.jpg";

  let { signedIn, aiFirst = aiLooksFirst }: { signedIn: boolean; aiFirst?: boolean } = $props();
  const words = pickCompanyWords(getWords().locale);
  const { about: w, looks } = words;
  const games: MenuLink = { label: words.see, href: "/feed" };
</script>

<div class="read" data-state="ready">
  <PageTop title={w.headline} line={w.intro} ways={[games]} />
  <img src={picture} alt={words.floorFifty} width="1280" height="648" />
  <div>
    <Idea title={w.anyone} line={w.ages} text={w.short} />
    <Idea
      title={w.picky}
      text={`${aiFirst ? looks.ai : looks.person} ${w.getsIn}`}
      way={{ label: words.choose, href: "/how-we-choose" }}
    />
    <Idea title={w.who} text={w.makers} way={{ label: w.forMakers, href: "/for-makers" }} />
    <Idea title={w.never}><Ticks icon="block" lines={w.nevers} /></Idea>
    <Idea title={w.open} text={w.code} way={{ label: w.seeCode, href: w.github }} />
  </div>
  <Close
    title={w.close}
    ways={signedIn ? [games] : [games, { label: page.data.beta?.join ?? words.join, href: "/join" }]}
  />
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--radius-card);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    img {
      border-radius: var(--radius-tile);
    }
  }
</style>
