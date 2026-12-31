<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { LetterPage, Letters, type LetterList, type LetterView } from "../features/staff/staff.browser.ts";

  const { Story } = defineMeta({ title: "Staff" });
  const now = Date.parse("2026-12-22T18:00Z"),
    onback = () => {};
  const row = { kind: "privacy", at: "2026-12-22T15:00:00Z", dueAt: null, answeredAt: null, outcome: null } as const;
  const list: LetterList = {
    now,
    rows: [
      { ...row, id: "late", kind: "private-picture", at: "2026-12-20T09:00:00Z", dueAt: "2026-12-22T09:00:00Z" },
      { ...row, id: "soon", kind: "private-picture", dueAt: "2026-12-24T15:00:00Z" },
      { ...row, id: "copying", kind: "copying" },
      { ...row, id: "details" },
      { ...row, id: "down", kind: "copying", answeredAt: "2026-12-21T15:00:00Z", outcome: "took_down" },
      { ...row, id: "left", kind: "other", answeredAt: "2026-12-19T15:00:00Z", outcome: "answered" },
    ],
  };
  const view: LetterView = {
    ...row,
    id: "soon",
    now,
    kind: "private-picture",
    dueAt: "2026-12-24T15:00:00Z",
    number: "AB12-CD34",
    name: "Sample Person",
    email: "sample.person@example.test",
    language: "es",
    where: "https://ruken.io/@sample and ruken.io/g/moon-hop, the second clip",
    words: null,
    work: null,
    address: null,
    phone: null,
    signed: true,
    answer: null,
    asked: null,
    askedAt: null,
    told: true,
  };
  const copied: LetterView = {
    ...view,
    kind: "copying",
    dueAt: null,
    work: "My game Moss Garden, at mossgarden.example",
    words: "The first level is the same, down to the flowers.\n\nI made it in 2024.",
    address: "1 Elm Street, Peoria, IL",
    phone: "309 555 0100",
    language: "en",
  };
  const closed = { answeredAt: "2026-12-22T17:00:00Z", outcome: "took_down", answer: "We took it down." } as const;
</script>

<Story asChild name="Letters list"><Letters {onback} view={list} /></Story>
<Story asChild name="Letters empty"><Letters {onback} view={{ now, rows: [] }} /></Story>
<Story asChild name="Letters private picture"><LetterPage {onback} {view} /></Story>
<Story asChild name="Letters private picture, late">
  <LetterPage {onback} view={{ ...view, dueAt: "2026-12-22T09:00:00Z" }} />
</Story>
<Story asChild name="Letters copied work">
  <LetterPage {onback} view={copied} sample={{ outcome: "took_down" }} />
</Story>
<Story asChild name="Letters question">
  <LetterPage
    {onback}
    view={{ ...view, kind: "privacy", dueAt: null, where: null, words: "What do you keep?", signed: false }}
  />
</Story>
<Story asChild name="Letters press failed">
  <LetterPage
    {onback}
    {view}
    sample={{ outcome: "left", says: "That didn't go through. Nothing changed. Try again." }}
  />
</Story>
<Story asChild name="Letters asked">
  <LetterPage
    {onback}
    view={{ ...view, asked: "Which clip is it? Please send its address.", askedAt: "2026-12-22T17:00:00Z" }}
    sample={{ outcome: "asked" }}
  />
</Story>
<Story asChild name="Letters put it back">
  <LetterPage
    {onback}
    view={{ ...view, kind: "put-back", dueAt: "2027-01-11T15:00:00Z", words: "I drew it myself." }}
  />
</Story>
<Story asChild name="Letters answered"><LetterPage {onback} view={{ ...view, ...closed }} /></Story>
<Story asChild name="Letters answered, email didn't go">
  <LetterPage {onback} view={{ ...view, ...closed, told: false }} />
</Story>
