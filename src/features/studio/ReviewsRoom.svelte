<!-- Xbox Game Pass Studio, studio.html#r-reviews -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import Button from "../../lib/ui/Button.svelte";
  import ReviewCard from "../../lib/ui/ReviewCard.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import type { Review } from "../reviews/reviews.browser.ts";
  import { writer } from "../talks/talks.browser.ts";
  import SocialRoom from "./SocialRoom.svelte";

  let {
    slug,
    name,
    reviews,
    next,
    initial,
    failed = false,
    looks = false,
  }: {
    /** They can't answer or report here. */ looks?: boolean;
    slug: string;
    name: string;
    reviews: Review[];
    next?: string | null;
    initial?: Review;
    failed?: boolean;
  } = $props();
  const words = getWords(),
    w = pickMakerWords(words.locale).social;
  const date = new Intl.DateTimeFormat(words.locale, { dateStyle: "medium", timeZone: "America/Chicago" });
  let editing = $state(untrack(() => initial?.id));
  let draft = $state(untrack(() => initial?.answer?.words ?? ""));
  let phase = $state(untrack(() => (failed ? "failed" : "")));
  const save = writer(status => {
    if (status === "done") void invalidateAll();
    else phase = status;
  });
  function edit(row?: Review) {
    editing = row?.id;
    draft = row?.answer?.words ?? "";
    phase = "";
  }
</script>

<SocialRoom
  {slug}
  {name}
  {next}
  kind="review"
  state={phase || (editing ? "answering" : reviews.length ? "ready" : "empty")}
>
  {#snippet children(flag)}
    {#each reviews as row (row.id)}
      {@const answer = row.answer}
      <div
        class="panel group"
        data-review={row.id}
        data-state={editing !== row.id
          ? answer
            ? "saved"
            : "rest"
          : phase === "sending"
            ? "saving"
            : phase === "failed"
              ? "failed"
              : "writing"}
      >
        <ReviewCard
          compact
          name={row.name}
          face={row.photo ? "/media/" + row.photo : undefined}
          stars={row.stars}
          text={row.words ?? ""}
          when={date.format(row.madeAt)}
          maker={w.maker}
          answer={answer && !answer.hidden
            ? { who: answer.name, text: answer.words, when: date.format(answer.changedAt) }
            : undefined}
        />
        {#if answer?.hidden}<p class="hint">
            {answer.hidden === "checking" ? w.mine(words.common.checking) : w.takenDown}
          </p>{/if}
        {#if editing === row.id}
          <TextArea label={w.label} bind:value={draft} most={1000} disabled={phase === "sending"} focusNow />
          {#if phase === "failed"}<p role="alert">{words.common.didntSave}</p>{/if}
          <div class="split">
            <Button
              state={phase === "sending" ? "busy" : !draft.trim() ? "disabled" : "rest"}
              onclick={() => save("/api/make/" + slug + "/reviews/" + row.id + "/answer", "PUT", { words: draft })}
            >
              {answer ? w.save : w.send}
            </Button>
            <Button variant="quiet" state={phase === "sending" ? "disabled" : "rest"} onclick={() => edit()}>
              {w.cancel}
            </Button>
          </div>
        {:else if !looks}
          <div class="split">
            {#if !answer?.hidden}
              <Button state={editing ? "disabled" : "rest"} onclick={() => edit(row)}>
                {answer ? w.change : w.answer}
              </Button>
            {/if}
            <Button variant="plain" onclick={() => flag(row.id)}>{w.report}</Button>
          </div>
        {/if}
      </div>
    {/each}
  {/snippet}
</SocialRoom>
