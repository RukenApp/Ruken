<!-- Over the buttons of a post, as on a held picture: what to do when it could harm a child. Staff press nothing and tell the Owner, who
     never leaves it up. Its `id` describes the buttons. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";

  let { id, owner, hidden = false, down = false }: {
    id: string; /** The person looking is the Owner, who has nobody to tell. */ owner: boolean; /** Nobody else sees the post now. */ hidden?: boolean;
    /** On the card that asks why it comes down, whose one button that is. */ down?: boolean;
  } = $props();
  const { held: { harm } } = pickStaffWords(getWords().locale);
</script>

<p {id}>{!owner ? down ? harm.postDown : harm.post : hidden ? harm.hiddenOwner : harm.postOwner}</p>

<style>
  p { margin: 0; color: var(--coral-light); font-weight: var(--weight-strong); line-height: var(--line-tight); }
</style>
