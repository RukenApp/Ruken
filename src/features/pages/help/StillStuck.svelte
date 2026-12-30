<!-- Linktree reading page's last card, site.html #help, #htopic and #ans -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";
  import "./help.css";

  const { ask } = pickHelpWords(getWords().locale);
</script>

<section>
  <h2>{ask.title}</h2>
  <p>{ask.line}</p>
  <a class="action" href={resolve("/inbox/ruken")}><Icon name="chat" size="small" />{ask.button}</a>
</section>

<style>
  section {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  h2,
  p {
    margin: 0;
  }
  p {
    color: var(--sage);
  }
</style>
