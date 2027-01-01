<!-- Linktree, profile.html. Each row opens one question. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import PageColours from "../../lib/ui/PageColours.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import EditorForm from "./EditorForm.svelte";
  import TakenDown from "./TakenDown.svelte";
  import { kept } from "./keep.ts";
  import { sectionOrder } from "./sections.ts";
  import type { EditorPage } from "./ports.ts";
  import { together } from "../../lib/words/together.ts";

  let { profile }: { profile: EditorPage } = $props();
  const { locale, common } = getWords();
  const { pageEditor: w, checks: c, hid } = pickProfileWords(locale);
  /** What a row or this page is called. A studio isn't "you". */
  const title = $derived(profile.studio ? w.studio.title : w.title);
  const named = (id: keyof typeof w.rooms) =>
    profile.studio && (id === "name" || id === "about") ? w.studio[id] : w.rooms[id];
  const news = (kind: "photo" | "banner") => {
    const check = profile.checks[kind];
    return check ? (check.state === "held" ? c.held : c.refused[kind]) : undefined;
  };
  /** A name or a line of theirs that others don't see says so in its row. */
  const line = (kind: "name" | "line", up: string) => {
    const state = profile.hid[kind];
    return state ? hid[state].row : up;
  };
  // A player's own pictures are off for now. One who has a picture up can take it off.
  const pictures = $derived(profile.makes || !hides("pictures"));
  const ordered = $derived(sectionOrder(null, profile.maker, { has: hides }).length > 1);
  const rooms = $derived(
    (
      [
        { id: "address", icon: "globe", line: w.address(profile.handle) },
        { id: "name", icon: "you", line: line("name", profile.name) },
        { id: "about", icon: "edit", line: line("line", profile.oneLine) },
        { id: "photo", icon: "photo", line: news("photo") },
        { id: "banner", icon: "image", line: news("banner") },
        { id: "sections", icon: "edit", line: undefined },
        { id: "colours", icon: "image", line: profile.themeId ? w.theme(profile.themeId) : w.original },
        { id: "links", icon: "link", line: String(profile.links.length) },
      ] as const
    ).filter(({ id }) =>
      id !== "photo" && id !== "banner" ? id !== "sections" || ordered : pictures || !!profile[id],
    ),
  );
</script>

<EditorForm {title}>
  {#snippet children(saving)}
    {#if profile.takenDown}<TakenDown reason={profile.takenDown} />
    {:else if !profile.listed}
      <div class="banner">
        <strong>{w.unlisted}</strong>
        <Button type="submit" state={saving ? "busy" : "rest"} busyWord={w.saving}>{w.putBack}</Button>
      </div>
    {/if}
    <nav aria-label={title}>
      {#each rooms as room (room.id)}
        {@const check =
          room.id === "photo" || room.id === "banner"
            ? profile.checks[room.id]?.state
            : room.id === "name"
              ? profile.hid.name
              : room.id === "about"
                ? profile.hid.line
                : null}
        <a
          class="rk-row"
          data-check={check}
          href={resolve(kept(`/make/page/${room.id}`))}
          aria-label={check ? together(common.sentence(named(room.id)), room.line) : named(room.id)}
        >
          {#if room.id === "photo" && profile.photo}
            <Row title={w.rooms.photo} line={room.line}>
              {#snippet picture()}<Face src={profile.photo ?? undefined} name={profile.name} />{/snippet}
            </Row>
          {:else if room.id === "banner" && profile.banner}
            <!-- All of it, since a square cut from the middle of a wide picture can show nothing of it. -->
            <Row title={w.rooms.banner} icon={room.icon} line={room.line}>
              {#snippet below()}<img class="wide" src={profile.banner} alt="" />{/snippet}
            </Row>
          {:else if room.id === "colours"}
            <Row title={w.rooms.colours} line={room.line}>
              {#snippet picture()}
                <PageColours look={profile.look}><span class="colours"><span></span></span></PageColours>
              {/snippet}
            </Row>
          {:else}
            <Row title={named(room.id)} icon={room.icon} line={room.line} />
          {/if}
          <Icon name="next" size="small" />
        </a>
      {/each}
    </nav>
    {#if profile.listed}
      <a class="see" href={resolve("/[handle=at]", { handle: "@" + profile.handle })}>{w.see}</a>
    {/if}
    <p>{w.opened(profile.views)}</p>
    {#if profile.listed}<a class="take" href={resolve(kept("/make/page/take-down"))}>{w.takeDown}</a>{/if}
  {/snippet}
</EditorForm>

<style>
  nav {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
  }
  nav a.rk-row {
    margin: 0;
    padding-inline: var(--space-1) var(--space-3);
  }
  .banner {
    border-radius: var(--radius-small);
    background: var(--felt-raised);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--space-3);
    padding: var(--space-4);
  }
  a {
    display: flex;
    align-items: center;
    min-height: var(--target-small);
    color: var(--sage);
    text-decoration: none;
    border-radius: var(--radius-field);
  }
  a :global(.row) {
    min-width: 0;
  }
  nav a.rk-row :global(.below) {
    padding: 0;
    background: none;
  }
  .wide {
    display: block;
    width: calc(var(--target-big) * 3.5);
    max-width: 100%;
    aspect-ratio: 3;
    object-fit: cover;
    border-radius: var(--radius-box);
  }
  /* Their page's own colours: its button on its ground, as on a sample in the Colours room. */
  .colours {
    display: grid;
    place-items: center;
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    background: var(--pg-bg);
  }
  .colours span {
    width: var(--space-5);
    height: var(--space-5);
    border-radius: var(--radius-round);
    background: var(--pg-main);
  }
  .see,
  .take {
    justify-content: center;
    font-weight: var(--weight-strong);
  }
  .see {
    min-height: var(--target);
    background: var(--pay);
    color: var(--chalk);
    border-radius: var(--radius-button);
    font-size: var(--text-lg);
  }
  .take {
    color: var(--coral);
  }
  p {
    margin: 0;
    text-align: center;
    color: var(--sage);
  }
</style>
