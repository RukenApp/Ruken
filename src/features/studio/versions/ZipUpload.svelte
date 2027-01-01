<!-- Xbox Game Pass, studio.html#q-files.zip and #r-version.nogh. A .zip goes up in parts, so a lost connection costs one of them. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import FilePicker from "../../../lib/ui/FilePicker.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import ProgressBar from "../../../lib/ui/ProgressBar.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMakerWords } from "../../../lib/words/maker/index.ts";
  import { pickVersionWords } from "../../../lib/words/versions/index.ts";
  import { megabytes } from "../../gamefiles/gamefiles.browser.ts";
  import { post, type Zip } from "../answers.ts";
  import { timedFetch } from "../../../lib/machines/budget.ts";

  type Going = { name: string; size: number; sent: number };
  type State = "none" | "going" | "opening" | "failed" | "refused";
  let {
    slug,
    version,
    done = $bindable(null),
    busy = $bindable(false),
    sample,
  }: {
    slug: string;
    /** The version players pick that it is for, and not the one for everyone. */ version?: string;
    done?: Zip | null;
    /** A .zip is on its way. */ busy?: boolean;
    /** For the catalogue: how it stands with nothing sent. */ sample?: {
      state: State;
      going?: Going;
      title?: string;
      line?: string;
    };
  } = $props();
  const { zip: w } = pickVersionWords(getWords().locale),
    { studio } = pickMakerWords(getWords().locale);
  const LIMIT = 500_000_000;
  const first = untrack(() => sample);
  let now = $state<State>(first?.state ?? "none");
  let going = $state<Going>(first?.going ?? { name: "", size: 0, sent: 0 });
  let refusal = $state({ title: first?.title ?? "", line: first?.line ?? "" });
  let file: File | undefined,
    upload: { id: string; part: number } | undefined,
    next = 0;
  let stopping: AbortController | undefined;
  const path = $derived("/api/make/" + slug + "/zip");
  const shown = $derived(done && now === "none" ? "done" : now);

  // Every step has other buttons, so what had the focus is gone after each. Opening has none, and the one after it takes over.
  let box = $state<HTMLElement>(),
    focused = false;
  $effect.pre(() => {
    void shown;
    focused = !!box && (box.contains(document.activeElement) || (focused && document.activeElement === document.body));
  });
  $effect(() => {
    void shown;
    if (focused) void giveLostFocus(() => box?.querySelector("button"));
  });

  /** `fetch` doesn't say how much has gone up. This does. */
  function put(to: string, body: Blob, from: number, signal: AbortSignal) {
    return new Promise<number>(resolve => {
      const request = new XMLHttpRequest();
      request.upload.onprogress = event => {
        going.sent = from + event.loaded;
      };
      request.onloadend = () => resolve(request.status);
      signal.addEventListener("abort", () => request.abort(), { once: true });
      request.open("PUT", to);
      request.send(body);
    });
  }

  function refuse(title: string, line: string) {
    now = "refused";
    refusal = { title, line };
  }

  function pick(picked: File) {
    file = picked;
    upload = undefined;
    next = 0;
    going = { name: picked.name, size: picked.size, sent: 0 };
    if (!/\.zip$/i.test(picked.name)) return refuse(w.refused, w.notZip);
    if (picked.size > LIMIT) return refuse(w.big(megabytes(picked.size)), w.bigLine);
    void send();
  }

  async function send() {
    if (!file || busy) return;
    busy = true;
    now = "going";
    const { signal } = (stopping = new AbortController());
    try {
      upload ??= await post<{ id: string; part: number }>(path, { name: file.name, size: file.size }, w.failed, signal);
      const { id, part } = upload;
      for (; next * part < file.size; next++) {
        const from = next * part,
          status = await put(path + "/" + id + "/" + next, file.slice(from, from + part), from, signal);
        // Nothing to go on with: the parts were deleted, or another .zip took their place.
        if (status === 409) {
          upload = undefined;
          next = 0;
        }
        if (status !== 204) throw new Error(w.failed);
      }
      going.sent = file.size;
      now = "opening";
      done = await post<Zip>(path + "/" + id + (version ? "?version=" + version : ""), {}, w.failed, signal);
      file = undefined;
      now = "none";
    } catch (error) {
      if (signal.aborted) return;
      const said = error instanceof Error ? error.message : w.failed;
      // Words from Ruken say what is wrong with the .zip. Without any, sending it again goes on from the same part.
      if (said === w.failed) now = "failed";
      else refuse(w.refused, said);
    } finally {
      busy = false;
    }
  }

  function stop() {
    stopping?.abort();
    if (upload) void timedFetch(path + "/" + upload.id, { method: "DELETE" }).catch(() => {});
    clear();
  }
  function clear() {
    upload = file = undefined;
    now = "none";
  }
  function change() {
    clear();
    done = null;
  }
  onMount(() => () => stopping?.abort());
</script>

<div data-zip data-state={shown} bind:this={box}>
  {#if shown === "none"}
    <FilePicker accept=".zip,application/zip" pick={w.pick} hint={w.drop} onpick={pick} />
  {:else}
    <div class="panel split">
      <div class="group said" role="status">
        {#if shown === "going" || shown === "opening"}
          <b>{w.sending(going.name)}</b>
          <span class="hint">
            {shown === "opening" ? w.opening : w.progress(megabytes(going.sent), megabytes(going.size))}
          </span>
          <ProgressBar value={going.size ? going.sent / going.size : 0} label={w.sending(going.name)} />
        {:else if shown === "done"}
          <b><Icon name="check" size="small" />{w.done}</b>
          <span class="hint">{done!.bytes ? done!.name + " · " + megabytes(done!.bytes) : done!.name}</span>
        {:else if shown === "failed"}
          <b>{w.failed}</b><FieldError text={w.failedLine} />
        {:else}
          <b>{refusal.title}</b><FieldError text={refusal.line} />
        {/if}
      </div>
      {#if shown === "going"}<Button variant="quiet" onclick={stop}>{w.stop}</Button>
      {:else if shown === "failed"}<Button onclick={send}><Icon name="restart" size="small" />{w.retry}</Button>
      {:else if shown === "done"}<Button variant="quiet" aria-label={studio.change + " " + done!.name} onclick={change}>
          {w.change}
        </Button>
      {:else if shown === "refused"}<Button variant="quiet" onclick={clear}>{w.another}</Button>{/if}
    </div>
  {/if}
</div>

<style>
  .said {
    flex: 1 1 14rem;
  }
  .said b {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  .panel :global(.button.quiet) {
    background: var(--felt);
  }
</style>
