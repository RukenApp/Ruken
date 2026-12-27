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

  let { visit = (path: string) => location.assign(path), count, name, inboxCount = 0, money, creator }: {
    inboxCount?: number; visit?: (path: string) => void; count: number | null; name?: string;
    /** The way to Money and what is under it, already written. None for someone it doesn't open for. */
    money?: { title: string; line: string } | null;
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
      <p class="hint">{count ? name + " · " + w.count(count) : w.invite}</p>
    </div>
    <div class="split">
      <Button onclick={() => visit(count ? "/make/new" : "/make")}>{w.add}</Button>
      <a href={resolve("/make")}>{w.games}</a>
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
</section>
