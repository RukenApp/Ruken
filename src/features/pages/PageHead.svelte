<script lang="ts">
  import { jsonLd } from "./json-ld.ts";

  let { title, description, path, image, facts }: {
    title: string;
    description: string;
    path: `/${string}`;
    image?: string;
    /** What the page tells search engines about itself, in schema.org's words. */
    facts?: Record<string, string>;
  } = $props();

  const canonical = $derived("https://ruken.io" + path.split(/[?#]/)[0]);
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:type" content="website" />
  <meta property="og:url" content={canonical} />
  {#if image}<meta property="og:image" content={image.startsWith("/") ? "https://ruken.io" + image : image} />{/if}
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- jsonLd() leaves no character that could end the block. -->
  {#if facts}{@html jsonLd(facts)}{/if}
</svelte:head>
