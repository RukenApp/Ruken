<!-- Xbox Game Pass, studio.html#check and #r-page -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { languages, serverAreas, partOf, type Part } from "../games/games.browser.ts";
  import { editPath, release, type Summary } from "./rooms.ts";

  let { slug, answers: a, from }: { slug: string; answers: Summary; from: "check" | "page" } = $props();
  const words = getWords();
  const { content, checks, questions: q, rooms: r, studio: w } = pickMakerWords(words.locale);
  const labels = (keys: string[], names: Record<string, string>) => keys.map(k => names[k] ?? k).join(", ");
  const choices: Record<string, string> = content.choices;
  const topics = $derived(Object.values(a.contentAnswers ?? {}).filter(value => value !== "none").map(value => choices[String(value)]));
  const rows = $derived<[Part, string, string][]>([
    ["name", checks.parts.name[0], a.name],
    ["one_line", checks.parts.one_line[0], a.oneLine],
    ["files", checks.parts.files[0], a.repoFullName || (a.zip?.name ?? "")],
    ["pictures", r.clips, r.clipCount(a.clips, a.pictures)],
    ["about", checks.parts.about[0], a.about],
    ["kind", checks.parts.kind[0], labels(a.kind, q.kinds)],
    ["facts", checks.parts.facts[0], [labels(a.controls, w.controls), labels(a.playerModes, q.playerModes), labels(a.languages, languages),
      labels(a.serverAreas, serverAreas), labels(a.goodToKnow, w.good), a.playsOffline === null ? "" : a.playsOffline ? r.offline : r.online].filter(Boolean).join(" · ")],
    ["age_rating", checks.parts.age_rating[0], [a.age && words.gamePage.ages[a.age], ...topics, a.contentNote].filter(Boolean).join(" · ")],
    ["release", checks.parts.release[0], a.releasedAt ? release(a.releasedAt, words.locale) : q.now],
    ["other_websites", r.sites, a.hosts.replaceAll("\n", ", ")],
  ]);
</script>

<div class="panel sheet">
  {#each rows as [part, label, value] (part)}
    {@const missing = a.missing && partOf(a.missing) === part}
    <div class="row" data-state={missing ? "missing" : "ready"}>
      <div class="group"><b>{label}</b><span class="hint">{missing ? w.state.draft : value || r.none}</span></div>
      <a class="act" href={resolve(editPath(slug, part, from))} aria-label={w.change + " " + label}>{w.change}</a>
    </div>
  {/each}
</div>
