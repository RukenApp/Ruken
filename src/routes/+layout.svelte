<!-- Every page sits in the app's frame (src/features/shell/Frame.svelte), with the library's tokens and fonts, and
     speaks the language the person's browser asks for (English when Ruken doesn't have it). -->
<script lang="ts">
  import { page } from "$app/state";
  import { beforeNavigate, goto, onNavigate, type NavigationTarget } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Toast from "../lib/ui/Toast.svelte";
  import { untrack, type Snippet } from "svelte";
  import "../lib/ui/tokens.css";
  import "../lib/ui/moves.css";
  import "../lib/ui/letters.css";
  import Spinner from "../lib/ui/Spinner.svelte";
  import Speaking from "../lib/ui/Speaking.svelte";
  import { pickWords } from "../lib/words/index.ts";
  import Frame from "../features/shell/Frame.svelte";
  import { inApp } from "../lib/in-app.ts";
  import { onOutdated, showAccount } from "../lib/machines/account.ts";
  import type { LayoutData } from "./$types";

  let { children, data }: { children: Snippet; data: LayoutData } = $props();

  // Signing in without a new page brings the language of their account. Only a spinner is drawn until its words are here, so a Like
  // or a Save pressed before signing in still waits for the page it was for. Without them, a new page brings them.
  const language = $derived(data.languages[0]!);
  // svelte-ignore state_referenced_locally
  let spoken = $state(language);
  const words = $derived(pickWords(spoken));
  const wordsAt = async (language: string, path: string) => {
    if (language !== "en") await (await import("../lib/words/loading.ts")).loadWords(language, path);
  };
  // A page waits for its words. When they don't come, what only that page says is in English until it is loaded again. Kit skips the
  // first of these for a second press and a redirect, so it is only a head start, and the second asks for the page that really opens.
  const wordsOf = (to: NavigationTarget | null) =>
    to?.route.id ? wordsAt(spoken, to.url.pathname).catch(() => {}) : undefined;
  beforeNavigate(({ to }) => void wordsOf(to));
  onNavigate(({ to }) => wordsOf(to));
  $effect(() => {
    const next = language;
    if (next === spoken) return;
    void wordsAt(next, page.url.pathname).then(
      () => {
        if (next !== language) return;
        document.documentElement.lang = next;
        spoken = next;
      },
      () => {
        if (next === language) location.reload();
      },
    );
  });
  // The account this page was opened for goes with every press on it.
  $effect.pre(() => showAccount(page.data.using?.id));
  let outdated = $state(false);
  onOutdated(() => (outdated = true));
  const address = $derived(page.shallow?.url ?? page.url);
  const path = $derived(address.pathname);
  const entry = $derived(
    path === "/sign-in" ? "signin" : path === "/sign-up" ? "signup" : path === "/forgot-password" ? "forgot" : null,
  );
  let welcomed = $state(false);
  // What the tab says on a page that doesn't name itself: the game, the room or the sheet that is open.
  const named = $derived(
    page.status === 404
      ? words.notFound.title
      : entry === "signin"
        ? words.common.signIn
        : entry === "signup"
          ? (data.beta?.join ?? words.gettingIn.title.signup)
          : entry === "forgot"
            ? words.gettingIn.title.forgot
            : (page.data.tabName ?? page.data.title),
  );
  const tab = $derived(named ? named + " - Ruken" : words.wordmark.title);
  // A page that names its own tab leaves that name behind when it goes. So each new page starts from this one, before it is drawn.
  const route = $derived(page.route.id);
  $effect.pre(() => {
    void route;
    document.title = untrack(() => tab);
  });
</script>

<svelte:head><title>{tab}</title></svelte:head>

{#if spoken === language}
  {#key spoken}
    <Speaking language={spoken}>
      <Frame signingIn={!!entry}>
        {@render children()}
        {#snippet account()}
          {#if outdated}
            {#await import("../features/studios/studios.browser.ts").then( studios => studios.outdatedCard() ) then card}<card.default
                bind:open={outdated}
              />{/await}
          {/if}
          {#if inApp()?.kind === "computer"}
            {#await import("../features/app-version/AppVersion.svelte") then version}<version.default
                {path}
                under={page.url.pathname}
              />{/await}
          {/if}
          {#if entry}
            {#await import("../features/accounts/accounts.browser.ts") then accounts}
              {#await accounts.gettingIn() then sheets}
                <sheets.default
                  start={entry}
                  country={data.country}
                  region={data.regionCode}
                  adult={data.adult}
                  signedIn={data.signedIn || data.waiting}
                  waiting={data.waiting}
                  inviteOnly={data.inviteOnly}
                  adultsOnly={data.adultsOnly}
                  invite={data.invite}
                  resume={address.searchParams.get("step")}
                  onstep={(route, step) => {
                    const url = new URL(route, location.origin);
                    url.searchParams.set("next", accounts.safeNext(address.searchParams.get("next")));
                    const invite = address.searchParams.get("invite");
                    if (invite) url.searchParams.set("invite", invite);
                    if (step) url.searchParams.set("step", step);
                    void goto(resolve(`${route}?${url.searchParams}`), {
                      shallow: true,
                      replace: true,
                      reset: false,
                      state: page.state,
                    });
                  }}
                  onclose={() => {
                    // Verification created a session. Refresh the viewer even if they close before finishing the profile.
                    if (page.state.account && page.shallow && !address.searchParams.has("step")) history.back();
                    else location.replace(resolve("/feed"));
                  }}
                  ondone={(waits, addsEmail) => {
                    if (waits) return location.replace(resolve("/waiting"));
                    if (addsEmail) return location.replace(resolve("/settings/[section]", { section: "email" }));
                    const next = accounts.safeNext(address.searchParams.get("next"));
                    // A game or maker page, a search, or a same-page return to the feed, keeps its in-memory press through sign-in. A copied address has no press.
                    if (
                      /^\/(g\/|@|search\?)/.test(next) ||
                      (page.state.account && next === page.url.pathname + page.url.search && next.startsWith("/feed"))
                    ) {
                      // eslint-disable-next-line svelte/no-navigation-without-resolve
                      void goto(next, {
                        replace: true,
                        invalidateAll: true,
                        state: page.state.revealed ? { revealed: true } : {},
                      });
                    } else location.replace(next);
                  }}
                />
              {/await}
            {/await}
          {:else if data.welcome && !welcomed}
            <Toast message={words.gettingIn.welcome} ongone={() => (welcomed = true)} />
          {/if}
        {/snippet}
      </Frame>
    </Speaking>
  {/key}
{:else}
  <Speaking language={spoken}><p class="changing"><Spinner /></p></Speaking>
{/if}

<style>
  .changing {
    display: grid;
    place-content: center;
    min-height: 100dvh;
    margin: 0;
  }
</style>
