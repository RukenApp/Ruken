<!-- Linktree account page, with the V1 terminal approval and studio.html#agent.askp -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import { untrack } from "svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import PasswordField from "../../lib/ui/PasswordField.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickComputersWords } from "../../lib/words/computers/index.ts";
  import { pickHelperWords } from "../../lib/words/helpers/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { ComputerAsk } from "./settings.ts";

  const words = getWords();
  const w = pickComputersWords(words.locale);
  const by = words.gettingIn;
  /** Why their password didn't let it in. */
  const them = { wrongpw: by.wrongpw, many: by.many, locked: by.locked, failed: words.common.didntSave };
  let {
    ask,
    result = null,
    key = false,
    picked = "all",
  }: {
    ask: ComputerAsk | null;
    result?: "yes" | "no" | keyof typeof w.problem | keyof typeof them | null;
    /** It got a key with a role. */ key?: boolean;
    /** For the catalogue. */ picked?: string;
  } = $props();
  const h = pickHelperWords(words.locale);
  let can = $state(untrack(() => picked));
  const roles = $derived(
    ask?.for
      ? [
          { value: "all", title: h.let.all, line: h.let.allLine },
          ...(["edit", "numbers", "owner"] as const)
            .filter(role => ask.for!.role === "owner" || role === "numbers" || role === ask.for!.role)
            .map(role => ({
              value: role,
              title: h.role[role],
              line:
                ask.for!.own && role === "edit"
                  ? h.editOwn
                  : ask.for!.own && role === "owner"
                    ? h.ownerOwn
                    : h.roleLine[role],
            })),
        ]
      : [],
  );
  let language = $state(false);
  let busy = $state(false),
    password = $state("");
  const done = $derived(result === "yes" || result === "no");
  const title = $derived(result === "yes" ? words.common.done : result === "no" ? w.refused : ask ? w.title : w.type);
  const back = () => location.assign("/settings");
  const devices = () => location.assign(key || result === "too_many_keys" ? "/make/studio/keys" : "/settings/devices");
</script>

<Card open lightFields look="solid" {title} onclose={back} onlanguage={() => (language = true)}>
  <div class="ask" data-state={busy ? "saving" : done ? "saved" : result ? "failed" : "rest"}>
    {#if done}
      <p role="status">{result === "yes" ? w.done : w.stopped}</p>
    {:else}
      {#if ask}
        <strong>{ask.code}</strong>
        <p>{w.from(ask.from, ask.seconds)}</p>
        <p>{w.named(ask.name)}</p>
        {#if ask.warning}<FieldError text={ask.warning} />{/if}
        {#if ask.for}
          <ChoiceList choices={roles} bind:value={can} label={h.let.can} />
          <p>{h.let.for(ask.for.own ? h.page.own : ask.for.name)}</p>
        {/if}
        {#if ask.reads && (can === "all" || (can === "owner" && ask.for?.own))}<p>{ask.reads}</p>{/if}
        <p>{w.caution}</p>
        <PasswordField label={by.yourPassword} bind:value={password} />
      {:else}
        <p>{w.instructions}</p>
        <form id="link-code" method="post" action="?/look">
          <TextField label={w.code} name="code" most={9} />
        </form>
      {/if}
      {#if result && result !== "yes" && result !== "no"}<FieldError text={{ ...w.problem, ...them }[result]} />{/if}
    {/if}
  </div>
  {#snippet actions()}
    {#if done || result === "too_many_computers" || result === "too_many_keys"}
      <Button wide onclick={result === "no" ? back : devices}>
        {result === "no" ? w.back : key || result === "too_many_keys" ? h.let.see : w.see}
      </Button>
    {:else if ask}
      <form method="post" action="?/answer" onsubmit={() => (busy = true)}>
        <input type="hidden" name="code" value={ask.code} /><input type="hidden" name="password" value={password} />
        {#if ask.for}<input type="hidden" name="can" value={can} /><input
            type="hidden"
            name="for"
            value={ask.for.id}
          />{/if}
        {#each ask.warning ? ["no", "yes"] : ["yes", "no"] as answer, i (answer)}
          <Button
            wide
            variant={i ? "quiet" : "main"}
            type="submit"
            name="answer"
            value={answer}
            state={busy ? "busy" : "rest"}
          >
            {answer === "yes" ? w.yes : w.no}
          </Button>
        {/each}
      </form>
    {:else}
      <Button wide type="submit" form="link-code">{words.gettingIn.next}</Button>
      <Button wide variant="quiet" onclick={back}>{w.back}</Button>
    {/if}
  {/snippet}
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  .ask,
  form {
    display: grid;
    gap: var(--space-3);
    overflow-wrap: anywhere;
  }
  strong {
    font-size: var(--text-xl);
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    form[method="post"] {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
