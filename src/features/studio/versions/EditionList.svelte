<!-- The versions of a game that players pick from: the one for everyone first, and the rest with what each still needs. Xbox Game
     Pass, studio.html#q-files.edition -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickEditionWords } from "../../../lib/words/editions/index.ts";
  import { EDITION_LOOKS, type MyEdition } from "./edition.ts";

  let {
    slug,
    editions,
    from,
  }: {
    slug: string;
    /** Null when they didn't load. */ editions: MyEdition[] | null;
    /** The branch the one for everyone comes from, or null for the main one. Nothing when its files don't come from GitHub. */ from?:
      string | null;
  } = $props();
  const words = getWords(),
    { card: w, page } = pickEditionWords(words.locale);
  const base = $derived("/make/" + slug + "/versions");
  const branch = (name: string | null) => (name ? w.from(name) : w.main);
  const line = ({ files, adults }: MyEdition) =>
    [files.zip ?? (files.repo ? [w.its, branch(files.branch)].join(" · ") : w.noFiles), adults ? w.adults : w.all].join(
      " · ",
    );
  const pill = { draft: page.draft, waiting: page.waiting, sent_back: page.sentBack, live: page.live };
</script>

<section class="panel sheet" data-editions>
  <h2>{w.title}</h2>
  <div class="row">
    <div class="group">
      <b>{w.everyone}</b><span class="hint">
        {[w.these, ...(from === undefined ? [] : [branch(from)])].join(" · ")}
      </span>
    </div>
  </div>
  {#each editions ?? [] as one (one.code)}
    <div class="row" data-edition={one.code}>
      <div class="group">
        <b>{one.name}</b><span class="hint">{line(one)}</span>
        <div><StatePill kind={EDITION_LOOKS[one.state]} word={pill[one.state]} /></div>
      </div>
      <a href={resolve(`${base}/${one.code}`)} aria-label={w.changeOf(one.name)}>{w.change}</a>
    </div>
    {#if !one.age}
      <div class="row">
        <div class="group">
          <b>{w.ages(one.name)}</b><span class="hint">{one.adults ? w.must : page.agesNone}</span>
        </div>
        <a href={resolve(`${base}/${one.code}/ages`)} aria-label={w.answer + ": " + w.ages(one.name)}>{w.answer}</a>
      </div>
    {/if}
  {/each}
  {#if editions}<div class="row"><a href={resolve(base + "/add")}><Icon name="plus" size="small" />{w.add}</a></div>
  {:else}<FieldError text={w.failed} />{/if}
  <p class="hint">{w.line}</p>
</section>
