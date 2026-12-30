<!-- Xbox Game Pass, game.html#ruken.editions: Play asks this when more than one version of the game is open to this person. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickEditionWords } from "../../lib/words/editions/index.ts";
  import type { GamePage } from "./page.ts";

  // No version can have this code. An empty one would read as nothing picked, and the arrow keys would then pick nothing.
  const EVERYONE = "*";
  let {
    game,
    picked = EVERYONE,
    onclose,
    onpick,
  }: {
    game: Pick<GamePage, "name" | "age" | "versions">;
    /** For the catalogue. */ picked?: string;
    onclose: () => void;
    /** Null is the one for everyone. */ onpick: (code: string | null) => void;
  } = $props();
  const { pick: w } = pickEditionWords(getWords().locale);
  // svelte-ignore state_referenced_locally
  let value = $state(picked);
  const choices = $derived([
    { value: EVERYONE, title: game.age === "age_18" ? w.usual : w.everyone, line: w.line(game.name) },
    ...game.versions.map(({ code, name, line }) => ({ value: code, title: name, line })),
  ]);
</script>

<Card open scrolls title={w.title} {onclose}>
  <ChoiceList label={w.title} {choices} bind:value />
  {#snippet actions()}<Button wide onclick={() => onpick(value === EVERYONE ? null : value)}>
      <Icon name="play" />{w.play}
    </Button>{/snippet}
</Card>
