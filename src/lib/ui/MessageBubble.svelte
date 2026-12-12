<!-- One message in a help thread (components.md section 6): who (you, a studio, Ruken's helper, a person at Ruken),
     the words, when. Yours sits paler with "You" at the right; anyone else's carries their face and name. Inbox,
     Studio help, staff chat, the apps. -->
<script lang="ts">
  import Face from "./Face.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    who,
    name,
    face,
    text,
    when,
  }: { who: "you" | "studio" | "helper" | "staff"; name?: string; face?: string; text: string; when: string } = $props();
</script>

<article class="bubble {who}" data-state={who}>
  <header>
    {#if who === "you"}
      <span class="when">{words.chat.you} · {when}</span>
    {:else}
      <Face src={face} name={name ?? ""} size="small" /><b>{name}</b><span class="when">{when}</span>
    {/if}
  </header>
  <p>{text}</p>
</article>

<style>
  .bubble { display: grid; gap: var(--space-2); padding: var(--space-3) var(--space-4); border-radius: var(--radius-field); background: var(--felt-raised); color: var(--chalk); }
  .you { background: var(--wash); }
  .helper { background: var(--felt); box-shadow: inset 0 0 0 var(--line) var(--felt-raised); }
  header { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
  b { flex: 1; min-width: 0; font: var(--weight-strong) var(--text-md) / 1.2 var(--font-text); }
  .when { margin-left: auto; color: var(--sage); font: var(--weight-text) var(--text-sm) / 1.2 var(--font-text); white-space: nowrap; }
  p { margin: 0; font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text); overflow-wrap: anywhere; }
</style>
