<!-- What people wrote to Ruken from /contact, with an account or without: what waits, with the nearest time to keep first, and what
     was answered. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { LetterList, LetterRow } from "./rooms/letters.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { momentOf, waited } from "./views.ts";

  let { view, onback }: { view: LetterList; onback?: () => void } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    w = words.letters;
  const waits = $derived(view.rows.filter(({ answeredAt }) => !answeredAt)),
    answered = $derived(view.rows.filter(({ answeredAt }) => answeredAt));
  const said = ({ at, dueAt, answeredAt, outcome }: LetterRow) =>
    answeredAt && outcome
      ? `${w.outcomes[outcome].did} · ${waited(answeredAt, view.now, locale)}`
      : [
          w.came(waited(at, view.now, locale)),
          ...(dueAt ? [Date.parse(dueAt) < view.now ? w.late : w.due(momentOf(dueAt, locale))] : []),
        ].join(" · ");
</script>

<StaffPage
  title={words.rooms.letters}
  room="letters"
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
              title={w.kinds[row.kind]}
              line={said(row)}
              fresh={!row.answeredAt && !!row.dueAt}
              href={resolve("/staff/letters/[id=id]", { id: row.id })}
            />
          {/each}
        </div>
      </Tile>
    {/if}
  {/each}
</StaffPage>
