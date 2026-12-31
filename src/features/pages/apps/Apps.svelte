<!-- Get the apps (site.html #apps): the reader's own device first with its one blue button, what to do with the file, and the other devices.
     Reference: Xbox Game Pass. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { inApp } from "../../../lib/in-app.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickAppsWords } from "../../../lib/words/apps/index.ts";
  import Idea from "../Idea.svelte";
  import LinkButton from "../LinkButton.svelte";
  import PageTop from "../PageTop.svelte";
  import Steps from "../Steps.svelte";
  import { downloads, megabytes, SYSTEMS, type System } from "./downloads.ts";

  let {
    system,
    picked = false,
    offered = downloads,
  }: {
    /** The device the page is about, or null when the browser didn't say. */
    system: System | null;
    /** Whether the reader chose it, so it may not be the device in their hand. */
    picked?: boolean;
    offered?: typeof downloads;
  } = $props();
  const w = pickAppsWords(getWords().locale);

  // Only the browser can tell: an iPad says it is a Mac, a big Android tablet that it is Linux, and Ruken's own apps say what they are only here.
  let looked = $state(false),
    hasTouch = $state(false),
    isInApp = $state(false);
  onMount(() => {
    hasTouch = navigator.maxTouchPoints > 1;
    isInApp = inApp() !== undefined;
    looked = true;
  });
  const now = $derived(picked || !hasTouch ? system : system === "mac" ? "iphone" : system === "linux" ? null : system);
  const words = $derived(now && w.systems[now]);
  const file = $derived(now && now !== "iphone" ? offered[now] : undefined);
  const iconOf = (one: System) => (one === "android" || one === "iphone" ? "phone" : "laptop");
</script>

<div class="apps" data-apps={isInApp ? "in-app" : (now ?? "pick")} data-state={looked ? "ready" : "looking"}>
  <PageTop title={w.headline} line={w.intro} />

  {#if isInApp}
    <section class="own">
      <span class="device"><Icon name="check" /></span>
      <div>
        <h2>{w.inApp.title}</h2>
        <p>{w.inApp.line}</p>
      </div>
    </section>
  {:else}
    {#if now && words}
      <section class="own">
        <span class="device"><Icon name={iconOf(now)} /></span>
        <div>
          <h2>{picked ? words.name : words.own}</h2>
          <p>{now === "iphone" || file ? words.about : w.notYet}</p>
          {#if file}<p class="size">{w.size(megabytes(file.bytes), file.version)}</p>{/if}
        </div>
        {#if file}
          <LinkButton
            look="main"
            href={resolve("/(public)/apps/get/[file]", { file: file.file })}
            download={file.file}
            data-pad-first=""
          >
            <Icon name="dl" />{w.download}
          </LinkButton>
        {:else if now !== "iphone"}
          <LinkButton look="main" href={resolve("/feed")} data-pad-first="">
            <Icon name="play" filled />{w.play}
          </LinkButton>
        {/if}
      </section>
      {#if file || now === "iphone"}<section>
          <h2>{w.after}</h2>
          <Steps steps={words.steps} />
        </section>{/if}
    {/if}

    <section>
      <h2>{w.other}</h2>
      <ul>
        {#each SYSTEMS.filter(one => one !== now) as one (one)}
          <li>
            <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The same page, about another device. -->
            <a href="?for={one}">
              <Icon name={iconOf(one)} /><span>{w.systems[one].name}</span><Icon name="next" size="small" />
            </a>
          </li>
        {/each}
      </ul>
    </section>
    <div>
      <Idea title={w.why} text={w.whyLine} />
      <Idea title={w.update} text={w.updateLine} />
    </div>
  {/if}
</div>

<style>
  .apps {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) 2rem / 1.12 var(--font-display);
    overflow-wrap: break-word;
  }
  p {
    margin: 0;
    text-wrap: pretty;
  }
  .own {
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    padding: var(--space-6);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  .own > div {
    display: grid;
    gap: var(--space-2);
  }
  /* What says it is a Mac or Linux may be an iPad or a tablet, so its button waits until the page has looked. Without scripts it can't look. */
  @media (scripting: enabled) {
    .apps[data-state="looking"]:is([data-apps="mac"], [data-apps="linux"]) .own > :global(a) {
      visibility: hidden;
    }
  }
  .size {
    color: var(--sage);
  }
  .device {
    display: grid;
    place-items: center;
    width: 4.5rem;
    height: 4.5rem;
    border-radius: var(--radius-tile);
    background: var(--felt);
    color: var(--pay-light);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  a {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target-big);
    padding: var(--space-3) var(--space-5);
    border-radius: var(--menu-radius);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) 1.125rem / var(--line-tight) var(--font-text);
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  a:hover {
    background: var(--wash);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    h2 {
      font-size: 1.625rem;
    }
    .own {
      grid-template-columns: auto minmax(0, 1fr);
      padding: var(--space-5);
      border-radius: var(--menu-radius);
    }
    .own > :global(a) {
      grid-column: 1 / -1;
    }
    .device {
      width: 3.5rem;
      height: 3.5rem;
    }
    ul {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h2 {
      font-size: 1.625rem;
    }
  }
</style>
