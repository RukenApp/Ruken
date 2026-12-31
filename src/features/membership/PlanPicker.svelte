<!-- Xbox Game Pass plan choices. -->
<script lang="ts">
  import { RadioGroup } from "bits-ui";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  import { gapIn } from "../../lib/words/together.ts";
  const { locale } = getWords(),
    w = pickJoiningWords(locale);
</script>

<RadioGroup.Root value="monthly" loop={false} class="rk-plans" aria-label={w.pick} data-state="monthly">
  <RadioGroup.Item class="rk-plan" value="monthly">
    <b>{w.monthly}</b><strong>{w.zero}</strong><small>{w.period}</small>
    <Icon name="check" size="small" />
  </RadioGroup.Item>
  {#each ["quarterly", "yearly"] as const as plan (plan)}
    <RadioGroup.Item class="rk-plan" value={plan} disabled>
      <b>{w[plan]}</b><small>{w.later}</small>
    </RadioGroup.Item>
  {/each}
</RadioGroup.Root>
<p><Icon name="info" size="small" /><span><b>{w.beta}</b>{gapIn(locale)}{w.price}</span></p>

<style>
  :global(.rk-plans) {
    display: grid;
    /* One below another where a plan's name would not fit on a line, as with larger text. */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
    gap: var(--space-2);
  }
  :global(.rk-plan) {
    position: relative;
    display: grid;
    align-content: center;
    gap: var(--space-2);
    padding: var(--space-4);
    border: var(--ring-width) solid var(--pay-light);
    border-radius: var(--radius-small);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md)/1.2 var(--font-text);
    text-align: left;
  }
  :global(.rk-plan:disabled) {
    border-color: transparent;
    color: var(--sage);
  }
  :global(.rk-plan .icon) {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
    color: var(--pay-light);
  }
  strong {
    font: var(--weight-text) var(--title-md)/1 var(--font-display);
  }
  small,
  p {
    color: var(--sage);
    font-size: var(--text-xs);
  }
  p {
    display: flex;
    gap: var(--space-2);
    background: var(--felt);
    border-radius: var(--radius-field);
    padding: var(--space-3);
  }
  p b {
    color: var(--chalk);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    :global(.rk-plan) {
      gap: var(--space-1);
      padding: var(--space-2);
      font-size: var(--text-sm);
    }
  }
  @media (max-width: 37.5rem) {
    :global(.rk-plans) {
      grid-template-columns: 1fr 1fr;
    }
    :global(.rk-plan:first-child) {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
    }
  }
</style>
