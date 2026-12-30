<!-- Linktree page setup, studio.html#q-maker.another -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import { press, wrongOf } from "./press.ts";
  import { handleFrom, typedHandle } from "../../studios/studios.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import "./team.css";

  let {
    visit = (path: string) => location.assign(path),
    adult,
    sample,
  }: {
    visit?: (path: string) => void;
    adult: boolean;
    /** For the catalogue. */ sample?: { name?: string; problem?: string };
  } = $props();
  const w = pickStudiosWords(getWords().locale),
    { start: s, wrong } = w;
  let name = $state(untrack(() => sample?.name ?? "")),
    problem = $state(untrack(() => sample?.problem ?? "")),
    busy = $state(false);
  /** What they typed as the address. Until they do, it goes with the name. */
  let own = $state<string>();
  const address = $derived(own ?? handleFrom(name)),
    handle = $derived(typedHandle(address));
  const ofAddress = $derived(problem === "handle" || problem === "taken");

  async function start(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    problem = "";
    const said = await press("", { name, handle });
    if (said.done) return visit("/make");
    problem = said.problem ?? "failed";
    busy = false;
  }
</script>

<RoomTop href="/studio/switch" label={w.switch.title} />
<section
  class="studio studios rk-solid"
  data-start-studio
  data-state={!adult ? "young" : busy ? "busy" : problem ? "failed" : "ready"}
>
  <div class="group">
    <h1>{s.title}</h1>
    <p class="hint">{adult ? s.line : s.young}</p>
  </div>
  {#if adult}
    <form class="group" onsubmit={start}>
      <TextField
        label={s.name}
        bind:value={name}
        most={40}
        autocomplete="organization"
        error={problem === "name" ? wrong.name : undefined}
        oninput={() => {
          problem = "";
        }}
      />
      <TextField
        label={s.address}
        bind:value={
          () => address,
          typed => {
            own = typed;
          }
        }
        hint={s.hint(handle)}
        autocomplete="off"
        error={ofAddress ? wrongOf(problem, w) : undefined}
        oninput={() => {
          problem = "";
        }}
      />
      {#if problem && !ofAddress && problem !== "name"}<FieldError text={wrongOf(problem, w)} />{/if}
      <Button wide type="submit" state={busy ? "busy" : name.trim() ? "rest" : "disabled"} busyWord={s.busy}>
        {s.go}
      </Button>
    </form>
  {/if}
</section>

<style>
  form {
    gap: var(--space-4);
  }
</style>
