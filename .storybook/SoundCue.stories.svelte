<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Stage from "../src/stories/Stage.svelte";
  import IconButton from "../src/lib/ui/IconButton.svelte";
  import { getWords } from "../src/lib/ui/words.ts";
  import SoundCue from "../src/features/feed/SoundCue.svelte";
  import { sound } from "../src/features/feed/sound.ts";

  const { Story } = defineMeta({ title: "Clips/SoundCue" });
</script>

<script lang="ts">
  const words = getWords();
  $effect(() => sound.playing());
</script>

<Story asChild name="First clip playing">
  <Stage clip>
    <SoundCue>
      <IconButton
        overClip
        icon={$sound.muted ? "muted" : "sound"}
        label={$sound.muted ? words.sound.turnOn : words.sound.turnOff}
        on={!$sound.muted}
        onclick={() => sound.keepSound($sound.muted)}
      />
    </SoundCue>
  </Stage>
</Story>
