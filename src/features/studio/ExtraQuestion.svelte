<!-- Xbox Game Pass, studio.html#x-kind, #x-more and #x-price -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Calendar from "../../lib/ui/Calendar.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import PriceList from "../../lib/ui/PriceList.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { codeFrom } from "../games/games.browser.ts";
  import { EXTRA_PRICES, lastSeasonDay, takeHome } from "../store/store.browser.ts";
  import { post } from "./answers.ts";
  import DeleteExtra from "./DeleteExtra.svelte";
  import { cash, dayOf, lastDays, QUESTIONS, STEPS, workOn, type MyExtra, type Step } from "./extras.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    visit = (path: string, instead = false) => (instead ? location.replace(path) : location.assign(path)),
    slug,
    step,
    extra,
    today,
    onechange = false,
    inbox = false,
  }: {
    /** `instead` leaves this page out of the way back. */ visit?: (path: string, instead?: boolean) => void;
    slug: string;
    step: Step;
    /** Null before its first answer, which makes it. */ extra: MyExtra | null;
    /** The day in Chicago. */ today: string;
    /** One part is changed on its own, and then they are back on the extra. */ onechange?: boolean;
    /** They came to the extra from the Studio inbox. */ inbox?: boolean;
  } = $props();
  const { locale } = getWords(),
    w = pickSellingWords(locale),
    { studio } = pickMakerWords(locale);
  // What they are working on goes before what players see.
  const said = untrack(() => extra && (workOn(extra) ?? extra)),
    days = untrack(() => lastDays(today)),
    kept = untrack(() => extra?.code ?? "");
  let kind = $state<string>(said?.kind ?? ""),
    day = $state(said?.lastDay ?? undefined),
    other = $state(!!said?.lastDay && !days.includes(said.lastDay));
  let shown = $state(untrack(() => (said?.lastDay ?? today).slice(0, 7)));
  let name = $state(said?.name ?? ""),
    code = $state(kept),
    says = $state(said?.says ?? ""),
    picture = $state(said?.picture ?? null);
  const prices = EXTRA_PRICES.map(cents => ({
    cents,
    price: cash(cents, locale),
    youGet: cash(takeHome(cents), locale),
  }));
  let picked = $state(prices.find(({ cents }) => cents === said?.priceCents)?.price);
  const price = $derived(prices.find(one => one.price === picked));
  // A name in another alphabet makes no code, so its maker gives one, until it is fixed.
  const asksCode = $derived(!!name.trim() && !codeFrom(name) && !extra?.codeFixed);
  const answer = $derived(
    step === "kind"
      ? { kind, ...(kind === "pass" && { lastDay: day }) }
      : step === "name"
        ? { name, ...(asksCode && code.trim() && { code: code.trim() }) }
        : step === "says"
          ? { says }
          : { priceCents: price?.cents },
  );
  const first = untrack(() => JSON.stringify(answer)),
    changed = $derived(JSON.stringify(answer) !== first);
  /** What the server can't say, because nothing was picked. */
  const missing = $derived(
    step === "kind"
      ? !kind
        ? w.wrong.kind
        : kind === "pass" && !day
          ? w.wrong.lastDay
          : ""
      : step === "price" && !price
        ? w.wrong.price(prices.map(one => one.price).join(", "))
        : "",
  );

  const store = $derived("/make/" + slug + "/store"),
    api = $derived("/api/make/" + slug + "/extras"),
    at = $derived(STEPS.indexOf(step));
  const title = $derived(step === "price" ? w.extra.price(said?.name ?? w.store.unnamed) : w.extra[step]);
  let busy = $state(""),
    problem = $state(""),
    picker = $state<HTMLInputElement>(),
    heading = $state<HTMLElement>();
  /** A picture is saved already, so there is nothing left to cancel. */
  let saved = $state(false);
  $effect(() => {
    void answer;
    problem = "";
  });

  const home = (id: string) => store + "/" + id + (inbox ? "?inbox" : "");
  const back = () =>
    visit(!extra ? store : onechange ? home(extra.id) : at ? store + "/" + extra.id + "/" + STEPS[at - 1] : store);

  /** Saves this answer and goes on. One that didn't change is not sent. Finishing later keeps a season pass whose day isn't picked yet.
   *  What had the focus is shut away meanwhile, so a refusal gives it back. */
  async function save(finish = false) {
    if (busy) return;
    if (finish && !changed) return visit(store);
    problem = finish && step === "kind" && kind ? "" : missing;
    if (problem) return;
    const held = document.activeElement as HTMLElement | null;
    busy = "save";
    try {
      const id = !extra
        ? (await post<MyExtra>(api, answer, w.failed)).id
        : changed
          ? (await post<MyExtra>(api + "/" + extra.id, answer, w.failed, undefined, "PATCH")).id
          : extra.id;
      const next = STEPS[at + 1];
      visit(finish ? store : onechange || !next ? home(id) : store + "/" + id + "/" + next, !extra);
    } catch (e) {
      problem = e instanceof Error ? e.message : w.failed;
      busy = "";
      await giveLostFocus(() => (held?.isConnected && held !== document.body ? held : heading));
    }
  }
  /** A picture is saved as it is picked. What they typed stays. */
  async function show(file?: File) {
    if (busy || !extra) return;
    busy = "picture";
    problem = "";
    try {
      const path = api + "/" + extra.id;
      const row = await (file
        ? post<MyExtra>(path + "/picture", file, studio.mediaFailed, undefined, "PUT")
        : post<MyExtra>(path, { picture: null }, w.failed, undefined, "PATCH"));
      picture = (workOn(row) ?? row).picture;
      saved = true;
    } catch (e) {
      problem = e instanceof Error ? e.message : w.failed;
    }
    busy = "";
    await giveLostFocus(() => heading);
  }
</script>

{#if onechange}
  <RoomTop onback={back} say={w.back} inert={!!busy} />
{:else}
  <RoomTop label={w.store.add} inert={!!busy}>
    {#snippet buttons()}<Button variant="plain" onclick={() => save(true)}>{w.later}</Button>{/snippet}
  </RoomTop>
{/if}
<form
  class="studio question rk-solid"
  data-extra-question={step}
  data-state={busy ? "saving" : problem ? "failed" : changed ? "typing" : said ? "ready" : "blank"}
  onsubmit={event => {
    event.preventDefault();
    void save();
  }}
>
  {#if !onechange}
    <ProgressBar value={(at + 1) / QUESTIONS} label={w.step(at + 1, QUESTIONS)} />
    <strong class="hint">{w.step(at + 1, QUESTIONS)}</strong>
  {/if}
  <h1 bind:this={heading} tabindex="-1">{title}</h1>
  <div class="stack" inert={!!busy}>
    {#if step === "kind"}
      <ChoiceList
        label={title}
        bind:value={kind}
        choices={(["keep", "pass"] as const).map(value => ({
          value,
          title: w.kinds[value].name,
          line: w.kinds[value].line,
        }))}
      />
      {#if kind === "pass"}
        <div class="group" data-days>
          <h2>{w.extra.untilWhen}</h2>
          <Chips
            label={w.extra.untilWhen}
            chips={[
              ...days.map(value => ({ value, label: dayOf(value, locale) })),
              { value: "other", label: w.extra.otherDay },
            ]}
            value={other ? ["other"] : day ? [day] : []}
            onpick={id => {
              other = id === "other";
              if (other) shown = (day ?? today).slice(0, 7);
              else day = id;
            }}
          />
          {#if other}<Calendar
              label={w.extra.untilWhen}
              bind:shown
              bind:from={day}
              first={today}
              last={lastSeasonDay(today)}
            />{/if}
          {#if day}<p class="hint">{w.extra.passLine(dayOf(day, locale))}</p>{/if}
        </div>
      {/if}
    {:else if step === "name"}
      <TextField
        label={w.extra.rows.name}
        bind:value={name}
        hint={together(w.extra.nameHint, w.letters([...name].length, 40))}
      />
      {#if asksCode}<TextField label={w.extra.code} bind:value={code} hint={w.wrong.noCode} />{/if}
    {:else if step === "says"}
      <TextArea label={w.extra.rows.says} bind:value={says} hint={w.letters([...says].length, 300)} />
      <div class="group" data-picture={picture ? "added" : "none"}>
        {#if picture}<img class="cover" src={picture} alt="" />{/if}
        <input
          hidden
          type="file"
          bind:this={picker}
          accept="image/jpeg,image/png,image/webp"
          onchange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void show(file);
          }}
        />
        <div class="split start">
          <Button
            variant="quiet"
            state={busy === "picture" ? "busy" : "rest"}
            busyWord={studio.uploading}
            onclick={() => picker?.click()}
          >
            {picture ? w.extra.newPicture : w.extra.picture}
          </Button>
          {#if picture}<Button variant="plain" onclick={() => show()}>{w.extra.noPicture}</Button>{/if}
        </div>
      </div>
    {:else}
      <PriceList label={title} {prices} bind:picked />
    {/if}
  </div>
  <div class="split foot">
    {#if step === "price" && price}<p class="hint">{w.extra.cut(price.youGet, price.price)}</p>{/if}
    {#if problem}<FieldError text={problem} />{/if}
    <Button variant="quiet" state={busy ? "disabled" : "rest"} onclick={back}>
      {onechange && !saved ? studio.cancel : w.back}
    </Button>
    <Button type="submit" state={busy === "save" ? "busy" : busy ? "disabled" : "rest"} busyWord={studio.saving}>
      {onechange ? studio.save : w.next}
    </Button>
  </div>
  {#if extra && !onechange}<DeleteExtra {slug} id={extra.id} off={!!busy} ongone={() => visit(store)} />{/if}
</form>

<style>
  .start {
    justify-content: start;
  }
  .cover {
    max-width: 20rem;
    aspect-ratio: 16/10;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .stack :global(.prices) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .stack :global(.price) {
      text-align: center;
    }
  }
</style>
