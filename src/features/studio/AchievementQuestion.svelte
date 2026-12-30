<!-- Xbox Game Pass, studio.html#a-new -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import { codeFrom } from "../games/games.browser.ts";
  import { post } from "./answers.ts";
  import { STEPS, workOn, type MyAward, type Step } from "./awards.ts";
  import DeleteExtra from "./DeleteExtra.svelte";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    visit = (path: string, instead = false) => (instead ? location.replace(path) : location.assign(path)),
    slug,
    step,
    award,
    onechange = false,
    inbox = false,
    edits = false,
  }: {
    /** `instead` leaves this page out of the way back. */ visit?: (path: string, instead?: boolean) => void;
    slug: string;
    step: Step;
    /** Null before its first answer, which makes it. */ award: MyAward | null;
    /** One part is changed on its own, and then they are back on the achievement. */ onechange?: boolean;
    /** They came to it from the Studio inbox. */ inbox?: boolean;
    /** They can edit, so the last question asks an Owner. */ edits?: boolean;
  } = $props();
  const { locale } = getWords(),
    all = pickSellingWords(locale),
    w = all.achievements,
    { studio } = pickMakerWords(locale);
  // What they are working on goes before what players see.
  const said = untrack(() => award && (workOn(award) ?? award));
  let name = $state(said?.name ?? ""),
    code = $state(untrack(() => award?.code ?? "")),
    how = $state(said?.how ?? ""),
    hide = $state<string>(said?.secret ? "yes" : "no");
  // A name in another alphabet makes no code, so its maker gives one. Once it was sent, its code is fixed.
  const asksCode = $derived(!!name.trim() && !codeFrom(name) && !award?.codeFixed);
  /** Its code follows its name until it is sent, unless its maker gave another. */
  const follows = $derived(!award || (!award.codeFixed && award.code === codeFrom(award.name)));
  const madeCode = $derived(follows ? codeFrom(name) : award?.code);
  const answer = $derived(
    step === "name"
      ? { name, ...(asksCode && code.trim() && { code: code.trim() }) }
      : step === "how"
        ? { how }
        : { secret: hide === "yes" },
  );
  const first = untrack(() => JSON.stringify(answer)),
    changed = $derived(JSON.stringify(answer) !== first);

  const room = $derived("/make/" + slug + "/achievements"),
    api = $derived("/api/make/" + slug + "/achievements"),
    at = $derived(STEPS.indexOf(step));
  /** The last question about a new one sends it. */
  const sends = $derived(step === "secret" && !onechange);
  const title = $derived(
    step === "name" ? w.name : step === "how" ? w.earn(said?.name ?? "") : w.hide(said?.name ?? ""),
  );
  let busy = $state<"" | "later" | "save">(""),
    problem = $state(""),
    heading = $state<HTMLElement>();
  $effect(() => {
    void answer;
    problem = "";
  });

  const home = (id: string) => room + "/" + id + (inbox ? "?inbox" : "");
  const back = () =>
    visit(!award ? room : onechange ? home(award.id) : at ? room + "/" + award.id + "/" + STEPS[at - 1] : room);

  /** Saves this answer and goes on. One that didn't change is not sent, so an achievement that waits for a check goes on waiting.
   *  What had the focus is shut away meanwhile, so a refusal gives it back. */
  async function save(finish = false) {
    if (busy) return;
    if (finish && !changed) return visit(room);
    const held = document.activeElement as HTMLElement | null;
    busy = finish ? "later" : "save";
    problem = "";
    try {
      const id = award ? award.id : (await post<MyAward>(api, answer, all.failed)).id;
      if (award && changed) await post(api + "/" + id, answer, all.failed, undefined, "PATCH");
      if (finish) return visit(room, !award);
      if (sends)
        await post(
          api + "/" + id + "/state",
          { action: "send", shown: { ...said, code: award?.code, ...answer } },
          all.failed,
        );
      visit(onechange || sends ? home(id) : room + "/" + id + "/" + STEPS[at + 1], !award || sends);
    } catch (e) {
      problem = e instanceof Error ? e.message : all.failed;
      busy = "";
      await giveLostFocus(() => (held?.isConnected && held !== document.body ? held : heading));
    }
  }
</script>

{#if onechange}
  <RoomTop onback={back} say={all.back} inert={!!busy} />
{:else}
  <RoomTop label={w.starting} inert={!!busy}>
    {#snippet buttons()}<Button variant="plain" onclick={() => save(true)}>{all.later}</Button>{/snippet}
  </RoomTop>
{/if}
<form
  class="studio question rk-solid"
  data-achievement-question={step}
  data-state={busy ? "saving" : problem ? "failed" : changed ? "typing" : said ? "ready" : "blank"}
  onsubmit={event => {
    event.preventDefault();
    void save();
  }}
>
  {#if !onechange}
    <ProgressBar value={(at + 1) / STEPS.length} label={all.step(at + 1, STEPS.length)} />
    <strong class="hint">{all.step(at + 1, STEPS.length)}</strong>
  {/if}
  <h1 bind:this={heading} tabindex="-1">{title}</h1>
  <div class="stack" inert={!!busy}>
    {#if step === "name"}
      <TextField label={w.rows.name} bind:value={name} hint={all.letters([...name].length, 40)} />
      {#if asksCode}<TextField label={w.code} bind:value={code} hint={all.wrong.noCode} />
      {:else if madeCode}<p class="hint" data-code>{w.code} <code>{madeCode}</code> · {w.codeLine}</p>{/if}
    {:else if step === "how"}
      <TextField label={w.rows.how} bind:value={how} hint={together(w.earnHint, all.letters([...how].length, 80))} />
    {:else}
      <ChoiceList
        label={title}
        bind:value={hide}
        choices={[
          { value: "yes", title: w.hideYes, line: w.hideYesLine },
          { value: "no", title: w.hideNo, line: w.hideNoLine },
        ]}
      />
    {/if}
  </div>
  <div class="split foot">
    {#if problem}<FieldError text={problem} />{/if}
    <Button variant="quiet" state={busy ? "disabled" : "rest"} onclick={back}>
      {onechange ? studio.cancel : all.back}
    </Button>
    <Button
      type="submit"
      state={busy === "save" ? "busy" : busy ? "disabled" : "rest"}
      busyWord={sends ? undefined : studio.saving}
    >
      {onechange ? studio.save : sends ? (edits ? pickChangesWords(locale).mine.ask : all.send) : all.next}
    </Button>
  </div>
  {#if award && !onechange}<DeleteExtra
      {slug}
      id={award.id}
      what="achievements"
      off={!!busy}
      ongone={() => visit(room)}
    />{/if}
</form>
