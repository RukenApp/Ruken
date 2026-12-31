import { onMount } from "svelte";

// Where MenuBar.svelte puts the menu at the top left or down the left edge, by its own two media queries.
const TOP_LEFT =
  "(min-width: 68.75rem) and (min-height: 37.5rem), (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape)";

/** Whether the menu is the first thing on the screen, so Tab and a screen reader come to it first too. At the bottom it comes last. */
export function menuFirst() {
  let first = $state(false);
  onMount(() => {
    const query = matchMedia(TOP_LEFT);
    const set = () => (first = query.matches);
    set();
    query.addEventListener("change", set);
    return () => query.removeEventListener("change", set);
  });
  return {
    get now() {
      return first;
    },
  };
}
