<!-- Xbox Game Pass, studio.html#langs -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Spinner from "../../../lib/ui/Spinner.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickChangesWords } from "../../../lib/words/changes/index.ts";
  import { pickLanguagesWords } from "../../../lib/words/gamelanguages/index.ts";
  import { allLanguages, leftIn, type MyLanguage } from "../../languages/languages.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import AddLanguage from "./AddLanguage.svelte";
  import { LOOKS, whileTranslating } from "./looks.svelte.ts";
  import "../studio.css";

  let {
    visit = (path: string) => location.assign(path),
    refresh,
    slug,
    name,
    languages,
    ai,
    off = false,
    adding = false,
  }: {
    visit?: (path: string) => void;
    /** Loads the page again. Nothing in the catalogue. */ refresh?: () => Promise<void>;
    slug: string;
    name: string;
    /** Null when they didn't load. */ languages: MyLanguage[] | null;
    /** Whether our AI writes the first try. */ ai: boolean;
    /** Their game is off Ruken, so they can only be read. */ off?: boolean;
    /** For the catalogue: the card is open. */ adding?: boolean;
  } = $props();
  const { locale } = getWords(),
    w = pickLanguagesWords(locale),
    changes = pickChangesWords(locale);
  const base = $derived("/make/" + slug),
    room = $derived(base + "/languages");
  let open = $state(untrack(() => adding)),
    trying = $state(false);
  whileTranslating(
    () => !!languages?.some(one => one.translating),
    () => refresh,
  );

  async function retry() {
    trying = true;
    await refresh?.();
    trying = false;
  }
  /** Where our AI writes, the list says so. Where it doesn't, the maker goes on to write. */
  async function added(code: string) {
    if (!ai || !refresh) return visit(room + "/" + code);
    open = false;
    await refresh();
  }
  function lineOf(one: MyLanguage) {
    const { left, blank } = leftIn(one);
    if (one.translating) return w.row.translating;
    if (one.state === "waiting") return w.row.seen;
    if (one.state === "live") return left ? w.row.fresh(left) : w.row.done;
    if (one.state === "sent_back") return w.row.back;
    if (blank) return one.aiFailed ? w.row.aiFailed(blank) : w.row.blank(blank);
    return left ? w.row.ai(left) : w.row.send;
  }
</script>

<RoomTop href={base} label={name} />
<section id="langs" class="studio rk-solid" data-languages-room data-state={languages ? "ready" : "failed"}>
  <div class="head">
    <h1>{w.title}</h1>
    <p class="hint">{w.lede}</p>
    {#if languages && !off && languages.length < allLanguages.length}<Button onclick={() => (open = true)}>
        <Icon name="plus" size="small" />{w.add}
      </Button>{/if}
  </div>
  {#if off}<p class="panel" data-closed>{w.gameOff}</p>{/if}
  {#if !languages}
    <FailedState title={w.failed} line={w.connection} {trying} onretry={retry} />
  {:else}
    <ul class="panel list">
      <li class="language">
        <span class="words"><b>{w.english.name}</b><span class="hint">{w.english.line}</span></span><StatePill
          kind="retired"
          word={w.english.pill}
        />
      </li>
      {#each languages as one (one.code)}
        {@const look = LOOKS[one.state]}
        <li>
          <a class="language" href={resolve(`${room}/${one.code}`)} data-language={one.code} data-listing={look[0]}>
            <span class="words">
              <b lang={one.code} dir="auto">{one.name}</b><span class="hint">{lineOf(one)}</span>
            </span>
            {#if one.translating}<Spinner />
            {:else if one.ask}<StatePill
                kind={one.ask.back ? "sentBack" : "waiting"}
                word={one.ask.back ? changes.mine.back(one.ask.back.by) : changes.mine.draftAsked}
              />
            {:else if one.state === "draft"}<span class="go">
                {one.lines.some(line => line.to === null) ? w.row.write : w.row.look}
              </span>
            {:else}<StatePill kind={look[1]} word={w.state[one.state]} />{/if}
            <Icon name="next" size="small" />
          </a>
        </li>
      {/each}
    </ul>
    <p class="hint">{ai ? w.foot.ai : w.foot.own}</p>
  {/if}
</section>
{#if languages}<AddLanguage bind:open {slug} {ai} has={languages.map(({ code }) => code)} onadded={added} />{/if}

<style>
  .head {
    display: grid;
    gap: var(--space-2) var(--space-4);
  }
  .list {
    display: grid;
    margin: 0;
    padding-block: var(--space-2);
    list-style: none;
  }
  li + li {
    border-top: var(--thin-line) solid var(--wash);
  }
  /* Three classes, so `.studio a` doesn't shrink it to its words. */
  .studio .list .language {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target);
    padding: var(--space-3) 0;
    color: var(--chalk);
    font-weight: var(--weight-text);
    text-decoration: none;
  }
  .words {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }
  .language b {
    font-size: var(--text-lg);
    font-weight: var(--weight-strong);
  }
  .go {
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
  /* On a phone, longer words for how far it is leave the name no room beside them, so they go under it. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .studio .list .language:not(:lang(en)) {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .language:not(:lang(en)) > :global(:nth-child(2)) {
      grid-area: 2 / 1;
      justify-self: start;
    }
    .language:not(:lang(en)) > :global(:nth-child(3)) {
      grid-area: 1 / 2 / span 2;
    }
  }
  @media (min-width: 37.5625rem) {
    .head {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
    }
    .head p {
      grid-row: 2;
      grid-column: 1 / -1;
    }
  }
</style>
