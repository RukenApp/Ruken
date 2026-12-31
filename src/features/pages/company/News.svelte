<!-- Everything new on Ruken, the newest first (public.html #news): a row for each post. Reference: Linktree. -->
<script lang="ts">
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import PageTop from "../PageTop.svelte";
  import { dayOf, posts, postsOf } from "./posts.ts";

  const { locale } = getWords();
  const { news: w, see } = pickCompanyWords(locale);
</script>

<div class="read" data-state="ready">
  <PageTop title={w.headline} line={w.intro} ways={[{ label: see, href: "/feed" }]} />
  <ul>
    {#each postsOf(hides) as id (id)}
      <li>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The list holds the posts the address takes, and links.test.ts checks each. -->
        <a href={"/news/" + id}>
          <time datetime={posts[id].on}>{dayOf(id, locale)}</time>
          <div>
            <h2>{w.posts[id].title}</h2>
            <p>{w.posts[id].line}</p>
          </div>
          <Icon name="next" size="small" />
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    border-top: var(--thin-line) solid var(--site-line);
  }
  a {
    display: grid;
    grid-template-columns: 12.5rem minmax(0, 1fr) auto;
    gap: 0.375rem 2rem;
    align-items: start;
    padding: 1.625rem 0;
    border-radius: var(--radius-chip);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-decoration: none;
  }
  a:hover h2 {
    text-decoration: underline;
    text-decoration-thickness: var(--line);
    text-underline-offset: var(--space-1);
  }
  time {
    padding-top: 0.25rem;
    color: var(--sage);
  }
  a > div {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  h2 {
    margin: 0;
    font: var(--weight-text) 1.625rem / 1.18 var(--font-display);
    text-wrap: balance;
    overflow-wrap: break-word;
  }
  p {
    margin: 0;
    text-wrap: pretty;
  }
  a > :global(.icon) {
    margin-top: 0.25rem;
    color: var(--sage);
  }
  @media (max-width: 62.49rem) {
    a {
      grid-template-columns: 10rem minmax(0, 1fr) auto;
      column-gap: 1.25rem;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    a {
      grid-template-columns: minmax(0, 1fr);
    }
    a > :global(.icon) {
      display: none;
    }
    time {
      padding-top: 0;
    }
    h2 {
      font-size: 1.4375rem;
    }
  }
</style>
