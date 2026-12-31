<!-- The gamepad picture with this page's jobs labelled (components.md sections 3 and 8). One drawing for every page,
     brought over from the mockups by scripts/gamepad-art.ts; each page passes its own jobs, each job gets its leader and
     dot, and a shoulder part with no job on the page is dimmed. GamepadHelpCard opens it. Reference: Game Pass. -->
<script lang="ts">
  import { onMount } from "svelte";
  import Card from "./Card.svelte";
  import Button from "./Button.svelte";
  import { ahead } from "./ahead.ts";
  import drawing from "./art/gamepad.svg?url";
  import { pad, type PadJob } from "./art/gamepad.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { jobs, open = $bindable(false) }: { jobs: { job: PadJob; label: string }[]; open?: boolean } = $props();

  const have = $derived(new Set(jobs.map(({ job }) => job)));
  const dimmed = $derived(
    Object.entries(pad.dim)
      .filter(([, job]) => !have.has(job as PadJob))
      .map(([part]) => `[data-part="${part}"]`),
  );
  const place = (job: PadJob) => {
    const { x, y, a } = pad.jobs[job].at;
    if (a === "r") return `right: ${(100 - x).toFixed(1)}%; top: ${y}%; transform: translateY(-50%)`;
    return `left: ${x}%; top: ${y}%; transform: ${a === "c" ? "translate(-50%, -50%)" : "translateY(-50%)"}`;
  };

  // The drawing is 26 KB compressed, for a card few people open: it comes once the page is in, and the card opens with
  // its labels whether or not the drawing is here yet.
  let art = $state.raw("");
  let coming: Promise<void> | undefined;
  function fetchArt() {
    coming ??= fetch(drawing)
      .then(async answer => {
        if (answer.ok) art = await answer.text();
      })
      .catch(() => {})
      .finally(() => {
        if (!art) coming = undefined;
      });
  }
  onMount(() => ahead(fetchArt));
  // Once opened it stays drawn, so it is there while the card closes.
  let opened = $state(false);
  $effect(() => {
    if (!open) return;
    opened = true;
    fetchArt();
  });

  let figure: HTMLElement | undefined = $state();
  $effect(() => {
    if (figure === undefined || !opened || !art) return;
    for (const part of figure.querySelectorAll(".gp-dim")) part.classList.remove("gp-dim");
    for (const part of dimmed.length > 0 ? figure.querySelectorAll(dimmed.join(",")) : []) part.classList.add("gp-dim");
  });
</script>

<svelte:window ononline={fetchArt} />
<Card bind:open beside title={words.pad.helpTitle}>
  <figure
    bind:this={figure}
    class="fig"
    style="aspect-ratio: {pad.w} / {pad.h}; --pad-ratio: {pad.w / pad.h}"
    data-state={jobs.length > 0 ? "labelled" : "plain"}
    data-drawing={art ? "here" : "coming"}
  >
    <svg class="draw" viewBox="0 0 {pad.w} {pad.h}" aria-hidden="true">
      <g class="art">
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- the drawing is our own file, made from the approved mockup -->
        {#if opened}{@html art}{/if}
      </g>
      <g class="lead">
        {#each jobs as { job } (job)}<path d={pad.jobs[job].d} />{/each}
      </g>
      <g class="pin">
        {#each jobs as { job } (job)}{#each pad.jobs[job].dots as [cx, cy], at (at)}<circle
              {cx}
              {cy}
              r="3.4"
            />{/each}{/each}
      </g>
    </svg>
    {#each jobs as { job, label } (job)}<span class="label" style={place(job)}>{label}</span>{/each}
  </figure>
  {#snippet actions()}
    <Button wide data-pad-first="" onclick={() => (open = false)}>{words.common.done}</Button>
  {/snippet}
</Card>

<style>
  .fig {
    position: relative;
    width: 100%;
    max-width: var(--help-width);
    margin: 0 auto;
  }
  .draw {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .draw :global(path),
  .draw :global(circle) {
    vector-effect: non-scaling-stroke;
  }
  .art :global(.gp-e2),
  .art :global(.gp-e3),
  .art :global(.gp-lit) {
    fill: none;
    stroke-linejoin: round;
  }
  .art :global(.gp-e2) {
    stroke: var(--sage);
    stroke-opacity: 0.6;
    stroke-width: 2.4;
  }
  .art :global(.gp-e3) {
    stroke: var(--sage);
    stroke-opacity: 0.32;
    stroke-width: 2;
  }
  .art :global(.gp-lit) {
    stroke: var(--help-lit);
    stroke-width: 2.6;
  }
  .art :global(:is(.gp-l2, .gp-l3, .gp-knurl)) {
    fill: none;
    stroke: var(--sage);
    stroke-width: 1;
    stroke-linecap: round;
  }
  .art :global(.gp-l2) {
    stroke-opacity: 0.4;
  }
  .art :global(.gp-l3) {
    stroke-opacity: 0.17;
  }
  .art :global(.gp-knurl) {
    stroke-opacity: 0.34;
  }
  .art :global(:is(.gp-bump, .gp-dots)) {
    fill: var(--sage);
  }
  .art :global(.gp-bump) {
    opacity: 0.4;
  }
  .art :global(.gp-arrow) {
    fill: var(--sage);
    fill-opacity: 0.3;
  }
  .art :global(.gp-halo) {
    fill: var(--felt-deep);
    opacity: 0.6;
    filter: blur(var(--help-halo-blur));
  }
  .art :global(.gp-dim) {
    opacity: 0.3;
  }
  .lead {
    fill: none;
    stroke: var(--help-lit);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .pin {
    fill: var(--help-lit);
  }
  .label {
    position: absolute;
    white-space: nowrap;
    padding: 0 var(--space-2);
    border-radius: var(--pad-label-radius);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-sm) / var(--line-tight) var(--font-text);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .label {
      font-size: var(--text-xs);
    }
  }
  /* Sideways the drawing stands beside Done at the mockup's size (feed-a-reels.html #padhelp: 400 px, labels .8rem),
     and no taller than the card leaves under its top row (Card's sideways margin, padding, top row and gap), so the
     whole pad shows without scrolling. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .fig {
      max-width: min(
        var(--help-width-sideways),
        (100vh - var(--space-6) - var(--space-3) - var(--space-4) - var(--target) - var(--space-2)) * var(--pad-ratio)
      );
    }
    .label {
      font-size: var(--text-xs);
    }
  }
</style>
