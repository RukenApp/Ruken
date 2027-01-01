<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { HelpersPage, HistoryPage, StudioRooms } from "../features/studio/studio.browser.ts";
  import type { HistoryRow } from "../features/games/games.browser.ts";
  import { previewLook } from "../features/games/games.browser.ts";
  import sets from "./game-sets.json";
  import { GITHUB } from "../features/games/games.browser.ts";

  const { Story } = defineMeta({ title: "Studio/History and keys" });
  const now = Date.UTC(2026, 11, 28, 18),
    ago = (minutes: number) => new Date(now - minutes * 60_000),
    reload = () => Promise.resolve();
  const mia = { name: "Mia", photo: null, me: true },
    leo = { name: "Leo", photo: null, me: false },
    game = { slug: "moss-runner", name: "Moss Runner", there: true };
  // The longest a name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const lookIn = (set: number, font: "plain" | "bold") => {
    const { bg, card, text, accent } = previewLook({ set, order: [0, 1, 2, 3], font }, sets)!;
    return { colours: [bg, card, text, accent], font };
  };
  const line = (id: number, more: Partial<HistoryRow>): HistoryRow => ({
    id,
    at: ago(id * 170),
    by: mia,
    helper: null,
    game,
    what: "about",
    subjectId: null,
    subject: null,
    before: "Run on moss.",
    after: "Run on moss. New: windy cliffs.",
    okBy: null,
    checked: true,
    waits: false,
    undone: false,
    undid: null,
    isUndo: false,
    undo: "now",
    ...more,
  });
  const said = {
    name: "Moss Pass",
    says: "Three new hills.",
    kind: "keep",
    priceCents: 499,
    lastDay: null,
    picture: null,
  };
  const rows = [
    line(1, { by: leo, okBy: mia }),
    line(2, {
      helper: "Mia's laptop",
      what: "updates",
      subject: "Windy cliffs",
      before: null,
      after: { title: "Windy cliffs", body: "Six new levels, and a frog that jumps back.", picture: null },
      undo: null,
    }),
    line(3, { what: "extra", subject: "Moss Pass", before: said, after: { ...said, priceCents: 399 } }),
    line(4, { helper: GITHUB, what: "sent", before: null, after: { version: 4 }, undo: null }),
    line(5, { what: "page_look", before: lookIn(253, "plain"), after: lookIn(263, "bold") }),
    line(6, { by: leo, what: "clips", before: null, after: null, waits: null, undo: null }),
    line(7, { what: "about", undone: true, undo: null }),
    line(8, { by: null, what: "one_line", waits: true, undo: "unsent", checked: false }),
    line(9, {
      isUndo: true,
      undo: null,
      undid: { by: leo, helper: null, what: "about", subject: null, before: "Run on moss.", after: "Run." },
    }),
  ];
  const list = { rows, joined: [{ at: ago(1200), by: leo, role: "edit" as const }], more: 9 },
    history = { name: "Pixel Fern", team: true, as: "a".repeat(24), now, list };
  const longList = {
    ...list,
    rows: rows.map(row => ({
      ...row,
      by: { ...leo, name: long },
      helper: row.helper && long,
      game: { ...game, name: long },
      subject: row.subject && long,
    })),
  };
  const key = {
    id: "k1",
    name: "Mia's laptop",
    role: "owner" as const,
    createdAt: ago(90_000),
    lastUsedAt: ago(60),
    stopped: false,
  };
  const keys = [
    key,
    { ...key, id: "k2", name: "Build computer", role: "edit" as const, lastUsedAt: null },
    { ...key, id: "k3", name: "Old laptop", role: "numbers" as const, lastUsedAt: ago(200_000), stopped: true },
  ];
  const helpers = {
    reload,
    name: "Pixel Fern",
    own: false,
    as: "a".repeat(24),
    role: "owner" as const,
    keys,
    github: { on: false, by: null },
    now,
  };
  const team = { id: "a".repeat(24), names: "Mia, Leo, Sam", people: 3, asked: 1 },
    rooms = { name: "Pixel Fern", address: "pixelfern", games: 3, keys: 2, team };
  const secret = "rk_" + "a2b3c4d5e6f7".repeat(5).slice(0, 52);
</script>

<Story asChild name="a studio's rooms">
  <StudioRooms {...rooms} github notices={{ title: "What we tell you about", line: "Pick what we email you" }} />
</Story>
<Story asChild name="a studio's rooms, for someone who sees numbers">
  <StudioRooms {...rooms} address={null} keys={0} history={false} />
</Story>
<Story asChild name="rooms of someone's own games">
  <StudioRooms name="Mia" address="mia" games={1} keys={1} team={null} start />
</Story>
<Story asChild name="a studio's rooms with long names">
  <StudioRooms
    {...rooms}
    name={long}
    address={"a".repeat(30)}
    team={{ ...team, names: Array(9).fill(long).join(", ") }}
  />
</Story>
<Story asChild name="history"><HistoryPage {...history} /></Story>
<Story asChild name="history with long names"><HistoryPage {...history} name={long} list={longList} /></Story>
<Story asChild name="history of someone's own games">
  <HistoryPage {...history} team={false} as="me" name="Mia" list={{ rows: rows.slice(2, 5), joined: [], more: null }} />
</Story>
<Story asChild name="history with nothing in it">
  <HistoryPage {...history} list={{ rows: [], joined: [], more: null }} />
</Story>
<Story asChild name="history, for someone who can edit">
  <HistoryPage {...history} list={{ ...list, rows: rows.map(row => ({ ...row, undo: null })) }} />
</Story>
<Story asChild name="history, with more loading"><HistoryPage {...history} sample={{ more: "loadingMore" }} /></Story>
<Story asChild name="history, with more that failed">
  <HistoryPage {...history} sample={{ more: "moreFailed" }} />
</Story>
<Story asChild name="what a change was before"><HistoryPage {...history} sample={{ see: 1 }} /></Story>
<Story asChild name="what a price was before"><HistoryPage {...history} sample={{ see: 3 }} /></Story>
<Story asChild name="what the colors were before"><HistoryPage {...history} sample={{ see: 5 }} /></Story>
<Story asChild name="undoing what players have"><HistoryPage {...history} sample={{ undo: 1 }} /></Story>
<Story asChild name="undoing what nobody got"><HistoryPage {...history} sample={{ undo: 8 }} /></Story>
<Story asChild name="undoing something newer changed">
  <HistoryPage
    {...history}
    sample={{
      undo: 1,
      problem:
        "This was changed again since, so it can't be undone from here. Undo the newest change first, or change it on the game.",
    }}
  />
</Story>
<Story asChild name="undone"><HistoryPage {...history} sample={{ undone: "It's back to what it was." }} /></Story>
<Story asChild name="keys"><HelpersPage {...helpers} github={{ on: true, by: "Mia" }} /></Story>
<Story asChild name="keys, with none yet"><HelpersPage {...helpers} keys={[]} /></Story>
<Story asChild name="keys for someone's own games">
  <HelpersPage {...helpers} own as="me" name="Mia" keys={keys.slice(0, 1)} />
</Story>
<Story asChild name="keys while the agreement waits">
  <HelpersPage {...helpers} github={{ on: true, by: "Mia", agreed: false }} />
</Story>
<Story asChild name="keys, for someone who sees numbers">
  <HelpersPage {...helpers} role="numbers" keys={keys.slice(2)} github={{ on: true, by: "Mia" }} />
</Story>
<Story asChild name="keys with long names">
  <HelpersPage
    {...helpers}
    name={long}
    keys={keys.map(one => ({ ...one, name: long + long.slice(0, 20) }))}
    github={{ on: true, by: long }}
  />
</Story>
<Story asChild name="a new key"><HelpersPage {...helpers} sample={{ made: secret }} /></Story>
<Story asChild name="making a key"><HelpersPage {...helpers} sample={{ open: "make" }} /></Story>
<Story asChild name="making a key, for someone who can edit">
  <HelpersPage {...helpers} role="edit" sample={{ open: "make" }} />
</Story>
<Story asChild name="making a key with no name">
  <HelpersPage {...helpers} sample={{ open: "make", problem: "name" }} />
</Story>
<Story asChild name="making one key too many">
  <HelpersPage {...helpers} sample={{ open: "make", problem: "full" }} />
</Story>
<Story asChild name="removing a key"><HelpersPage {...helpers} sample={{ open: "remove" }} /></Story>
<Story asChild name="removing a key that didn't go">
  <HelpersPage {...helpers} sample={{ open: "remove", problem: "failed" }} />
</Story>
