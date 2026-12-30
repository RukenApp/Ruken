<!-- One call of a first week, looked over by someone else (staff.html #review1.rae, "Look over Rae's call"). Reference: Xbox
     Game Pass's one card with one main action. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PostWords from "./PostWords.svelte";
  import { told } from "./record-lines.ts";
  import type { WeekCall } from "./rooms/first-week.browser.ts";
  import { WHY_LONGEST } from "./rooms/people.browser.ts";
  import { visit } from "./views.ts";

  let {
    call,
    name,
    saving,
    says,
    onsend,
    onclose,
    ...start
  }: {
    call: WeekCall;
    name: string;
    saving: boolean;
    /** Why the last try changed nothing. */
    says: string;
    onsend: (agreed: boolean, why?: string) => void;
    onclose: () => void;
    /** For the catalogue: the card once "I don't agree" is pressed, and what is typed in it. */
    not?: boolean;
    typed?: string;
  } = $props();
  const words = pickStaffWords(getWords().locale),
    w = words.lookOver;
  let not = $state(untrack(() => !!start.not)),
    typed = $state(untrack(() => start.typed ?? "")),
    noWhy = $state(false),
    language = $state(false);
  const line = $derived(told(call.line, words));

  /** The box takes the focus when it comes up, as the button that brought it up stays where it is. */
  const takes = (box: HTMLElement) => {
    if (!start.not) box.querySelector("textarea")?.focus();
  };
  function disagree() {
    if (!not) return void (not = true);
    noWhy = !typed.trim();
    if (!noWhy) onsend(false, typed.trim());
  }
</script>

<Card
  open
  scrolls
  beside
  look="solid"
  title={w.title(name)}
  busy={saving}
  holdsWords={!!typed.trim()}
  onlanguage={() => (language = true)}
  {onclose}
>
  <b>
    {line.said}{#if line.why}: {line.why}{/if}
  </b>
  {#if call.post}<PostWords post={call.post} />{:else if !call.href && !call.page}<p>{w.nothing}</p>{/if}
  <p>{w.counts}</p>
  {#if call.href}<Button variant="link" onclick={() => visit(call.href!)}>{w.openCase}</Button>{/if}
  {#if call.page}<Button variant="link" onclick={() => visit(call.page!)}>{w.openPage}</Button>{/if}
  {#if not}<div data-typing-field {@attach takes}>
      <TextArea
        label={w.why}
        rows={3}
        most={WHY_LONGEST}
        disabled={saving}
        bind:value={typed}
        oninput={() => (noWhy = false)}
        error={noWhy ? words.shell.noWhy : undefined}
      />
    </div>{/if}
  {#snippet actions()}
    {#if says}<FieldError text={says} />{/if}
    {#if !not}<Button wide state={saving ? "busy" : "rest"} busyWord={words.shell.saving} onclick={() => onsend(true)}>
        {w.agree}
      </Button>{/if}
    <Button
      wide
      variant={not ? "main" : "quiet"}
      state={saving ? (not ? "busy" : "disabled") : "rest"}
      busyWord={words.shell.saving}
      onclick={disagree}
    >
      {w.disagree}
    </Button>
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  b {
    font-weight: var(--weight-strong);
    line-height: var(--line-text);
  }
</style>
