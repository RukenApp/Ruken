<!-- The studios someone is on the team of: a press goes to a studio's page, as players see it, and for an Owner the button beside it to
     what changes that page. Instagram's list of accounts. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { pickStudiosWords } from "../../lib/words/studios/index.ts";
  import type { Home } from "./controls.svelte.ts";

  let { studios }: { studios: NonNullable<Home["studios"]> | null } = $props();
  const { locale } = getWords(),
    { title } = pickStudiosWords(locale).switch,
    { makerPage, pageEditor } = pickProfileWords(locale);
</script>

<h2 id="your-studios">{title}</h2>
{#if !studios}<FailedState onretry={() => location.reload()} />{/if}
<ul aria-labelledby="your-studios">
  {#each studios ?? [] as { id, name, handle, photo, listed, owner } (id)}
    <li>
      <div class="page">
        <Row
          title={name}
          line={listed ? `@${handle}` : pageEditor.studio.unlisted}
          href={listed ? resolve("/[handle=at]", { handle: `@${handle}` }) : undefined}
        >
          {#snippet picture()}<span aria-hidden="true"><Face src={photo ?? undefined} {name} /></span>{/snippet}
        </Row>
      </div>
      {#if owner}
        <a class="edit rk-row" href={resolve(`/make/page?as=${id}`)} aria-label="{makerPage.edit}, {name}">
          {makerPage.edit}
        </a>
      {/if}
    </li>
  {/each}
</ul>

<style>
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  ul {
    display: grid;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* Side by side where both fit. Else the button goes under its studio, as wide as it. */
  li {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .page {
    flex: 999 1 11rem;
    min-width: 0;
  }
  .edit {
    display: grid;
    place-items: center;
    flex: 1 0 auto;
    min-height: var(--target-big);
    padding-inline: var(--space-4);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / var(--line-text) var(--font-text);
    text-decoration: none;
  }
</style>
