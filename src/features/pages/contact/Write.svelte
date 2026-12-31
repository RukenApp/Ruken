<!-- Writing to Ruken about one thing: what happens with it, the form, and the number it got. Reference: Linktree. -->
<script lang="ts">
  import { tick } from "svelte";
  import { resolve } from "$app/paths";
  import { send } from "../../../lib/send.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Icon from "../../../lib/ui/Icon.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import TickBox from "../../../lib/ui/TickBox.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";
  import {
    faults,
    FIELDS,
    fieldNames,
    shapeOf,
    type Field,
    type Kind,
    type Oath,
    type Typed,
  } from "../../letters/letters.browser.ts";
  import LinkButton from "../LinkButton.svelte";
  import PageTop from "../PageTop.svelte";

  let {
    kind,
    about = "",
    sample,
  }: {
    kind: Kind;
    /** The page they came from, so they don't have to copy its address. */
    about?: string;
    /** For the catalogue: how it stands without a press. */
    sample?: "missing" | "failed" | "limited" | "sent";
  } = $props();
  const w = pickContactWords(getWords().locale);

  // svelte-ignore state_referenced_locally
  const { needs, may = [], swears = [] } = shapeOf(kind);
  const asks = fieldNames.filter(field => needs.includes(field) || may.includes(field));
  // svelte-ignore state_referenced_locally
  const typed = $state<Record<Field, string>>({
    work: "",
    where: about,
    words: "",
    name: "",
    email: "",
    address: "",
    phone: "",
  });
  const ticked = $state<Partial<Record<Oath, boolean>>>({});
  const sworn = $derived(swears.filter(oath => ticked[oath]));
  const now = (): Typed => Object.fromEntries(asks.map(field => [field, typed[field]]));

  // svelte-ignore state_referenced_locally
  let tried = $state(sample === "missing"),
    going = $state<"rest" | "sending" | "failed" | "limited">(
      sample === "failed" || sample === "limited" ? sample : "rest",
    ),
    number = $state(sample === "sent" ? "AB12-CD34" : ""),
    form = $state<HTMLFormElement>(),
    done = $state<HTMLElement>();
  const wrong = $derived(tried ? faults(kind, now(), sworn) : []);
  /** One message has one receipt however often it is sent, so a second press can't make a second message. Changed words are a new one. */
  let receipt = "",
    sent = "";

  const text = $derived(w.kinds[kind]);
  const labelOf = (field: Field) =>
    field === "words" && kind === "put-back"
      ? w.wrong
      : field === "words" && !needs.includes("words")
        ? w.more
        : field === "where" && !needs.includes("where")
          ? w.page
          : w.fields[field];
  const hintOf = (field: Field) =>
    field === "name" && swears.length
      ? w.hints.signs
      : field === "work" || field === "where" || field === "email"
        ? w.hints[field]
        : undefined;
  const errorOf = (field: Field) =>
    !wrong.includes(field) ? undefined : field === "email" && typed.email.trim() ? w.missing.email : w.missing.empty;
  const long = (field: Field) => field === "work" || field === "where" || field === "words";
  const fills = { name: "name", email: "email", address: "street-address", phone: "tel" } as const;

  async function go(event: SubmitEvent) {
    event.preventDefault();
    if (going === "sending") return;
    tried = true;
    if (faults(kind, now(), sworn).length) {
      await tick();
      return giveFocus(form?.querySelector<HTMLElement>('[aria-invalid="true"]'));
    }
    going = "sending";
    const body = { kind, sworn, ...now() };
    if (sent !== JSON.stringify(body)) [receipt, sent] = [crypto.randomUUID(), JSON.stringify(body)];
    try {
      const response = await send("/api/contact", { method: "POST", id: receipt, body });
      if (response.status === 429) return void (going = "limited");
      if (!response.ok) throw new Error();
      ({ number } = (await response.json()) as { number: string });
      await tick();
      giveFocus(done);
    } catch {
      going = "failed";
    }
  }
</script>

<div class="write" data-contact={kind} data-state={number ? "sent" : going}>
  {#if number}
    <section class="done" bind:this={done} tabindex="-1" aria-label={w.done.title}>
      <PageTop title={w.done.title} line={w.done.number(number)} />
      <p>{kind === "private-picture" ? w.done.picture : w.done.line}</p>
      <LinkButton href={resolve("/feed")}>{w.done.go}</LinkButton>
    </section>
  {:else}
    <a class="back" href={resolve("/(public)/contact")}><Icon name="back" size="small" />{w.back}</a>
    <PageTop title={text.title} />
    <div class="lines">
      {#each text.lines as line (line)}<p>{line}</p>{/each}
      {#if "young" in text}
        <p>{text.young}</p>
        <a href="https://takeitdown.ncmec.org/" target="_blank" rel="external noopener noreferrer">
          {text.youngLink}<Icon name="link" size="small" />
        </a>
      {/if}
      {#if kind === "copying" || kind === "put-back"}<a href={resolve("/(public)/copyright")}>{w.kinds[kind].read}</a>
      {:else if kind === "privacy" || kind === "police"}<a href={resolve("/(public)/privacy")}>{w.kinds[kind].read}</a>
      {:else if kind === "access"}<a href={resolve("/(public)/accessibility")}>{w.kinds.access.read}</a>{/if}
    </div>
    <form bind:this={form} novalidate onsubmit={go}>
      {#each asks as field (field)}
        {#if long(field)}
          <TextArea
            label={labelOf(field)}
            hint={hintOf(field)}
            error={errorOf(field)}
            most={FIELDS[field]}
            rows={field === "words" ? 5 : 2}
            exact={field === "where"}
            bind:value={typed[field]}
          />
        {:else}
          <TextField
            label={labelOf(field)}
            hint={hintOf(field)}
            error={errorOf(field)}
            type={field === "email" ? "email" : "text"}
            inputmode={field === "phone" ? "tel" : undefined}
            autocomplete={fills[field as keyof typeof fills]}
            most={typed[field].length * 2 > FIELDS[field] ? FIELDS[field] : undefined}
            bind:value={typed[field]}
          />
        {/if}
      {/each}
      {#if swears.length}
        <fieldset>
          <legend>{w.swear}</legend>
          {#each swears as oath (oath)}
            <TickBox
              label={w.swears[oath]}
              error={wrong.includes(oath) ? w.missing.tick : undefined}
              bind:checked={() => ticked[oath] ?? false, on => (ticked[oath] = on)}
            />
          {/each}
        </fieldset>
      {/if}
      <p class="keeps">{w.keeps} <a href={resolve("/(public)/privacy")}>{w.keepsLink}</a></p>
      {#if going === "failed"}<FieldError text={w.failed} />{:else if going === "limited"}<FieldError
          text={w.limited}
        />{/if}
      <Button type="submit" state={going === "sending" ? "busy" : "rest"}>{w.send}</Button>
    </form>
  {/if}
</div>

<style>
  .write,
  .done,
  .lines,
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    max-width: 40rem;
  }
  .done {
    justify-items: start;
  }
  .done:focus {
    outline: none;
    box-shadow: none;
  }
  .lines {
    gap: var(--space-3);
  }
  p,
  legend {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    font-weight: var(--weight-strong);
  }
  .keeps {
    color: var(--sage);
  }
  a {
    border-radius: var(--radius-chip);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / var(--line-text) var(--font-text);
    text-underline-offset: var(--space-1);
  }
  .back,
  .lines a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    justify-self: start;
    min-height: var(--target-small);
  }
  .back {
    color: var(--sage);
    text-decoration: none;
  }
  form :global(.button) {
    justify-self: start;
  }
</style>
