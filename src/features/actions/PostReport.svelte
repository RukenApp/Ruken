<!-- Xbox Game Pass, game.html#report. The post kind determines the address, never the request body. -->
<script lang="ts">
  import { onDestroy, untrack, type Snippet } from "svelte";
  import { startCommand } from "../../lib/machines/command.ts";
  import ReportCard from "../../lib/ui/ReportCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import { send } from "./actions.browser.ts";

  type Phase = "rest" | "sending" | "failed" | "thanks";
  type Reason = keyof typeof copy.reasons | "other";
  let {
    kind,
    id,
    existing,
    what,
    onclose,
    onlanguage,
    initial = "rest",
  }: {
    kind: "review" | "answer" | "talk" | "reply";
    id: string;
    existing?: { reason: Reason; note: string | null };
    what?: Snippet;
    onclose: () => void;
    onlanguage: () => void;
    initial?: Phase;
  } = $props();
  const words = getWords(),
    r = words.report;
  const copy = pickGamePageWords(words.locale).report;
  const labels = { ...copy.reasons, other: r.other };
  const withdraw = () => submit("DELETE");
  let open = $state(true);
  let phase = $state<Phase>(untrack(() => initial));
  let picked = $derived(existing ? labels[existing.reason] : "");
  let other = $derived(existing?.note ?? "");
  let command: ReturnType<typeof startCommand> | undefined;
  let last: { method: "PUT" | "DELETE"; payload: string | undefined } | undefined;
  onDestroy(() => command?.leave());

  function submit(method: "PUT" | "DELETE") {
    if (phase === "sending") return;
    const reason = (Object.keys(labels) as Reason[]).find(code => labels[code] === picked);
    if (method === "PUT" && (!reason || other.length > 500)) return;
    const body = method === "PUT" ? { reason, note: other || null } : undefined;
    const payload = JSON.stringify(body);
    if (last?.method === method && last.payload === payload && command?.machine.state === "failed") {
      command.retry();
      return;
    }
    last = { method, payload };
    const path =
      kind === "answer"
        ? "/api/reviews/" + id + "/answer/report"
        : "/api/" + (kind === "reply" ? "replies" : kind + "s") + "/" + id + "/report";
    command = startCommand(async id => (await send(path, { method, id, body })).ok);
    command.machine.subscribe(state => {
      if (state === "queued" || state === "sending") phase = "sending";
      if (state === "failed") phase = "failed";
      if (state === "done") {
        if (method === "DELETE") open = false;
        else phase = "thanks";
      }
    });
    command.tap();
  }
</script>

<div data-post-report data-state={phase}>
  <ReportCard
    bind:open
    solid
    title={copy[kind]}
    reasons={Object.values(copy.reasons)}
    bind:picked
    bind:other
    details={{ note: r.otherLabel, pick: r.pickReason, thanks: r.thanks, soon: r.soon }}
    now={phase}
    {what}
    {onclose}
    {onlanguage}
    onsend={() => submit(last?.method ?? "PUT")}
    edit={existing && { change: copy.change, withdraw: copy.withdraw, onwithdraw: withdraw }}
  />
</div>

<style>
  :global([data-themed="true"]) [data-post-report] {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --felt-deep: var(--pg-text);
    --chalk: var(--pg-text);
    --sage: var(--pg-text);
    --pay-light: var(--pg-card);
    --pay: var(--pg-text);
    --wrong: var(--pg-text);
    --coral: var(--pg-text);
    --ring: var(--pg-text);
  }
  :global([data-themed="true"]) [data-post-report] :global(.button.main:not(.rk-glass-pay)) {
    color: var(--pg-card);
    opacity: 1;
  }
  :global([data-themed="true"]) [data-post-report] :global(.done) {
    background: var(--pg-text);
  }
</style>
