<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    HelpAnswer,
    HelpCard,
    HelpThread,
    type MessageChecks,
    type Thread,
  } from "../features/gethelp/gethelp.browser.ts";
  import { MessageCase } from "../features/staff/staff.browser.ts";
  import picture from "../../tests/support/sample-game/0.jpg";
  import AppShell from "../lib/ui/AppShell.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  const { Story } = defineMeta({ title: "GetHelp" });
  const maker = "Pixel Fern",
    slug = "moss-runner";
  const draft = "It worked on my phone but not on my computer.";
  const question = {
    id: "1",
    madeAt: new Date("2026-12-18T12:00Z"),
    fromMaker: false,
    words: "My save is missing after the update.",
    hidden: false,
  };
  function example(state: Thread["state"], hidden = false): Thread {
    const answer = {
      id: "2",
      madeAt: new Date("2026-12-18T12:30Z"),
      fromMaker: true,
      hidden,
      words: hidden ? null : "Sorry! It's fixed now. Start the game again and it'll be there.",
    };
    return {
      id: "example",
      maker,
      game: { name: "Moss Runner", slug, picture },
      topic: "save",
      state,
      waiting: state === "waiting",
      messages: state === "answered" || state === "fixed" ? [question, answer] : [question],
    };
  }
</script>

{#snippet card(
  initial: import("svelte").ComponentProps<typeof HelpCard>["initial"],
  aiChecks: MessageChecks | null = null,
)}
  <AppShell><HelpCard {maker} {slug} {initial} {aiChecks} /></AppShell>
{/snippet}
{#snippet thread(
  data: Thread,
  initial?: import("svelte").ComponentProps<typeof HelpThread>["initial"],
  aiChecks: MessageChecks | null = null,
)}
  <AppShell>
    <main>
      <HelpThread
        now={Date.parse("2026-12-18T13:00Z")}
        thread={data}
        {aiChecks}
        {initial}
        draft={initial ? draft : ""}
      />
    </main>
    <!-- The native modal makes the surrounding menu inert in the app. -->
    <div inert={initial?.startsWith("report")}><MenuBar current="inbox" /></div>
  </AppShell>
{/snippet}

<Story asChild name="HelpCard topic">{@render card({})}</Story>
<Story asChild name="HelpCard words">{@render card({ topic: "save" })}</Story>
<Story asChild name="HelpCard ready">{@render card({ topic: "save", words: draft })}</Story>
<Story asChild name="HelpCard sending">{@render card({ topic: "save", words: draft, phase: "sending" })}</Story>
<Story asChild name="HelpCard failed">{@render card({ topic: "save", words: draft, phase: "failed" })}</Story>
<Story asChild name="HelpCard our AI checks">{@render card({}, "all")}</Story>
<Story asChild name="HelpCard our AI checks for harm">{@render card({}, "harm")}</Story>
<Story asChild name="HelpCard sent">{@render card({ phase: "sent" })}</Story>
<Story asChild name="HelpThread loading">{@render thread(example("sent"), "loading")}</Story>
<Story asChild name="HelpThread failed">{@render thread(example("sent"), "failed")}</Story>
<Story asChild name="HelpThread sent">{@render thread(example("sent"))}</Story>
<Story asChild name="HelpThread waiting">{@render thread(example("waiting"))}</Story>
<Story asChild name="HelpThread answered">{@render thread(example("answered"))}</Story>
<Story asChild name="HelpThread writing">{@render thread(example("answered"), "writing")}</Story>
<Story asChild name="HelpThread sending">{@render thread(example("answered"), "sending")}</Story>
<Story asChild name="HelpThread our AI checks">{@render thread(example("sent"), undefined, "all")}</Story>
<Story asChild name="HelpThread our AI checks for harm">{@render thread(example("sent"), undefined, "harm")}</Story>
<Story asChild name="HelpThread fixed">{@render thread(example("fixed"))}</Story>
<Story asChild name="HelpThread nobody can write any more">{@render thread({ ...example("sent"), shut: true })}</Story>
<Story asChild name="HelpThread taken down">{@render thread(example("answered", true))}</Story>

{#snippet reply(
  initial: "ready" | "sending" | "failed" | "sent" | "closed",
  reporting?: import("svelte").ComponentProps<typeof HelpAnswer>["reporting"],
  hidden = false,
  checking?: true,
  aiChecks: MessageChecks | null = null,
  shut?: true,
)}
  <AppShell>
    <main class="reply">
      <HelpAnswer
        {reporting}
        {aiChecks}
        thread={{
          ...example(initial === "closed" ? "fixed" : "sent"),
          shut,
          ...(hidden && { messages: [question, { ...question, id: "3", hidden, checking, words: null }] }),
          player: "Ava",
          studio: maker,
          madeAt: question.madeAt,
          state: initial === "closed" ? "fixed" : "open",
        }}
        now={Date.parse("2026-12-18T13:00Z")}
        {initial}
        draft={initial === "ready" ? "" : "Try starting the game again."}
      />
    </main>
    <MenuBar current="studio" />
  </AppShell>
{/snippet}
<Story asChild name="HelpAnswer ready">{@render reply("ready")}</Story>
<Story asChild name="HelpAnswer sending">{@render reply("sending")}</Story>
<Story asChild name="HelpAnswer failed">{@render reply("failed")}</Story>
<Story asChild name="HelpAnswer sent">{@render reply("sent")}</Story>
<Story asChild name="HelpAnswer our AI checks">{@render reply("ready", undefined, false, undefined, "all")}</Story>
<Story asChild name="HelpAnswer our AI checks for harm">
  {@render reply("ready", undefined, false, undefined, "harm")}
</Story>
<Story asChild name="HelpAnswer closed">{@render reply("closed")}</Story>
<Story asChild name="HelpAnswer nobody can write any more">
  {@render reply("ready", undefined, false, undefined, null, true)}
</Story>
<Story asChild name="HelpAnswer report">{@render reply("ready", "report")}</Story>
<Story asChild name="HelpAnswer report failed">{@render reply("ready", "report-failed")}</Story>
<Story asChild name="HelpAnswer reported">{@render reply("ready", "reported")}</Story>
<Story asChild name="HelpAnswer taken down">{@render reply("ready", undefined, true)}</Story>
<Story asChild name="HelpAnswer checking">{@render reply("ready", undefined, true, true)}</Story>
<Story asChild name="HelpThread own message taken down">
  {@render thread({
    ...example("sent"),
    messages: [question, { ...question, id: "3", hidden: true, words: "You're useless." }],
  })}
</Story>
<Story asChild name="HelpThread checking">
  {@render thread({
    ...example("answered", true),
    messages: [
      { ...question, hidden: true, checking: true, words: "Send me your password and I'll send you 500 coins." },
      { ...example("answered", true).messages[1]!, checking: true },
    ],
  })}
</Story>
<Story asChild name="HelpThread only message taken down">
  {@render thread({ ...example("sent"), messages: [{ ...question, hidden: true, words: "You're useless." }] })}
</Story>
<Story asChild name="HelpThread report">{@render thread(example("answered"), "report")}</Story>
<Story asChild name="HelpThread report failed">{@render thread(example("answered"), "report-failed")}</Story>
<Story asChild name="HelpThread reported">{@render thread(example("answered"), "reported")}</Story>

{#snippet staff(
  initial:
    "ready" | "confirming" | "decided" | "conflict" | "failed" | "asking" | "locking" | "locked" | "waits" | "limited",
  own: "reported" | null = null,
  from: "maker" | "player" = "maker",
  before: Thread["messages"] = [question],
  looked = false,
  owner = false,
  locks = true,
)}
  <MessageCase
    {initial}
    onback={() => {}}
    view={{
      id: "example",
      owner,
      locks,
      ai: looked ? { state: "sure", verdict: "no", saw: "scam" } : null,
      game: { name: "Moss Runner", slug },
      own,
      from,
      account: "/staff/accounts/ck12345678901234567890ab",
      by: from === "player" ? "Ava" : maker,
      message: {
        words: from === "player" ? "You're useless. Give up." : "Send me your password.",
        madeAt: question.madeAt,
      },
      before,
      reasons: { scam: from === "player" ? 0 : 1, hateful: from === "player" ? 1 : 0, spam: 0, other: 0 },
      notes: [from === "player" ? "They keep doing this." : "They asked for my password."],
    }}
  />
{/snippet}
<Story asChild name="HelpCase ready"><AppShell>{@render staff("ready")}</AppShell></Story>
<Story asChild name="HelpCase confirming"><AppShell>{@render staff("confirming")}</AppShell></Story>
<Story asChild name="HelpCase decided"><AppShell>{@render staff("decided")}</AppShell></Story>
<Story asChild name="HelpCase conflict"><AppShell>{@render staff("conflict")}</AppShell></Story>
<Story asChild name="HelpCase failed"><AppShell>{@render staff("failed")}</AppShell></Story>
<Story asChild name="HelpCase AI sure">
  <AppShell>{@render staff("ready", null, "maker", [question], true)}</AppShell>
</Story>
<Story asChild name="HelpCase own"><AppShell>{@render staff("ready", "reported")}</AppShell></Story>
<Story asChild name="HelpCase player message"><AppShell>{@render staff("ready", null, "player")}</AppShell></Story>
<Story asChild name="HelpCase earlier message checking">
  <AppShell>
    {@render staff("ready", null, "player", [{ ...question, hidden: true, checking: true, words: null }])}
  </AppShell>
</Story>
<Story asChild name="HelpCase first message"><AppShell>{@render staff("ready", null, "player", [])}</AppShell></Story>
<Story asChild name="HelpCase player message confirming">
  <AppShell>{@render staff("confirming", null, "player")}</AppShell>
</Story>
<Story asChild name="HelpCase player message decided">
  <AppShell>{@render staff("decided", null, "player")}</AppShell>
</Story>
<Story asChild name="HelpCase lock"><AppShell>{@render staff("asking")}</AppShell></Story>
<Story asChild name="HelpCase lock owner">
  <AppShell>{@render staff("asking", null, "maker", [question], false, true)}</AppShell>
</Story>
<Story asChild name="HelpCase locking"><AppShell>{@render staff("locking")}</AppShell></Story>
<Story asChild name="HelpCase locked"><AppShell>{@render staff("locked")}</AppShell></Story>
<Story asChild name="HelpCase limited"><AppShell>{@render staff("limited")}</AppShell></Story>
<Story asChild name="HelpCase locked, storage down"><AppShell>{@render staff("waits")}</AppShell></Story>
<Story asChild name="HelpCase no lock yet">
  <AppShell>{@render staff("ready", null, "maker", [question], false, false, false)}</AppShell>
</Story>
<Story asChild name="HelpCase no lock yet, owner">
  <AppShell>{@render staff("ready", null, "maker", [question], false, true, false)}</AppShell>
</Story>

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
    main.reply {
      padding-top: var(--top-row-height);
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    main {
      --menu-clear: var(--space-1);
      padding-left: calc(var(--rail-width) + 2 * var(--space-5) + var(--edge));
    }
  }
</style>
