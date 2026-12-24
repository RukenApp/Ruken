<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { loadMembershipSettings } from "../../../features/membership/membership.browser.ts";
  import { FriendsSee, PeopleList } from "../../../features/people/people.browser.ts";
  import { VideoQuality } from "../../../features/you/you.browser.ts";
  import { settingsScreen } from "../../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const loadMoney = () => import("../../../features/money/money.browser.ts");
</script>

{#if data.section === "people"}
  {#await PeopleList() then List}
    <List onback={() => goto(resolve("/settings"))} onclose={() => goto(resolve("/feed"))}
      onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))} />
  {/await}
{:else if data.section === "friends" && data.settings.friends}
  {@const values = data.settings.friends}
  {#await FriendsSee() then Friends}
    {#key values}
      <Friends {values} onback={() => goto(resolve("/settings"))} onclose={() => goto(resolve("/feed"))}
        onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))} />
    {/key}
  {/await}
{:else if data.section === "membership" && data.membership}
  {@const membership = data.membership}
  {#await loadMembershipSettings() then Membership}
    <Membership {membership} onback={() => goto(resolve("/settings"))} onclose={() => goto(resolve("/feed"))}
      onlanguage={() => goto(resolve("/settings/[section]", { section: "language" }))} onjoin={() => goto(resolve("/join"))} />
  {/await}
{:else if data.section === "video"}
  <VideoQuality onback={() => goto(resolve("/settings"))} onclose={() => goto(resolve("/feed"))} />
{:else}
  {@const known = data.lastPay}
  {#await Promise.all([settingsScreen(), known ? loadMoney() : null]) then [screen, money]}
    {#snippet lastPay(day: string)}
      {#if known && money}<money.LastPayLines lastPay={known} {day} onadd={() => location.assign("/studio/money/pay")} />{/if}
    {/snippet}
    {#key data.settings}
      <screen.default settings={data.settings} eventsOf={data.eventsOf} section={data.section} lastPay={known ? lastPay : undefined} />
    {/key}
  {/await}
{/if}
