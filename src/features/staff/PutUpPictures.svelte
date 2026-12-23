<!-- The photo and banner a person has up, for someone who may lock one that could harm a child (staff spec, section 5.5).
     It goes wherever staff look at a person, in the side column, as its
     card can't open from a column that is shut away: their account, or a report on their page. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import BlurredPicture from "./BlurredPicture.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import type { PutUp } from "./rooms/child-safety.browser.ts";

  type Kind = PutUp["kind"];
  export interface Sample { ask?: Kind; locked?: Kind; failed?: Kind; src?: string }
  let { account, name, pictures, room, owner, blocked = false, asking = $bindable(false), onlocked, sample }: {
    account: string; name: string; pictures: PutUp[]; /** The room it stands in, for the record. */ room: "find" | "reports";
    /** The Owner looks, who reports it themselves. */ owner: boolean;
    /** Another card is over the page. */ blocked?: boolean; /** This one's card is. */ asking?: boolean;
    /** One was locked, so what else the page shows of it is old. */ onlocked?: () => void; /** For the catalogue. */ sample?: Sample;
  } = $props();
  const words = pickStaffWords(getWords().locale), { held: w, shell } = words;
  const first = untrack(() => sample);
  const has = (kind?: Kind) => untrack(() => pictures.find(one => one.kind === kind));
  let ask = $state.raw(has(first?.ask)), busy = $state<Kind | undefined>();
  /** The ones locked here. They stay, to say so, once the page is read again without them. */
  let locked = $state.raw([has(first?.locked)].filter(one => !!one)), said = $state<Partial<Record<Kind, string>>>(first?.failed ? { [first.failed]: words.failed } : {});
  let opener: HTMLElement | null = null, tile = $state<HTMLElement>();
  const isLocked = (key: string) => locked.some(one => one.key === key);
  const shown = $derived([...locked, ...pictures.filter(({ key }) => !isLocked(key))].sort((a, b) => Number(b.kind === "photo") - Number(a.kind === "photo")));
  $effect.pre(() => { asking = !!ask; });

  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    opener?.focus();
  }
  async function lock(picture: PutUp) {
    const { kind, key } = picture;
    ask = undefined;
    busy = kind;
    said[kind] = undefined;
    try {
      const { ok, status } = await send("/api/staff/child-safety", { method: "POST", body: { account, kind, key, room } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      if (ok) locked = [...locked, picture];
      else said[kind] = status === 409 || status === 422 ? words.childSafety.replaced : status === 429 ? shell.limited : words.failed;
    } catch { said[kind] = words.failed; }
    busy = undefined;
    await tick();
    (tile?.querySelector<HTMLElement>(`[data-locked="${kind}"]`) ?? opener)?.focus();
    if (isLocked(key)) onlocked?.();
  }
</script>

{#if shown.length}
  <div bind:this={tile} data-put-up inert={blocked || !!ask}>
    <Tile title={words.childSafety.putUp}>
      {#each shown as picture (picture.key)}
        {@const { kind, key } = picture}
        <p><b>{w[kind](name)}</b></p>
        {#if isLocked(key)}<p role="status" tabindex="-1" data-locked={kind}>{owner ? w.lockedOwner : w.locked}</p>
        {:else}
          <BlurredPicture src={first?.src ?? "/media/" + key} title={w[kind](name)} />
          {#if said[kind]}<FieldError text={said[kind]} />{/if}
          <Button wide variant="remove" state={busy === kind ? "busy" : busy ? "disabled" : "rest"} busyWord={shell.saving}
            onclick={event => { opener = event.currentTarget as HTMLElement; ask = picture; }}>{w.lock}</Button>
        {/if}
      {/each}
    </Tile>
  </div>
{/if}
{#if ask}
  {@const about = ask}
  <ReasonCard title={w.locking} lines={[w[about.kind](name), w.lockLine, owner ? w.lockNextOwner : w.lockNext]} go={w.lockYes} onclose={close} onpick={() => lock(about)} />
{/if}

<style>
  div :global(.remove) { color: var(--coral-light); line-height: var(--line-tight); }
  b { font-weight: var(--weight-strong); }
  p:focus { outline: none; }
</style>
