<!-- Linktree link rows and the two questions of studio.html#q-maker. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { LookAgainRoom } from "../actions/actions.browser.ts";
  import { LINK_TITLE_MAX, LINK_URL_MAX, linkTitleProblem } from "./links.ts";
  import EditorForm from "./EditorForm.svelte";
  import { kept } from "./keep.ts";
  import type { EditorPage, EditorProblem } from "./ports.ts";
  import { gapIn } from "../../lib/words/together.ts";

  let {
    links,
    link,
    where = false,
    initial,
  }: {
    links?: EditorPage["links"];
    link?: EditorPage["links"][number] | null;
    where?: boolean;
    initial?: EditorProblem;
  } = $props();
  const { locale, common } = getWords(),
    { pageEditor: w, makerPage: errors, checks: c } = pickProfileWords(locale);
  const kinds = Object.entries(w.kinds).map(([value, title]) => ({ value, title }));
  const params = $derived({ link: link?.id ?? "add" });
  let title = $state(untrack(() => link?.title ?? ""));
  let kind = $state<string>(untrack(() => link?.kind ?? "link"));
  let url = $state(untrack(() => link?.url ?? ""));
  let ready = $state(untrack(() => !!link));
  const second = $derived(where && ready);
  let issue = $derived(second || links ? initial : undefined);

  async function prepare(form: FormData, button: HTMLElement | null): Promise<"send" | "stop"> {
    if (links) {
      if (!(button instanceof HTMLButtonElement)) return "stop";
      form.set("id", button.value);
      form.set("action", button.name);
    } else if (!second) {
      const problem = linkTitleProblem(title, errors);
      if (problem) issue = { problem };
      else {
        ready = true;
        if (!where) await goto(resolve(kept(`/make/page/links/${params.link}/where`)));
      }
      return "stop";
    }
    return "send";
  }
</script>

{#if links}
  <EditorForm title={w.rooms.links} back="/make/page" {prepare} bind:issue>
    {#snippet children(saving)}
      <a class="add" href={resolve(kept("/make/page/links/add"))}><Icon name="plus" />{w.add}</a>
      {#each links as row, i (row.id)}
        {@const { check } = row}
        <section aria-label={row.title} data-check={check?.state}>
          <Row title={row.title} line={row.url} />
          {#if check?.state === "held"}
            <div class="news"><StatePill kind="waiting" word={c.held} /></div>
          {:else if check}
            <p class="news"><b>{common.sentence(c.link)}</b>{gapIn(locale)}{c.linkReasons[check.reason]}</p>
            <div class="news"><LookAgainRoom kind="link" id={row.id} /></div>
          {/if}
          <div class="controls">
            <a href={resolve(kept(`/make/page/links/${row.id}`))}>{w.change}</a>
            <Button variant="plain" type="submit" disabled={saving} name={row.hidden ? "show" : "hide"} value={row.id}>
              {row.hidden ? w.show : w.hide}
            </Button>
            <IconButton icon="up" label={w.up} type="submit" name="up" value={row.id} disabled={saving || i === 0} />
            <IconButton
              icon="down"
              label={w.down}
              type="submit"
              name="down"
              value={row.id}
              disabled={saving || i === links.length - 1}
            />
            <IconButton icon="bin" label={w.remove} type="submit" name="remove" value={row.id} disabled={saving} />
          </div>
        </section>
      {/each}
    {/snippet}
  </EditorForm>
{:else}
  {#key second}
    <EditorForm
      title={second ? w.where : w.what}
      bind:issue
      {prepare}
      action={second ? w.save : w.next}
      back={second ? params : "/make/page/links"}
    >
      {#snippet children(saving)}
        {#if second}
          <input type="hidden" name="title" value={title} />
          <input type="hidden" name="kind" value={kind} />
          <TextField
            name="url"
            label={w.rooms.address}
            bind:value={url}
            most={LINK_URL_MAX}
            inputmode="url"
            disabled={saving}
          />
        {:else}
          <TextField label={w.label} bind:value={title} most={LINK_TITLE_MAX} disabled={saving} />
          <ChoiceList choices={kinds} label={w.kind} bind:value={kind} />
        {/if}
      {/snippet}
    </EditorForm>
  {/key}
{/if}

<style>
  a {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    color: var(--pay-light);
    text-decoration: none;
    font-weight: var(--weight-strong);
  }
  .add {
    min-height: var(--target);
    background: var(--pay);
    border-radius: var(--radius-button);
    color: var(--chalk);
    font-size: var(--text-lg);
  }
  section {
    padding: var(--space-2);
    background: var(--felt-raised);
    border-radius: var(--radius-small);
  }
  .news {
    margin: 0;
    padding: 0 var(--space-2);
  }
  section :global(.row) {
    border: none;
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
  }
  .controls :global(button) {
    padding: 0 var(--space-2);
    font-size: var(--text-md);
    min-width: var(--target-small);
    min-height: var(--target-small);
  }
  .controls :global(.round) {
    width: var(--target-small);
    height: var(--target-small);
  }
  .controls :global(:disabled) {
    opacity: 0.45;
  }
  .controls :global([name="remove"]) {
    color: var(--coral);
  }
</style>
