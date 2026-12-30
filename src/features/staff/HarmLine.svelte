<!-- Over the buttons of a post while nobody can lock one, as on a held picture: what to do when it could harm a child. Staff hide it and
     tell the Owner, who reports it. Its address is here to copy, and never its words: once it is
     down, that address opens for the Owner alone. Its `id` describes the buttons. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { harmOfPost, type Beside } from "./views.ts";

  let {
    id,
    owner,
    beside,
    address,
  }: {
    id: string;
    /** The person looking is the Owner, who has nobody to tell. */ owner: boolean;
    beside: Beside;
    /** Where it is. What is hidden already waits in Held. */ address?: string | null;
  } = $props();
  const {
    held: { harm },
  } = pickStaffWords(getWords().locale);
</script>

<p {id}>{harmOfPost(harm, { owner }, beside)}</p>
{#if address}<code>{address}</code>{/if}

<style>
  p {
    margin: 0;
    color: var(--coral-light);
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
  code {
    overflow-wrap: anywhere;
    user-select: all;
  }
</style>
