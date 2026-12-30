<!-- Xbox Game Pass, studio.html#check and #r-page -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { partOf } from "../games/games.browser.ts";
  import { editPath, type Summary } from "./rooms.ts";
  import { saidOf } from "./said.ts";

  let {
    slug,
    answers: a,
    from,
    edits = false,
  }: {
    slug: string;
    answers: Summary;
    from: "check" | "page";
    /** Who looks can edit, and its files are an Owner's. */ edits?: boolean;
  } = $props();
  const words = getWords();
  const maker = pickMakerWords(words.locale),
    { rooms: r, studio: w } = maker;
  const rows = $derived(saidOf(a, words, maker));
</script>

<div class="panel sheet">
  {#each rows as [part, label, value] (part)}
    {@const missing = a.missing && partOf(a.missing) === part}
    <div class="row" data-state={missing ? "missing" : "ready"}>
      <div class="group"><b>{label}</b><span class="hint">{missing ? w.state.draft : value || r.none}</span></div>
      {#if !edits || (part !== "files" && part !== "other_websites")}<a
          class="act"
          href={resolve(editPath(slug, part, from))}
          aria-label={w.change + " " + label}
        >
          {w.change}
        </a>{/if}
    </div>
  {/each}
</div>
