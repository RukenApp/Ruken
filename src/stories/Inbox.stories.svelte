<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { AlertsPage, InboxScreen, type NoticeRow } from "../features/inbox/inbox.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  const { Story } = defineMeta({ title: "Inbox" });
  const at = (minutes: number) => new Date(Date.UTC(2026, 11, 20, 12, -minutes)).toISOString();
  function row(kind: NoticeRow["kind"], minutes: number, data: Partial<NoticeRow> = {}): NoticeRow {
    return {
      kind,
      key: kind + minutes,
      at: at(minutes),
      name: "Pixel Fern",
      photoKey: null,
      href: null,
      game: "Moss Runner",
      slug: "moss-runner",
      targetId: "moss",
      n: 1,
      extra: {},
      ...data,
    };
  }
  const rows = [
    row("parent_answer", 0, { extra: { answer: "yes" } }),
    row("talk_reply", 5, {
      name: "Leo",
      extra: { title: "Is the last boss fair?", quote: "Try the left wall jump, it skips the second phase." },
    }),
    row("ruken_answer", 9, {
      name: null,
      game: null,
      slug: null,
      extra: { by: "Jo", quote: "Your game went live this morning." },
    }),
    row("help_answer", 10, { extra: { quote: "Your save is back. Start the game again." } }),
    row("talk_shared", 15, { name: "Ava", extra: { title: "How do I get across the water?" } }),
    row("review_answer", 60, { extra: { stars: 4, quote: "Thanks! The fix for the frog bug is in version 1.4." } }),
    row("playtest", 120, { game: "Frog Inn", extra: { via: "ask" } }),
    row("wishlist_out", 1440, { game: "Night Lap" }),
    row("review_liked", 1500, { n: 12 }),
    row("talk_liked", 1800, { extra: { title: "Is the last boss fair?", reply: true } }),
    row("game_update", 2880, { extra: { title: "Version 1.4: frog bug fixed, new hat" } }),
    row("follower", 3000, { name: "Sam" }),
    row("follower", 3300, { name: "Leo", href: "/@leo" }),
  ];
  const inbox = { rows, asOf: at(0), seenAt: at(1440), next: "next" };
  const flat = { name: null, game: null, slug: null, targetId: null };
  const clip = { name: null, targetId: "a".repeat(24) };
  const creators = [
    row("creator", 1, { ...clip, extra: { event: "shown" } }),
    row("creator", 2, { ...flat, extra: { event: "streams_on" } }),
    row("creator", 3, { ...clip, extra: { event: "sent_back", reason: "other_game" } }),
    row("creator", 4, { ...clip, extra: { event: "failed", reason: "ours" } }),
    rows[1]!,
    row("creator", 1500, { ...flat, game: "Night Lap", extra: { event: "taken_down", reason: "copied" } }),
    row("creator", 1800, { ...flat, extra: { event: "streams_stopped" } }),
  ];
  const outcomes = [
    row("report_outcome", 5, { ...flat, extra: { kind: "talk", outcome: "taken_down" } }),
    row("refund", 10, { ...flat, extra: { cents: 999 } }),
    row("report_outcome", 1500, { ...flat, extra: { kind: "review", outcome: "left_up" } }),
  ];
  const told = (
    [
      ["page_report_taken_down"],
      ["page_report_left_up"],
      ["page_taken_down", "copied"],
      ["page_back"],
      ["picture_refused", "violence"],
      ["picture_back"],
      ["picture_refused", "copied", true],
      ["picture_back", undefined, true],
      ["link_refused", "unsafe"],
      ["link_back"],
      ["post_hidden"],
      ["post_back"],
      ["message_taken_down", "spam"],
      ["strike", "harassment"],
      ["hold", "hateful"],
      ["hold_lifted"],
      ["appeal_changed"],
      ["appeal_kept"],
    ] as const
  ).map(([kind, reason, banner], i) => row("moderation", i * 200, { ...flat, extra: { told: kind, reason, banner } }));
  const care = (country: string) => ({
    ...inbox,
    rows: [row("care", 5, { ...flat, extra: { country } }), ...rows.slice(1, 3)],
    next: null,
  });
  const long = [
    row("talk_reply", 10, {
      name: "Fern".repeat(15),
      extra: { title: "How do I get across the water?", quote: "Jump!".repeat(28) },
    }),
    row("follower", 20, { name: "Leo", href: "/@leo" }),
    row("follower", 30, { name: "Sam" }),
  ];
  const followed = [
    row("follower", 5, { name: "Twackle", href: "/@twacklepif", following: false }),
    row("follower", 40, { name: "Leo", href: "/@leo", following: true }),
    row("follower", 1500, { name: "Themossyfrogsandlanternsstudioofthenorth", href: "/@mia", following: false }),
    row("follower", 1600, { name: "Sam", href: "/@sam", following: null }),
  ];
  const follow = (item: NoticeRow) => ({ on: !!item.following, phase: "rest" as const, tap: () => undefined });
</script>

{#snippet frame(props: import("svelte").ComponentProps<typeof InboxScreen>, pad = false)}
  <AppShell>
    <main class:pad><InboxScreen {...props} /></main>
    <MenuBar current="inbox" />
  </AppShell>
{/snippet}

<Story asChild name="InboxScreen ready">{@render frame({ state: "ready", inbox })}</Story>
<Story asChild name="InboxScreen seen">{@render frame({ state: "ready", inbox: { ...inbox, seenAt: at(0) } })}</Story>
<Story asChild name="InboxScreen loading">{@render frame({ state: "loading" })}</Story>
<Story asChild name="InboxScreen empty">{@render frame({ state: "empty" })}</Story>
<Story asChild name="InboxScreen nomatch Answers">{@render frame({ state: "nomatch", filter: "answers" })}</Story>
<Story asChild name="InboxScreen nomatch Games">{@render frame({ state: "nomatch", filter: "games" })}</Story>
<Story asChild name="InboxScreen failed">{@render frame({ state: "failed" })}</Story>
<Story asChild name="InboxScreen signedout">{@render frame({ state: "signedout" })}</Story>
<Story asChild name="InboxScreen Show more loading">{@render frame({ state: "ready", inbox, more: "loading" })}</Story>
<Story asChild name="InboxScreen Show more failed">{@render frame({ state: "ready", inbox, more: "failed" })}</Story>
<Story asChild name="InboxScreen pad">{@render frame({ state: "ready", inbox }, true)}</Story>
<Story asChild name="InboxRow following back">
  {@render frame({ state: "ready", inbox: { ...inbox, rows: followed, next: null }, follow })}
</Story>
<Story asChild name="InboxRow creators">
  {@render frame({ state: "ready", inbox: { ...inbox, rows: creators, next: null } })}
</Story>
<Story asChild name="InboxRow report outcomes">
  {@render frame({ state: "ready", inbox: { ...inbox, rows: outcomes, next: null } })}
</Story>
<Story asChild name="InboxRow what Ruken decided">
  {@render frame({ state: "ready", inbox: { ...inbox, rows: told, next: null } })}
</Story>
<Story asChild name="InboxRow our message about help lines">
  {@render frame({ state: "ready", inbox: care("US") })}
</Story>
<Story asChild name="InboxRow our message about help lines, Canada">
  {@render frame({ state: "ready", inbox: care("CA") })}
</Story>
<Story asChild name="InboxRow our message about help lines, Japan">
  {@render frame({ state: "ready", inbox: care("JP") })}
</Story>
<Story asChild name="InboxRow long names, quotes, flat and linked followers">
  {@render frame({ state: "ready", inbox: { ...inbox, rows: long, next: null } })}
</Story>

{#snippet preferences(state: "ready" | "saving" | "failed" | "pad")}
  <AppShell>
    <main class:pad={state === "pad"}>
      <AlertsPage
        alerts={{
          answers: state === "ready" || state === "pad",
          playtests: true,
          wishlist: true,
          updates: false,
          likes: false,
        }}
        initial={state === "saving" || state === "failed" ? { answers: state } : {}}
      />
    </main>
    <MenuBar current="inbox" />
  </AppShell>
{/snippet}

<Story asChild name="AlertsPage ready">{@render preferences("ready")}</Story>
<Story asChild name="AlertsPage saving">{@render preferences("saving")}</Story>
<Story asChild name="AlertsPage failed">{@render preferences("failed")}</Story>
<Story asChild name="AlertsPage pad">{@render preferences("pad")}</Story>

<style>
  .pad :global([data-alert="answers"] button) {
    outline: var(--ring-width) solid var(--ring);
    outline-offset: var(--ring-gap);
  }
  main {
    --menu-clear: calc(var(--menu-item) + 2 * var(--space-2) + var(--menu-gap));
    padding-inline: var(--edge);
    height: calc(100dvh - var(--menu-clear));
    overflow: auto;
  }
  .pad :global(.tile:first-of-type li:first-child a) {
    outline: var(--ring-width) solid var(--ring);
    outline-offset: var(--ring-gap);
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    main {
      --menu-clear: var(--space-1);
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    main {
      --menu-clear: var(--space-1);
      padding-left: calc(var(--rail-width) + 2 * var(--space-5) + var(--edge));
    }
  }
</style>
