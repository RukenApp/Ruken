<!-- Keeps a control that takes the focus clear of the top row, and of a message at the foot while one shows. -->
<script lang="ts">
  /** WebKit doesn't always leave the margins below by itself. A press by hand moves nothing under the finger. */
  function clear({ target }: FocusEvent) {
    if (target instanceof Element && target.matches('[data-staff-room] main *:focus-visible')) target.scrollIntoView({ block: "nearest" });
  }
</script>

<svelte:document onfocusin={clear} />

<style>
  :global(:is([data-staff-room="people"], [data-staff-room="first_week"], [data-staff-room="practice"]) main :is(button, a)) { scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-3); }
  /* With room to scroll the last buttons out from under the message. */
  :global(body:has(.toast) :is([data-staff-room="people"], [data-staff-room="first_week"], [data-staff-room="practice"]) main :is(button, a)) { scroll-margin-bottom: calc(var(--toast-bottom) + 2 * var(--target)); }
  :global(body:has(.toast) :is([data-staff-room="people"], [data-staff-room="first_week"], [data-staff-room="practice"]) main) { padding-bottom: calc(var(--toast-bottom) + 2 * var(--target)); }
  /* A sideways phone has little room between the two, so the message sits right at the foot. The second column is taller than
     the screen there, and one that sticks would keep its last buttons out of reach. */
  @media (max-height: 31.25rem) and (orientation: landscape) {
    :global(body:has(:is([data-staff-room="people"], [data-staff-room="first_week"], [data-staff-room="practice"]))) { --toast-bottom: var(--space-3); }
    /* A message is one line high here, and a tall row needs the rest of the room. */
    :global(body:has(.toast) :is([data-staff-room="people"], [data-staff-room="first_week"], [data-staff-room="practice"]) main :is(button, a)) { scroll-margin-bottom: calc(var(--toast-bottom) + var(--target) + var(--space-2)); }
    :global(:is([data-staff-room="people"], [data-staff-room="first_week"], [data-staff-room="practice"]) main aside) { position: static; }
  }
</style>
