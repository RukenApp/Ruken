<!-- Linktree settings, studio.html#studiohome: the studio's own rooms beside Your games -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Row from "../../../lib/ui/Row.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHistoryWords } from "../../../lib/words/history/index.ts";
  import { pickUsingWords } from "../../../lib/words/using/index.ts";
  import { kept } from "../../profiles/profiles.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    name,
    games,
    keys,
    address = null,
    github = false,
    team,
    start = false,
    history = true,
    did = false,
    notices = null,
  }: {
    name: string;
    games: number;
    keys: number;
    /** The page's address, for whoever may change it. */ address?: string | null;
    /** New files on GitHub go by themselves. */ github?: boolean;
    /** Its people, and how many were asked and haven't answered. Null for someone's own games. */ team: {
      id: string;
      names: string;
      people: number;
      asked: number;
    } | null;
    /** They may start a studio with a team. */ start?: boolean;
    /** Not for someone who only sees numbers. */ history?: boolean;
    /** Who did what as the studio, for its Owners and the people who can edit. */ did?: boolean;
    /** The way to what Ruken emails them about, already written. None for someone it isn't for. */ notices?: {
      title: string;
      line: string;
    } | null;
  } = $props();
  const w = pickHistoryWords(getWords().locale).rooms;
  const { did: u } = pickUsingWords(getWords().locale);
  const to = (path: `/make/${string}`) => resolve(kept(path) as PathnameWithSearchOrHash);
</script>

<RoomTop href="/make" label={w.back} />
<section class="studio rk-solid" id="studiohome" data-state="ready">
  <div class="group">
    <h1>{name}</h1>
    <p class="hint">{w.studio(team?.people ?? 1, games)}</p>
  </div>
  <div class="rooms">
    {#if address}<Row icon="edit" title={w.page} line={"ruken.io/@" + address} href={to("/make/page")} />{/if}
    {#if team}<Row
        icon="you"
        title={w.team}
        line={w.asked(team.names, team.asked)}
        href={resolve("/studio/team/[studio=id]", { studio: team.id })}
      />
    {:else if start}<Row icon="you" title={w.team} line={w.start} href={resolve("/studio/switch")} />{/if}
    <Row
      icon="code"
      title={w.helpers}
      line={w.keys(keys) + (github ? " · " + w.github : "")}
      href={to("/make/studio/keys")}
    />
    {#if history}<Row icon="clock" title={w.history} line={w.historyLine} href={to("/make/studio/history")} />{/if}
    {#if did}<Row icon="clock" title={u.title} line={u.way} href={to("/make/studio/did")} />{/if}
    {#if notices}<Row icon="bell" title={notices.title} line={notices.line} href={resolve("/studio/notices")} />{/if}
  </div>
</section>

<style>
  .rooms {
    display: grid;
    gap: var(--space-3);
  }
  .rooms > :global(.row) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-2) var(--space-3);
    padding-inline: var(--space-4);
    margin: 0;
    border-radius: var(--radius-tile);
  }
</style>
