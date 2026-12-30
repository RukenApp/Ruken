<!-- Closing for good the account behind a case that was reported (staff.html #law.child .reported, and .goneask for its card).
     It is the ask of the account page, with its one reason already picked, and nothing the person reads says what it was.
     Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { ASK_WHY_LONGEST, askToClose } from "./rooms/asks.browser.ts";
  import { accountAddress } from "./rooms/find.browser.ts";
  import type { Standing } from "./rooms/safety.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  export interface Sample {
    typed?: string;
    saving?: boolean;
    says?: string;
  }
  let {
    id,
    account,
    name,
    standing: before,
    sample,
    asking = $bindable(false),
  }: {
    /** The case. */ id: string;
    account: string;
    name: string;
    standing: Standing;
    /** For the catalogue. */ sample?: Sample;
    asking?: boolean;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.childSafety,
    s = words.standing;
  const first = untrack(() => ({ before, sample }));
  let standing = $state(first.before),
    open = $state(!!first.sample),
    typed = $state(first.sample?.typed ?? "");
  let saving = $state(!!first.sample?.saving),
    says = $state(first.sample?.says ?? ""),
    language = $state(false),
    tile: HTMLElement;
  $effect.pre(() => {
    asking = open;
  });

  const gone = $derived(!!standing.hold && !standing.hold.until);
  /** Nobody else could answer, so the ask and its yes are one press here. An ask whose yes was lost is still theirs to finish. */
  const alone = $derived(standing.bans === "alone" || (!!standing.ask?.mine && standing.ask.seat === "alone"));
  /** Why there is no button, or nothing when there is one. */
  const shut = $derived(
    gone
      ? s.isGone
      : standing.ask && !alone
        ? standing.ask.mine
          ? words.secondYes.ownClose
          : words.secondYes.already
        : standing.onStaff
          ? words.account.onStaff + ". " + words.account.onStaffLine
          : !standing.bans && !alone
            ? words.account.ownCall
            : null,
  );

  async function close() {
    open = false;
    says = "";
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(tile?.querySelector<HTMLElement>("button, [tabindex]"), { preventScroll: true });
  }
  async function press() {
    if (saving) return;
    if (!typed.trim()) {
      says = words.shell.noWhy;
      return;
    }
    saving = true;
    const after = await askToClose(standing, { account, reason: "child_safety", why: typed.trim(), case: id }, words);
    saving = false;
    standing = after.now;
    says = after.says ?? "";
    if (says) return;
    typed = "";
    await close();
  }
</script>

<div bind:this={tile} data-close-for-good={gone ? "gone" : standing.ask ? "asked" : "rest"} inert={open}>
  <Tile title={w.closeTitle}>
    {#if shut}<p role="status" tabindex="-1">{shut}</p>
    {:else}
      <p>{w.closeLine}</p>
      <Button wide variant="remove" onclick={() => (open = true)}>{w.closeGo}</Button>
    {/if}
    <div><Row icon="you" title={words.safety.open} line={name} href={accountAddress(account)} /></div>
  </Tile>
</div>
{#if open}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={s.banning(name)}
    busy={saving}
    holdsWords={!!typed.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{alone ? s.banSolo : s.banLine}</p>
    <p>{w.closeLine}</p>
    {#if !alone}<p>{w.closeWhy}</p>{/if}
    <TextArea
      label={s.banWhy}
      most={ASK_WHY_LONGEST}
      disabled={saving}
      bind:value={typed}
      oninput={() => (says = "")}
    />
    {#snippet actions()}
      <p class="hint">{words.shell.inRecord}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        variant="danger"
        state={saving ? "busy" : shut ? "disabled" : "rest"}
        busyWord={words.shell.saving}
        onclick={press}
      >
        {alone ? s.doBan : s.askBan}
      </Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  /* The lighter pink reads on the tile's own green. */
  [data-close-for-good] :global(.remove) {
    color: var(--coral-light);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  p:focus {
    outline: none;
  }
</style>
