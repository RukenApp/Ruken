<!-- Instagram, profile.html#folp -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { SvelteMap, SvelteURLSearchParams } from "svelte/reactivity";
  import { followMaker } from "../actions/actions.browser.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import SearchField from "../../lib/ui/SearchField.svelte";
  import PersonRow from "../../lib/ui/PersonRow.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import type { FollowPage, FollowPerson, FollowTab } from "./ports.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type State = "loading" | "ready" | "empty" | "failed" | "more" | "more-failed" | "no-match";
  let {
    name,
    handle,
    counts,
    initial,
    viewerHandle,
    onclose,
    onlanguage,
    sample,
  }: {
    name: string;
    handle: string;
    counts: Record<FollowTab, number>;
    initial: FollowTab;
    viewerHandle: string | null;
    onclose: () => void;
    onlanguage: () => void;
    sample?: { state: State; people?: FollowPerson[] };
  } = $props();
  const copy = getWords();
  const { follows: words } = pickPeopleWords(copy.locale);
  const tabs = $derived(
    (["followers", "following"] as const).map(value => ({
      value,
      label: words.counted[value](counts[value].toLocaleString(copy.locale), counts[value]),
    })),
  );
  const preview = untrack(() => sample);
  let tab = $state(untrack(() => initial));
  let status = $state<State>(preview?.state ?? "loading");
  let people = $state(preview?.people ?? []);
  let next = $state<string | null>(null);
  let q = $state(preview?.state === "no-match" ? "zzz" : "");
  let panel: HTMLDivElement;
  let request: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout>;
  const changes = new SvelteMap<string, { id: string; state: "saving" | "failed" | "rest"; on: boolean }>();

  async function load(cursor: string | null = null) {
    request?.abort();
    const current = (request = new AbortController());
    const before = cursor ? people.length : 0;
    status = cursor ? "more" : "loading";
    const query = new SvelteURLSearchParams({ tab, q });
    if (cursor) query.set("cursor", cursor);
    try {
      const signal = waitOrLeave(current.signal);
      const response = await fetch("/api/pages/" + handle + "/follows?" + query, { signal });
      if (!response.ok) throw new Error();
      const page: FollowPage = await response.json();
      if (current.signal.aborted) return;
      people = cursor ? [...people, ...page.people] : page.people;
      next = page.next;
      status = people.length ? "ready" : q.trim() ? "no-match" : "empty";
    } catch {
      if (current.signal.aborted) return;
      status = cursor ? "more-failed" : "failed";
    }
    if (cursor) {
      await tick();
      if (!current.signal.aborted)
        giveFocus(
          panel.querySelectorAll<HTMLButtonElement>(".who")[before] ??
            panel.querySelector<HTMLButtonElement>(".failed button"),
        );
    }
  }

  function search(value: string) {
    clearTimeout(timer);
    request?.abort();
    q = value;
    status = "loading";
    if (value) timer = setTimeout(load, 250);
    else void load();
  }

  onMount(() => {
    if (!preview) void load();
    return () => {
      clearTimeout(timer);
      request?.abort();
    };
  });

  // A sticky tab can be behind the title during a scroll. Up from Search always returns to the selected tab.
  function reachTab(event: KeyboardEvent) {
    if (event.key !== "ArrowUp" || !(event.target instanceof HTMLInputElement) || !panel.contains(event.target)) return;
    event.preventDefault();
    panel.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus({ focusVisible: true });
  }

  function signIn() {
    location.assign("/sign-in?next=" + encodeURIComponent("/@" + handle + "?list=" + tab));
  }

  async function toggle(person: FollowPerson) {
    if (person.following === null) return signIn();
    const key = person.handle;
    const previous = changes.get(key);
    if (previous?.state === "saving") return;
    const retry = previous?.state === "failed";
    const id = retry ? previous.id : crypto.randomUUID();
    const on = retry ? previous.on : !(previous?.on ?? person.following);
    changes.set(key, { id, on, state: "saving" });
    try {
      const response = await followMaker(key, id, on);
      if (response.status === 401) return signIn();
      if (!response.ok) throw new Error();
      changes.set(key, { id, on, state: "rest" });
    } catch {
      changes.set(key, { id, on, state: "failed" });
    }
  }
</script>

<svelte:window onkeydowncapture={reachTab} />
<Card open lightFields look="solid" title={name} {onclose} {onlanguage}>
  <div bind:this={panel} data-follows data-state={status}>
    <div class="tabs">
      <Tabs
        {tabs}
        label={name}
        value={tab}
        onchange={value => {
          if ((value === "followers" || value === "following") && value !== tab) {
            tab = value;
            if (!preview) search("");
          }
        }}
      />
    </div>
    {#if status !== "empty" && status !== "failed"}
      <SearchField label={words.search} placeholder={words.search} maxlength={40} value={q} oninput={search} />
    {/if}
    {#if status === "loading"}
      <Skeleton count={5} />
    {:else if status === "failed"}
      <FailedState title={words.failed} line={words.connection} onretry={() => load()} />
    {:else if status === "empty"}
      <EmptyState
        icon="you"
        title={tab === "followers" ? words.noFollowers : words.noFollowing}
        line={tab === "followers" ? words.followersHint : words.followingHint}
      />
    {:else if status === "no-match"}
      <EmptyState
        icon="search"
        title={words.noMatch}
        line={words.spelling}
        action={words.everyone}
        onaction={() => search("")}
      />
    {:else}
      <div>
        {#each people as person (person.handle)}
          {@const change = changes.get(person.handle)}
          <PersonRow
            name={person.name}
            address={"@" + person.handle}
            face={person.photo ?? undefined}
            initial={!person.photo}
            onclick={() => location.assign("/@" + person.handle)}
            state={change?.state}
            following={person.handle === viewerHandle
              ? undefined
              : change
                ? change.state === "rest"
                  ? change.on
                  : !change.on
                : (person.following ?? false)}
            onfollow={() => toggle(person)}
          />
        {/each}
        {#if status === "more"}<Skeleton count={2} />{/if}
      </div>
      {#if status === "more-failed"}
        <FailedState title={words.moreFailed} line={words.connection} onretry={() => load(next)} />
      {:else if next && status === "ready"}
        <LoadMore onmore={() => load(next)} />
      {/if}
    {/if}
  </div>
  {#snippet actions()}
    {#if status !== "failed"}
      <div class="done"><Button wide onclick={onclose}>{copy.common.done}</Button></div>
    {/if}
  {/snippet}
</Card>

<style>
  /* Bits switches tabs on pointer down. Keep the dialog under the pointer through release. */
  :global(dialog.card:has([data-follows])) {
    height: 45rem;
  }
  :global(dialog.card:has([data-follows]) .body) {
    flex: 1 0 auto;
  }
  @media (orientation: portrait) and (min-width: 37.5625rem) {
    :global(dialog.card:has([data-follows])) {
      height: min(60rem, 100dvh - 10rem);
    }
  }
  @media (orientation: portrait) and (max-width: 37.5rem), (max-width: 29.99rem) {
    :global(dialog.card:has([data-follows])) {
      height: 88dvh;
    }
  }
  [data-follows] {
    --inset: var(--space-6);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  .done {
    width: 100%;
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    .done {
      display: none;
    }
  }
  /* Card scrolls through its own padding. Cover that strip with the sticky tab background. */
  .tabs {
    position: sticky;
    top: calc(-1 * var(--inset));
    z-index: var(--layer-top);
    padding-top: var(--inset);
    margin-top: calc(-1 * var(--space-1));
    background: var(--felt);
  }
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    [data-follows] {
      --inset: var(--space-3);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .tabs {
      margin-top: 0;
    }
  }
  [data-follows] :global(.follow:not(.on)) {
    background: var(--pay);
    box-shadow: none;
  }
  .tabs :global(.rk-tabs) {
    max-width: none;
  }
  .tabs :global(.rk-tab) {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .tabs :global(.rk-tab[data-state="active"]) {
    background: var(--chalk);
    color: var(--felt-deep);
  }
  .tabs :global(svg) {
    display: none;
  }
  [data-follows] :global(button),
  [data-follows] :global(input) {
    scroll-margin-top: calc(var(--inset) + var(--target-big));
  }
</style>
