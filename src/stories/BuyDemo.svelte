<!-- The Payment machine wired to the Buy card (components.md section 9), as a page will wire it: each button the card
     draws sends its arrow to the real machine, and the card draws where the machine is. `data-how` says how a `payNow`
     pays. Not part of the library. -->
<script lang="ts">
  import BuyCard from "../lib/ui/BuyCard.svelte";
  import { payment, type PaymentState } from "../lib/machines/payment.ts";

  let { saved }: { saved?: string } = $props();
  const machine = payment.create();
  let now = $state<PaymentState>(machine.state);
  let how = $state("");
  machine.subscribe((next) => (now = next));
</script>

<div class="demo" data-machine={now} data-how={how}>
  <BuyCard
    open
    name="Frog Island"
    price="$2.99"
    {now}
    {saved}
    onevent={(event, paidWith) => {
      how = paidWith ?? "";
      if (machine.can(event as never)) machine.send(event as never);
    }}
  />
</div>
