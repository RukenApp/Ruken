<!-- Xbox Game Pass, studio.html#home -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Dot from "../../lib/ui/Dot.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let { visit = (path: string) => location.assign(path), count, name, inboxCount = 0, money, creator, looks = false, studios = null, notices = null }: {
    /** They only see numbers in the studio they work in. */ looks?: boolean; /** The way to their studios, already written. None for someone on no team. */ studios?: string | null;
    inboxCount?: number; visit?: (path: string) => void; count: number | null; name?: string;
    /** The way to Money and what is under it, already written. None for someone it doesn't open for. */
    money?: { title: string; line: string } | null;
    /** The way to what Ruken emails them about, already written. None for someone it isn't for. */
    notices?: { title: string; line: string } | null;
    /** The same for the Creator studio, and what waits there for a check. */
    creator?: { title: string; line: string; waiting: string | null } | null;
  } = $props();
  const { studio: w, inbox } = pickMakerWords(getWords().locale);
</script>

<RoomTop />
<section id="home" class="studio rk-solid" class:newmem={count === 0} class:signedout={count === null}
  data-state={count === null ? "signed-out" : count ? "ready" : "new"}>
  <h1>{w.title}</h1>
  {#if inboxCount > 0}<a href={resolve("/make/inbox")}>{inbox.count(inboxCount)}</a>{/if}
  <div class="panel stack">
    <div class="group">
      <h2>{w.maker}</h2>
      <p class="hint">{count || studios ? name + " · " + w.count(count ?? 0) : w.invite}</p>
    </div>
    <div class="split">
      {#if !looks}<Button onclick={() => visit(count ? "/make/new" : "/make")}>{w.add}</Button>{/if}
      <a href={resolve("/make")}>{w.games}</a>
      {#if studios}<a href={resolve("/studio/switch")}>{studios}</a>{/if}
    </div>
  </div>
  {#if creator}
    <a class="panel tile" href={resolve("/studio/creator")} data-creator="tile">
      <Icon name="camera" /><span class="group"><b>{creator.title}</b>{#if creator.line}<span class="hint">{creator.line}</span>{/if}{#if creator.waiting}<span class="hint"><Dot /> {creator.waiting}</span>{/if}</span><Icon name="next" size="small" />
    </a>
  {/if}
  {#if money}
    <a class="panel tile" href={resolve("/studio/money")} data-money="row">
      <Icon name="coin" /><span class="group"><b>{money.title}</b><span class="hint">{money.line}</span></span><Icon name="next" size="small" />
    </a>
  {/if}
  {#if notices}
    <a class="panel tile" href={resolve("/studio/notices")} data-notices="row">
      <Icon name="bell" /><span class="group"><b>{notices.title}</b><span class="hint">{notices.line}</span></span><Icon name="next" size="small" />
    </a>
  {/if}
</section>
