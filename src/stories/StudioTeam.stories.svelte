<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    HeldStudio,
    JoinStudio,
    MoveGame,
    StartStudio,
    StudioSwitch,
    TeamPage,
  } from "../features/studio/studio.browser.ts";
  import type { HeldTeam, MoveView, TeamPerson, TeamView } from "../features/studios/studios.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Team" });
  const page = { visit: () => undefined },
    team = { ...page, reload: () => Promise.resolve() };
  const person = (
    handle: string,
    name: string,
    role: TeamPerson["role"],
    more: Partial<TeamPerson> = {},
  ): TeamPerson => ({ handle, name, photo: null, role, you: false, shown: true, mayOwn: true, ...more });
  const fern: TeamView = {
    id: "a".repeat(24),
    name: "Pixel Fern",
    handle: "pixelfern",
    role: "owner",
    last: true,
    asked: [{ handle: "jo", name: "Jo", photo: null, role: "numbers" }],
    people: [
      person("mia", "Mia", "owner", { you: true }),
      person("leo", "Leo", "numbers"),
      person("sam", "Sam", "numbers", { shown: false, mayOwn: false }),
    ],
  };
  const looks: TeamView = {
    ...fern,
    role: "numbers",
    last: false,
    asked: [],
    people: [person("leo", "Leo", "numbers", { you: true }), person("mia", "Mia", "owner")],
  };
  const alone: TeamView = { ...fern, asked: [], people: fern.people.slice(0, 1) };
  // The longest a name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const crowd: TeamView = {
    ...fern,
    name: long,
    asked: [{ handle: "jo", name: long, photo: null, role: "numbers" }],
    people: [
      person("mia", long, "owner", { you: true }),
      ...Array.from({ length: 12 }, (_, n) => person(`p${String(n)}`, n % 2 ? long : "Sam", "numbers")),
    ],
  };
  const rows = [
    {
      id: null,
      handle: "mia",
      name: "Mia",
      photo: null,
      listed: true,
      role: null,
      games: 1,
      now: false,
      paused: false,
    },
    {
      id: fern.id,
      handle: "pixelfern",
      name: "Pixel Fern",
      photo: null,
      listed: true,
      role: "owner" as const,
      games: 4,
      now: true,
      paused: false,
    },
    {
      id: "b".repeat(24),
      handle: "frogfriends",
      name: "Frog Friends",
      photo: null,
      listed: true,
      role: "numbers" as const,
      games: 2,
      now: false,
      paused: false,
    },
  ];
  const invitation = {
    id: fern.id,
    studio: "Pixel Fern",
    by: "Mia",
    role: "numbers" as const,
    young: false,
    people: [
      { name: "Mia", photo: null },
      { name: "Leo", photo: null },
    ],
  };
  const paused: HeldTeam = {
    id: fern.id,
    name: "Pixel Fern",
    until: new Date("2027-01-31T18:00:00Z"),
    reason: "copied",
    last: false,
  };
  const editors: TeamView = {
    ...fern,
    people: [...fern.people.slice(0, 1), person("leo", "Leo", "edit"), fern.people[2]!],
  };
  const teen: TeamView = {
    ...looks,
    people: [person("leo", "Leo", "numbers", { you: true, shown: false, young: true }), person("mia", "Mia", "owner")],
  };
  const moves: MoveView = {
    games: [
      { slug: "pond", name: "Pond Hopper", stays: null },
      { slug: "moss", name: "Moss Runner", stays: null },
      { slug: "fog", name: "Fog", stays: "waiting" },
      { slug: "rain", name: "Rain Cats", stays: "money" },
      { slug: "owl", name: "Owl Post", stays: "down" },
    ],
    studios: [
      { id: fern.id, name: "Pixel Fern", now: false },
      { id: "b".repeat(24), name: "Frog Friends", now: true },
    ],
  };
  const one: MoveView = { games: moves.games.slice(0, 1), studios: moves.studios.slice(0, 1) };
</script>

<Story asChild name="your studios"><StudioSwitch {...page} studios={rows} adult /></Story>
<Story asChild name="your studios, with only your own">
  <StudioSwitch {...page} studios={[{ ...rows[0]!, now: true }]} adult />
</Story>
<Story asChild name="your studios, under 18">
  <StudioSwitch {...page} studios={[rows[0]!, rows[2]!]} adult={false} />
</Story>
<Story asChild name="your studios with long names">
  <StudioSwitch {...page} studios={rows.map(row => ({ ...row, name: long }))} adult />
</Story>
<Story asChild name="your studios, with one paused">
  <StudioSwitch
    {...page}
    studios={[
      { ...rows[0]!, now: true },
      { ...rows[1]!, now: false, paused: true },
    ]}
    adult
  />
</Story>
<Story asChild name="a paused studio"><HeldStudio {...page} team={paused} look="open" /></Story>
<Story asChild name="a paused studio, once an Owner asked">
  <HeldStudio {...page} team={{ ...paused, last: true }} look="asked" />
</Story>
<Story asChild name="a paused studio, for someone who sees numbers">
  <HeldStudio {...page} team={{ ...paused, reason: null }} />
</Story>
<Story asChild name="a studio closed for good">
  <HeldStudio {...page} team={{ ...paused, name: long, until: null, reason: "fraud" }} look="kept" />
</Story>
<Story asChild name="starting a studio"><StartStudio {...page} adult /></Story>
<Story asChild name="starting a studio, with a name">
  <StartStudio {...page} adult sample={{ name: "Fern Nights" }} />
</Story>
<Story asChild name="starting a studio on a taken address">
  <StartStudio {...page} adult sample={{ name: "Fern Nights", problem: "taken" }} />
</Story>
<Story asChild name="starting a studio that didn't go through">
  <StartStudio {...page} adult sample={{ name: "Fern Nights", problem: "failed" }} />
</Story>
<Story asChild name="starting a studio, under 18"><StartStudio {...page} adult={false} /></Story>
<Story asChild name="the team"><TeamPage {...team} team={fern} /></Story>
<Story asChild name="the team, for someone who sees numbers"><TeamPage {...team} team={looks} /></Story>
<Story asChild name="the team, for someone under 18"><TeamPage {...team} team={teen} /></Story>
<Story asChild name="the team, with just you"><TeamPage {...team} team={alone} /></Story>
<Story asChild name="a big team with long names"><TeamPage {...team} team={crowd} /></Story>
<Story asChild name="an invite"><TeamPage {...team} team={fern} sample={{ open: "invite" }} /></Story>
<Story asChild name="an invite to nobody">
  <TeamPage {...team} team={fern} sample={{ open: "invite", problem: "person" }} />
</Story>
<Story asChild name="what someone can do">
  <TeamPage {...team} team={fern} sample={{ open: "role", who: "leo" }} />
</Story>
<Story asChild name="what someone under 18 can do">
  <TeamPage {...team} team={fern} sample={{ open: "role", who: "sam" }} />
</Story>
<Story asChild name="the team, where someone can edit"><TeamPage {...team} team={editors} edits /></Story>
<Story asChild name="the team, where people use Ruken as the studio">
  <TeamPage {...team} team={editors} edits uses />
</Story>
<Story asChild name="what someone can do where people use Ruken as the studio">
  <TeamPage {...team} team={editors} edits uses sample={{ open: "role", who: "leo" }} />
</Story>
<Story asChild name="an invite to edit"><TeamPage {...team} team={editors} edits sample={{ open: "invite" }} /></Story>
<Story asChild name="what someone who can edit can do">
  <TeamPage {...team} team={editors} edits sample={{ open: "role", who: "leo" }} />
</Story>
<Story asChild name="what someone under 18 can do, beside editing">
  <TeamPage {...team} team={editors} edits sample={{ open: "role", who: "sam" }} />
</Story>
<Story asChild name="making someone an Owner">
  <TeamPage {...team} team={fern} sample={{ open: "owner", who: "leo" }} />
</Story>
<Story asChild name="removing someone">
  <TeamPage {...team} team={fern} sample={{ open: "remove", who: "leo" }} />
</Story>
<Story asChild name="removing someone who just left">
  <TeamPage {...team} team={fern} sample={{ open: "remove", who: "leo", problem: "gone" }} />
</Story>
<Story asChild name="leaving"><TeamPage {...team} team={looks} sample={{ open: "leave" }} /></Story>
<Story asChild name="who takes over"><TeamPage {...team} team={fern} sample={{ open: "who" }} /></Story>
<Story asChild name="who takes over, with nobody else">
  <TeamPage {...team} team={alone} sample={{ open: "who" }} />
</Story>
<Story asChild name="closing the studio"><TeamPage {...team} team={alone} sample={{ open: "close" }} /></Story>
<Story asChild name="asked to join"><JoinStudio {...page} {invitation} /></Story>
<Story asChild name="asked to edit"><JoinStudio {...page} invitation={{ ...invitation, role: "edit" }} /></Story>
<Story asChild name="asked to join, under 18">
  <JoinStudio {...page} invitation={{ ...invitation, young: true }} />
</Story>
<Story asChild name="asked to be an Owner">
  <JoinStudio {...page} invitation={{ ...invitation, role: "owner", studio: long, by: long, people: [] }} />
</Story>
<Story asChild name="an invite that was taken back"><JoinStudio {...page} invitation={null} /></Story>
<Story asChild name="moving a game"><MoveGame {...page} {...moves} /></Story>
<Story asChild name="moving the only game to the only studio"><MoveGame {...page} {...one} /></Story>
<Story asChild name="moving a game with long names">
  <MoveGame
    {...page}
    games={moves.games.map(game => ({ ...game, name: long }))}
    studios={moves.studios.map(studio => ({ ...studio, name: long }))}
  />
</Story>
<Story asChild name="moving a game, when none can">
  <MoveGame {...page} {...moves} games={moves.games.slice(2)} />
</Story>
<Story asChild name="moving a game, with no game"><MoveGame {...page} {...moves} games={[]} /></Story>
<Story asChild name="moving a game, with no studio"><MoveGame {...page} {...moves} studios={[]} /></Story>
<Story asChild name="moving a game, asked once more"><MoveGame {...page} {...one} sample={{ open: true }} /></Story>
<Story asChild name="moving a game that just went for a check">
  <MoveGame {...page} {...one} sample={{ open: true, problem: "waiting" }} />
</Story>
<Story asChild name="moving a game that didn't go through">
  <MoveGame {...page} {...one} sample={{ open: true, problem: "failed" }} />
</Story>
