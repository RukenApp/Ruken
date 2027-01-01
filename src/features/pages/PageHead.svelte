<!-- What a public page says about itself outside the page: its tab, its line in search, and the card a shared link shows. -->
<script lang="ts">
  import { page } from "$app/state";
  import { getWords } from "../../lib/ui/words.ts";
  import { jsonLd, type Facts } from "./json-ld.ts";

  let {
    title: name,
    description,
    path,
    image,
    alt,
    clip,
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
    /** An MP4 anyone can watch, for the chats and apps that play one in the card. */
    clip?: string;
    /** What the page tells search engines about itself, in schema.org's words. */
    facts?: Facts;
  } = $props();

  const title = $derived(/^Ruken [-—] | [-—] Ruken$/.test(name) ? name : name + " - Ruken");
  const words = getWords();
  // A page asked for by its language's own address is that address (src/routes/sitemap.xml).
  const own = $derived(words.locale !== "en" && page.url.searchParams.get("lang") === words.locale);
  const canonical = $derived("https://ruken.io" + path.split(/[?#]/)[0] + (own ? "?lang=" + words.locale : ""));
  // Without a picture of its own, a page shows Ruken's name.
  const picture = $derived(new URL(image ?? "share.png", "https://ruken.io").href);
  const { language, region } = new Intl.Locale(words.locale).maximize();
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:site_name" content={words.wordmark.name} />
  <meta property="og:locale" content="{language}_{region}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content={picture} />
  {#if alt}<meta property="og:image:alt" content={alt} />{/if}
  {#if !image}
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
  {/if}
  {#if clip}
    <meta property="og:video" content={new URL(clip, "https://ruken.io").href} />
    <meta property="og:video:type" content="video/mp4" />
  {/if}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={picture} />
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- jsonLd() leaves no character that could end the block. -->
  {#if facts}{@html jsonLd(facts)}{/if}
</svelte:head>
