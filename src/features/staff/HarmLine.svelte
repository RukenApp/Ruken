<!-- Over the buttons of a post while nobody can lock one, as on a held picture: what to do when it could harm a child. Staff hide it and
     tell the Owner, who reports it. No staff page opens a post that was taken down, so its address is
     here to copy, and never its words. Its `id` describes the buttons. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { harmOfPost } from "./views.ts";

  let { id, owner, post }: {
    id: string; /** The person looking is the Owner, who has nobody to tell. */ owner: boolean;
    /** A post that is still up. Without it, nobody else sees the post now. */ post?: { kind: string; id: string };
  } = $props();
  const { held: { harm } } = pickStaffWords(getWords().locale);
  const address = $derived(post && !owner && `/staff/reports/post/${post.kind}/${post.id}`);
</script>

<p {id}>{harmOfPost(harm, { owner, hidden: !post })}</p>
{#if address}<code>{address}</code>{/if}

<style>
  p { margin: 0; color: var(--coral-light); font-weight: var(--weight-strong); line-height: var(--line-tight); }
  code { overflow-wrap: anywhere; user-select: all; }
</style>
