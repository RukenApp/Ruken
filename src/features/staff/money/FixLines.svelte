<!-- All that a fix does: every sum, from where to where, what it does to the maker's next statement and what they read there. Both people see it before
     their yes, so the ask has it too. The mockup draws no form for a fix. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import { oddWords, type FixSeen } from "../rooms/fixes.browser.ts";
  import { dollars, monthOf } from "../views.ts";

  let {
    fix,
    waits = true,
  }: { fix: FixSeen; /** A second yes comes later, so the month can close first. */ waits?: boolean } = $props();
  const { locale } = getWords(),
    desk = pickMoneyDeskWords(locale),
    w = desk.fix;
  const amount = $derived(dollars(Math.abs(fix.cents), locale)),
    month = $derived(monthOf(fix.month + "-15", locale)),
    studio = $derived(fix.maker?.name ?? pickStaffWords(locale).shell.left);
  const lines = $derived(
    fix.maker
      ? fix.cents > 0
        ? [w.toStudio(amount, studio, month), w.higher(amount)]
        : [w.fromStudio(amount, studio, month), w.lower(amount)]
      : fix.cents
        ? [fix.cents > 0 ? w.found(amount) : w.missing(amount)]
        : [],
  );
  const odd = $derived(fix.settles && oddWords(fix.settles, desk));
</script>

<div class="fix" data-fix={fix.maker ? "maker" : "books"}>
  {#each lines as line (line)}<p>{line}</p>{/each}
  {#if fix.about && fix.says}<p class="hint">{w.theyRead(monthOf(fix.about + "-15", locale))}</p>
    <p class="said">“{fix.says}”</p>{/if}
  {#if odd}<p>{w.settled(odd.what, odd.why)}</p>{/if}
  {#if fix.maker && waits}<p class="hint">{w.later(month)}</p>{/if}
</div>

<style>
  .fix {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
  }
  .said {
    white-space: pre-line;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
