<!-- Linktree, profile.html. Each row opens one question. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import EditorForm from "./EditorForm.svelte";
  import type { EditorPage } from "./ports.ts";

  let { profile }: { profile: EditorPage } = $props();
  const w = pickProfileWords(getWords().locale).pageEditor;
  const rooms = $derived([
    { id: "address", icon: "globe", line: w.address(profile.handle) },
    { id: "name", icon: "you", line: profile.name },
    { id: "about", icon: "edit", line: profile.oneLine },
    { id: "photo", icon: "photo" },
    { id: "banner", icon: "image" },
    { id: "sections", icon: "edit" },
    { id: "colours", icon: "image", line: profile.themeId ? w.theme(profile.themeId) : w.original },
    { id: "links", icon: "link", line: String(profile.links.length) },
  ] as const);
</script>

<EditorForm title={w.title}>
  {#snippet children(saving)}
    {#if !profile.listed}
      <div class="banner">
        <strong>{w.unlisted}</strong>
        <Button type="submit" state={saving ? "busy" : "rest"} busyWord={w.saving}>{w.putBack}</Button>
      </div>
    {/if}
    <nav aria-label={w.title}>
      {#each rooms as room (room.id)}
        <a href={room.id === "links" ? resolve("/make/page/links") : resolve("/make/page/[room]", { room: room.id })} aria-label={w.rooms[room.id]}>
          {#if room.id === "photo" && profile.photo}
            <Row title={w.rooms.photo}>
              {#snippet picture()}<Face src={profile.photo ?? undefined} name={profile.name} />{/snippet}
            </Row>
          {:else}
            <Row title={w.rooms[room.id]} icon={room.icon} line={"line" in room ? room.line : undefined} />
          {/if}
          <Icon name="next" size="small" />
        </a>
      {/each}
    </nav>
    {#if profile.listed}
      <a class="see" href={resolve("/[handle=at]", { handle: "@" + profile.handle })}>{w.see}</a>
    {/if}
    <p>{w.opened(profile.views)}</p>
    {#if profile.listed}<a class="take" href={resolve("/make/page/take-down")}>{w.takeDown}</a>{/if}
  {/snippet}
</EditorForm>

<style>
  nav, .banner { border-radius: var(--radius-small); background: var(--felt-raised); padding: 0 var(--space-3); }
  .banner { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-3); padding: var(--space-4); }
  a { display: flex; align-items: center; min-height: var(--target-small); color: var(--sage); text-decoration: none; border-radius: var(--radius-field); }
  a :global(.row) { min-width: 0; }
  a:first-child :global(.row) { border: none; }
  .see, .take { justify-content: center; font-weight: var(--weight-strong); }
  .see { min-height: var(--target); background: var(--pay); color: var(--chalk); border-radius: var(--radius-button); font-size: var(--text-lg); }
  .take { color: var(--coral); }
  p { margin: 0; text-align: center; color: var(--sage); }
</style>
