<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { RukenChat, type Chat, type ChatMessage } from "../features/helpchat/helpchat.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  const { Story } = defineMeta({ title: "HelpChat" });
  const now = Date.parse("2026-12-18T13:00Z");
  const message = (
    id: string,
    from: ChatMessage["from"],
    words: string,
    more: Partial<ChatMessage> = {},
  ): ChatMessage => ({
    id,
    from,
    words,
    at: "2026-12-18T12:30:00.000Z",
    name: null,
    page: null,
    reported: false,
    ...more,
  });
  const asked = message("1", "member", "My code never came. I tried it twice.");
  const helped = message("2", "helper", "Check the phone number is right.\nThen tap Send it again.", {
    page: { href: "/help/acode", title: "I didn't get my code" },
  });
  const answered = message(
    "3",
    "person",
    "It was stuck on our side. It's fixed now, so tap Send it again and it'll come.",
    { name: "Jo" },
  );
  const make = (state: Chat["state"], messages: ChatMessage[], more: Partial<Chat> = {}): Chat => ({
    id: "example",
    state,
    asks: false,
    has: null,
    danger: false,
    country: "US",
    closed: false,
    messages,
    ...more,
  });
  const helper = make("helper", [asked, helped]),
    waiting = make("waiting", [asked, helped]),
    person = make("answered", [asked, helped, answered], { has: "Jo" });
  const long = "My save is gone after the update and I had played for eleven hours. ".repeat(5).trim();
</script>

{#snippet chat(
  data: Chat | null,
  initial?: import("svelte").ComponentProps<typeof RukenChat>["initial"],
  draft = "",
  failed = false,
)}
  <AppShell>
    <main><RukenChat chat={data} {now} {initial} {draft} {failed} /></main>
    <!-- The native modal makes the surrounding menu inert in the app. -->
    <div inert={initial?.startsWith("report")}><MenuBar current="inbox" /></div>
  </AppShell>
{/snippet}

<Story asChild name="RukenChat new">{@render chat(null)}</Story>
<Story asChild name="RukenChat new, typed">{@render chat(null, undefined, long)}</Story>
<Story asChild name="RukenChat new, sending">{@render chat(null, "sending", "My code never came.")}</Story>
<Story asChild name="RukenChat new, not sent">{@render chat(null, "not-sent", "My code never came.")}</Story>
<Story asChild name="RukenChat loading">{@render chat(null, "loading")}</Story>
<Story asChild name="RukenChat failed">{@render chat(null, undefined, "", true)}</Story>
<Story asChild name="RukenChat thinking">{@render chat(make("helper", [asked], { asks: true }), "thinking")}</Story>
<Story asChild name="RukenChat no answer">{@render chat(make("helper", [asked], { asks: true }), "no-answer")}</Story>
<Story asChild name="RukenChat helper">{@render chat(helper)}</Story>
<Story asChild name="RukenChat writing">{@render chat(helper, "writing", "I did that and it still")}</Story>
<Story asChild name="RukenChat waiting">{@render chat(waiting)}</Story>
<Story asChild name="RukenChat Jo has it">{@render chat({ ...waiting, has: "Jo" })}</Story>
<Story asChild name="RukenChat danger">
  {@render chat(make("waiting", [message("1", "member", "I don't want to be here any more")], { danger: true }))}
</Story>
<Story asChild name="RukenChat answered">{@render chat(person)}</Story>
<Story asChild name="RukenChat long">
  {@render chat(make("answered", [message("1", "member", long), helped, message("4", "member", long), answered]))}
</Story>
<Story asChild name="RukenChat fixed">{@render chat({ ...person, state: "done" })}</Story>
<Story asChild name="RukenChat closed">{@render chat({ ...person, state: "done", closed: true })}</Story>
<Story asChild name="RukenChat report">{@render chat(helper, "report")}</Story>
<Story asChild name="RukenChat reported">{@render chat(helper, "reported")}</Story>
<Story asChild name="RukenChat report failed">{@render chat(helper, "report-failed")}</Story>

<style>
  main {
    --menu-clear: calc(var(--menu-item) + 2 * var(--space-2) + var(--menu-gap));
    padding-inline: var(--edge);
    height: calc(100dvh - var(--menu-clear));
    overflow: auto;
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
