<!-- The photo and banner a person has up, for someone who may lock one that could harm a child (staff spec, section 5.5).
     It goes wherever staff look at a person, in the side column, as its
     card can't open from a column that is shut away: their account, or a report on their page. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import BlurredPicture from "./BlurredPicture.svelte";
  import LockButton from "./LockButton.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import type { PutUp } from "./rooms/child-safety.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Kind = PutUp["kind"];
  export interface Sample {
    ask?: Kind;
    locked?: Kind;
    failed?: Kind;
    src?: string;
  }
  let {
    at,
    name,
    pictures,
    owner,
    blocked = false,
    asking = $bindable(false),
    onlocked,
    sample,
  }: {
    /** The room it stands in, for the record, and whose pictures they are. */
    at: { room: "find"; account: string } | { room: "reports"; page: string };
    name: string;
    pictures: PutUp[];
    /** The Owner looks, who reports it themselves. */ owner: boolean;
    /** Another card is over the page. */ blocked?: boolean;
    /** This one's card is. */ asking?: boolean;
    onlocked?: (kind: Kind) => void;
    /** For the catalogue. */ sample?: Sample;
  } = $props();
  const words = pickStaffWords(getWords().locale),
    { held: w, shell } = words;
  const first = untrack(() => sample);
  let ask = $state(first?.ask),
    busy = $state<Kind | undefined>();
  let locked = $state<Kind[]>(first?.locked ? [first.locked] : []),
    said = $state<Partial<Record<Kind, string>>>(first?.failed ? { [first.failed]: words.failed } : {});
  let opener: HTMLElement | null = null,
    tile = $state<HTMLElement>();
  $effect.pre(() => {
    asking = !!ask;
  });

  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(opener);
  }
  async function lock({ kind, key }: PutUp) {
    ask = undefined;
    busy = kind;
    said[kind] = undefined;
    try {
      const { ok, status } = await send("/api/staff/child-safety", { method: "POST", body: { ...at, kind, key } }, ((
        url,
        init,
      ) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      if (ok) {
        locked.push(kind);
        onlocked?.(kind);
      } else
        said[kind] =
          status === 409 || status === 422 ? words.childSafety.replaced : status === 429 ? shell.limited : words.failed;
    } catch {
      said[kind] = words.failed;
    }
    busy = undefined;
    await tick();
    giveFocus(tile?.querySelector<HTMLElement>(`[data-locked="${kind}"]`) ?? opener);
  }
</script>

{#if pictures.length}
  <div bind:this={tile} data-put-up inert={blocked || !!ask}>
    <Tile title={words.childSafety.putUp}>
      {#each pictures as { kind, key } (kind)}
        <p><b>{w[kind](name)}</b></p>
        {#if locked.includes(kind)}<p role="status" tabindex="-1" data-locked={kind}>
            {owner ? w.lockedOwner : w.locked}
          </p>
        {:else}
          <BlurredPicture src={first?.src ?? "/media/" + key} title={w[kind](name)} />
          {#if said[kind]}<FieldError text={said[kind]} />{/if}
          <LockButton
            state={busy === kind ? "busy" : busy ? "disabled" : "rest"}
            onclick={event => {
              opener = event.currentTarget as HTMLElement;
              ask = kind;
            }}
          />
        {/if}
      {/each}
    </Tile>
  </div>
{/if}
{#if ask}
  {@const about = pictures.find(({ kind }) => kind === ask)!}
  <ReasonCard
    title={w.locking}
    lines={[w[about.kind](name), w.lockLine, owner ? w.lockNextOwner : w.lockNext]}
    go={w.lockYes}
    onclose={close}
    onpick={() => lock(about)}
  />
{/if}

<style>
  /* Pictures can make this column taller than any window. Stuck in place, its last button could not be scrolled to. */
  :global(.staff aside:has([data-put-up])) {
    position: static;
  }
  div :global(button) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-2);
  }
  b {
    font-weight: var(--weight-strong);
  }
  p:focus {
    outline: none;
  }
</style>
