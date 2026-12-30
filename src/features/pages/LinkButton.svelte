<!-- A link that looks like a button: `main` is the page's one blue button, `line` is outlined. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    href,
    look = "line",
    children,
    ...rest
  }: {
    href: string;
    look?: "main" | "line";
    children: Snippet;
    [key: string]: unknown;
  } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
<a class={look} {href} {...rest}>{@render children()}</a>

<style>
  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    min-height: var(--target);
    padding: var(--space-2) var(--space-6);
    border: var(--line) solid transparent;
    border-radius: var(--radius-button);
    color: var(--chalk);
    font: var(--weight-strong) 1.125rem / var(--line-tight) var(--font-text);
    text-align: center;
    text-decoration: none;
  }
  .main {
    background: var(--pay);
  }
  .line {
    border-color: color-mix(in srgb, var(--sage) 60%, transparent);
  }
  .line:hover {
    background: var(--wash);
  }
</style>
