<!-- Reporting something (components.md section 3): nothing picked → a reason picked → Something else opens a box →
     sending → Thanks, or back with a line when it didn't send. Where it fits, a switch hides the person or the game
     too. `what` shows the thing being reported (a reply, a review, a game) above the question. -->
<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import ChoiceList from "./ChoiceList.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import Switch from "./Switch.svelte";
  import TextArea from "./TextArea.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    title,
    reasons = words.report.reasons,
    details,
    picked = $bindable(""),
    other = $bindable(""),
    hide,
    hidden = $bindable(false),
    now = "rest",
    failure,
    gone,
    what,
    about,
    solid = false,
    onlanguage,
    edit,
    onsend,
    onclose,
  }: {
    open?: boolean;
    title: string;
    reasons?: readonly string[];
    details?: { note: string; pick: string; thanks: string; soon: string };
    picked?: string;
    other?: string;
    /** The switch, where it fits: "Hide everything from Rosa" and its line. */
    hide?: { title: string; line: string };
    hidden?: boolean;
    now?: "rest" | "sending" | "failed" | "thanks";
    /** What the Thanks card adds when the switch was on: "You won't see anything from Rosa again." */
    failure?: string;
    gone?: string;
    what?: Snippet;
    /** The address of the thing being reported, which goes along to the form for a private picture or copied work. */
    about?: string;
    solid?: boolean;
    onlanguage?: () => void;
    edit?: { change: string; withdraw: string; onwithdraw: () => void };
    onsend?: (report: { reason: string; other: string; hide: boolean }) => void;
    onclose?: () => void;
  } = $props();
  const r = words.report;
  // Once Something else has opened its box, the box stays while the card is open: flicking past it with the arrow
  // keys, which pick as they move, keeps what was typed. The gamepad only moves the focus, and its A picks.
  let otherOpen = $state(false);
  $effect(() => {
    if (picked === r.other) otherOpen = true;
  });
  // Reveal the saved answer once the modal is open, without moving focus or opening the keyboard.
  let form = $state<HTMLDivElement>();
  $effect(() => {
    if (!open || !edit || !form) return;
    void tick().then(() => {
      const answer = form?.querySelector("textarea") ?? form?.querySelector('[aria-checked="true"]');
      answer?.scrollIntoView({ block: "nearest" });
    });
  });
  const choices = $derived([...reasons, r.other].map(reason => ({ value: reason, title: reason })));
  // The law asks more of these two than a report holds, and its form works without an account too.
  const notice = $derived(
    picked === words.moderation.reasons.private_picture
      ? ({ kind: "private-picture", label: r.takeDown } as const)
      : picked === words.moderation.reasons.copied
        ? ({ kind: "copying", label: r.copiedWork } as const)
        : undefined,
  );
  const noticeForm = $derived(
    notice && `/contact/${notice.kind}?about=${encodeURIComponent(about ? location.host + about : "")}`,
  );
  const shown = $derived(
    now === "rest"
      ? picked === ""
        ? "nothing"
        : picked === r.other
          ? "something-else"
          : "picked"
      : now === "thanks"
        ? "thanks"
        : now,
  );
</script>

{#snippet legal()}
  {#if notice}<a class="legal" href={resolve(noticeForm as PathnameWithSearchOrHash)} target="_blank" rel="noopener">
      {notice.label}
    </a>{/if}
{/snippet}

{#if now === "thanks"}
  <Card bind:open title={details?.thanks ?? r.thanks} look={solid ? "solid" : "done"} {onlanguage} {onclose}>
    {#if solid}<span class="done"><Icon name="check" size="big" /></span>{/if}
    <p data-state={shown}>{hidden && gone ? `${r.soon} ${gone}` : (details?.soon ?? r.soon)}</p>
    {#snippet actions()}{@render legal()}<Button wide onclick={() => (open = false)}>
        {words.common.done}
      </Button>{/snippet}
  </Card>
{:else}
  <Card bind:open {title} look={solid ? "solid" : "card"} {onlanguage} {onclose}>
    <div bind:this={form} class="report" class:solid data-state={shown}>
      {#if what}<div class="what">{@render what()}</div>{/if}
      <p class="question">{r.question}</p>
      <ChoiceList label={r.question} {choices} bind:value={picked} />
      {#if details || otherOpen || picked === r.other}<TextArea
          label={details?.note ?? r.otherLabel}
          bind:value={other}
          rows={2}
          most={solid ? 500 : undefined}
        />{/if}
      {#if hide}<Switch title={hide.title} line={hide.line} checked={hidden} onchange={on => (hidden = on)} />{/if}
      {#if now === "failed"}<FieldError text={failure ?? r.didntSend} />{/if}
    </div>
    {#snippet actions()}
      {@render legal()}
      {#if edit}<Button variant="quiet" wide state={now === "sending" ? "disabled" : "rest"} onclick={edit.onwithdraw}>
          {edit.withdraw}
        </Button>{/if}
      <Button
        wide
        state={now === "sending" ? "busy" : now === "failed" ? "failed" : picked === "" ? "disabled" : "rest"}
        onclick={() => onsend?.({ reason: picked, other: details || picked === r.other ? other : "", hide: hidden })}
      >
        {picked === "" ? (details?.pick ?? r.pickReason) : edit ? edit.change : r.send}
      </Button>
    {/snippet}
  </Card>
{/if}

<style>
  /* In the row that stays put, so a long list never hides it. */
  .legal {
    display: grid;
    align-items: center;
    min-height: var(--target);
    color: var(--chalk);
    font-size: var(--text-sm);
    text-align: center;
  }
  .done {
    align-self: center;
    display: grid;
    place-items: center;
    width: var(--done-mark);
    height: var(--done-mark);
    border-radius: var(--radius-round);
    background: var(--felt-raised);
    color: var(--pay-light);
  }
  .done :global(.icon) {
    width: var(--done-icon);
    height: var(--done-icon);
  }
  .report {
    display: grid;
    gap: var(--space-3);
  }
  .question {
    margin: 0;
    color: var(--sage);
    font: var(--weight-strong) var(--text-sm) / 1.3 var(--font-text);
  }
  .what {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .solid .what {
    overflow-wrap: anywhere;
  }
  .solid :global(textarea) {
    scroll-margin-block: var(--space-2);
  }
  :global(.card:has(.report.solid) .body) {
    min-height: 0;
    overflow: auto;
    padding: var(--space-2);
    margin: calc(-1 * var(--space-2));
  }
  @media (max-height: 45rem) {
    :global(.card .body:has(> .report:not(.solid))) {
      min-height: 0;
      overflow: auto;
      padding: var(--space-2) var(--space-2) var(--space-5);
      margin: calc(-1 * var(--space-2));
      scroll-padding-bottom: var(--space-5);
      mask-image: linear-gradient(to top, transparent, var(--chalk) var(--space-5));
    }
    :global(.card.typing .body:has(> .report:not(.solid))) {
      padding-bottom: var(--space-2);
      mask-image: none;
    }
    .report:not(.solid),
    .report:not(.solid) :global(.rk-choices) {
      gap: var(--space-1);
    }
    .report:not(.solid) .what {
      padding: var(--space-2);
      font-size: var(--text-sm);
    }
    .report:not(.solid) .what :global(p) {
      margin: 0;
    }
    .report:not(.solid) :global(.rk-choice) {
      min-height: var(--target-small);
      padding: var(--space-1) var(--space-2);
      font-size: var(--text-sm);
    }
  }
  @media (max-height: 34rem) {
    .solid {
      gap: var(--space-2);
    }
    .solid .question,
    .solid .what {
      display: none;
    }
    .solid :global(.rk-choice) {
      min-height: var(--target-small);
      padding-block: var(--space-2);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .report:not(.solid) :global(.rk-choices) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .done {
      width: var(--target);
      height: var(--target);
    }
    .solid :global(.field) {
      grid-template-columns: auto 1fr;
      align-items: center;
    }
    .solid :global(textarea) {
      grid-column: 2;
      grid-row: 1 / 3;
      min-height: var(--target);
      padding-block: var(--space-2);
    }
    .solid :global(.rk-choices) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .solid :global(.rk-choice) {
      font-size: var(--text-sm);
      padding: var(--space-1) var(--space-2);
    }
    :global(.card:has(.report.solid) .actions) {
      flex-direction: row;
    }
  }
</style>
