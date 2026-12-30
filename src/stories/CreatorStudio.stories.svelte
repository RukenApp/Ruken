<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import type { CreatorStudio, OwnClipPage, OwnState } from "../features/creators/creators.browser.ts";
  import { CreatorHome, ClipPage, StudioHome } from "../features/studio/studio.browser.ts";
  import { pickCreatorsWords } from "../lib/words/creators/index.ts";
  import poster from "./clips/ladder/tall/poster.jpg";
  import video from "./clips/ladder/tall/240.mp4";
  import widePoster from "./clips/ladder/wide/poster.jpg";
  import wideVideo from "./clips/wide.mp4";

  const { Story } = defineMeta({ title: "Studio/Creator studio" });
  const asOf = Date.parse("2026-12-22T12:00:00Z"),
    origin = "https://ruken.test",
    onleave = () => undefined;
  const { tile } = pickCreatorsWords("en");
  const long = "MossRunnerWithALongNameAndNoSpaces".repeat(2);
  const clip = (state: OwnState, name = "Moss Runner"): OwnClipPage => {
    const checking = state === "checking",
      picture = !checking && !["draft", "failed", "making"].includes(state);
    return {
      id: state.replaceAll("-", "").padEnd(24, "a"),
      game: { slug: "moss", name },
      state,
      hidden: state === "hidden" ? "game" : null,
      why:
        state === "failed" ? "too_long" : ["sent-back", "taken-down", "asked-again"].includes(state) ? "music" : null,
      opens: !checking && state !== "hidden",
      maker: checking ? null : { name: "Pixel Fern", handle: "pixelfern" },
      says: checking ? null : "I made it past the last frog!",
      sentAt: "2026-12-22T11:50:00Z",
      watched: 2310,
      played: 167,
      likes: 91,
      wide: false,
      poster: picture ? poster : null,
      video: picture ? video : null,
    };
  };
  const empty: CreatorStudio = { clips: [], tooYoung: false, left: { clips: [], channels: [] } };
  const all: OwnState[] = [
    "shown",
    "waiting",
    "sent-back",
    "hidden",
    "draft",
    "making",
    "failed",
    "asked-again",
    "taken-down",
    "checking",
  ];
  const list = all.map((state, i) => clip(state, ["Moss Runner", "Frog Inn", "Night Lap", "Bog Bash"][i] ?? long));
  const streams = { channels: { twitch: { name: "rosaplays", gone: false }, kick: null }, stopped: false, adult: true };
  const left: CreatorStudio = {
    ...empty,
    clips: null,
    left: {
      clips: [{ id: list[0]!.id, game: long, day: "2026-12-20" }],
      channels: [{ place: "twitch", name: "rosaplays" }],
    },
  };
</script>

<Story asChild name="tile">
  <StudioHome
    visit={onleave}
    count={0}
    creator={{ title: tile.title, line: tile.count(4), waiting: { count: 1, words: tile.waiting } }}
  />
</Story>
<Story asChild name="empty tile">
  <StudioHome
    visit={onleave}
    count={0}
    creator={{ title: tile.title, line: tile.empty.both, waiting: null, post: tile.post, link: tile.link }}
  />
</Story>
<Story asChild name="empty"><CreatorHome studio={empty} /></Story>
<Story asChild name="empty under 18"><CreatorHome studio={{ ...empty, tooYoung: true }} /></Story>
<Story asChild name="your clips"><CreatorHome studio={{ ...empty, clips: list }} {streams} /></Story>
<Story asChild name="your streams">
  <CreatorHome
    studio={empty}
    streams={{ ...streams, channels: { twitch: { name: long, gone: false }, kick: { name: "rosaplays", gone: true } } }}
  />
</Story>
<Story asChild name="your streams not linked">
  <CreatorHome studio={empty} streams={{ ...streams, channels: { twitch: null, kick: null } }} />
</Story>
<Story asChild name="your streams not showing">
  <CreatorHome studio={empty} streams={{ ...streams, stopped: true }} />
</Story>
<Story asChild name="your streams under 18">
  <CreatorHome studio={{ ...empty, tooYoung: true }} streams={{ ...streams, adult: false }} />
</Story>
<Story asChild name="gates shut"><CreatorHome studio={left} /></Story>
<Story asChild name="deleted"><CreatorHome studio={empty} deleted stays /></Story>
<Story asChild name="draft"><ClipPage clip={clip("draft")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="making"><ClipPage clip={clip("making")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="failed"><ClipPage clip={clip("failed")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="waiting"><ClipPage clip={clip("waiting")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="shown"><ClipPage clip={clip("shown")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="sent-back"><ClipPage clip={clip("sent-back")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="Sent back ask to look again">
  <ClipPage
    clip={{ ...clip("sent-back"), appealClip: "sentback.1" }}
    {origin}
    {asOf}
    {onleave}
    sample={{ appeal: "The song is mine. I made it for this clip." }}
  />
</Story>
<Story asChild name="asked-again"><ClipPage clip={clip("asked-again")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="taken-down"><ClipPage clip={clip("taken-down")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="hidden"><ClipPage clip={clip("hidden")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="checking"><ClipPage clip={clip("checking")} {origin} {asOf} {onleave} /></Story>
<Story asChild name="ready again">
  <ClipPage clip={{ ...clip("hidden"), hidden: "ready", video: null, poster: null }} {origin} {asOf} {onleave} />
</Story>
<Story asChild name="wide and long names">
  <ClipPage
    clip={{
      ...clip("shown", long),
      wide: true,
      poster: widePoster,
      video: wideVideo,
      maker: { name: long, handle: null },
    }}
    {origin}
    {asOf}
    {onleave}
  />
</Story>
<Story asChild name="delete failed">
  <ClipPage clip={clip("shown")} {origin} {asOf} {onleave} sample={{ failed: true }} />
</Story>
