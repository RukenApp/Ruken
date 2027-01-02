<!-- The frame round every public page (public.html): the menu down the left from 1000 px wide, and below that a top row
     whose Menu button opens it. The page goes inside, and the root frame already draws <main>. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { getContext, untrack, type Snippet } from "svelte";
  import { clearFocus } from "../../../lib/ui/clear-focus.ts";
  import IconButton from "../../../lib/ui/IconButton.svelte";
  import LanguageButton from "../../../lib/ui/LanguageButton.svelte";
  import RoomList from "../../../lib/ui/RoomList.svelte";
  import Wordmark from "../../../lib/ui/Wordmark.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { page } from "$app/state";
  import { pickPublicWords } from "../../../lib/words/public/index.ts";
  import { FRAME, type FrameContext } from "../../shell/connection.ts";
  import { socials } from "../socials.ts";
  import { publicMenu } from "./menu.ts";
  import SiteTopRow from "./SiteTopRow.svelte";

  const { locale } = getWords(),
    w = pickPublicWords(locale);
  let {
    path,
    next,
    signedIn,
    children,
    menu = publicMenu(w, !hides("apps")),
    sample,
  }: {
    /** The page's own address. */
    path: string;
    /** Where signing in leads, when it isn't back to this page. */
    next?: string;
    signedIn: boolean;
    children: Snippet;
    menu?: ReturnType<typeof publicMenu>;
    /** For the catalogue: what stands open at the start. */
    sample?: "menu" | "more";
  } = $props();
  /** What to say while Ruken is invite only. */
  const beta = $derived(page.data.beta),
    box = $derived(beta?.box ?? { ...w.join, href: "/join" });
  const frame = getContext<FrameContext | undefined>(FRAME);
  const start = untrack(() => sample);
  let open = $state(start === "menu");
  let opener = $state<HTMLElement | null>(null);

  // A member's `/` is the feed, so their way to the front page asks for it.
  const front = $derived(signedIn ? "/?home" : "/");
  const rooms = $derived(
    menu.lines.map(line => ({ ...line, href: line.href === "/" ? front : line.href, id: line.href, count: 0 })),
  );
  const more = $derived({ label: w.menu.more, open: start === "more", parts: menu.more });
  const signIn = $derived(signedIn ? undefined : `/sign-in?next=${encodeURIComponent(next ?? path)}`);
  // Not named `foot`: Wrangler's bundler lifts the snippet of that name over it, and the page fails on the server.
  const smallPrint = $derived([
    { label: w.menu.help, href: "/help" },
    { label: w.menu.contact, href: "/contact" },
    { label: w.menu.terms, href: "/terms" },
    { label: w.menu.privacy, href: "/privacy" },
    { label: w.menu.cookies, href: "/cookies" },
  ]);

  // A wide screen always shows the menu, so nothing behind it may stay shut away when a tablet is turned.
  $effect(() => {
    const wide = matchMedia("(min-width: 62.5rem)");
    const settle = () => {
      if (wide.matches) open = false;
    };
    settle();
    wide.addEventListener("change", settle);
    return () => wide.removeEventListener("change", settle);
  });
  function press({ currentTarget }: MouseEvent) {
    opener = currentTarget as HTMLElement;
    open = !open;
    if (!open) opener.focus();
  }
  function language() {
    open = false;
    frame?.language();
  }
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- The menu's own list holds full addresses, and links.test.ts checks each. -->
<div
  class="frame rk-solid"
  data-public-frame
  data-state={open ? "open" : "closed"}
  data-sveltekit-preload-data="tap"
  {@attach clearFocus}
>
  <a class="skip" href="#the-page" inert={open}>{w.skip}</a>
  <SiteTopRow home={front} beta={beta?.label} {signIn} menubar={!open} onlanguage={language}>
    {#snippet buttons()}<IconButton
        icon={open ? "close" : "rooms"}
        label={open ? w.menu.close : w.menu.open}
        aria-expanded={open}
        onclick={press}
      />{/snippet}
  </SiteTopRow>
  <RoomList look="site" name={w.menu.name} {rooms} current={path} {more} {opener} bind:open>
    {#snippet head()}<a class="mark" href={front}>
        <Wordmark />{#if beta}<small>{beta.label}</small>{/if}
      </a>{/snippet}
    {#snippet foot()}
      {#if signedIn}<a class="line" href="/feed">{w.back}</a>{:else}
        <div class="join">
          <b>{box.title}</b>
          <p>{box.line}</p>
          <a class="line" href={box.href}>{box.button}</a>
          {#if !page.data.waiting}<a class="in" href={signIn}>{w.join.signIn}</a>{/if}
        </div>
      {/if}
      <span class="language"><LanguageButton current onclick={language} /></span>
    {/snippet}
  </RoomList>
  <div class="page" inert={open}>
    <div class="body" id="the-page" tabindex="-1">{@render children()}</div>
    <footer>
      <div>
        <nav aria-label={w.menu.smallPrint}>
          {#each smallPrint as { label, href } (href)}<a {href}>{label}</a>{/each}
        </nav>
        <nav aria-labelledby="follow-ruken">
          <b id="follow-ruken">{w.follow}</b>
          {#each socials as { label, href } (href)}<a {href}>{label}</a>{/each}
        </nav>
        <p>{w.closing}</p>
      </div>
    </footer>
  </div>
</div>

<style>
  .frame {
    --edge: var(--site-edge);
    --top-row-height: var(--site-row);
    --rooms-width: var(--site-menu);
    min-height: 100vh;
    background: var(--felt);
  }
  /* A dot nobody sees until a key reaches it. */
  .skip {
    position: absolute;
    top: 0;
    left: 0;
    z-index: var(--layer-toast);
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    opacity: 0;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .skip:focus-visible {
    position: fixed;
    top: calc(var(--space-2) + var(--window-top));
    left: var(--space-2);
    display: flex;
    align-items: center;
    width: auto;
    height: auto;
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border-radius: var(--radius-chip);
    background: var(--felt-raised);
    opacity: 1;
  }
  .page {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: calc(100vh - var(--site-row));
  }
  .body {
    flex: 1;
    width: 100%;
    max-width: calc(var(--page-width) + 2 * var(--edge));
    margin: 0 auto;
    padding: 2rem var(--edge) var(--site-gap);
  }
  /* A message in place of a page (nothing here, it didn't load) keeps its button on the first screen, above the foot. */
  .body > :global(section[data-state="message"]) {
    min-height: 50vh;
    padding: var(--space-4) 0;
  }
  .body:focus {
    outline: none;
    box-shadow: none;
  }
  .page :global(:is(a, button, summary, input, textarea, select, [tabindex])) {
    scroll-margin-block: calc(var(--site-row) + var(--space-3)) calc(var(--notice-room) + var(--space-4));
  }

  .mark {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border-radius: var(--radius-chip);
    color: var(--chalk);
    text-decoration: none;
  }
  .mark :global(.wordmark) {
    font-size: 2rem;
  }
  small {
    margin-top: var(--space-1);
    color: var(--sage);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
  }
  .join {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  .join b {
    font: var(--weight-strong) 1.125rem / var(--line-tight) var(--font-text);
  }
  p {
    margin: 0;
    text-wrap: pretty;
    font: var(--weight-text) var(--text-sm) / var(--line-text) var(--font-text);
  }
  .line,
  .in {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .line {
    min-height: var(--target);
    padding: 0 var(--space-4);
    border: var(--line) solid color-mix(in srgb, var(--sage) 60%, transparent);
    border-radius: var(--radius-button);
    text-align: center;
    text-decoration: none;
  }
  .in {
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
    text-underline-offset: var(--space-1);
  }
  .language {
    display: none;
  }
  .language :global(.lang) {
    justify-content: flex-start;
    gap: var(--space-3);
    padding-inline: var(--space-4);
    width: 100%;
    border-radius: var(--radius-field);
    background: none;
    color: var(--sage);
  }

  footer {
    padding: var(--space-5) var(--edge) var(--space-6);
    border-top: var(--thin-line) solid var(--site-line);
    color: var(--sage);
  }
  footer > div {
    max-width: var(--page-width);
    margin: 0 auto;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    margin-left: calc(-1 * var(--space-2));
  }
  nav b {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    border-radius: var(--radius-chip);
    color: var(--chalk);
    font: var(--weight-text) var(--text-sm) / 1 var(--font-text);
    text-decoration: none;
  }
  nav a:hover {
    text-decoration: underline;
    text-underline-offset: var(--space-1);
  }

  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .body {
      padding-top: var(--space-5);
    }
  }
  /* The cookie card reaches the foot's links on a phone, and on a tablet in a language with longer words, so the foot can be scrolled
     clear of it. */
  @media (max-width: 62.49rem), (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    footer {
      padding-bottom: calc(var(--notice-room) + var(--space-6));
    }
  }
  @media (max-width: 62.49rem) and (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .body {
      padding-top: var(--space-5);
    }
    .body > :global(section[data-state="message"]) {
      gap: var(--space-2);
      min-height: 0;
      padding-block: 0;
    }
    .join {
      grid-template-columns: 1fr auto auto;
      align-items: center;
      gap: 0 var(--space-4);
    }
    .join :is(b, p) {
      grid-column: 1;
    }
    .join a {
      grid-row: 1 / span 2;
      padding-inline: var(--space-5);
    }
    .join .line {
      grid-column: 2;
    }
  }
  @media (min-width: 62.5rem) {
    /* On Home the card is on this side, over the foot's links. */
    .frame:has(:global([data-pick])) footer {
      padding-bottom: calc(var(--notice-room) + var(--space-6));
    }
    .frame {
      display: grid;
      grid-template-columns: var(--rooms-width) minmax(0, 1fr);
      align-items: start;
    }
    .frame > :global(header.top) {
      display: none;
    }
    .body {
      padding-top: calc(2.75rem + var(--window-top));
    }
    .language {
      display: block;
    }
  }
</style>
