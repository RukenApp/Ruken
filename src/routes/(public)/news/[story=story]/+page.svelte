<script lang="ts">
  import floorFifty from "../../../../features/pages/company/art/floor-fifty.jpg";
  import NewsPost from "../../../../features/pages/company/NewsPost.svelte";
  import { posts } from "../../../../features/pages/company/posts.ts";
  import PageHead from "../../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../../lib/words/company/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  // The browser names the picture with the host it came from, and a link preview needs ruken.io's.
  const preview = new URL(floorFifty, "https://ruken.io/").pathname;
  const { news: w } = pickCompanyWords(getWords().locale);
  const post = $derived(posts[data.story]);
  const { title, line } = $derived(w.posts[data.story]);
  const facts = $derived({
    "@type": "NewsArticle",
    headline: title,
    datePublished: post.on,
    image: "https://ruken.io" + (post.pictured ? preview : "/share.png"),
    author: { "@type": "Organization", name: "Ruken", url: "https://ruken.io/" },
  });
</script>

<PageHead
  title={w.postTitle(title)}
  description={line}
  path={`/news/${data.story}`}
  image={post.pictured ? preview : undefined}
  {facts}
/>
<NewsPost id={data.story} />
