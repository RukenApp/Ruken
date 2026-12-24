<!-- Over the buttons of a post, as on a held picture: what to do instead of pressing one when it could harm a child. Its `id` describes
     them. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";

  let { id, owner }: { id: string; /** The person looking is the Owner, who has nobody to tell. */ owner: boolean } = $props();
  const { held: { harm } } = pickStaffWords(getWords().locale);
</script>

<p {id}>{owner ? harm.postOwner : harm.post}</p>

<style>
  p { margin: 0; color: var(--coral-light); font-weight: var(--weight-strong); line-height: var(--line-tight); }
</style>
