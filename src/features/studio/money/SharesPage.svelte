<!-- Linktree, studio.html#shares -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import IconButton from "../../../lib/ui/IconButton.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import { giveFocus, giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { MOST_PEOPLE, typedHandle, type FormShare } from "../../money/money.browser.ts";
  import { ask, HOME, signInTo } from "./ask.ts";
  import "../studio.css";

  let { visit = (path: string) => location.assign(path), studio, lines: start, instead, paid = false, sample }: {
    visit?: (path: string) => void;
    studio: string; lines: FormShare[];
    /** Their open ask, which these shares take the place of. */ instead: string | null;
    /** Someone can be paid by now. */ paid?: boolean;
    /** For the catalogue: what they typed, and what the last press was answered. */ sample?: { address?: string; twice?: boolean; outcome?: string; busy?: boolean };
  } = $props();
  const words = getWords(), { locale } = words, w = pickMoneyWords(locale), { shares } = w, { edit, wrong } = shares, PAGE = "/studio/money/shares";
  const percents = new Intl.NumberFormat(locale, { style: "percent" });

  let made = 0;
  const lineOf = ({ percent, ...person }: FormShare, typed = String(percent)) => ({ ...person, typed, key: made++ });
  let lines = $state(untrack(() => start.map(person => lineOf(person))));
  let address = $state(untrack(() => sample?.address ?? "")), refused = $state(untrack(() => sample?.twice ? wrong.twice : ""));
  let busy = $state(untrack(() => !!sample?.busy)), outcome = $state(untrack(() => sample?.outcome ?? "")), waiting = $state("");
  let heading = $state<HTMLElement>(), list = $state<HTMLElement>();

  const whole = (typed: string) => /^(?:[1-9]\d?|100)$/.test(typed.trim()) ? Number(typed) : null;
  const total = $derived(lines.reduce((all, { typed }) => all + (whole(typed) ?? 0), 0)), right = $derived(total === 100 && lines.every(({ typed }) => whole(typed)));
  /** An empty field is said to be missing by the sum, until the others add up without it. */
  const error = (typed: string) => whole(typed) || !typed.trim() && total !== 100 ? undefined : wrong.whole;
  const sum = $derived(right ? edit.right : total > 100 ? edit.over(total, total - 100) : total < 100 ? edit.under(total, 100 - total) : "");
  const failed = $derived(outcome === "offline" || outcome === "failed");
  const problem = $derived.by(() => {
    switch (outcome) {
      case "": return "";
      case "person": return wrong.nobody;
      case "twice": return wrong.twice;
      case "too-many": return wrong.full(MOST_PEOPLE);
      case "same": case "open": case "many": return wrong[outcome];
      case "percent": case "sum": case "nobody": return wrong.whole;
      case "gone": return w.add.gone;
      case "missing": return w.missing;
      default: return edit.failed;
    }
  });

  async function add(event: SubmitEvent) {
    event.preventDefault();
    const handle = typedHandle(address);
    // The server says whether there is such a person, once everyone is asked.
    refused = lines.length >= MOST_PEOPLE ? wrong.full(MOST_PEOPLE) : lines.some(line => line.handle === handle) ? wrong.twice
      : handle.length < 3 || handle.length > 30 || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(handle) ? wrong.nobody : "";
    if (refused) return;
    lines.push(lineOf({ handle, name: "@" + handle, had: 0, percent: 0 }, ""));
    address = outcome = "";
    await tick();
    giveFocus(list?.querySelector<HTMLElement>("li:last-child input"));
  }
  async function remove(key: number) {
    lines = lines.filter(line => line.key !== key);
    outcome = refused = "";
    await giveLostFocus(() => heading);
  }
  async function send() {
    if (busy || !right) return;
    busy = true;
    outcome = "";
    const said = await ask("POST", "shares", { people: lines.map(({ handle, typed }) => ({ handle, percent: whole(typed) })), instead });
    // It stays busy until the ask's own page is there.
    if (said.outcome === "asked") return visit(PAGE + "/" + said.id);
    waiting = said.id ?? "";
    outcome = said.outcome;
    busy = false;
    await giveLostFocus(() => heading);
  }
</script>

<section class="studio rk-solid" data-share-form data-state={busy ? "busy" : problem ? "failed" : "ready"}>
  <a href={resolve(HOME)}><Icon name="back" />{w.studio}</a>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{edit.title}</h1>
    <p>{edit.line(studio)}</p>
    {#if instead}<p class="hint">{edit.instead}</p>{/if}
    {#if !paid}<p class="hint">{w.answer.today}</p>{/if}
  </div>
  <div class="stack" inert={busy}>
    <div class="panel stack">
      <ul bind:this={list} class="stack">
        {#each lines as line (line.key)}
          <li>
            <TextField label={edit.share(line.name)} bind:value={line.typed} hint={edit.now(percents.format(line.had / 100))} error={error(line.typed)} inputmode="numeric" autocomplete="off" oninput={() => { outcome = ""; }} />
            {#if line.handle !== null}<IconButton icon="close" label={edit.remove(line.name)} onclick={() => remove(line.key)} />{/if}
          </li>
        {/each}
      </ul>
      <p class="sum" class:off={!right}>{#if right}<Icon name="check" />{/if}<span role="status">{sum}</span></p>
    </div>
    <form class="panel group" onsubmit={add}>
      <h2>{edit.add}</h2>
      <TextField label={edit.address} bind:value={address} error={refused || undefined} autocomplete="off" oninput={() => { refused = ""; }} />
      <div><Button type="submit" variant="quiet">{edit.addGo}</Button></div>
    </form>
    <p class="hint">{edit.public(studio)}</p>
  </div>
  <div class="group">
    {#if problem}<FieldError text={problem} />{/if}
    {#if outcome === "gone"}
      <Button wide onclick={() => visit(signInTo(PAGE))}>{words.common.signIn}</Button>
    {:else if outcome === "open" && waiting}
      <Button wide onclick={() => visit(PAGE + "/" + waiting)}>{shares.see}</Button>
    {:else}
      <Button wide state={busy ? "busy" : !right ? "disabled" : failed ? "failed" : "rest"} busyWord={edit.sending} onclick={send}>{edit.go}</Button>
    {/if}
  </div>
</section>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--space-3); }
  .sum { display: flex; align-items: center; gap: var(--space-2); }
  .off { color: var(--wrong); }
  .panel :global(.button.quiet), .panel :global(.round) { background: var(--felt); }
</style>
