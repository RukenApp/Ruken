<!-- Every page sits in the app's frame (src/features/shell/Frame.svelte), with the library's tokens and fonts, and
     speaks the language the person's browser asks for (English when Ruken doesn't have it). -->
<script lang="ts">
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Toast from "../lib/ui/Toast.svelte";
  import type { Snippet } from "svelte";
  import "../lib/ui/tokens.css";
  import "../lib/ui/letters.css";
  import { setWords } from "../lib/ui/words.ts";
  import { pickWords } from "../lib/words/index.ts";
  import Frame from "../features/shell/Frame.svelte";
  import type { LayoutData } from "./$types";

  let { children, data }: { children: Snippet; data: LayoutData } = $props();

  // Set once per page load: the context lives as long as this layout.
  // svelte-ignore state_referenced_locally
  const words = setWords(pickWords(data.languages));
  // Signing in without a new page brings the language of their account, and its words come only with a page.
  // svelte-ignore state_referenced_locally
  const [spoken] = data.languages;
  $effect(() => { if (data.languages[0] !== spoken) location.reload(); });
  const address = $derived(page.shallow?.url ?? page.url);
  const path = $derived(address.pathname);
  const entry = $derived(path === "/sign-in" ? "signin" : path === "/sign-up" ? "signup" : path === "/forgot-password" ? "forgot" : null);
  let welcomed = $state(false);
</script>

<svelte:head><title>{words.wordmark.title}</title></svelte:head>

<Frame signingIn={!!entry}>
  {@render children()}
  {#snippet account()}
    {#if entry}
      {#await import("../features/accounts/accounts.browser.ts") then accounts}
        {#await accounts.gettingIn() then sheets}
        <sheets.default start={entry} country={data.country} region={data.regionCode}
          adult={data.adult} signedIn={data.signedIn}
          resume={address.searchParams.get("step")}
          onstep={(route, step) => {
            const url = new URL(route, location.origin);
            url.searchParams.set("next", accounts.safeNext(address.searchParams.get("next")));
            if (step) url.searchParams.set("step", step);
            void goto(resolve(`${route}?${url.searchParams}`), { shallow: true, replace: true, reset: false, state: page.state });
          }}
          onclose={() => {
            // Verification created a session. Refresh the viewer even if they close before finishing the profile.
            if (page.state.account && page.shallow && !address.searchParams.has("step")) history.back();
            else location.replace(resolve("/feed"));
          }}
          ondone={() => {
            const next = accounts.safeNext(address.searchParams.get("next"));
            // A game or maker page, a search, or a same-page return to the feed, keeps its in-memory press through sign-in. A copied address has no press.
            if (/^\/(g\/|@|search\?)/.test(next) || (page.state.account && next === page.url.pathname + page.url.search && next.startsWith("/feed"))) {
              // eslint-disable-next-line svelte/no-navigation-without-resolve
              void goto(next, {
                replace: true, invalidateAll: true,
                state: page.state.revealed ? { revealed: true } : {},
              });
            } else location.replace(next);
          }} />
        {/await}
      {/await}
    {:else if data.welcome && !welcomed}
      <Toast message={words.gettingIn.welcome} ongone={() => (welcomed = true)} />
    {/if}
  {/snippet}
</Frame>
