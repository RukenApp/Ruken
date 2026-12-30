<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { ClipCase } from "../features/staff/staff.browser.ts";
  import { ClipReport } from "../features/creators/creators.browser.ts";
  import video from "./clips/wide.mp4";
  import poster from "./clips/ladder/wide/poster.jpg";

  const { Story } = defineMeta({ title: "Staff/Creator reports" });
  const view = {
    id: "c".repeat(24),
    kind: "clip" as const,
    game: "Moss Runner",
    state: "shown" as const,
    name: "rosaplays",
    watched: 1900,
    round: 1,
    video,
    caption: "Level 4",
    channel: null,
    place: null,
    appealed: false,
    stopped: false,
    open: true,
    today: 9,
    accounts: 9,
    same: 9,
    hiding: false,
    prior: 2,
    ai: "fine",
    account: null,
    mayLock: true,
    own: null,
    reports: Array.from({ length: 9 }, (_, i) => ({
      reason: "copied",
      note: i === 0 ? "I saw it on another channel." : null,
    })),
  };
</script>

<Story asChild name="Reported fan clip"><ClipCase onback={() => {}} {view} {poster} /></Story>
<Story asChild name="Stream hidden for harm">
  <ClipCase
    onback={() => {}}
    view={{
      ...view,
      state: "live",
      kind: "stream",
      place: "kick",
      round: null,
      hiding: true,
      video: null,
      ai: null,
      reports: [{ reason: "child", note: null }],
    }}
  />
</Story>
<Story asChild name="Clip deleted">
  <ClipCase onback={() => {}} view={{ ...view, state: "deleted", open: false, video: null }} />
</Story>
<Story asChild name="Stopped stream">
  <ClipCase
    onback={() => {}}
    view={{
      ...view,
      state: "taken_down",
      kind: "stream",
      place: "twitch",
      round: null,
      stopped: true,
      open: false,
      video: null,
      ai: null,
    }}
  />
</Story>
<Story asChild name="Report a clip">
  <ClipReport id={view.id} name={view.name} game={view.game} onclose={() => {}} />
</Story>
<Story asChild name="Report a stream">
  <ClipReport id={view.id} name={view.name} game={view.game} place="twitch" onclose={() => {}} />
</Story>
