<!-- Instagram Reels, studio.html#q-clips -->
<script lang="ts">
  import { onMount } from "svelte";
  import { post } from "./answers.ts";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { upload } from "../../lib/machines/upload.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { clipLength, duration, ladderFolderOf } from "../games/games.browser.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  type Item = { key: string; position: number; state?: string; held?: boolean; poster?: string; durationMs?: number };
  let {
    slug,
    shape,
    busy = $bindable(false),
    undo = false,
    sample = [],
  }: {
    slug: string;
    shape: "pictures" | "upright" | "wide";
    busy?: boolean;
    undo?: boolean;
    sample?: Item[];
  } = $props();
  const { studio: w, media, gameFiles, rooms } = pickMakerWords(getWords().locale);
  const pictures = $derived(shape === "pictures");
  const limit = $derived(pictures ? 10 : 5);
  const path = $derived("/api/make/" + slug + (pictures ? "/pictures" : "/clips/" + shape));
  let picker = $state<HTMLInputElement>();
  let items = $state<Item[]>([]);
  let receipts = $state<{ token: string; expiry: ReturnType<typeof setTimeout> }[]>([]);
  function forget(token: string) {
    clearTimeout(receipts.find(item => item.token === token)?.expiry);
    receipts = receipts.filter(item => item.token !== token);
  }
  async function restore(token: string) {
    if (pending) return;
    busy = true;
    try {
      await post("/api/make/" + slug + "/state", { action: "undo", token }, w.failed);
      forget(token);
      issue = problem = "";
      await refresh();
    } catch (e) {
      issue = e instanceof Error ? e.message : w.failed;
      problem = "failed";
    } finally {
      busy = false;
    }
  }
  let issue = $state("");
  let machine = $state.raw(upload.create());
  let sending = $state<AbortController>();
  let retry = $state<File>();
  const pending = $derived(
    $machine === "picking" ? "measuring" : $machine === "going" ? "going-up" : busy ? "waiting" : "",
  );
  let problem = $state("");
  let mounted = false;
  let generation = 0;
  let timer: ReturnType<typeof setTimeout>;
  const status = $derived(pending || problem || (items.length >= limit ? "full" : items.length ? "added" : "empty"));
  async function request(options?: Parameters<typeof fetch>[1]) {
    const response = await (options?.body ? fetch : timedFetch)(
      path + (undo && options?.method === "DELETE" ? "?undo" : ""),
      options,
    ).catch(() => null);
    if (!response?.ok) {
      const error = await response?.json().catch(() => null);
      throw new Error(error?.problem ?? w.mediaFailed);
    }
    return response;
  }
  async function refresh() {
    if (!mounted) return;
    const at = ++generation;
    clearTimeout(timer);
    try {
      const result = await (await request()).json();
      if (at !== generation) return;
      items = pictures ? [...result.public, ...result.held.map((item: Item) => ({ ...item, held: true }))] : result;
      if (items.some(item => item.state === "encoding")) timer = setTimeout(refresh, 2000);
    } catch {
      if (at !== generation) return;
      problem = "failed";
      issue = w.mediaFailed;
    }
  }
  onMount(() => {
    mounted = true;
    if (slug) void refresh();
    else items = sample;
    return () => {
      mounted = false;
      generation++;
      clearTimeout(timer);
      for (const receipt of receipts) clearTimeout(receipt.expiry);
      sending?.abort();
    };
  });
  async function change(file?: File, key?: string) {
    if (pending || (!file && !key)) return;
    busy = true;
    issue = problem = "";
    machine = upload.create();
    retry = undefined;
    try {
      if (file) {
        machine.send("pick");
        if (file.size > (pictures ? 5_000_000 : 30_000_000)) {
          machine.send("refuse");
          problem = "too-big";
          issue = pictures ? media.largePicture(file.size) : media.largeVideo(file.size);
          return;
        }
        if (!pictures) {
          const ms = clipLength(new Uint8Array(await file.arrayBuffer()))?.durationMs;
          if (!ms) {
            machine.send("refuse");
            problem = "cant-open";
            issue = media.video;
            return;
          }
          if (ms < 15000 || ms > 60000) {
            machine.send("refuse");
            problem = ms < 15000 ? "too-short" : "too-long";
            issue = media.length(ms);
            return;
          }
        }
        machine.send("picked");
        sending = new AbortController();
        await request({ method: "POST", body: file, signal: sending.signal });
        machine.send("up");
      } else {
        const result = await request({ method: "DELETE", body: JSON.stringify({ key }) });
        if (undo) {
          const { token } = await result.json();
          if (mounted) receipts.push({ token, expiry: setTimeout(() => forget(token), 10000) });
        }
      }
      await refresh();
    } catch (e) {
      if (sending?.signal.aborted) {
        if (machine.can("stop")) machine.send("stop");
        await refresh();
        return;
      }
      if (machine.can("failed")) {
        machine.send("failed");
        retry = file;
      } else if (machine.can("refuse")) machine.send("refuse");
      problem = "failed";
      issue = e instanceof Error ? e.message : w.mediaFailed;
    } finally {
      sending = undefined;
      busy = false;
    }
  }
</script>

<section class="group" data-upload={$machine} data-slot={shape} data-state={status} aria-label={w[shape]}>
  <h2>{w[shape]}</h2>
  <p aria-live="polite" class="hint">{w.added(items.length, limit)}</p>
  {#each items as item, i (item.key)}
    <div class="panel split" data-state={item.held ? "waiting" : (item.state ?? "added")}>
      {#if pictures || item.state === "added"}
        <img src={item.poster ?? "/media/" + (pictures ? item.key : ladderFolderOf(item.key) + "poster.jpg")} alt="" />
      {/if}
      <div class="group">
        <strong>{pictures ? w.picture(i + 1) : w.clip(i + 1)}</strong>
        {#if item.state === "encoding"}{w.encoding}
        {:else if item.state === "failed"}{w.mediaFailed}
        {:else if item.held}{w.waiting}
        {:else if item.durationMs}{item.position === 0 ? media.first : ""} {duration(item.durationMs)}{/if}
      </div>
      <Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => change(undefined, item.key)}>
        {w.remove}
      </Button>
    </div>
  {/each}
  {#each receipts as { token } (token)}
    <div class="split" role="status">
      {pictures ? rooms.removed : media.removed}
      <Button variant="link" state={busy ? "disabled" : "rest"} onclick={() => restore(token)}>{media.undo}</Button>
    </div>
  {/each}
  {#if issue}
    <FieldError text={issue} />
    {#if problem === "failed"}
      <Button
        variant="plain"
        onclick={() => {
          issue = problem = "";
          if (retry) void change(retry);
          else void refresh();
        }}
      >
        {gameFiles.retry}
      </Button>
    {/if}
  {/if}
  {#if $machine === "going"}<Button variant="plain" onclick={() => sending?.abort()}>{w.stop}</Button>{/if}
  {#if items.length < limit}
    <input
      hidden
      type="file"
      bind:this={picker}
      accept={pictures ? "image/jpeg,image/png,image/webp" : "video/mp4,video/quicktime,video/webm"}
      onchange={event => {
        void change(event.currentTarget.files?.[0]);
        event.currentTarget.value = "";
      }}
    />
    <Button
      variant="quiet"
      state={pending ? "busy" : "rest"}
      busyWord={pending === "measuring" ? w.measuring : w.uploading}
      onclick={() => picker?.click()}
    >
      {w.addMedia[shape]}
    </Button>
  {/if}
</section>

<style>
  img {
    width: var(--target);
    height: var(--target);
    object-fit: cover;
    border-radius: var(--radius-box);
  }
  .panel :global(.remove) {
    color: var(--wrong);
  }
</style>
