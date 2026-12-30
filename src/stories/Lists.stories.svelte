<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import AnswerLine from "../lib/ui/AnswerLine.svelte";
  import EmptyState from "../lib/ui/EmptyState.svelte";
  import Face from "../lib/ui/Face.svelte";
  import FailedState from "../lib/ui/FailedState.svelte";
  import GameRow from "../lib/ui/GameRow.svelte";
  import GameTile from "../lib/ui/GameTile.svelte";
  import LoadMore from "../lib/ui/LoadMore.svelte";
  import MessageBubble from "../lib/ui/MessageBubble.svelte";
  import PersonRow from "../lib/ui/PersonRow.svelte";
  import ProgressBar from "../lib/ui/ProgressBar.svelte";
  import QRBox from "../lib/ui/QRBox.svelte";
  import Reply from "../lib/ui/Reply.svelte";
  import ReviewCard from "../lib/ui/ReviewCard.svelte";
  import Row from "../lib/ui/Row.svelte";
  import SecondYes from "../lib/ui/SecondYes.svelte";
  import Skeleton from "../lib/ui/Skeleton.svelte";
  import StatTile from "../lib/ui/StatTile.svelte";
  import TalkRow from "../lib/ui/TalkRow.svelte";
  import Tile from "../lib/ui/Tile.svelte";
  import Scene from "./Scene.svelte";
  import Stage from "./Stage.svelte";

  // Reference: Linktree (rows and tiles), Game Pass (game tiles). Words here are sample data a page would pass.
  const { Story } = defineMeta({ title: "Lists/Lists" });
</script>

<Story asChild name="Tile, with rows">
  <Stage column>
    <Tile title="Reviews" more="All 128 reviews" onmore={() => {}}>
      <Row title="Ava" line="So cute and so hard to put down." />
    </Tile>
  </Stage>
</Story>
<Story asChild name="Row, plain">
  <Stage column><Row title="Moss Runner" line="by Pixel Fern" onclick={() => {}} /></Stage>
</Story>
<Story asChild name="Row, new since last look">
  <Stage column>
    <Row fresh title="Leo replied" line="Try jumping twice on the purple ones." onclick={() => {}} />
  </Stage>
</Story>
<Story asChild name="Row, with a picture and a value">
  <Stage column>
    <Row title="Frog Island" line="A new island to explore" value="$2.99" onclick={() => {}}>
      {#snippet picture()}<Scene tone="daylight" />{/snippet}
    </Row>
  </Stage>
</Story>
<Story asChild name="PersonRow, follow">
  <Stage column>
    <PersonRow name="Pixel Fern" address="@pixelfern" tick="maker" following={false} onfollow={() => {}} />
  </Stage>
</Story>
<Story asChild name="PersonRow, following">
  <Stage column><PersonRow name="Moss Works" address="@mossworks" tick="studio" following onfollow={() => {}} /></Stage>
</Story>
<Story asChild name="PersonRow, saving">
  <Stage column><PersonRow name="Ava" address="@ava" following={false} state="saving" /></Stage>
</Story>
<Story asChild name="PersonRow, didn't save">
  <Stage column><PersonRow name="Ava" address="@ava" following={false} state="failed" onfollow={() => {}} /></Stage>
</Story>
<Story asChild name="PersonRow, your own">
  <Stage column><PersonRow name="Sam" address="@sam" onclick={() => {}} /></Stage>
</Story>
<Story asChild name="PersonRow, plain">
  <Stage column><PersonRow plain name="Pixel Fern" address="@pixelfern" following={false} onfollow={() => {}} /></Stage>
</Story>
<Story asChild name="GameTile, wide link">
  <Stage>
    <GameTile href="/g/moss-runner" name="Moss Runner" maker="Pixel Fern">
      {#snippet picture()}<Scene />{/snippet}
    </GameTile>
  </Stage>
</Story>
<Story asChild name="GameTile, tall link">
  <Stage>
    <GameTile href="/g/cloud-hop" shape="tall" name="Cloud Hop" maker="Moss Works">
      {#snippet picture()}<Scene tone="dusk" />{/snippet}
    </GameTile>
  </Stage>
</Story>
<Story asChild name="GameTile, wide">
  <Stage>
    <GameTile name="Moss Runner" maker="Pixel Fern" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameTile>
  </Stage>
</Story>
<Story asChild name="GameTile, tall, new">
  <Stage>
    <GameTile shape="tall" name="Cloud Hop" maker="Moss Works" mark={{ kind: "new", word: "New" }} onclick={() => {}}>
      {#snippet picture()}<Scene tone="dusk" />{/snippet}
    </GameTile>
  </Stage>
</Story>
<Story asChild name="GameTile, playtest">
  <Stage>
    <GameTile name="Frog Pond" maker="Pixel Fern" mark={{ kind: "playtest", word: "Playtest" }} onclick={() => {}}>
      {#snippet picture()}<Scene tone="coral" />{/snippet}
    </GameTile>
  </Stage>
</Story>
<Story asChild name="GameTile, coming soon" tags={["display"]}>
  <Stage column>
    <GameTile
      name="Frog Pond"
      line="Hop from leaf to leaf before the rain comes."
      kinds="Cute, Cozy"
      mark={{ kind: "soon", word: "Coming soon" }}
    >
      {#snippet picture()}<Scene />{/snippet}
    </GameTile>
  </Stage>
</Story>
<Story asChild name="GameRow, not finished">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="draft" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, waiting for a check">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="waiting" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, sent back">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="sentBack" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, didn't get in">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="refused" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, asked to look again">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="appealAsked" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, live">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="live" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, held">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="held" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="GameRow, taken off">
  <Stage column>
    <GameRow name="Moss Runner" line="Version 1.4" now="off" onclick={() => {}}>
      {#snippet picture()}<Scene />{/snippet}
    </GameRow>
  </Stage>
</Story>
<Story asChild name="StatTile, a number" tags={["display"]}>
  <Stage><StatTile label="Players this week" value="1,204" line="Up 12%" /></Stage>
</Story>
<Story asChild name="StatTile, opens something">
  <Stage><StatTile label="Can't be paid yet" value="$61.00" line="2 people" href="/staff/money/people" /></Stage>
</Story>
<Story asChild name="StatTile, stars" tags={["display"]}>
  <Stage><StatTile label="Reviews" value="4.6" stars={4.6} /></Stage>
</Story>
<Story asChild name="ReviewCard, someone's">
  <Stage column>
    <ReviewCard
      name="Ava"
      stars={5}
      when="Played 2 hours · 3 days ago"
      text="So cute and so hard to put down. The coin jumps on level 4 are perfect."
      yes={12}
      no={1}
      onhelpful={() => {}}
      onreport={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="ReviewCard, voted, with the maker's answer">
  <Stage column>
    <ReviewCard
      name="Leo"
      stars={3}
      when="Played 40 minutes · 1 week ago"
      text="Fun, but level 6 is too hard."
      yes={4}
      no={0}
      voted="yes"
      answer={{ who: "Pixel Fern", text: "Thanks! Level 6 is easier in 1.4.", when: "2 days ago" }}
      onhelpful={() => {}}
      onreport={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="ReviewCard, your own">
  <Stage column>
    <ReviewCard
      own
      name="Sam"
      stars={4}
      when="Played 5 hours · today"
      text="Love the frog hat."
      onchange={() => {}}
      ondelete={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="TalkRow, plain">
  <Stage column>
    <TalkRow title="How do I get past the purple things?" who="Rosa" replies={8} onclick={() => {}} />
  </Stage>
</Story>
<Story asChild name="TalkRow, pinned by the maker">
  <Stage column>
    <TalkRow pinned maker title="What's coming in 1.5" who="Pixel Fern" replies={31} onclick={() => {}} />
  </Stage>
</Story>
<Story asChild name="TalkRow, closed">
  <Stage column><TalkRow closed title="Old save files" who="Ben" replies={2} onclick={() => {}} /></Stage>
</Story>
<Story asChild name="Reply, someone's">
  <Stage column>
    <Reply
      name="Leo"
      text="Try jumping twice on the purple ones."
      when="1 hour ago"
      likes={3}
      onlike={() => {}}
      onreply={() => {}}
      onreport={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="Reply, the maker's, liked">
  <Stage column>
    <Reply
      maker
      liked
      name="Pixel Fern"
      text="That's the trick!"
      when="40 minutes ago"
      likes={9}
      onlike={() => {}}
      onreply={() => {}}
      onreport={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="Reply, your own">
  <Stage column>
    <Reply
      own
      name="Sam"
      text="Thanks, that worked."
      when="Just now"
      onlike={() => {}}
      onreply={() => {}}
      ondelete={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="MessageBubble, yours" tags={["display"]}>
  <Stage column><MessageBubble who="you" text="My Hat Pack isn't showing in the game." when="10:02" /></Stage>
</Story>
<Story asChild name="MessageBubble, the studio's" tags={["display"]}>
  <Stage column>
    <MessageBubble who="studio" name="Pixel Fern" text="Sorry! Restart the game and it will be there." when="10:15" />
  </Stage>
</Story>
<Story asChild name="AnswerLine, with Change">
  <Stage column><AnswerLine label="Your birthday" value="March 4, 2001" onchange={() => {}} /></Stage>
</Story>
<Story asChild name="Face, sizes" tags={["display"]}>
  <Stage><Face name="Ava" size="small" /><Face name="Leo" /><Face name="Pixel Fern" size="big" /></Stage>
</Story>
<Story asChild name="EmptyState, with an action">
  <Stage column>
    <EmptyState
      icon="games"
      title="No games yet"
      line="Games you play show here."
      action="Find a game"
      onaction={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="EmptyState, words only" tags={["display"]}>
  <Stage column><EmptyState icon="chat" title="No talks yet" /></Stage>
</Story>
<Story asChild name="FailedState, rest"><Stage column><FailedState onretry={() => {}} /></Stage></Story>
<Story asChild name="FailedState, trying"><Stage column><FailedState trying /></Stage></Story>
<Story asChild name="Skeleton, rows" tags={["display"]}><Stage column><Skeleton count={3} /></Stage></Story>
<Story asChild name="Skeleton, tiles" tags={["display"]}><Stage><Skeleton shape="tile" count={2} /></Stage></Story>
<Story asChild name="LoadMore, loading" tags={["display"]}>
  <Stage column><LoadMore now="loading" onmore={() => {}} onretry={() => {}} /></Stage>
</Story>
<Story asChild name="LoadMore, ready">
  <Stage column><LoadMore now="ready" onmore={() => {}} onretry={() => {}} /></Stage>
</Story>
<Story asChild name="LoadMore, loading more">
  <Stage column><LoadMore now="loadingMore" onmore={() => {}} onretry={() => {}} /></Stage>
</Story>
<Story asChild name="LoadMore, more didn't load">
  <Stage column><LoadMore now="moreFailed" onmore={() => {}} onretry={() => {}} /></Stage>
</Story>
<Story asChild name="LoadMore, the end" tags={["display"]}>
  <Stage column><LoadMore now="end" onmore={() => {}} onretry={() => {}} /></Stage>
</Story>
<Story asChild name="QRBox, a page" tags={["display"]}><Stage><QRBox name="Pixel Fern" /></Stage></Story>
<Story asChild name="ProgressBar, partway" tags={["display"]}><Stage column><ProgressBar value={0.4} /></Stage></Story>
<Story asChild name="SecondYes, not asked yet"><Stage column><SecondYes who="Rosa" onask={() => {}} /></Stage></Story>
<Story asChild name="SecondYes, waiting">
  <Stage column><SecondYes now="asked" who="Rosa" onremind={() => {}} ontakeback={() => {}} /></Stage>
</Story>
<Story asChild name="SecondYes, said yes">
  <Stage column><SecondYes now="yes" who="Rosa" onfinish={() => {}} /></Stage>
</Story>
<Story asChild name="SecondYes, said no" tags={["display"]}>
  <Stage column><SecondYes now="no" who="Rosa" why="Let's keep the split as it is until the summer." /></Stage>
</Story>
<Story asChild name="SecondYes, done" tags={["display"]}>
  <Stage column><SecondYes now="done" who="Rosa" /></Stage>
</Story>
<Story asChild name="SecondYes, done alone" tags={["display"]}>
  <Stage column><SecondYes now="done" alone who="Rosa" /></Stage>
</Story>
