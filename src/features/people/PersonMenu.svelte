<!-- Linktree person actions, profile.html#pmenup -->
<script lang="ts">
  import { onMount } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { MenuProps } from "./people.browser.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { changeLimit, type Change } from "./change.ts";

  let {
    name,
    handle,
    maker,
    muted,
    restricted,
    blocked,
    languages,
    immediate,
    initial,
    onclose,
    onreport,
    onsaved,
    onlanguage,
  }: MenuProps = $props();
  const words = $derived(pickPeopleWords(languages));
  const m = $derived(words.menu);
  const ask = $derived(words.ask);
  // svelte-ignore state_referenced_locally
  let question = $state<"block" | "restrict" | undefined>(initial && (initial === "restrict" ? "restrict" : "block"));
  // svelte-ignore state_referenced_locally
  let phase = $state<"rest" | "saving" | "failed">(initial === "saving" || initial === "failed" ? initial : "rest");
  let pending = $state<Change>();
  let key = "";
  const busy = $derived(phase === "saving");
  const buttonState = $derived(busy ? "busy" : phase === "failed" ? "failed" : "rest");
  const rows = $derived([
    ...(blocked
      ? []
      : ([
          {
            kind: "mute",
            icon: muted ? "sound" : "muted",
            on: !muted,
            label: muted ? m.unmute : m.mute,
            line: muted ? (maker ? words.toast.makerUnmuted : words.toast.unmuted) : maker ? m.makerMute : m.memberMute,
          },
          {
            kind: "restrict",
            icon: "lock",
            on: !restricted,
            label: restricted ? m.unrestrict : m.restrict,
            line: restricted ? m.unrestrictLine : m.restrictLine,
          },
        ] as const)),
    {
      kind: "block",
      icon: "block",
      on: !blocked,
      label: blocked ? m.unblock : m.block,
      line: blocked ? "" : maker ? m.makerBlock : m.memberBlock,
    },
  ] as const);

  onMount(() => {
    if (immediate) void save(immediate);
  });

  async function save(change: Change) {
    if (busy) return;
    if (!pending) {
      pending = change;
      key = crypto.randomUUID();
    }
    phase = "saving";
    try {
      await changeLimit(handle, pending, key);
      await onsaved(pending);
    } catch {
      phase = "failed";
    }
  }
</script>

<div id="pmenu" data-state={phase === "rest" && question ? "asking" : phase}>
  {#if question}
    {@const block = question === "block"}
    {@const line = block
      ? [ask.blockLine, maker && ask.maker, ask.blockHint].filter(Boolean).join(" ")
      : ask.restrictLine}
    <ConfirmCard
      open
      question={ask[question](name)}
      {line}
      yes={m[question]}
      keep={ask.cancel}
      busyWord={block ? ask.blocking : ask.restricting}
      error={phase === "failed" ? m.failed : undefined}
      state={buttonState}
      onyes={() => question && save({ kind: question, on: true })}
      {onclose}
    />
  {:else}
    <Card open title={name} look="solid" {onclose} {onlanguage}>
      {#if phase === "failed"}<p role="alert">{m.failed}</p>{/if}
      {#each rows as row (row.kind)}
        <Button
          wide
          variant={row.kind === "block" && row.on ? "remove" : "plain"}
          state={pending ? (pending.kind === row.kind ? buttonState : "disabled") : "rest"}
          onclick={() => {
            if (pending) void save(pending);
            else if (row.on && row.kind !== "mute") question = row.kind;
            else void save({ kind: row.kind, on: row.on });
          }}
        >
          <Icon name={row.icon} /><span>
            {row.label}{#if row.line}<small>{row.line}</small>{/if}
          </span>
        </Button>
      {/each}
      <Button variant="plain" wide state={pending ? "disabled" : "rest"} onclick={onreport}>
        <Icon name="flag" />{m.report}
      </Button>
    </Card>
  {/if}
</div>

<style>
  #pmenu :global(.solid .button) {
    justify-content: flex-start;
    text-align: left;
    white-space: normal;
  }
  small {
    display: block;
    font: var(--text-sm) / 1.3 var(--font-text);
  }
  #pmenu :global(.body) {
    min-height: 0;
    overflow: auto;
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    #pmenu :global(.solid .body) {
      gap: 0;
    }
    #pmenu :global(.solid .button) {
      min-height: var(--target-small);
    }
  }
</style>
