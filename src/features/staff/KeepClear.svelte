<!-- Room round a control on Team that takes the focus: under the top row, and over a message at the foot while one shows. `StaffPage` scrolls it there. -->
<style>
  :global([data-staff-room="people"] main :is(button, a)) { scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-3); }
  /* With room to scroll the last buttons out from under the message. */
  :global(body:has(.toast) [data-staff-room="people"] main :is(button, a)) { scroll-margin-bottom: calc(var(--toast-bottom) + 2 * var(--target)); }
  :global(body:has(.toast) [data-staff-room="people"] main) { padding-bottom: calc(var(--toast-bottom) + 2 * var(--target)); }
  /* A sideways phone has little room between the two, so the message sits right at the foot. The second column is taller than
     the screen there, and one that sticks would keep its last buttons out of reach. */
  @media (max-height: 31.25rem) and (orientation: landscape) {
    :global(body:has([data-staff-room="people"])) { --toast-bottom: var(--space-3); }
    :global([data-staff-room="people"] main aside) { position: static; }
  }
</style>
