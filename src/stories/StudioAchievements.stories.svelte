<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    AchievementQuestion,
    AchievementScreen,
    AchievementsRoom,
    GameHome,
    type MyAward,
  } from "../features/studio/studio.browser.ts";
  import { words as w } from "../lib/words/selling/en.ts";

  const { Story } = defineMeta({ title: "Studio/Achievements" });
  const visit = () => undefined;
  const game = { slug: "moss-runner", name: "Moss Runner" },
    asked = { visit, slug: game.slug };
  const home = { ...game, state: "live", everLive: true, sent: false, soon: null, parts: [], other: false },
    awards = { live: 12, waiting: 2 };
  const own = (state: MyAward["state"], name: string, more: Partial<MyAward> = {}): MyAward => ({
    id: name,
    code: name.toLowerCase().replaceAll(" ", "-"),
    codeFixed: true,
    name,
    how: "Grab 100 coins",
    secret: false,
    state,
    words: w.state[state],
    percent: null,
    change: null,
    why: null,
    ...more,
  });
  /** One with a change to how it is earned beside it. */
  const beside = (state: "draft" | "waiting" | "sent_back", award: MyAward): MyAward => ({
    ...award,
    change: { name: award.name, how: "Grab 200 coins", secret: award.secret, state, words: w.state[state] },
  });
  const why = "Your words don't say how to earn it. Say what a player has to do. Say which level it is in.";
  const coin = own("live", "Coin Keeper", { percent: 64 }),
    windy = own("waiting", "Windy Cliffs", { how: "Finish level 7" });
  const leaf = own("draft", "Golden Leaf", { codeFixed: false, how: null }),
    bridge = own("retired", "Old Bridge", { percent: 9 });
  const back = { by: "Mia", words: "Say which marsh." },
    dry = own("draft", "Dry Feet", { codeFixed: false, ask: { by: "Leo", back: null } }),
    returned = { ...dry, ask: { by: "Leo", back } };
  // The longest name, words and code an achievement may have.
  const long = beside(
    "sent_back",
    own("live", "Thunderstorm Lighthouse Adventures Boxes", {
      percent: 100,
      why,
      how: "Carry the lantern up all thirty stormy stairs of the lighthouse and never drop it".slice(0, 80),
    }),
  );
  const rows = [
    coin,
    own("live", "Moon Jump", { percent: "few", secret: true, how: "Jump over the moon" }),
    windy,
    leaf,
    own("draft", "Dry Feet", { codeFixed: false }),
    own("sent_back", "Frog Friend", { why }),
    long,
    bridge,
  ];
</script>

<Story asChild name="home"><GameHome game={home} {awards} /></Story>
<Story asChild name="home with nothing kept yet"><GameHome game={home} /></Story>
<Story asChild name="home of a game that is off"><GameHome game={{ ...home, state: "taken_off" }} {awards} /></Story>
<Story asChild name="home failed"><GameHome game={home} awards={null} /></Story>
<Story asChild name="room ready"><AchievementsRoom {visit} {...game} awards={rows} /></Story>
<Story asChild name="room empty"><AchievementsRoom {visit} {...game} awards={[]} /></Story>
<Story asChild name="room failed"><AchievementsRoom {visit} {...game} awards={null} /></Story>
<Story asChild name="room of a game that is off">
  <AchievementsRoom {visit} {...game} awards={[coin, leaf]} off />
</Story>
<Story asChild name="room with ones for an Owner">
  <AchievementsRoom {visit} {...game} awards={[coin, dry, { ...returned, id: "fog", name: "Fog" }]} />
</Story>
<Story asChild name="achievement for an Owner to say yes to"><AchievementScreen {...asked} award={dry} /></Story>
<Story asChild name="achievement for someone who can edit">
  <AchievementScreen {...asked} award={own("draft", "Dry Feet", { codeFixed: false })} edits />
</Story>
<Story asChild name="achievement waiting for an Owner"><AchievementScreen {...asked} award={dry} edits /></Story>
<Story asChild name="achievement sent back by an Owner"><AchievementScreen {...asked} award={returned} edits /></Story>
<Story asChild name="achievement being checked, for someone who can edit">
  <AchievementScreen {...asked} award={windy} edits />
</Story>
<Story asChild name="achievement live"><AchievementScreen {...asked} award={coin} /></Story>
<Story asChild name="achievement new to players">
  <AchievementScreen {...asked} award={own("live", "Coin Keeper", { secret: true })} />
</Story>
<Story asChild name="achievement few players have">
  <AchievementScreen {...asked} award={own("live", "Moon Jump", { percent: "few" })} />
</Story>
<Story asChild name="achievement retiring it"><AchievementScreen {...asked} award={coin} ask="retire" /></Story>
<Story asChild name="achievement retiring one with a change">
  <AchievementScreen {...asked} award={beside("waiting", coin)} ask="retire" />
</Story>
<Story asChild name="achievement retired"><AchievementScreen {...asked} award={bridge} /></Story>
<Story asChild name="achievement waiting"><AchievementScreen {...asked} award={windy} /></Story>
<Story asChild name="achievement sent back">
  <AchievementScreen {...asked} award={own("sent_back", "Frog Friend", { why })} inbox />
</Story>
<Story asChild name="achievement changed after it was sent">
  <AchievementScreen {...asked} award={own("draft", "Frog Friend")} />
</Story>
<Story asChild name="achievement failed">
  <AchievementScreen {...asked} award={own("draft", "Frog Friend")} sample={w.wrong.notSent} />
</Story>
<Story asChild name="achievement deleting it">
  <AchievementScreen {...asked} award={own("draft", "Frog Friend")} ask="remove" />
</Story>
<Story asChild name="achievement with a change"><AchievementScreen {...asked} award={beside("draft", coin)} /></Story>
<Story asChild name="achievement with a change waiting">
  <AchievementScreen {...asked} award={beside("waiting", coin)} />
</Story>
<Story asChild name="achievement with a change sent back, long"><AchievementScreen {...asked} award={long} /></Story>
<Story asChild name="achievement of a game that is off">
  <AchievementScreen {...asked} award={beside("draft", coin)} off />
</Story>
<Story asChild name="question name"><AchievementQuestion {...asked} step="name" award={null} /></Story>
<Story asChild name="question name, going on"><AchievementQuestion {...asked} step="name" award={leaf} /></Story>
<Story asChild name="question name with no code in it">
  <AchievementQuestion
    {...asked}
    step="name"
    award={own("draft", "カエルの友だち", { code: "kaeru", codeFixed: false })}
  />
</Story>
<Story asChild name="question how"><AchievementQuestion {...asked} step="how" award={leaf} /></Story>
<Story asChild name="question secret">
  <AchievementQuestion {...asked} step="secret" award={{ ...leaf, how: "Find every golden leaf in world 2" }} />
</Story>
<Story asChild name="question how, changing it">
  <AchievementQuestion {...asked} step="how" award={long} onechange />
</Story>
