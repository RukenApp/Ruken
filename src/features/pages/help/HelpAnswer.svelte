<script lang="ts">
  import { page } from "$app/state";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import { guides } from "../../../lib/guides.ts";
  import CopyButton from "../../../lib/ui/CopyButton.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";
  import { makeFormat } from "../../../lib/words/format.ts";
  import AnswerLinks from "./AnswerLinks.svelte";
  import { aiLooksFirst } from "../check.ts";
  import { changed, isGuide, isOpen, related as relatedTo, topicOf, typed, type Article } from "./articles.ts";
  import StillStuck from "./StillStuck.svelte";
  import "./help.css";

  let {
    article,
    from = null,
    aiFirst = aiLooksFirst,
    pays = false,
    chat = false,
  }: { article: Article; from?: string | null; aiFirst?: boolean; pays?: boolean; chat?: boolean } = $props();
  const w = pickHelpWords(getWords().locale);
  const topic = $derived(topicOf(article, from));
  const related = $derived(
    relatedTo(article, topic).filter(
      id =>
        isOpen(id, pays, hides) &&
        !(article === "get-your-game-on-ruken" && (id === "github" || id === "record-screen")),
    ),
  );
  const answer = $derived(w.answers[article]);
  const date = $derived(changed[article]);
  let copied = $state(false);
</script>

{#snippet steps(lines: readonly string[])}
  <ol>
    {#each lines as line (line)}<li>{line}</li>{/each}
  </ol>
{/snippet}

<article class="help" data-state="ready">
  {#if from === "/help/get-your-game-on-ruken"}
    <a href={resolve("/(public)/help/[article=article]", { article: "get-your-game-on-ruken" })}>
      <Icon name="back" size="small" />{w.answers["get-your-game-on-ruken"].title}
    </a>
  {:else}
    <a href={resolve("/(public)/help/topic/[topic=topic]", { topic })}>
      <Icon name="back" size="small" />{w.topics[topic]}
    </a>
  {/if}
  <h1>{answer.title}</h1>
  {#if date}<small>{w.changed(makeFormat({ language: w.locale }).date(new Date(date)))}</small>{/if}
  {#if article === "get-your-game-on-ruken"}
    <p>{answer.lines[0]}</p>
    <h2>{w.helper}</h2>
    <p>{w.intro}</p>
    <div><CopyButton label={w.copy} text={w.prompt} bind:copied /></div>
    <small role="status">{copied ? w.copied : w.manual}</small>
    <details>
      <summary><Icon name="down" size="small" />{w.read}</summary>
      <p>{w.prompt}</p>
    </details>
    <h2>{w.need}</h2>
    <ul>
      {#each w.needs as line (line)}<li>{line}</li>{/each}
    </ul>
    <AnswerLinks ids={["github", "record-screen"]} from={article} />
    <h2>{w.engines.title}</h2>
    <AnswerLinks ids={Object.values(guides).filter(id => isOpen(id, pays, hides))} from={article} />
    <h2>{w.steps}</h2>
    {#each w.guide as step (step.title)}
      {@const part = aiFirst && step === w.guide[3] ? w.aiFirst : step}
      <h3>{part.title}</h3>
      {#each part.lines as line (line)}<p>{line}</p>{/each}
    {/each}
    <h2>{w.later}</h2>
    <p>{w.change}</p>
    <h2>{w.fixes}</h2>
    {@render steps(w.fix)}
  {:else if article === "github"}
    <p>{answer.lines[0]}</p>
    {@render steps(w.github)}
    <h2>{w.folder}</h2>
    {#each w.setup as line (line)}<p>{line}</p>{/each}
  {:else if article === "record-screen"}
    {#each answer.lines as line (line)}<p>{line}</p>{/each}
    {#each w.recording as part (part.title)}
      <h2>{part.title}</h2>
      {#each part.devices as device (device.title)}<h3>{device.title}</h3>
        {@render steps(device.lines)}{/each}
    {/each}
  {:else if article === "how-the-feed-works"}
    <p>{answer.lines[0]}</p>
    {#each w.feed as part (part.title)}
      <h2>{part.title}</h2>
      <ul>
        {#each part.lines as line (line)}<li>{line}</li>{/each}
      </ul>
    {/each}
    <a href={resolve("/(public)/privacy")}>{w.privacy}</a>
  {:else}
    {@render steps(answer.lines)}
    {@const code = article === "bevy" ? w.engines.command : typed[article]}
    {#if code}
      <pre><code>{code}</code></pre>
      <div><CopyButton text={code} /></div>
    {/if}
    {#if article === "bevy"}
      <a href={w.engines.install.href} rel="external">{w.engines.install.label}</a>
    {:else if article === "unreal"}
      <a href={w.engines.epic.href} rel="external">{w.engines.epic.label}</a>
    {/if}
    {#if isGuide(article)}
      <h2>{w.engines.then}</h2>
      {@render steps(article === "unreal" ? w.engines.zip : w.engines.ship)}
      <small>{article === "unreal" ? w.engines.zipSize : w.engines.size}</small>
      <h2>{w.engines.fixes}</h2>
      <ul>
        {#each w.engines.fix[article] as line (line)}<li>{line}</li>{/each}
      </ul>
    {/if}
  {/if}
  {#if "note" in answer}<small>{answer.note}</small>{/if}
  {#if "action" in answer}
    {@const href = answer.action.href}
    {@const label = (href === "/join" && page.data.beta?.join) || answer.action.label}
    {#if href.startsWith("/")}
      <a class="action" href={resolve(href as PathnameWithSearchOrHash)}>{label}</a>
    {:else}
      <a class="action" {href} rel="external">{label}</a>
    {/if}
  {/if}
  {#if related.length}
    <h2>{w.more}</h2>
    <AnswerLinks ids={related} />
  {/if}
  {#if chat}<StillStuck />{/if}
</article>

<style>
  ol,
  ul {
    display: grid;
    gap: var(--space-3);
    padding-inline-start: var(--space-5);
  }
  ol {
    list-style: none;
    padding: 0;
    counter-reset: step;
  }
  ol li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
    counter-increment: step;
  }
  ol li::before {
    content: counter(step);
    display: grid;
    place-items: center;
    width: var(--target-small);
    height: var(--target-small);
    border-radius: var(--radius-round);
    background: var(--felt-raised);
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
  pre {
    margin: 0;
    padding: var(--space-4);
    overflow-x: auto;
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
    font-size: var(--text-md);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--sage);
  }
  details p {
    white-space: pre-wrap;
    user-select: text;
  }
</style>
