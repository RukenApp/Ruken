<!-- Posts our AI hid until a person looks, over the pictures and links in Held (staff.html #holdp). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import HiddenPostCard from "./HiddenPostCard.svelte";
  import type { HiddenPost, OnPostAsk } from "./rooms/held.browser.ts";

  let {
    posts,
    now,
    owner,
    locks,
    sample,
    onask,
  }: {
    posts: HiddenPost[];
    now: number;
    owner: boolean;
    locks: boolean;
    onask: OnPostAsk;
    /** What the first one shows. */ sample?: "saving" | "failed" | "kept" | "back" | "locked" | "waits" | "gone";
  } = $props();
  const { held: w } = pickStaffWords(getWords().locale);
</script>

<section aria-label={w.filters.posts}>
  <p>{w.postsLine}</p>
  <div>
    {#each posts as post, i (post.id)}<HiddenPostCard
        {post}
        {now}
        {owner}
        {locks}
        {onask}
        sample={i ? undefined : sample}
      />{/each}
  </div>
</section>

<style>
  section {
    display: grid;
    gap: var(--space-4);
  }
  section > p {
    margin: 0;
  }
  div {
    display: grid;
    align-items: start;
    gap: var(--space-4);
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
  }
</style>
