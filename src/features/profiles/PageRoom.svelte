<!-- Linktree, studio.html#q-maker. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import CropBox from "../../lib/ui/CropBox.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Note from "../../lib/ui/Note.svelte";
  import PageColours, { type PageLook } from "../../lib/ui/PageColours.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import FilePicker from "../../lib/ui/FilePicker.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import { loadLookAgain } from "../actions/actions.browser.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { sectionOrder } from "./sections.ts";
  import { cropBanner, cropPhoto } from "./crop.ts";
  import EditorForm from "./EditorForm.svelte";
  import PagePreview from "./PagePreview.svelte";
  import RefusedPicture from "./RefusedPicture.svelte";
  import { PHOTO_MAX_BYTES, photoProblem } from "./photo.ts";
  import type { EditorPage, EditorProblem, EditorRoom, PreviewGame } from "./ports.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  let {
    profile,
    room,
    themes = [],
    game = null,
    fans = false,
    shown,
    initial,
  }: {
    /** Makers have links that bring them fans. */ fans?: boolean;
    shown?: "busy" | "saved";
    profile: EditorPage;
    room: EditorRoom;
    themes?: { id: number; look: PageLook | null }[];
    game?: PreviewGame | null;
    initial?: EditorProblem;
  } = $props();
  const { pageEditor: w, makerPage: errors, checks: c, hid } = pickProfileWords(getWords().locale);
  let issue = $state(untrack(() => initial));
  let address = $state(untrack(() => profile.handle));
  let theme = $state(untrack(() => profile.themeId));
  const choices = $derived([{ id: 0, look: null }, ...themes]);
  const perPage = 6;
  let start = $state(
    untrack(
      () =>
        Math.floor(
          Math.max(
            0,
            choices.findIndex(item => item.id === theme),
          ) / perPage,
        ) * perPage,
    ),
  );

  /** Only makers put up pictures for now. Anyone can take off the one they have. */
  const only = $derived((room === "photo" || room === "banner") && !profile.makes && hides("pictures"));
  let picker = $state<HTMLInputElement>();
  let preview = $state<string>();
  const photo = $derived(preview ?? (room === "banner" ? profile.banner : profile.photo));
  // It is about the picture that was sent, so it goes once another is picked.
  const check = $derived(!preview && (room === "photo" || room === "banner") ? profile.checks[room] : null);
  /** What became of their name or their line, while others don't see it. */
  const label = $derived(room === "name" ? "name" : room === "about" ? "line" : null),
    hidden = $derived(label && profile.hid[label]);
  let size = $state(1),
    x = $state(0),
    y = $state(0);
  const placing = $derived(
    (room === "photo" || room === "banner") && photo ? { kind: room, src: photo, size, x, y } : undefined,
  );
  const look = $derived(room === "colours" ? (choices.find(({ id }) => id === theme)?.look ?? null) : profile.look);
  let picking = $state(false);
  let refused = $state(false);
  let closed = false;
  onDestroy(() => {
    closed = true;
    if (preview) URL.revokeObjectURL(preview);
  });

  async function pick(file?: File) {
    if (!file || picking) return;
    picking = true;
    refused = true;
    if (picker) picker.value = "";
    let src: string | undefined;
    try {
      const problem =
        file.size > PHOTO_MAX_BYTES
          ? errors.photoLarge((file.size / 1_000_000).toFixed(1))
          : photoProblem({ contentType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }, errors);
      if (problem) {
        issue = { problem };
        return;
      }
      src = URL.createObjectURL(file);
      const image = new Image();
      image.src = src;
      await image.decode();
      if (closed) return;
      if (preview) URL.revokeObjectURL(preview);
      preview = src;
      refused = false;
      size = 1;
      x = y = 0;
      issue = undefined;
    } catch {
      issue = { problem: errors.photoBad };
    } finally {
      if (src && src !== preview) URL.revokeObjectURL(src);
      picking = false;
    }
  }

  const order = $derived([
    ...profile.sections,
    ...sectionOrder(null, profile.maker, { has: hides }).filter(id => !profile.sections.includes(id)),
  ]);
  let trigger = $state<HTMLInputElement>();
  function show(id: string, on: boolean) {
    if (!trigger) return;
    trigger.name = on ? "show" : "hide";
    trigger.value = id;
    trigger.click();
  }

  async function upload(button: HTMLElement | null, signal: AbortSignal) {
    const remove = button?.dataset.remove !== undefined;
    const body = remove ? undefined : await cropBanner(photo!, size, x, y);
    const response = await (body ? fetch : timedFetch)(
      resolve("/api/make/page/banner") + "?as=" + String(page.data.as ?? "me"),
      {
        method: remove ? "DELETE" : "PUT",
        body,
        signal,
      },
    );
    // Signed out or suspended since the page opened: its load sends them where they belong.
    if (response.status === 401) await invalidateAll();
    if (!response.ok) return { problem: response.status === 400 ? await response.text() : w.failed };
    await invalidateAll();
    if (preview) URL.revokeObjectURL(preview);
    preview = undefined;
    size = 1;
    x = y = 0;
    refused = false;
    return null;
  }

  async function prepare(form: FormData, button: HTMLElement | null): Promise<"send" | "stop"> {
    if (room === "sections") {
      if (!(button instanceof HTMLButtonElement || button instanceof HTMLInputElement)) return "stop";
      form.set("action", button.name);
      form.set("id", button.value);
    }
    if (room === "photo" && button?.dataset.remove !== undefined) form.set("remove", "yes");
    else if (room === "photo") {
      if (!photo || picking || refused) return "stop";
      form.set("photo", await cropPhoto(photo, size, x, y), "photo.png");
    }
    return "send";
  }
</script>

{#snippet pagePreview()}<PagePreview {profile} {look} {game} crop={placing} />{/snippet}

<EditorForm
  title={profile.studio && (room === "name" || room === "about") ? w.studio.questions[room] : w.questions[room]}
  back="/make/page"
  bind:issue
  {prepare}
  {shown}
  preview={room === "colours" || ((room === "photo" || room === "banner") && !only) ? pagePreview : undefined}
  previewStays={room === "colours"}
  upload={room === "banner" ? upload : undefined}
  disabled={(room === "photo" || room === "banner") && (!photo || picking || refused)}
  action={room === "sections" || only
    ? undefined
    : room === "banner"
      ? w.use
      : room === "take-down"
        ? w.takeDown
        : w.save}
>
  {#snippet children(saving)}
    {#if check?.state === "held"}
      <div data-check="held"><StatePill kind="waiting" word={c.held} /><Note>{c.note}</Note></div>
    {:else if check}
      <RefusedPicture kind={room === "banner" ? "banner" : "photo"} reason={check.reason} keeps={!!photo} />
    {/if}
    {#if label && hidden}
      <div data-check={hidden}>
        <StatePill kind={hidden === "waits" ? "waiting" : "held"} word={hid[hidden].row} /><Note>
          {hid[hidden][label]}
        </Note>
        {#if hidden === "down"}{#await loadLookAgain() then LookAgain}<LookAgain kind={label} />{/await}{/if}
      </div>
    {/if}
    {#if room === "sections"}
      <input type="submit" hidden bind:this={trigger} />
      {#each order as id, index (id)}
        {@const visible = profile.sections.includes(id)}
        <section class="section" aria-label={w.sections[id]} data-section={id} inert={saving}>
          {#key issue}
            <Switch title={w.sections[id]} checked={visible} onchange={on => show(id, on)} />
          {/key}
          <Button type="submit" variant="quiet" name="up" value={id} state={!visible || !index ? "disabled" : "rest"}>
            {w.up}
          </Button>
          <Button
            type="submit"
            variant="quiet"
            name="down"
            value={id}
            state={!visible || index >= profile.sections.length - 1 ? "disabled" : "rest"}
          >
            {w.down}
          </Button>
        </section>
      {/each}
    {:else if only && (room === "photo" || room === "banner")}
      {@const up = profile[room]}
      {#if up}
        <img class={room} src={up} alt="" />
        <Button type="submit" variant="remove" data-remove="true" state={saving ? "disabled" : "rest"}>
          {w.takeOff}
        </Button>
      {:else}<p>{errors.makersOnly}</p>{/if}
    {:else if room === "banner"}
      <div inert={saving || picking}>
        <FilePicker accept="image/jpeg,image/png,image/webp" onpick={pick} />
      </div>
      {#if photo}
        <div inert={saving}><CropBox wide src={photo} bind:size bind:x bind:y /></div>
      {/if}
      {#if profile.banner}
        <Button type="submit" variant="remove" data-remove="true" state={saving || picking ? "disabled" : "rest"}>
          {w.takeOff}
        </Button>
      {/if}
    {:else if room === "photo"}
      {#if photo}
        <div inert={saving}><CropBox src={photo} bind:size bind:x bind:y /></div>
      {/if}
      <input
        hidden
        type="file"
        bind:this={picker}
        accept="image/jpeg,image/png,image/webp"
        onchange={() => pick(picker?.files?.[0])}
      />
      <Button variant={photo ? "quiet" : "main"} disabled={picking || saving} onclick={() => picker?.click()}>
        <Icon name="photo" />{photo ? w.another : w.photo}
      </Button>
    {:else if room === "colours"}
      <input type="hidden" name="value" value={theme} />
      <div class="themes">
        {#each choices.slice(start, start + perPage) as item (item.id)}
          <PageColours look={item.look}>
            <Button
              variant="plain"
              disabled={saving}
              aria-pressed={theme === item.id}
              onclick={() => (theme = item.id)}
            >
              <span class="sample">
                {item.id ? w.theme(item.id) : w.original}
                <span class="mark">
                  {#if theme === item.id}<Icon name="check" size="small" />{/if}
                </span>
              </span>
            </Button>
          </PageColours>
        {/each}
      </div>
      {#if choices.length > perPage}
        <div class="pages">
          <IconButton
            icon="back"
            label={w.previous}
            disabled={start === 0 || saving}
            onclick={() => (start -= perPage)}
          />
          {w.range(start + 1, Math.min(start + perPage, choices.length), choices.length)}
          <IconButton
            icon="next"
            label={w.more}
            disabled={start + perPage >= choices.length || saving}
            onclick={() => (start += perPage)}
          />
        </div>
      {/if}
    {:else if room === "address"}
      <TextField
        name="value"
        label={w.rooms.address}
        bind:value={address}
        disabled={saving}
        hint={w.address(address)}
        oninput={() => (issue = undefined)}
        autocomplete="username"
      />
      <p data-old-address>{w.oldAddress}</p>
      {#if fans && profile.maker}<p data-fan-link>{w.fanLink}</p>{/if}
      {#each issue?.suggestions ?? [] as suggestion (suggestion)}
        <Button
          variant="quiet"
          onclick={() => {
            address = suggestion;
            issue = undefined;
          }}
        >
          @{suggestion}
        </Button>
      {/each}
    {:else if room === "name"}
      <TextField
        name="value"
        label={profile.studio ? w.studio.name : w.rooms.name}
        value={profile.name}
        hint={errors.name}
        disabled={saving}
      />
    {:else if room === "about"}
      <TextField
        name="value"
        label={profile.studio ? w.studio.about : w.rooms.about}
        value={profile.oneLine}
        hint={errors.line}
        disabled={saving}
      />
    {:else}
      <TextField
        name="value"
        label={w.rooms.address}
        hint={w.confirm(profile.handle)}
        disabled={saving}
        autocomplete="off"
      />
    {/if}
  {/snippet}
</EditorForm>

<style>
  p {
    margin: 0;
  }
  [data-check] {
    display: grid;
    justify-items: start;
    gap: var(--space-2);
  }
  .section {
    display: grid;
    align-items: center;
    grid-template-columns: 1fr auto auto;
    gap: var(--space-2);
  }
  /* On a phone, longer words for the two moves go under the switch. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .section:not(:lang(en)) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .section:not(:lang(en)) > :global(:first-child) {
      grid-column: 1 / -1;
    }
  }
  img {
    max-width: 100%;
    max-height: calc(var(--face) * 5);
    justify-self: center;
    border-radius: var(--radius-box);
  }
  .photo {
    border-radius: var(--radius-round);
  }
  .themes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .themes :global(.button) {
    padding: var(--space-1);
    border-radius: var(--radius-field);
  }
  .themes :global([aria-pressed="false"]) {
    background: var(--felt-raised);
  }
  .themes :global([aria-pressed="true"]) {
    background: var(--pay-light);
  }
  .sample {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: var(--target-big);
    padding: var(--space-2);
    border-radius: var(--radius-box);
    background: var(--pg-bg);
    color: var(--pg-text);
    font: var(--pg-title-weight) var(--text-md) / var(--line-tight) var(--pg-font);
  }
  .mark {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--space-6);
    height: var(--space-6);
    border-radius: var(--radius-round);
    background: var(--pg-main);
    color: var(--pg-bg);
  }
  .pages {
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--sage);
  }
  .pages :global(:disabled) {
    opacity: 0.45;
  }
</style>
