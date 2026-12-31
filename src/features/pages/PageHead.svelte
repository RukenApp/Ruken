<!-- What a public page says about itself outside the page: its tab, its line in search, and the card a shared link shows. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { jsonLd, type Facts } from "./json-ld.ts";

  let {
    title: name,
    description,
    path,
    image,
    alt,
    facts,
  }: {
    /** The page's own name. Ruken's is added to it, unless it is there already. */
    title: string;
    description: string;
    path: `/${string}`;
    /** A photo or a drawing saved as one: most apps can't show an SVG. */
    image?: string | null;
    /** What the photo is of. */
    alt?: string;
    /** What the page tells search engines about itself, in schema.org's words. */
    facts?: Facts;
  } = $props();

  const title = $derived(/^Ruken [-—] | [-—] Ruken$/.test(name) ? name : name + " - Ruken");
  const canonical = $derived("https://ruken.io" + path.split(/[?#]/)[0]);
  const picture = $derived(new URL(image ?? "icon.png", "https://ruken.io").href);
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:site_name" content={getWords().wordmark.name} />
  <meta property="og:type" content="website" />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content={picture} />
  {#if alt}<meta property="og:image:alt" content={alt} />{/if}
  <!-- The icon is square, so it gets the small card. -->
  <meta name="twitter:card" content={image ? "summary_large_image" : "summary"} />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={picture} />
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- jsonLd() leaves no character that could end the block. -->
  {#if facts}{@html jsonLd(facts)}{/if}
</svelte:head>
