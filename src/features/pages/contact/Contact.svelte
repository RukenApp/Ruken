<!-- Every way to write to Ruken, with or without an account: one row for each thing it can be about. Reference: Linktree. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../../lib/ui/Icon.svelte";
  import type { IconName } from "../../../lib/ui/icons.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";
  import { KINDS, type Kind } from "../../letters/letters.browser.ts";
  import LinkButton from "../LinkButton.svelte";
  import EmailLink from "./EmailLink.svelte";
  import PageTop from "../PageTop.svelte";

  let { chat }: { /** They can ask from their own inbox. */ chat: boolean } = $props();
  const w = pickContactWords(getWords().locale);
  const icons: Record<Kind, IconName> = {
    "private-picture": "photo",
    copying: "copy",
    "put-back": "restart",
    privacy: "you",
    police: "business",
    access: "help",
    security: "lock",
    other: "chat",
  };
</script>

<div data-state="ready">
  <PageTop title={w.headline} line={w.intro} />
  <p class="danger"><Icon name="info" />{w.danger}</p>
  <ul>
    {#each KINDS as kind (kind)}
      {@const { row, line } = w.kinds[kind]}
      <li>
        <Row title={row} {line} icon={icons[kind]} href={resolve("/(public)/contact/[kind=contact]", { kind })} />
      </li>
    {/each}
  </ul>
  <p>{w.email} <EmailLink /></p>
  {#if chat}
    <section>
      <h2>{w.member.title}</h2>
      <p>{w.member.line}</p>
      <LinkButton href={resolve("/inbox/ruken")}>{w.member.button}</LinkButton>
    </section>
  {/if}
</div>

<style>
  div,
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    max-width: 46rem;
  }
  section {
    justify-items: start;
    gap: var(--space-3);
    padding: var(--space-5);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  p,
  h2 {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  h2 {
    font-weight: var(--weight-strong);
  }
  .danger {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
    align-items: center;
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--wash);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li + li {
    border-top: var(--thin-line) solid var(--site-line);
  }
</style>
