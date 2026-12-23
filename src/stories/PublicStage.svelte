<!-- The public pages' frame round a page, or round a sample one, with every line its menu will have (public.html). Not part of the library. -->
<script lang="ts">
  import { setContext, type Snippet } from "svelte";
  import { publicMenu } from "../features/pages/frame/menu.ts";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import { FRAME, type FrameContext } from "../features/shell/connection.ts";
  import Button from "../lib/ui/Button.svelte";
  import { pickPublicWords } from "../lib/words/public/index.ts";

  let { path = "/", signedIn = false, sample, today = false, pad = false, children }: {
    path?: string; signedIn?: boolean; sample?: "menu" | "more"; today?: boolean; pad?: boolean; children?: Snippet;
  } = $props();
  const noop = () => {};
  setContext<FrameContext>(FRAME, { now: "on", back: noop, retry: noop, language: noop, capture: noop });

  const { lines, more } = publicMenu(pickPublicWords());
  const [help, print] = more;
  const menu = {
    lines: [...lines, { icon: "check", label: "How we choose", href: "/how-we-choose" }, { icon: "code", label: "For makers", href: "/for-makers" }],
    more: [
      help!,
      { label: "Ruken", links: [{ label: "About", href: "/about" }, { label: "News", href: "/news" }, { label: "Press kit", href: "/press" }] },
      { ...print!, links: [...print!.links, { label: "How we decide", href: "/decide" }] },
    ],
  } satisfies ReturnType<typeof publicMenu>;
  const ideas = ["You don’t have to be a gamer.", "Why we’re picky", "Who makes the games", "What we never do", "Built in the open."];

  $effect(() => {
    if (!pad) return;
    document.documentElement.dataset.pad = "on";
    return () => delete document.documentElement.dataset.pad;
  });
</script>

<main>
  <PublicFrame {path} {signedIn} {sample} menu={today ? undefined : menu}>
    {#if children}{@render children()}{:else}
    <h1>What is Ruken?</h1>
    <p>Ruken is a place to find quick, fun games and play them right in your browser. A person plays every game before it goes out.</p>
    <!-- More stands over the page's middle, where a sample button would only be in its way. -->
    {#if sample !== "more"}
      <p><Button data-pad-first="">See the games</Button></p>
      {#each ideas as idea (idea)}
        <section><h2>{idea}</h2><p>Short, good games for the bus, the couch or your break. Five minutes or an hour, and stop any time.</p><Button variant="link">Read more</Button></section>
      {/each}
    {/if}
    {/if}
  </PublicFrame>
</main>

<style>
  h1 { margin: 0; font: var(--weight-text) clamp(2.375rem, 6vw, 3.75rem) / var(--line-tight) var(--font-display); }
  h2 { margin: 0; font: var(--weight-text) clamp(1.625rem, 3vw, 2rem) / var(--line-tight) var(--font-display); }
  p { max-width: 38em; font: var(--weight-text) var(--text-lg) / var(--line-text) var(--font-text); }
  section { margin-top: var(--site-gap); padding-top: var(--space-6); border-top: var(--thin-line) solid var(--site-line); }
</style>
