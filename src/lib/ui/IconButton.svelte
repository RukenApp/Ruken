<!-- A round-square button with one picture: Back, Close, Search, Share, More, Sound, Gear (components.md section 4).
     Its spoken name is required, since the picture alone says nothing to a screen reader. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons.ts";

  let {
    icon,
    label,
    disabled = false,
    on = false,
    overClip = false,
    size = "normal",
    shown,
    onclick,
    ...rest
  }: {
    icon: IconName;
    label: string;
    disabled?: boolean;
    on?: boolean;
    overClip?: boolean;
    size?: "normal" | "small";
    /** For the catalogue: draws the focus ring without a key press. */
    shown?: "focus";
    onclick?: (event: MouseEvent) => void;
    [key: string]: unknown;
  } = $props();
</script>

<button
  class="round {size}"
  class:rk-glass={overClip}
  class:on
  class:ring={shown === "focus"}
  type="button"
  aria-label={label}
  aria-pressed={on || undefined}
  disabled={disabled || undefined}
  data-state={disabled ? "disabled" : (shown ?? (on ? "on" : "rest"))}
  {onclick}
  {...rest}
>
  <Icon name={icon} filled={on && (icon === "heart" || icon === "save" || icon === "star")} />
</button>

<style>
  .round {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target);
    height: var(--target);
    border: 0;
    border-radius: var(--radius-round);
    color: var(--chalk);
    cursor: pointer;
    transition: transform var(--move-press) var(--move-ease);
  }
  .round:not(.rk-glass) {
    background: var(--felt-raised);
  }
  [data-state="disabled"] {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .round:active {
    transform: scale(var(--press-scale));
  }
  .small {
    width: var(--target-small);
    height: var(--target-small);
  }
  .on {
    color: var(--pay-light);
  }
  .ring {
    outline: var(--ring-width) solid var(--ring);
    outline-offset: var(--ring-gap);
    box-shadow: 0 0 0 calc(var(--ring-width) * 3) var(--ring-glow);
  }
</style>
