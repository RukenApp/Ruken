<!-- One piece of news (public.html #post): its name, its day and a few paragraphs. Reference: Linktree. -->
<script lang="ts">
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import PageTop from "../PageTop.svelte";
  import picture from "./art/floor-fifty.jpg";
  import { dayOf, posts, type PostId } from "./posts.ts";

  let { id }: { id: PostId } = $props();
  const { locale } = getWords();
  const words = pickCompanyWords(locale);
  const post = $derived(posts[id]);
  const w = $derived(words.news.posts[id]);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- posts.ts holds full addresses, and links.test.ts checks each. -->
<article data-state="ready">
  <a href="/news"><Icon name="back" size="small" />{words.news.headline}</a>
  <PageTop title={w.title} day={{ on: post.on, text: dayOf(id, locale) }} ways={[{ label: w.main, href: post.main }]} />
  {#if post.pictured}<img src={picture} alt={words.floorFifty} width="1280" height="648" />{/if}
  {#each w.text as line (line)}<p>{line}</p>{/each}
  {#if post.more && "more" in w}<a href={post.more}>{w.more}<Icon name="next" size="small" /></a>{/if}
</article>

<style>
  article {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    justify-items: start;
    max-width: 45rem;
  }
  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    text-underline-offset: var(--space-1);
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--menu-radius);
  }
  p {
    margin: 0;
    font: var(--weight-text) 1.1875rem / 1.6 var(--font-text);
    text-wrap: pretty;
    overflow-wrap: break-word;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    img {
      border-radius: var(--radius-tile);
    }
    p {
      font-size: 1.125rem;
    }
  }
</style>
