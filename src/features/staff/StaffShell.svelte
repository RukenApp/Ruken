<!-- The frame round every staff page (staff.html .kside and .kmenu): the room list on the left from 1000 px wide, and below
     that a list that slides in from the Rooms button. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { setContext, tick, untrack, type Snippet } from "svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { IconName } from "../../lib/ui/icons.ts";
  import RoomList from "../../lib/ui/RoomList.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { Room } from "./jobs.ts";
  import MeCard from "./MeCard.svelte";
  import { ROOMS, type RoomsShell } from "./RoomsButton.svelte";
  import type { Shell } from "./rooms/shell.browser.ts";
  import { PRESSED, readCounts, type RoomCounts } from "./rooms/waiting.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { isShown } from "../../lib/is-shown.ts";

  let {
    view,
    waiting = {},
    current,
    children,
    sample,
  }: {
    view: Shell;
    /** How many things wait in each room. */ waiting?: RoomCounts;
    current?: string;
    children: Snippet;
    sample?: { open?: true; you?: "rest" | "busy" | "failed" };
  } = $props();
  const w = pickStaffWords(getWords().locale);
  const SOON_MS = 150;
  const icons: Record<Room, IconName> = {
    desk: "home",
    find: "search",
    owner: "star",
    numbers: "bars",
    child_safety: "lock",
    games: "check",
    letters: "mail",
    help: "chat",
    money: "coin",
    money_held: "lock",
    reports: "flag",
    held: "image",
    safety: "lock",
    set_up: "taste",
    ai: "bars",
    people: "you",
    first_week: "star",
    practice: "play",
    how: "info",
    record: "clock",
  };
  /** Read once the page is there and after a press. Until then only child safety is known, which comes with the page. */
  let counts = $derived(waiting);
  const unreported = $derived(counts.child_safety ?? view.unreported?.count ?? 0);
  const rooms = $derived(
    view.rooms.map(({ id, href }) => ({
      id,
      href,
      label: w.rooms[id],
      icon: icons[id],
      ...(id === "child_safety" && unreported
        ? { count: unreported, line: w.childSafety.waits(unreported) }
        : { count: id === "child_safety" ? 0 : (counts[id] ?? 0) }),
    })),
  );
  const job = $derived(view.firstWeek ? w.jobs.firstWeek(w.jobs[view.job].name) : w.jobs[view.job].name);
  const start = untrack(() => sample);
  let open = $state(!!start?.open),
    you = $state(!!start?.you);
  let opener = $state<HTMLElement | null>(null),
    me = $state<HTMLElement>();

  setContext<RoomsShell>(ROOMS, {
    get open() {
      return open;
    },
    show(button) {
      opener = button;
      open = true;
    },
  });

  // Several presses at once are counted once, after the last of them.
  $effect(() => {
    let leaving = new AbortController(),
      soon: ReturnType<typeof setTimeout> | undefined;
    const again = () => {
      clearTimeout(soon);
      leaving.abort();
      const now = (leaving = new AbortController());
      soon = setTimeout(async () => {
        const read = await readCounts(now.signal);
        if (read && !now.signal.aborted) counts = read;
      }, SOON_MS);
    };
    window.addEventListener(PRESSED, again);
    return () => {
      window.removeEventListener(PRESSED, again);
      clearTimeout(soon);
      leaving.abort();
    };
  });

  // The list stays put on a wide screen, so nothing behind it may stay shut away when a tablet is turned.
  $effect(() => {
    const wide = matchMedia("(min-width: 62.5rem)");
    const settle = () => {
      if (wide.matches) open = false;
    };
    wide.addEventListener("change", settle);
    return () => wide.removeEventListener("change", settle);
  });

  function showMe() {
    open = false;
    you = true;
  }
  async function hideMe() {
    you = false;
    await tick();
    // Below 1000 px the list has closed with the button that opened the card in it.
    giveFocus(me && isShown(me) ? me : opener);
  }
</script>

<div class="shell rk-solid" inert={you} data-staff-shell data-state={open ? "open" : "closed"}>
  <RoomList {rooms} {current} {opener} title={w.shell.title} bind:open>
    {#snippet foot()}
      <button bind:this={me} type="button" class="me" onclick={showMe}>
        <span aria-hidden="true"><Face src={view.photo ?? undefined} name={view.name} size="small" /></span>
        <span class="who"><b>{view.name}</b><small>{job}</small></span><Icon name="next" size="small" />
      </button>
    {/snippet}
  </RoomList>
  <div class="page" inert={open}>{@render children()}</div>
</div>
{#if you}<MeCard name={view.name} photo={view.photo} {job} initial={start?.you} onclose={hideMe} />{/if}

<style>
  .shell {
    min-height: 100dvh;
    background: var(--felt);
  }
  .page {
    min-width: 0;
  }
  .me {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target);
    padding: var(--space-2) var(--space-3);
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
    text-align: left;
    cursor: pointer;
  }
  .who {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .who b {
    font-weight: var(--weight-strong);
  }
  .who small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  @media (min-width: 62.5rem) {
    .shell {
      display: grid;
      grid-template-columns: var(--rooms-width) minmax(0, 1fr);
    }
  }
</style>
