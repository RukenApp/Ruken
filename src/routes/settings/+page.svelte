<script lang="ts">
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { pickedVideoQuality } from "../../lib/files/video-quality.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickPlayerNewsWords } from "../../lib/words/playernews/index.ts";
  import { pickTextWords } from "../../lib/words/texts/index.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import { settingsScreen } from "../../features/accounts/accounts.browser.ts";
  import { LazyLastPayLines } from "../../features/money/money.browser.ts";
  import Button from "../../lib/ui/Button.svelte";
  import { tryAgain } from "../../lib/ui/try-again.ts";
  import Card from "../../lib/ui/Card.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const words = getWords();
  let screenTries = $state(0);
  function retryScreen() {
    screenTries++;
    void giveLostFocus(() => document.querySelector<HTMLDialogElement>("dialog[open]"));
  }
  let fromPeople = $state(false);
  afterNavigate(({ from }) => {
    fromPeople = from?.url.pathname === "/settings/people";
  });
  const studio = $derived(pickMakerWords(data.languages).studio);
  const list = $derived(pickPeopleWords(data.languages).list);
  const video = $derived(pickPeopleWords(data.languages).video);
  const texts = $derived(pickTextWords(data.languages));
  const emails = $derived(pickPlayerNewsWords(data.languages));
  const onOf = (choices: Record<string, boolean>) => Object.values(choices).filter(Boolean).length;
  const membership = $derived(pickStoreWords(data.languages).membership);
  const known = $derived(data.lastPay);
  function visit(path: string) {
    // Keep a storage-disabled visit alive between the choice, Settings and playback.
    if (path === "/settings/video") void goto(resolve("/settings/[section]", { section: "video" }));
    else if (path === "/settings/people") void goto(resolve("/settings/[section]", { section: "people" }));
    else if (path === "/settings/friends") void goto(resolve("/settings/[section]", { section: "friends" }));
    else if (path === "/settings/texts") void goto(resolve("/settings/[section]", { section: "texts" }));
    else if (path === "/settings/emails") void goto(resolve("/settings/[section]", { section: "emails" }));
    else if (path === "/settings/membership") void goto(resolve("/settings/[section]", { section: "membership" }));
    else if (path === "/feed") void goto(resolve("/feed"));
    else location.assign(path);
  }
</script>

{#snippet settings(Screen: NonNullable<typeof data.screen>)}
  {#snippet lastPay(day: string)}{#if known}<LazyLastPayLines lastPay={known} {day} asked />{/if}{/snippet}
  {#key data.settings}
    <Screen
      settings={data.settings}
      games={data.games}
      gamesLabel={data.games ? studio.mine : studio.add}
      {visit}
      {fromPeople}
      membershipLabel={hides("store") ? undefined : membership.title}
      membershipValue={data.free ? membership.now : undefined}
      peopleLabel={list.title}
      peopleValue={list.count(data.settings.people ?? 0)}
      friendsLabel={hides("friends") ? undefined : pickPeopleWords(data.languages).friendsSee.title}
      textsLabel={data.texts ? texts.title : undefined}
      textsValue={data.texts ? texts.count(onOf(data.texts.on)) : undefined}
      emailsLabel={data.emails ? emails.title : undefined}
      emailsValue={data.emails ? emails.count(onOf(data.emails.on)) : undefined}
      videoLabel={video.title}
      videoValue={video[pickedVideoQuality()]}
      movesWords={pickPeopleWords(data.languages).moves}
      kept={data.kept}
      lastPay={known ? lastPay : undefined}
    />
  {/key}
{/snippet}

{#if data.screen}{@render settings(data.screen)}{:else}{#key screenTries}
    {#await settingsScreen()}
      <Card
        open
        look="solid"
        title={words.feed.settings}
        onclose={() => visit("/feed")}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      >
        <Spinner />
      </Card>
    {:then screen}
      {@render settings(screen.default)}
    {:catch}
      <Card
        open
        look="solid"
        title={words.feed.settings}
        onclose={() => visit("/feed")}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      >
        <p role="alert">{words.buy.loadFailedLine}</p>
        <Button wide onclick={() => tryAgain(retryScreen)}>{words.common.tryAgain}</Button>
      </Card>
    {/await}
  {/key}{/if}
