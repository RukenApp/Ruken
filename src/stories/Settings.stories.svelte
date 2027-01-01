<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { settingsScreen, linkComputerPage, type Settings } from "../features/accounts/accounts.browser.ts";
  import { loadMembershipSettings, type Mine } from "../features/membership/membership.browser.ts";
  import { loadLastPayLines } from "../features/money/money.browser.ts";
  import { FriendsSee as friendsSeeScreen } from "../features/people/people.browser.ts";
  import { PlayerEmails as emailsScreen } from "../features/notices/notices.browser.ts";
  import { TextsWeSend as textsScreen } from "../features/texts/texts.browser.ts";
  import { VideoQuality, YourFeed } from "../features/you/you.browser.ts";
  import { pickMoneyPageWords } from "../lib/words/moneypages/index.ts";
  import { pickPeopleWords } from "../lib/words/people/index.ts";
  import { pickMakerWords } from "../lib/words/maker/index.ts";
  import { pickProfileWords } from "../lib/words/profiles/index.ts";
  import { together } from "../lib/words/together.ts";
  import { pickTextWords } from "../lib/words/texts/index.ts";
  import { pickStoreWords } from "../lib/words/store/index.ts";
  import { words as computers } from "../lib/words/computers/en.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  const { Story } = defineMeta({ title: "Accounts/Settings" });
  const address = pickProfileWords().pageEditor;
  const SettingsScreen = (await settingsScreen()).default;
  const LinkComputerPage = (await linkComputerPage()).default;
  const Membership = await loadMembershipSettings();
  const FriendsSee = await friendsSeeScreen();
  const TextsWeSend = await textsScreen();
  const PlayerEmails = await emailsScreen();
  const emails = { on: { playtest: true, wishlist: true, follow: true }, email: "da•••@example.com" };
  const texts = pickTextWords(),
    allTexts = { playtest: true, answer: true, extra: true, wishlist: true },
    noTexts = { playtest: false, answer: false, extra: false, wishlist: false };
  const LastPayLines = await loadLastPayLines();
  const values = { playing: true, played: true, earned: true };
  const { video, list, friendsSee, moves } = pickPeopleWords();
  const { studio } = pickMakerWords();
  const { membership } = pickStoreWords();
  const visit = () => undefined;
  const leave = { onback: visit, onclose: visit, onlanguage: visit, onjoin: visit };
  const chips = [
    ["1", "Jumping games", "more"],
    ["2", "Cute", "more"],
    ["3", "Lumi", "more"],
    ["4", "Short games", "more"],
    ["5", "Racing", "less"],
    ["6", "Scary", "less"],
  ].map(([id, name, direction]) => ({ id: id!, name: name!, direction: direction as "more" | "less" }));
  const until = "2027-01-11T12:00:00Z";
  const free: Mine = { state: "free" },
    paid: Extract<Mine, { state: "paid" }> = { state: "paid", cents: 999, until, renews: true, back: 0 },
    refundable = { ...paid, back: 999 },
    canceling: Mine = { state: "canceling", until };
  const failing: Mine = { state: "paid", cents: 0, until, renews: false, back: 0 };
  const date = new Date("2026-12-19T15:30:00Z");
  const settings: Settings = {
    name: "Pixel Fern",
    handle: "pixelfern",
    ending: "0142",
    email: "",
    count: 3,
    maker: true,
    teen: true,
    learning: false,
    parent: "none",
    date,
    deleting: false,
    consent: { errors: true, analytics: false },
    country: "US",
    devices: {
      sessions: [
        { id: "1", current: true, device: "phone", place: "", when: date },
        { id: "2", current: false, device: "computer", place: "Texas", when: date },
        { id: "3", current: false, device: "tablet", place: "Texas", when: date },
      ],
      computers: [{ id: "desk", name: "Studio laptop", lastUsedAt: date }],
    },
  };
  const ask = {
    name: "Studio laptop",
    code: "ABCD-EFGH",
    seconds: 14,
    from: "Lisbon, Portugal",
    warning: null,
    reads: null,
  };
</script>

<Story asChild name="settings">
  <AppShell>
    <SettingsScreen
      {visit}
      {settings}
      membershipLabel={membership.title}
      membershipValue={membership.now}
      peopleLabel={list.title}
      peopleValue={list.count(4)}
      games={3}
      gamesLabel={studio.mine}
      friendsLabel={friendsSee.title}
      textsLabel={texts.title}
      textsValue={texts.count(4)}
      videoLabel={video.title}
      videoValue={video.auto}
      movesWords={moves}
    />
  </AppShell>
</Story>
<Story asChild name="settings deleting">
  <AppShell><SettingsScreen {visit} settings={{ ...settings, deleting: true }} /></AppShell>
</Story>
<Story asChild name="settings deleting, owed money">
  <AppShell>
    <SettingsScreen {visit} settings={{ ...settings, deleting: true }}>
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "bank", sharers: false, late: true }}
          {day}
          asked
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="settings deleting, no way to be paid">
  <AppShell>
    <SettingsScreen {visit} settings={{ ...settings, deleting: true }}>
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "none", sharers: false, late: false }}
          {day}
          asked
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="settings deleting, others share">
  <AppShell>
    <SettingsScreen {visit} settings={{ ...settings, deleting: true }}>
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: null, way: "nothing", sharers: true, late: true }}
          {day}
          asked
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="settings kept">
  <AppShell><SettingsScreen {visit} {settings} gamesLabel={studio.add} kept /></AppShell>
</Story>
<Story asChild name="sname">
  <AppShell>
    <SettingsScreen {visit} settings={{ ...settings, addressNote: address.oldAddress }} section="name" />
  </AppShell>
</Story>
<Story asChild name="sname, with a fan link">
  <AppShell>
    <SettingsScreen
      {visit}
      settings={{ ...settings, addressNote: together(address.oldAddress, address.fanLink) }}
      section="name"
    />
  </AppShell>
</Story>
<Story asChild name="sphone sppw"><AppShell><SettingsScreen {visit} {settings} section="phone" /></AppShell></Story>
<Story asChild name="sphone">
  <AppShell><SettingsScreen {visit} {settings} section="phone" sample="phone" /></AppShell>
</Story>
<Story asChild name="scode">
  <AppShell><SettingsScreen {visit} {settings} section="phone" sample="confirm" /></AppShell>
</Story>
<Story asChild name="settings, email alone">
  <AppShell><SettingsScreen {visit} settings={{ ...settings, ending: "", email: "ro•••@example.com" }} /></AppShell>
</Story>
<Story asChild name="semail first"><AppShell><SettingsScreen {visit} {settings} section="email" /></AppShell></Story>
<Story asChild name="semail">
  <AppShell><SettingsScreen {visit} {settings} section="email" sample="email" /></AppShell>
</Story>
<Story asChild name="semail change">
  <AppShell>
    <SettingsScreen {visit} settings={{ ...settings, email: "ro•••@example.com" }} section="email" sample="email" />
  </AppShell>
</Story>
<Story asChild name="semail code">
  <AppShell><SettingsScreen {visit} {settings} section="email" sample="confirm" /></AppShell>
</Story>
<Story asChild name="sphone, email alone">
  <AppShell>
    <SettingsScreen
      {visit}
      settings={{ ...settings, ending: "", email: "ro•••@example.com" }}
      section="phone"
      sample="phone"
    />
  </AppShell>
</Story>
<Story asChild name="spass"><AppShell><SettingsScreen {visit} {settings} section="password" /></AppShell></Story>
<Story asChild name="sdev"><AppShell><SettingsScreen {visit} {settings} section="devices" /></AppShell></Story>
<Story asChild name="slang"><AppShell><SettingsScreen {visit} {settings} section="language" /></AppShell></Story>
<Story asChild name="scook"><AppShell><SettingsScreen {visit} {settings} section="cookies" /></AppShell></Story>
<Story asChild name="scook older yes">
  <AppShell>
    <SettingsScreen
      {visit}
      settings={{ ...settings, consent: { errors: true, analytics: true, answered: false } }}
      section="cookies"
    />
  </AppShell>
</Story>
<Story asChild name="sdel"><AppShell><SettingsScreen {visit} {settings} section="delete" /></AppShell></Story>
<Story asChild name="sdel owed, bank">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "bank", sharers: true, late: true }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel earned, wallet">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: null, way: "usdc", sharers: false, late: true }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, no way">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "none", sharers: false, late: false }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, under 18">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "young", sharers: false, late: false }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, can't be paid">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "cant", sharers: true, late: true }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel nothing owed, others share">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: null, way: "nothing", sharers: true, late: true }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel nothing owed, last pay on its way">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: null, way: "nothing", sharers: false, late: true }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, tax form">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "tax", sharers: false, late: false }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, wallet to confirm">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "confirm", sharers: false, late: false }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, check not begun">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "check", sharers: false, late: false }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="sdel owed, check running">
  <AppShell>
    <SettingsScreen {visit} {settings} section="delete">
      {#snippet lastPay(day: string)}<LastPayLines
          lastPay={{ cents: 35304, way: "checking", sharers: false, late: true }}
          {day}
          onfirst={visit}
        />{/snippet}
    </SettingsScreen>
  </AppShell>
</Story>
<Story asChild name="feedme teen"><AppShell><SettingsScreen {visit} {settings} section="feed" /></AppShell></Story>
<Story asChild name="feedme paskc">
  <AppShell><SettingsScreen {visit} {settings} section="feed" sample="ask" /></AppShell>
</Story>
<Story asChild name="feedme pasked">
  <AppShell><SettingsScreen {visit} settings={{ ...settings, parent: "waiting" }} section="feed" /></AppShell>
</Story>
<Story asChild name="feedme pyes">
  <AppShell><YourFeed personal parent="yes" {chips} onback={visit} onclose={visit} /></AppShell>
</Story>
<Story asChild name="feedme pnope">
  <AppShell><SettingsScreen {visit} settings={{ ...settings, parent: "no" }} section="feed" /></AppShell>
</Story>
<Story asChild name="LinkComputerPage"><AppShell><LinkComputerPage {ask} /></AppShell></Story>
<Story asChild name="LinkComputerPage warning">
  <AppShell><LinkComputerPage ask={{ ...ask, warning: computers.warning("Texas, US") }} /></AppShell>
</Story>
<Story asChild name="LinkComputerPage reads money, warning">
  <AppShell>
    <LinkComputerPage
      ask={{ ...ask, warning: computers.warning("Texas, US"), reads: pickMoneyPageWords().computer.reads }}
    />
  </AppShell>
</Story>
<Story asChild name="LinkComputerPage for a studio">
  <AppShell>
    <LinkComputerPage
      ask={{ ...ask, for: { id: "a".repeat(24), name: "Pixel Fern", role: "owner", own: false } }}
      picked="edit"
    />
  </AppShell>
</Story>
<Story asChild name="LinkComputerPage for their own games">
  <AppShell><LinkComputerPage ask={{ ...ask, for: { id: "mia", name: "Mia", role: "owner", own: true } }} /></AppShell>
</Story>
<Story asChild name="LinkComputerPage where they see numbers">
  <AppShell>
    <LinkComputerPage ask={{ ...ask, for: { id: "a".repeat(24), name: "Pixel Fern", role: "numbers", own: false } }} />
  </AppShell>
</Story>
<Story asChild name="LinkComputerPage approved with a role">
  <AppShell><LinkComputerPage {ask} result="yes" key /></AppShell>
</Story>
<Story asChild name="LinkComputerPage too many keys">
  <AppShell><LinkComputerPage {ask} result="too_many_keys" /></AppShell>
</Story>
<Story asChild name="LinkComputerPage manual"><AppShell><LinkComputerPage ask={null} /></AppShell></Story>
<Story asChild name="LinkComputerPage approved"><AppShell><LinkComputerPage {ask} result="yes" /></AppShell></Story>
<Story asChild name="LinkComputerPage refused"><AppShell><LinkComputerPage {ask} result="no" /></AppShell></Story>
<Story asChild name="LinkComputerPage wrong"><AppShell><LinkComputerPage ask={null} result="wrong" /></AppShell></Story>
<Story asChild name="LinkComputerPage too many computers">
  <AppShell><LinkComputerPage {ask} result="too_many_computers" /></AppShell>
</Story>
<Story asChild name="svid"><AppShell><VideoQuality sample="auto" onback={visit} onclose={visit} /></AppShell></Story>
<Story asChild name="svid vsave">
  <AppShell><VideoQuality sample="save" onback={visit} onclose={visit} /></AppShell>
</Story>
<Story asChild name="svid vbest">
  <AppShell><VideoQuality sample="best" onback={visit} onclose={visit} /></AppShell>
</Story>
<Story asChild name="sfriends rest">
  <AppShell><FriendsSee {values} initial="rest" onback={visit} onclose={visit} onlanguage={visit} /></AppShell>
</Story>
<Story asChild name="sfriends saving">
  <AppShell>
    <FriendsSee
      values={{ ...values, playing: false }}
      initial="saving"
      onback={visit}
      onclose={visit}
      onlanguage={visit}
    />
  </AppShell>
</Story>
<Story asChild name="sfriends failed">
  <AppShell><FriendsSee {values} initial="failed" onback={visit} onclose={visit} onlanguage={visit} /></AppShell>
</Story>
<Story asChild name="snote rest">
  <AppShell>
    <TextsWeSend choices={{ on: allTexts, stopped: null }} onback={visit} onclose={visit} onlanguage={visit} />
  </AppShell>
</Story>
<Story asChild name="snote saving">
  <AppShell>
    <TextsWeSend
      choices={{ on: allTexts, stopped: null }}
      initial="saving"
      onback={visit}
      onclose={visit}
      onlanguage={visit}
    />
  </AppShell>
</Story>
<Story asChild name="snote failed">
  <AppShell>
    <TextsWeSend
      choices={{ on: noTexts, stopped: null }}
      initial="failed"
      onback={visit}
      onclose={visit}
      onlanguage={visit}
    />
  </AppShell>
</Story>
<Story asChild name="snote rest, stopped">
  <AppShell>
    <TextsWeSend choices={{ on: noTexts, stopped: "news" }} onback={visit} onclose={visit} onlanguage={visit} />
  </AppShell>
</Story>
<Story asChild name="snote rest, account stopped">
  <AppShell>
    <TextsWeSend choices={{ on: noTexts, stopped: "account" }} onback={visit} onclose={visit} onlanguage={visit} />
  </AppShell>
</Story>
<Story asChild name="smail rest">
  <AppShell><PlayerEmails choices={emails} onback={visit} onclose={visit} onlanguage={visit} /></AppShell>
</Story>
<Story asChild name="smail saving">
  <AppShell>
    <PlayerEmails choices={emails} initial="saving" onback={visit} onclose={visit} onlanguage={visit} />
  </AppShell>
</Story>
<Story asChild name="smail failed">
  <AppShell>
    <PlayerEmails
      choices={{ ...emails, on: { playtest: true, wishlist: false, follow: true } }}
      initial="failed"
      onback={visit}
      onclose={visit}
      onlanguage={visit}
    />
  </AppShell>
</Story>
<Story asChild name="smem free"><AppShell><Membership membership={free} {...leave} /></AppShell></Story>
<Story asChild name="smem paid"><AppShell><Membership membership={paid} {...leave} /></AppShell></Story>
<Story asChild name="smem paid no payment"><AppShell><Membership membership={failing} {...leave} /></AppShell></Story>
<Story asChild name="smem canceling"><AppShell><Membership membership={canceling} {...leave} /></AppShell></Story>
<Story asChild name="smem keep busy">
  <AppShell><Membership membership={canceling} sample={{ phase: "busy" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem keep failed">
  <AppShell><Membership membership={canceling} sample={{ phase: "failed" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem none">
  <AppShell><Membership membership={{ state: "none", before: false }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem ended">
  <AppShell><Membership membership={{ state: "none", before: true }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem cancelq free">
  <AppShell><Membership membership={free} sample={{ asking: "cancel" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem cancelq paid">
  <AppShell><Membership membership={paid} sample={{ asking: "cancel" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem cancelq busy">
  <AppShell><Membership membership={paid} sample={{ asking: "cancel", phase: "busy" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem cancelq failed">
  <AppShell><Membership membership={paid} sample={{ asking: "cancel", phase: "failed" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refund"><AppShell><Membership membership={refundable} {...leave} /></AppShell></Story>
<Story asChild name="smem refundq">
  <AppShell><Membership membership={refundable} sample={{ asking: "refund" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refundq busy">
  <AppShell><Membership membership={refundable} sample={{ asking: "refund", phase: "busy" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refundq failed">
  <AppShell><Membership membership={refundable} sample={{ asking: "refund", phase: "failed" }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refund started">
  <AppShell><Membership membership={{ ...refundable, started: true }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem canceling, refund started">
  <AppShell><Membership membership={{ state: "canceling", until, started: true }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refund, paid twice">
  <AppShell><Membership membership={{ ...refundable, stays: true }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refunded, still a member">
  <AppShell><Membership membership={{ state: "refunded", cents: 999, stays: true }} {...leave} /></AppShell>
</Story>
<Story asChild name="smem refunded">
  <AppShell><Membership membership={{ state: "refunded", cents: 999 }} {...leave} /></AppShell>
</Story>
