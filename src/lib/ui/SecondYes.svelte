<!-- A thing two people must agree (the Second yes machine, components.md section 9): asked and waiting, with Remind and
     Take it back; then yes, with Finish, or no with why; then done. With one owner and nobody else, the owner's one yes
     is done alone. Studio (shares, the creator pool, an Owner's OK) and the staff portal put it under what is agreed. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import type { SecondYesState } from "../machines/second-yes.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    now = "drafted",
    who,
    why,
    alone = false,
    onask,
    onremind,
    ontakeback,
    onfinish,
  }: {
    now?: SecondYesState;
    /** The other person, as the page names them: "Rosa". */
    who: string;
    /** What they said when they said no. */
    why?: string;
    /** Nobody else to ask: the owner's one yes is done alone. */
    alone?: boolean;
    onask?: () => void;
    onremind?: () => void;
    ontakeback?: () => void;
    onfinish?: () => void;
  } = $props();
  const y = words.secondYes;
</script>

<div class="second" data-state={alone && now === "done" ? "done-alone" : now}>
  {#if now === "drafted"}
    <p class="line">{y.drafted}</p>
    <Button wide onclick={alone ? onfinish : onask}>{alone ? y.finish : y.ask(who)}</Button>
  {:else if now === "asked"}
    <p class="line" role="status"><Icon name="clock" size="small" />{y.asked(who)}</p>
    <div class="two">
      <Button variant="quiet" onclick={onremind}>{y.remind}</Button>
      <Button variant="quiet" onclick={ontakeback}>{y.takeBack}</Button>
    </div>
  {:else if now === "yes"}
    <p class="line yes" role="status"><Icon name="check" size="small" />{y.yes(who)}</p>
    <Button wide onclick={onfinish}>{y.finish}</Button>
  {:else if now === "no"}
    <p class="line no" role="status">{y.no(who)}</p>
    {#if why}<p class="why">{why}</p>{/if}
  {:else}
    <p class="line yes" role="status"><Icon name="check" size="small" />{alone ? y.doneAlone : y.done}</p>
  {/if}
</div>

<style>
  .second {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text);
  }
  .yes {
    color: var(--pay-light);
  }
  .no {
    color: var(--coral);
  }
  .why {
    margin: 0;
    color: var(--sage);
  }
  .two {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
</style>
