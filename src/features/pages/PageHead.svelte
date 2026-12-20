<script lang="ts">
  let { title, description, path, image }: {
    title: string;
    description: string;
    path: `/${string}`;
    image?: string;
  } = $props();

  const pathname = $derived(path.split(/[?#]/)[0]);
  const canonical = $derived("https://ruken.io" + (pathname === "/about" ? "/" : pathname));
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
</svelte:head>
