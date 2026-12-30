<!-- Child safety: what was locked because it could harm a child (staff.html #law.child). The Owner's alone, and with no
     picture on it. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { CaseList } from "./rooms/child-safety.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, timeOf, waited } from "./views.ts";

  let { view, onback }: { view: CaseList; onback?: () => void } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.childSafety,
    creators = pickCreatorDeskWords(locale).childSafety;
  const waits = $derived(view.rows.filter(row => !row.reportedAt && !row.notHarmAt));
  const answered = $derived(view.rows.filter(row => !waits.includes(row)));
  function said({ lockedAt, reportedAt, notHarmAt }: CaseList["rows"][number]) {
    const at = reportedAt ?? notHarmAt ?? lockedAt,
      age = waited(at, view.now, locale);
    // One person can have two on one day, and each link has to say which it opens.
    return [
      reportedAt ? w.reported(age) : notHarmAt ? w.notHarm(age) : w.locked(age),
      dayOf(at, locale),
      timeOf(at, locale),
    ].join(" · ");
  }
</script>

<StaffPage
  title={words.rooms.child_safety}
  room="child_safety"
  back="/staff/desk"
  phase={view.rows.length ? "ready" : "empty"}
  {onback}
>
  {#if view.rows.length}<p>{w.line}</p>{:else}<EmptyState icon="check" title={w.none} line={w.line} />{/if}
  {#each [{ title: w.waiting, rows: waits }, { title: w.answered, rows: answered }] as { title, rows } (title)}
    {#if rows.length}
      <Tile {title}>
        <div>
          {#each rows as row (row.id)}
            <Row
              title={row.stream ? creators.kinds.stream : w.kinds[row.kind]}
              line={w.row(row.name ?? w.cleared, said(row))}
              href={resolve("/staff/child-safety/[id=id]", { id: row.id })}
            />
          {/each}
        </div>
      </Tile>
    {/if}
  {/each}
</StaffPage>
