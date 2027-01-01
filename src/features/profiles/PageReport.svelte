<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { changeLimit } from "../people/people.browser.ts";
  import { afterReport } from "./report-send.ts";
  import { onDestroy, onMount } from "svelte";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ReportCard from "../../lib/ui/ReportCard.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import type { MakerPage, PageReport, PageReason } from "./ports.ts";

  type Phase = "loading" | "unavailable" | "withdraw-failed" | "rest" | "sending" | "failed" | "thanks";
  let {
    profile,
    languages,
    initial = "loading",
    existing,
    onclose,
    onlanguage,
  }: {
    languages?: readonly string[];
    profile: MakerPage;
    initial?: Phase;
    existing?: PageReport;
    onclose: () => void;
    onlanguage: () => void;
  } = $props();

  const words = getWords();
  const r = $derived(pickProfileWords(languages ?? words.locale).pageReport);
  const menu = $derived(pickPeopleWords(languages ?? words.locale).menu);
  const hide = $derived(
    profile.relation === "blocked"
      ? undefined
      : {
          title: menu.muteToo(profile.name),
          line: profile.kinds.includes("maker") ? menu.makerMute : menu.memberMute,
        },
  );
  let hidden = $state(false);
  const labels = $derived({ ...r.reasons, other: words.report.other });
  const codes = $derived(Object.keys(labels) as PageReason[]);
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(initial);
  // svelte-ignore state_referenced_locally
  let report = $state(existing);
  const edit = $derived(
    report ? { change: r.change, withdraw: r.withdraw, onwithdraw: () => request("DELETE") } : undefined,
  );
  let picked = $derived(report ? labels[report.reason] : "");
  let other = $derived(report?.note ?? "");
  let open = $state(true);
  const controller = new AbortController();
  onDestroy(() => controller.abort());
  onMount(() => {
    if (phase === "loading") void request("GET");
  });

  async function request(method: "GET" | "POST" | "DELETE") {
    phase = method === "GET" ? "loading" : "sending";
    const mute = hidden;
    const reason = codes.find(code => labels[code] === picked);
    try {
      const response = await fetch(`/api/pages/${profile.handle}/report`, {
        method,
        signal: waitOrLeave(controller.signal),
        ...(method === "POST" && {
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason, note: reason === "other" ? other : null }),
        }),
      });
      if (!response.ok) throw new Error();
      if (method === "GET") {
        report = await response.json();
        phase = "rest";
      } else if (method === "POST") {
        hidden = await afterReport(response, mute, () =>
          changeLimit(profile.handle, { kind: "mute", on: true }, crypto.randomUUID()),
        );
        phase = "thanks";
        if (hidden) void invalidateAll();
      } else onclose();
    } catch {
      if (!controller.signal.aborted)
        phase = method === "GET" ? "unavailable" : method === "DELETE" ? "withdraw-failed" : "failed";
    }
  }
</script>

<div data-report data-state={phase}>
  {#if phase === "loading" || phase === "unavailable" || phase === "withdraw-failed"}
    <Card bind:open title={r.title} look="solid" {onclose} {onlanguage}>
      {#if phase === "loading"}<Spinner />{:else}
        <p role="alert">{phase === "withdraw-failed" ? r.kept : r.failed}</p>
        <Button onclick={() => request(phase === "withdraw-failed" ? "DELETE" : "GET")}>{words.common.tryAgain}</Button>
      {/if}
    </Card>
  {:else}
    <ReportCard
      bind:open
      solid
      title={r.title}
      reasons={Object.values(r.reasons)}
      bind:picked
      bind:other
      now={phase}
      {onclose}
      {onlanguage}
      onsend={() => request("POST")}
      {edit}
      {hide}
      bind:hidden
      gone={menu.mutedToo(profile.name)}
      about={"/@" + profile.handle}
    >
      {#snippet what()}<b>{profile.name}</b><span>@{profile.handle}</span>{/snippet}
    </ReportCard>
  {/if}
</div>
