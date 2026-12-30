<!-- Xbox Game Pass, studio.html#throwq -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { post } from "./answers.ts";

  let {
    slug,
    id,
    what = "extras",
    change = false,
    off = false,
    ask = false,
    ongone,
  }: {
    slug: string;
    id: string;
    what?: "extras" | "achievements";
    /** The change beside one that players have goes, and that one stays. */ change?: boolean;
    /** Something else is being saved. */ off?: boolean;
    /** For the catalogue: the card is open. */ ask?: boolean;
    ongone: () => void;
  } = $props();
  const { locale } = getWords(),
    { extra, achievements, failed } = pickSellingWords(locale),
    { studio } = pickMakerWords(locale);
  const words = $derived(what === "extras" ? extra : achievements),
    label = $derived(change ? words.removeChange : words.remove);
  let asking = $state(untrack(() => ask)),
    busy = $state(false),
    problem = $state("");

  async function remove() {
    if (busy) return;
    busy = true;
    problem = "";
    try {
      await post("/api/make/" + slug + "/" + what + "/" + id, {}, failed, undefined, "DELETE");
      asking = false;
      ongone();
    } catch (e) {
      problem = e instanceof Error ? e.message : failed;
    }
    busy = false;
  }
</script>

<Button variant="remove" state={off || busy ? "disabled" : "rest"} onclick={() => (asking = true)}>{label}</Button>
<ConfirmCard
  bind:open={asking}
  question={change ? words.removeChangeAsk : words.removeAsk}
  line={studio.lost}
  yes={label}
  keep={studio.keep}
  danger
  error={problem || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={studio.saving}
  onyes={remove}
/>
