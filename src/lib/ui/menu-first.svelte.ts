import { onMount } from "svelte";

// Where MenuBar.svelte puts the menu down the left edge or at the top left, by its own two media queries.
const LEFT_EDGE = "(min-width: 68.75rem) and (min-height: 37.5rem)";
const TOP_LEFT = "(max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape)";

/** Whether the menu is the first thing on the screen, so Tab and a screen reader come to it first too. At the bottom it comes last. */
export function menuFirst() {
  let edge = $state(false);
  let top = $state(false);
  onMount(() => {
    const left = matchMedia(LEFT_EDGE),
      upper = matchMedia(TOP_LEFT);
    const set = () => {
      edge = left.matches;
      top = upper.matches;
    };
    set();
    for (const query of [left, upper]) query.addEventListener("change", set);
    return () => {
      for (const query of [left, upper]) query.removeEventListener("change", set);
    };
  });
  return {
    get now() {
      return edge || top;
    },
    /** Down the left edge, on a computer. */
    get beside() {
      return edge;
    },
  };
}
