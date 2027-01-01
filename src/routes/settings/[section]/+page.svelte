<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { loadMembershipSettings } from "../../../features/membership/membership.browser.ts";
  import { FriendsSee, PeopleList } from "../../../features/people/people.browser.ts";
  import { PlayerEmails } from "../../../features/notices/notices.browser.ts";
  import { TextsWeSend } from "../../../features/texts/texts.browser.ts";
  import { VideoQuality, YourFeed } from "../../../features/you/you.browser.ts";
  import { settingsScreen } from "../../../features/accounts/accounts.browser.ts";
  import { LazyLastPayLines } from "../../../features/money/money.browser.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import { tryAgain } from "../../../lib/ui/try-again.ts";
  import Card from "../../../lib/ui/Card.svelte";
  import Spinner from "../../../lib/ui/Spinner.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const words = getWords();
  let screenTries = $state(0);
  function retryScreen() {
    screenTries++;
    void giveLostFocus(() => document.querySelector<HTMLDialogElement>("dialog[open]"));
  }
  const known = $derived(data.lastPay);
  let payReady = $state(false);
  $effect.pre(() => {
    void [data.section, known];
    payReady = false;
  });
</script>

{#snippet settings(Screen: NonNullable<typeof data.screen>)}
  {#snippet lastPay(day: string)}
    {#if known}
      {#key known}
        <LazyLastPayLines
          lastPay={known}
          {day}
          onfirst={path => location.assign(path)}
          onready={ready => {
            payReady = ready;
          }}
        />
      {/key}
    {/if}
  {/snippet}
  {#key data.settings}
    <Screen
      settings={data.settings}
      eventsOf={data.eventsOf}
      section={data.section}
      deleteReady={!known || payReady}
      lastPay={known ? lastPay : undefined}
    />
  {/key}
{/snippet}

{#if data.section === "people"}
  {#await PeopleList() then List}
    <List
      onback={() => goto(resolve("/settings"))}
      onclose={() => goto(resolve("/feed"))}
      onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
    />
  {/await}
{:else if data.section === "friends" && data.settings.friends}
  {@const values = data.settings.friends}
  {#await FriendsSee() then Friends}
    {#key values}
      <Friends
        {values}
        onback={() => goto(resolve("/settings"))}
        onclose={() => goto(resolve("/feed"))}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      />
    {/key}
  {/await}
{:else if data.section === "texts" && data.texts}
  {@const choices = data.texts}
  {#await TextsWeSend() then Texts}
    {#key choices}
      <Texts
        {choices}
        onback={() => goto(resolve("/settings"))}
        onclose={() => goto(resolve("/feed"))}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      />
    {/key}
  {/await}
{:else if data.section === "emails" && data.emails}
  {@const choices = data.emails}
  {#await PlayerEmails() then Emails}
    {#key choices}
      <Emails
        {choices}
        onback={() => goto(resolve("/settings"))}
        onclose={() => goto(resolve("/feed"))}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      />
    {/key}
  {/await}
{:else if data.section === "membership" && data.membership}
  {@const membership = data.membership}
  {#await loadMembershipSettings() then Membership}
    <Membership
      {membership}
      onback={() => goto(resolve("/settings"))}
      onclose={() => goto(resolve("/feed"))}
      onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      onjoin={() => goto(resolve("/join"))}
    />
  {/await}
{:else if data.chips}
  <YourFeed
    chips={data.chips}
    personal={data.settings.learning}
    parent={data.settings.parent}
    onback={() => goto(resolve("/settings"))}
    onclose={() => goto(resolve("/feed"))}
  />
{:else if data.section === "video"}
  <VideoQuality onback={() => goto(resolve("/settings"))} onclose={() => goto(resolve("/feed"))} />
{:else if data.screen}
  {@render settings(data.screen)}
{:else}
  {#key screenTries}
    {#await settingsScreen()}
      <Card
        open
        look="solid"
        title={words.feed.settings}
        onback={() => goto(resolve("/settings"))}
        onclose={() => goto(resolve("/feed"))}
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
        onback={() => goto(resolve("/settings"))}
        onclose={() => goto(resolve("/feed"))}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))}
      >
        <p role="alert">{words.buy.loadFailedLine}</p>
        <Button wide onclick={() => tryAgain(retryScreen)}>{words.common.tryAgain}</Button>
      </Card>
    {/await}
  {/key}
{/if}
