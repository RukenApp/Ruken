<!-- A link that starts an email to Ruken. -->
<script lang="ts">
  import { RUKEN_EMAIL } from "./email.ts";
</script>

<a href={"mailto:" + RUKEN_EMAIL}>{RUKEN_EMAIL}</a>

<style>
  a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target);
    color: var(--pay-light);
  }
</style>
