<!-- Keeps a control that takes the focus clear of the top row, and of a message at the foot. WebKit leaves `scroll-margin`
     out when it moves the page to such a control, so the page is moved here as well. -->
<script lang="ts">
  function clear({ target }: FocusEvent) {
    if (!(target instanceof HTMLElement) || !target.matches('[data-staff-room="people"] main :focus-visible')) return;
    const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(target);
    const room = innerHeight - parseFloat(scrollMarginTop) - parseFloat(scrollMarginBottom);
    // A sideways phone hardly has room between the two for one control, so it goes right under the top row.
    target.scrollIntoView({ block: target.offsetHeight > room ? "start" : "nearest" });
  }
</script>

<svelte:document onfocusin={clear} />

<style>
  :global([data-staff-room="people"] main :is(button, a)) { scroll-margin-block: calc(var(--top-row-height) + var(--space-1)) var(--space-3); }
  /* Clear of that message, with room to scroll the last buttons out from under it. */
  :global(body:has(.toast) [data-staff-room="people"] main :is(button, a)) { scroll-margin-block: var(--top-row-height) calc(var(--toast-bottom) + 2 * var(--target)); }
  :global(body:has(.toast) [data-staff-room="people"] main) { padding-bottom: calc(var(--toast-bottom) + 2 * var(--target)); }
</style>
