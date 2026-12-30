<!-- A help thread (components.md section 6): its MessageBubble list, oldest at the top and newest at the foot, which is
     where the thread opens. New messages are read out as they come. Inbox, Studio help, the apps. -->
<script lang="ts">
  import MessageBubble from "./MessageBubble.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  type Message = {
    id: string;
    who: "you" | "studio" | "helper" | "staff";
    name?: string;
    face?: string;
    text: string;
    when: string;
  };
  let { messages }: { messages: Message[] } = $props();
  let list: HTMLElement | undefined = $state();

  $effect(() => {
    void messages.length;
    list?.lastElementChild?.scrollIntoView({ block: "end" });
  });
</script>

<section
  class="thread"
  bind:this={list}
  aria-label={words.chat.label}
  aria-live="polite"
  data-state={messages.length === 0 ? "empty" : "rest"}
>
  {#each messages as message (message.id)}
    <MessageBubble who={message.who} name={message.name} face={message.face} text={message.text} when={message.when} />
  {/each}
</section>

<style>
  .thread {
    display: grid;
    gap: var(--space-4);
    align-content: end;
  }
</style>
