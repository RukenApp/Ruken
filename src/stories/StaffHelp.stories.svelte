<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    Chats,
    StaffChat,
    type ChatRow,
    type ChatsView,
    type StaffChatView,
  } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const now = Date.parse("2026-12-18T13:00Z"),
    onback = () => {},
    onagain = async () => {};
  const row: ChatRow = {
    id: "a".repeat(24),
    name: "Mia Fern",
    why: "asked",
    says: "My code never came. I tried it twice.",
    since: "2026-12-18T11:00:00.000Z",
    taker: null,
    state: "waiting",
    at: "2026-12-18T11:00:00.000Z",
  };
  const rows: ChatRow[] = [
    { ...row, id: "1", why: "danger", says: "They say they aren't safe at home.", since: "2026-12-18T12:55:00.000Z" },
    row,
    {
      ...row,
      id: "3",
      name: "Bartholomew Marsh-Featherstonehaugh",
      why: "money",
      says: "They ask why the payout for November hasn't come, and say the bank details are the same as in October, when it did.",
      state: "back",
    },
    { ...row, id: "4", name: null, why: "report" },
  ];
  const list: ChatsView = { now, list: "nobody", counts: { nobody: 4, mine: 1 }, rows };
  const view: StaffChatView = {
    ...row,
    now,
    own: null,
    account: "/staff/accounts/" + "a".repeat(24),
    gist: "Their sign-in code never comes.",
    draft: "Sorry about that. Is the number on your account still yours?",
    most: 1000,
    next: "3",
    messages: [
      {
        id: "1",
        from: "member",
        name: "Mia Fern",
        words: "My code never came. I tried it twice.",
        at: "2026-12-18T10:55:00.000Z",
        reported: null,
      },
      {
        id: "2",
        from: "helper",
        name: null,
        words: "Check the phone number is right.\nThen tap Send it again.",
        at: "2026-12-18T10:55:10.000Z",
        reported: null,
      },
      {
        id: "3",
        from: "member",
        name: "Mia Fern",
        words: "I want to talk to a person.",
        at: "2026-12-18T11:00:00.000Z",
        reported: null,
      },
    ],
    money: [
      { id: "mo", name: "Mo" },
      { id: "max", name: "Max" },
    ],
    saved: [
      { title: "I didn't get my code", words: "Check the phone number is right.\nThen tap Send it again." },
      { title: "Reset your password", words: "Tap Forgot your password." },
    ],
  };
  const done: StaffChatView = {
    ...view,
    since: null,
    taker: "you",
    draft: null,
    messages: [
      ...view.messages,
      {
        id: "4",
        from: "person",
        name: "Jo",
        words: "It was stuck on our side. Try it now.",
        at: "2026-12-18T12:00:00.000Z",
        reported: null,
      },
    ],
  };
</script>

{#snippet chat(view: StaffChatView, sample?: import("svelte").ComponentProps<typeof StaffChat>["sample"])}<StaffChat
    {onback}
    {onagain}
    {view}
    {sample}
  />{/snippet}

<Story asChild name="Chats waiting"><Chats {onback} view={list} /></Story>
<Story asChild name="Chats yours">
  <Chats {onback} view={{ ...list, list: "mine", rows: [{ ...row, taker: "you" }] }} />
</Story>
<Story asChild name="Chats answered">
  <Chats
    {onback}
    view={{
      ...list,
      list: "answered",
      rows: [
        { ...row, since: null, state: "answered", taker: { name: "Jo" } },
        { ...row, id: "2", since: null, state: "fixed" },
        { ...row, id: "3", since: null, state: "closed" },
      ],
    }}
  />
</Story>
<Story asChild name="Chats empty">
  <Chats {onback} view={{ ...list, counts: { nobody: 0, mine: 0 }, rows: [] }} />
</Story>
<Story asChild name="Chat waiting">{@render chat(view)}</Story>
<Story asChild name="Chat someone else has it">{@render chat({ ...view, taker: { name: "Jo" } })}</Story>
<Story asChild name="Chat nothing typed">
  {@render chat({ ...view, draft: null, gist: null, taker: "you", account: null, money: [], next: null })}
</Story>
<Story asChild name="Chat saved answers">{@render chat(view, { saved: true })}</Story>
<Story asChild name="Chat sending">{@render chat(view, { answer: "It's fixed now.", saving: "answer" })}</Story>
<Story asChild name="Chat not sent">
  {@render chat(view, { answer: "It's fixed now.", says: "They wrote more. Read it first." })}
</Story>
<Story asChild name="Chat closing">{@render chat(view, { closing: true })}</Story>
<Story asChild name="Chat reported">
  {@render chat({
    ...view,
    why: "report",
    messages: view.messages.map(one =>
      one.from === "helper" ? { ...one, reported: { reason: "other", note: "That isn't true." } } : one,
    ),
  })}
</Story>
<Story asChild name="Chat your own">{@render chat({ ...view, own: "yours" })}</Story>
<Story asChild name="Chat with your reported answer">{@render chat({ ...view, own: "answer" })}</Story>
<Story asChild name="Chat answered">{@render chat({ ...done, state: "answered" })}</Story>
<Story asChild name="Chat fixed">{@render chat({ ...done, state: "fixed" })}</Story>
<Story asChild name="Chat closed">{@render chat({ ...done, state: "closed", taker: { name: "Jo" } })}</Story>
