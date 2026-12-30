<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Button from "../lib/ui/Button.svelte";
  import Card from "../lib/ui/Card.svelte";
  import ConfirmCard from "../lib/ui/ConfirmCard.svelte";
  import Stage from "./Stage.svelte";

  // Reference: Game Pass (one card, one main action). Words here are sample data a page would pass.
  const { Story } = defineMeta({ title: "Cards/Card" });
</script>

<Story asChild name="Card, open">
  <Stage>
    <Card open title="Report this game">
      <p>Tell us what is wrong. We look at every report.</p>
      {#snippet actions()}<Button wide>Send</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card, stacked by Back">
  <Stage>
    <Card open title="All friends" onback={() => {}}>
      <p>Pick who gets it.</p>
      {#snippet actions()}<Button wide>Send</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card, holds typed words">
  <Stage>
    <Card open holdsWords title="Write a review">
      <p>Your words stay until you send them.</p>
      {#snippet actions()}<Button wide>Post</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card, asking Leave without saving?">
  <Stage>
    <Card open holdsWords asking title="Write a review">
      <p>Your words stay until you send them.</p>
      {#snippet actions()}<Button wide>Post</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card, long">
  <Stage>
    <Card open title="What always stays">
      {#each Array.from({ length: 12 }, (_, at) => at) as at (at)}<p>
          Signing in, keeping you safe and remembering your language always stay on.
        </p>{/each}{#snippet actions()}<Button wide>Save</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card, long between its rows">
  <Stage>
    <Card open scrolls beside title="What always stays">
      {#each Array.from({ length: 20 }, (_, at) => at) as at (at)}<p>
          Signing in, keeping you safe and remembering your language always stay on.
        </p>{/each}{#snippet actions()}<Button wide>Save</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card, done">
  <Stage>
    <Card open look="done" title="Report sent">
      <p>Thanks. We will look at it soon.</p>
      {#snippet actions()}<Button wide>Done</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="Card on glass">
  <Stage clip>
    <Card open look="glass" title="Share">
      <p>Send it to a friend.</p>
      {#snippet actions()}<Button wide>Copy link</Button>{/snippet}
    </Card>
  </Stage>
</Story>
<Story asChild name="ConfirmCard, rest">
  <Stage>
    <ConfirmCard
      open
      question="Block Rosa?"
      line="They won't see your page or talk to you."
      yes="Block"
      keep="Keep things as they are"
    />
  </Stage>
</Story>
<Story asChild name="ConfirmCard, can't be undone">
  <Stage>
    <ConfirmCard
      open
      danger
      question="Stop payday?"
      line="Nobody gets paid until you start it again."
      yes="Stop payday"
      keep="Keep payday on"
    />
  </Stage>
</Story>
<Story asChild name="ConfirmCard, busy">
  <Stage><ConfirmCard open state="busy" question="Take it off?" yes="Take it off" keep="Keep it up" /></Stage>
</Story>
<Story asChild name="ConfirmCard, failed">
  <Stage><ConfirmCard open state="failed" question="Take it off?" yes="Take it off" keep="Keep it up" /></Stage>
</Story>
