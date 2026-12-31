<!-- The staple of Settings, Studio rooms, the inbox and every staff list (components.md section 6): a picture or icon,
     a title, a line under it, a value or count, and an arrow when it goes somewhere. One that is pressed is a solid
     button (tokens.css, .rk-row); one that only tells is plain, with a straight line between it and the row above. A new one carries the dot; what
     it quotes (an answer in the inbox) comes as `below`. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons.ts";

  let {
    title,
    line,
    value,
    icon,
    fresh = false,
    picture,
    below,
    href,
    external = false,
    onclick,
  }: {
    title: string;
    /** Words, or a snippet when a part of them has to stand out. */
    line?: string | Snippet;
    value?: string;
    icon?: IconName;
    /** New since the last look: the small dot before the title. */
    fresh?: boolean;
    picture?: Snippet;
    below?: Snippet;
    /** Where the row goes, when it goes to an address. */
    href?: string;
    external?: boolean;
    onclick?: () => void;
  } = $props();
  const externalRel = "external noopener noreferrer";
</script>

{#snippet inside()}
  {#if picture}<span class="pic">{@render picture()}</span>{:else if icon}<span class="pic mark">
      <Icon name={icon} size="small" />
    </span>{/if}
  <span class="words">
    <span class="title">
      {#if fresh}<span class="dot"></span>{/if}{title}
    </span>
    {#if line}<span class="line">
        {#if typeof line === "string"}{line}{:else}{@render line()}{/if}
      </span>{/if}
    {#if below}<span class="below">{@render below()}</span>{/if}
  </span>
  {#if value}<span class="value">{value}</span>{/if}
  {#if href || onclick}<span class="arrow"><Icon name="next" size="small" /></span>{/if}
{/snippet}

{#if href}
  <!-- eslint-disable svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
  <a
    class="row rk-row"
    {href}
    target={external ? "_blank" : undefined}
    rel={external ? externalRel : undefined}
    data-state={fresh ? "new" : "rest"}
  >
    {@render inside()}
  </a>
  <!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else if onclick}
  <button type="button" class="row rk-row" data-state={fresh ? "new" : "rest"} {onclick}>{@render inside()}</button>
{:else}
  <div class="row" data-state={fresh ? "new" : "rest"}>{@render inside()}</div>
{/if}

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target-big);
    padding: var(--space-3);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-align: left;
    text-decoration: none;
  }
  button.row {
    cursor: pointer;
  }
  div.row {
    padding-inline: var(--space-2);
  }
  div.row:not(:first-child),
  :global(:where(li + li)) > div.row {
    border-top: var(--thin-line) solid var(--wash);
  }
  .pic {
    display: grid;
    place-items: center;
    flex: none;
    align-self: start;
  }
  .mark {
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    background: var(--felt);
    color: var(--pay-light);
  }
  :global(.rk-row) .mark {
    background: var(--wash);
  }
  .words {
    display: grid;
    gap: var(--space-1);
    flex: 1;
    min-width: 0;
  }
  .title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: var(--weight-strong);
    overflow-wrap: anywhere;
  }
  .line {
    color: var(--sage);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }
  .below {
    display: block;
    margin-top: var(--space-2);
    padding: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
  }
  :global(.rk-row) .below {
    background: var(--felt-deep);
  }
  .dot {
    width: var(--dot-small);
    height: var(--dot-small);
    flex: none;
    border-radius: var(--radius-round);
    background: var(--pay-light);
  }
  .value {
    flex: none;
    color: var(--sage);
    font-size: var(--text-sm);
    white-space: nowrap;
  }
  .arrow {
    display: grid;
    flex: none;
    color: var(--sage);
  }
  .arrow > :global(.icon) {
    scale: 1;
  }
  @media (hover: hover) {
    .row:hover > .arrow > :global(.icon) {
      translate: var(--hover-nudge) 0;
    }
  }
</style>
