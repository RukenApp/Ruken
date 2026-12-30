<!-- Help: the chats a person has to answer (staff.html #helpq), waiting longest first. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickHelpDeskWords } from "../../lib/words/helpdesk/index.ts";
  import type { ChatListName, ChatRow, ChatsView } from "./rooms/chats.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { age, dayOf, visit } from "./views.ts";

  let { view, onback }: { view: ChatsView; onback?: () => void } = $props();
  const { locale } = getWords(),
    w = pickHelpDeskWords(locale);
  const lists = $derived(
    (Object.keys(w.lists) as ChatListName[]).map(value => ({
      value,
      label: value === "answered" ? w.lists.answered : w.count(w.lists[value], view.counts[value]),
    })),
  );
  const show = (list: string) => visit("/staff/help" + (list === "nobody" ? "" : "?show=" + list));
  const lineOf = ({ why, says, since, taker, state, at }: ChatRow) =>
    [
      w.why[why],
      since ? w.waiting(age(since, view.now, locale)) : dayOf(at, locale),
      ...(taker === "you" ? [w.takenYou] : taker ? [w.takenBy(taker.name)] : []),
      ...(state === "back" ? [w.wroteBack] : state === "waiting" ? [] : [w[state]]),
      says,
    ].join(" · ");
</script>

<StaffPage {onback} title={w.title} room="help" back="/staff/desk" phase={view.rows.length ? "ready" : "empty"}>
  <p>{w.line}</p>
  <Chips
    label={w.pick}
    chips={lists}
    bind:value={
      () => [view.list],
      ([value]) => {
        if (value) show(value);
      }
    }
  />
  {#if view.rows.length}
    {#if view.list !== "answered"}<small>{w.order}</small>{/if}
    <div class="rows" data-chats={view.list}>
      {#each view.rows as row (row.id)}
        <Row
          icon={row.why === "money" ? "coin" : row.why === "danger" ? "heart" : row.why === "report" ? "flag" : "chat"}
          title={w.person(row.name)}
          line={lineOf(row)}
          fresh={row.why === "danger" || row.state === "back"}
          href={"/staff/help/" + row.id}
        />
      {/each}
    </div>
  {:else}
    <EmptyState icon="check" title={w.none[view.list]} line={w.noneLine[view.list]} />
    {#if view.list === "mine"}<Button variant="quiet" onclick={() => show("nobody")}>{w.see}</Button>{/if}
  {/if}
</StaffPage>

<style>
  .rows {
    padding-inline: var(--space-2);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .rows :global(.row:first-child) {
    border-top: 0;
  }
</style>
