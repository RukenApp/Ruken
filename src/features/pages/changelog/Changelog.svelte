<!-- What changed on Ruken, the newest day first: under each day, a line or two for each change. Reference: Linktree. -->
<script lang="ts">
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickChangelogWords } from "../../../lib/words/changelog/index.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import PageTop from "../PageTop.svelte";
  import { SUBSTACK } from "../socials.ts";
  import { days, dayText } from "./changes.ts";

  const { locale } = getWords();
  const w = pickChangelogWords(locale);
  const { see } = pickCompanyWords(locale);
</script>

<div class="read" data-state="ready">
  <PageTop
    title={w.title}
    line={w.intro}
    ways={[
      { label: see, href: "/feed" },
      { label: w.newsletter, href: SUBSTACK },
    ]}
  />
  <div>
    {#each days as { on, changes } (on)}
      <section>
        <h2><time datetime={on}>{dayText(on, locale)}</time></h2>
        <ul>
          {#each changes as { id, kind, way } (id)}
            <li {id}>
              <span class="kind {kind}">{w.kinds[kind]}</span>
              <h3>{w.changes[id].title}</h3>
              <p>{w.changes[id].line}</p>
              <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- changes.ts holds full addresses, and links.test.ts checks each. -->
              {#if way}<a href={way.to}>{w.ways[way.says]}<Icon name="next" size="small" /></a>{/if}
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
  section {
    display: grid;
    grid-template-columns: 12.5rem minmax(0, 1fr);
    gap: 1.25rem 2rem;
    align-items: start;
    padding: 2.25rem 0;
    border-top: var(--thin-line) solid var(--site-line);
  }
  section:last-child {
    padding-bottom: 0;
  }
  h2,
  h3,
  p {
    margin: 0;
    overflow-wrap: break-word;
  }
  h2 {
    padding-top: 0.25rem;
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / var(--line-text) var(--font-text);
  }
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    justify-items: start;
    max-width: 42rem;
    /* A link to one change leaves room above it. */
    scroll-margin-top: 6rem;
  }
  .kind {
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-sm) / var(--line-tight) var(--font-text);
  }
  .new {
    color: var(--pay-light);
  }
  h3 {
    font: var(--weight-text) 1.625rem / 1.18 var(--font-display);
    text-wrap: balance;
  }
  p {
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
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
  @media (max-width: 62.49rem) {
    section {
      grid-template-columns: 10rem minmax(0, 1fr);
      column-gap: 1.25rem;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    section {
      grid-template-columns: minmax(0, 1fr);
    }
    h3 {
      font-size: 1.4375rem;
    }
  }
</style>
