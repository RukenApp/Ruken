<!-- Xbox Game Pass Studio, studio.html#r-talks -->
<script lang="ts">
  import { untrack } from "svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import TalkRow from "../../lib/ui/TalkRow.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { writer, type List } from "../talks/talks.browser.ts";
  import SocialRoom from "./SocialRoom.svelte";

  let {
    slug,
    name,
    talks,
    next,
    failed,
  }: {
    slug: string;
    name: string;
    talks: List["talks"];
    next?: string | null;
    failed?: string;
  } = $props();
  const words = getWords(),
    w = pickMakerWords(words.locale).social;
  let active = $state(untrack(() => failed));
  let phase = $state(untrack(() => (failed ? "failed" : "")));
  const save = writer(status => {
    if (status === "done") void invalidateAll();
    else phase = status;
  });
  let selected = $state<"pin" | "closed">("pin");
  function control(id: string, action: "pin" | "closed", on: boolean) {
    if (active === id && selected === action && phase) return phase === "sending" ? "saving" : "failed";
    return on ? "on" : "off";
  }
  function change(id: string, action: "pin" | "closed", on: boolean) {
    if (phase === "sending") return;
    active = id;
    selected = action;
    save("/api/make/" + slug + "/talks/" + id + "/" + action, "PUT", { on });
  }
</script>

<SocialRoom {slug} {name} {next} kind="talk" state={phase || (talks.length ? "ready" : "empty")}>
  {#snippet children(flag)}
    {#each talks as talk (talk.id)}
      {@const open = () => goto(resolve("/g/[slug]/talks/[talk=id]", { slug, talk: talk.id }))}
      {@const state = phase === "sending" ? "disabled" : "rest"}
      <div class="panel group" data-talk={talk.id}>
        <TalkRow
          title={talk.title}
          who={talk.writer.name}
          maker={talk.writer.maker}
          replies={talk.replyCount}
          pinned={!!talk.pinnedAt}
          closed={!!talk.closedAt}
          onclick={open}
        />
        {#if active === talk.id && phase === "failed"}<p role="alert">{words.common.didntSave}</p>{/if}
        <div class="split">
          {#if !talk.closedAt}<Button onclick={open}>{w.answer}</Button>{/if}
          <Button
            variant="quiet"
            {state}
            data-state={control(talk.id, "pin", !!talk.pinnedAt)}
            onclick={() => change(talk.id, "pin", !talk.pinnedAt)}
          >
            {talk.pinnedAt ? w.unpin : w.pin}
          </Button>
          <Button
            variant={talk.closedAt ? "main" : "quiet"}
            {state}
            data-state={control(talk.id, "closed", !!talk.closedAt)}
            onclick={() => change(talk.id, "closed", !talk.closedAt)}
          >
            {talk.closedAt ? w.reopen : w.close}
          </Button>
          {#if !talk.mine}<Button variant="plain" onclick={() => flag(talk.id)}>{w.report}</Button>{/if}
        </div>
      </div>
    {/each}
  {/snippet}
</SocialRoom>
