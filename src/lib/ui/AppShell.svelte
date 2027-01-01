<!-- The page behind everything (components.md section 2): a clip or a game edge to edge (`over-clip`), or a solid felt
     page that scrolls (`solid`). A maker's page sets its own colours, which the blocks inside read as --pg-*. It mounts the one gamepad keyboard
     the page's fields share, once there is a gamepad: most people never have one, so its script stays out of a first load. -->
<script module lang="ts">
  export interface MakerColours {
    bg: string;
    card: string;
    text: string;
    soft: string;
    accent: string;
    main: string;
  }
</script>

<script lang="ts">
  import { tick, type Component, type Snippet } from "svelte";
  import { PAD_TYPE, padConnected } from "../pad/pad-focus.ts";

  let {
    look = "solid",
    colours,
    behind,
    children,
  }: { look?: "over-clip" | "solid"; colours?: MakerColours; behind?: Snippet; children: Snippet } = $props();

  const style = $derived(
    colours
      ? `--pg-bg: ${colours.bg}; --pg-card: ${colours.card}; --pg-text: ${colours.text}; --pg-soft: ${colours.soft}; --pg-accent: ${colours.accent}; --pg-main: ${colours.main};`
      : undefined,
  );

  let Keyboard = $state.raw<Component>();
  $effect(() => {
    if (Keyboard) return;
    let coming: Promise<void> | undefined, field: unknown;
    const load = () => {
      coming ??= import("./GamepadKeyboard.svelte").then(
        async keys => {
          Keyboard = keys.default;
          await tick();
          // A field pressed while the keyboard was on its way gets it now.
          if (field) dispatchEvent(new CustomEvent(PAD_TYPE, { detail: field }));
        },
        () => (coming = undefined),
      );
    };
    const type = (event: Event) => {
      field = (event as CustomEvent).detail;
      load();
    };
    // Ready before it is asked for only where there is something to type in, so the feed doesn't carry it.
    const early = () => {
      if (document.querySelector("input, textarea")) load();
    };
    if (padConnected()) early();
    addEventListener("gamepadconnected", early);
    addEventListener(PAD_TYPE, type);
    return () => {
      removeEventListener("gamepadconnected", early);
      removeEventListener(PAD_TYPE, type);
    };
  });
</script>

<div class="shell {look}" class:maker={colours !== undefined} data-state={look} {style}>
  {#if behind}<div class="behind">{@render behind()}</div>{/if}
  <div class="front">{@render children()}</div>
</div>
{#if Keyboard}<Keyboard />{/if}

<style>
  .shell {
    position: relative;
    min-height: 100vh;
    color: var(--pg-text);
  }
  .solid {
    background: var(--pg-bg);
    overflow-x: clip;
  }
  .over-clip {
    min-height: 100dvh;
    height: 100dvh;
    overflow: hidden;
    background: var(--felt-deep);
  }
  .behind {
    position: absolute;
    inset: 0;
  }
  .front {
    position: relative;
    min-height: 100%;
  }
  .maker {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --pay: var(--pg-main);
    --pay-light: var(--pg-accent);
    --sage: var(--pg-soft);
  }
</style>
