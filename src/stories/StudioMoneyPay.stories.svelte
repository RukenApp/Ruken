<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { AddWay, PayPage, TaxPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/How you're paid" });
  const visit = () => undefined,
    reload = async () => undefined;
  // An address EIP-55 is published with. It is nobody's here.
  const address = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
    form = "data:text/html,Coinflow";
  const bank = { way: "bank-1", kind: "bank" as const, last4: "4410", refused: false },
    wallet = { way: "wallet-1", kind: "usdc" as const, last4: "eAed", refused: false };
  const ready = { state: "ready" as const, check: "passed" as const, tax: "done" as const };
  const how = {
    ...ready,
    bank,
    wallet: null,
    now: "bank" as const,
    next: { day: "2027-01-15", kind: "bank" as const, last4: "4410", cents: 35304 },
    set: null,
    ask: null,
  };
  const toWallet = {
    ...how,
    wallet,
    now: "usdc" as const,
    next: { day: "2027-01-15", kind: "usdc" as const, last4: "eAed", cents: 35304 },
  };
  const none = {
    ...how,
    state: "no-way" as const,
    check: "none" as const,
    tax: "none" as const,
    bank: null,
    now: null,
    next: null,
  };
  const young = { ...none, state: "under-18" as const };
  const page = { visit, reload },
    add = { ...page, network: "Base", stands: ready };
  const tax = { state: "none" as const, where: null, young: false },
    taxDone = { state: "done" as const, where: "us" as const, young: false };
  const said = (outcome: string) => ({
    outcome,
    kind: "bank" as const,
    last4: "4410",
    way: "bank-1",
    from: "2027-01-15",
    told: true,
  });
</script>

<Story asChild name="paid to a bank"><PayPage {...page} {how} /></Story>
<Story asChild name="paid to a bank, a large amount">
  <PayPage {...page} how={{ ...how, next: { ...how.next, cents: 10_000_000 } }} />
</Story>
<Story asChild name="paid to a bank, with no day that is sure">
  <PayPage {...page} how={{ ...how, next: null }} />
</Story>
<Story asChild name="paid to a bank, where Money doesn't open"><PayPage {...page} {how} home="/studio" /></Story>
<Story asChild name="paid to a wallet, with a payday that is set">
  <PayPage
    {...page}
    how={{
      ...toWallet,
      next: { ...how.next, day: "2026-12-15" },
      set: { day: "2026-12-15", kind: "bank", last4: "4410", from: "2027-01-15" },
    }}
  />
</Story>
<Story asChild name="paid, picking the other one">
  <PayPage {...page} how={toWallet} sample={{ picked: "bank" }} />
</Story>
<Story asChild name="paid, picking a wallet with none added">
  <PayPage {...page} {how} sample={{ picked: "usdc" }} />
</Story>
<Story asChild name="paid, nothing added yet"><PayPage {...page} how={none} /></Story>
<Story asChild name="paid, the bank said no">
  <PayPage {...page} how={{ ...how, state: "bank-no", bank: { ...bank, refused: true } }} />
</Story>
<Story asChild name="paid, the wallet said no">
  <PayPage {...page} how={{ ...toWallet, state: "bank-no", wallet: { ...wallet, refused: true } }} />
</Story>
<Story asChild name="paid, is this wallet yours">
  <PayPage {...page} how={{ ...toWallet, state: "confirm", ask: { way: "wallet-1", address, first: false } }} />
</Story>
<Story asChild name="paid, is their first wallet theirs">
  <PayPage
    {...page}
    how={{ ...toWallet, bank: null, state: "confirm", ask: { way: "wallet-1", address, first: true } }}
  />
</Story>
<Story asChild name="paid, picking the bank while a wallet is asked about">
  <PayPage
    {...page}
    how={{ ...toWallet, state: "confirm", ask: { way: "wallet-1", address, first: false } }}
    sample={{ picked: "bank" }}
  />
</Story>
<Story asChild name="paid, under 18"><PayPage {...page} how={young} /></Story>
<Story asChild name="paid, under 18 with a wallet"><PayPage {...page} how={{ ...young, wallet, now: "usdc" }} /></Story>
<Story asChild name="paid, never checked">
  <PayPage {...page} how={{ ...toWallet, state: "check-no", check: "none" }} />
</Story>
<Story asChild name="paid, being checked">
  <PayPage {...page} how={{ ...how, state: "checking", check: "waiting" }} />
</Story>
<Story asChild name="paid, the check failed">
  <PayPage {...page} how={{ ...how, state: "check-no", check: "failed" }} />
</Story>
<Story asChild name="paid, the check can't be asked about yet">
  <PayPage {...page} how={{ ...how, state: "check-no", check: "none" }} down sample={{ finished: true }} />
</Story>
<Story asChild name="paid, no tax form yet"><PayPage {...page} how={{ ...how, state: "tax", tax: "none" }} /></Story>
<Story asChild name="paid, the tax form needs fixing">
  <PayPage {...page} how={{ ...how, state: "tax", tax: "fix" }} />
</Story>
<Story asChild name="paid, the check's form">
  <PayPage {...page} how={{ ...how, state: "check-no", check: "none" }} sample={{ form }} />
</Story>
<Story asChild name="paid, it didn't save">
  <PayPage {...page} how={toWallet} sample={{ picked: "bank", said: { outcome: "offline" } }} />
</Story>
<Story asChild name="paid, signed out">
  <PayPage {...page} how={toWallet} sample={{ picked: "bank", said: { outcome: "gone" } }} />
</Story>
<Story asChild name="paid, saved"><PayPage {...page} {how} sample={{ said: said("saved") }} /></Story>
<Story asChild name="add a bank"><AddWay {...add} /></Story>
<Story asChild name="add a bank, under 18"><AddWay {...add} stands={young} /></Story>
<Story asChild name="add a wallet"><AddWay {...add} wallet /></Story>
<Story asChild name="add, is it you"><AddWay {...add} sample={{ sure: true }} /></Story>
<Story asChild name="add, is it you with the wrong password">
  <AddWay {...add} sample={{ sure: { outcome: "wrongpw" } }} />
</Story>
<Story asChild name="add, is it you with a texted code">
  <AddWay {...add} sample={{ sure: { outcome: "sent", end: "0142" } }} />
</Story>
<Story asChild name="add, is it you with a code by email">
  <AddWay {...add} sample={{ sure: { outcome: "emailed" } }} />
</Story>
<Story asChild name="add, is it you with no way to send a code">
  <AddWay {...add} sample={{ sure: { outcome: "unsent" } }} />
</Story>
<Story asChild name="add, is it you, signed out"><AddWay {...add} sample={{ sure: { outcome: "gone" } }} /></Story>
<Story asChild name="add, the form">
  <AddWay {...add} sample={{ step: "form", said: { outcome: "form", url: form } }} />
</Story>
<Story asChild name="add, the wallet a second time">
  <AddWay {...add} wallet sample={{ step: "twice", typed: address }} />
</Story>
<Story asChild name="add, checking"><AddWay {...add} sample={{ step: "checking" }} /></Story>
<Story asChild name="add, saving a wallet">
  <AddWay {...add} wallet sample={{ step: "checking", typed: address }} />
</Story>
<Story asChild name="add, saved"><AddWay {...add} sample={{ step: "saved", said: said("saved") }} /></Story>
<Story asChild name="add, saved again">
  <AddWay {...add} sample={{ step: "saved", said: { ...said("saved"), told: false } }} />
</Story>
<Story asChild name="add, saved a wallet">
  <AddWay {...add} wallet sample={{ step: "saved", said: { ...said("saved"), kind: "usdc", last4: "eAed" } }} />
</Story>
<Story asChild name="add, saved before the tax form">
  <AddWay {...add} stands={{ ...ready, state: "tax", tax: "none" }} sample={{ step: "saved", said: said("saved") }} />
</Story>
<Story asChild name="add, saved before the tax form is fixed">
  <AddWay {...add} stands={{ ...ready, state: "tax", tax: "fix" }} sample={{ step: "saved", said: said("saved") }} />
</Story>
<Story asChild name="add, saved before the check">
  <AddWay
    {...add}
    wallet
    stands={{ ...ready, state: "check-no", check: "none" }}
    sample={{ step: "saved", said: { ...said("saved"), kind: "usdc", last4: "eAed" } }}
  />
</Story>
<Story asChild name="add, saved a wallet, under 18">
  <AddWay
    {...add}
    wallet
    stands={young}
    sample={{ step: "saved", said: { ...said("saved"), kind: "usdc", last4: "eAed" } }}
  />
</Story>
<Story asChild name="add, Coinflow is down">
  <AddWay {...add} sample={{ step: "down", said: { outcome: "down" } }} />
</Story>
<Story asChild name="add, the bank isn't saved yet">
  <AddWay {...add} sample={{ step: "down", said: { outcome: "unsaved" } }} />
</Story>
<Story asChild name="add, it didn't save">
  <AddWay {...add} wallet sample={{ step: "failed", typed: address, said: { outcome: "offline" } }} />
</Story>
<Story asChild name="add, signed out">
  <AddWay {...add} wallet sample={{ step: "failed", typed: address, said: { outcome: "gone" } }} />
</Story>
<Story asChild name="add, the form isn't finished">
  <AddWay {...add} sample={{ step: "failed", said: { outcome: "unfinished" } }} />
</Story>
<Story asChild name="add, a bank that said no">
  <AddWay {...add} sample={{ step: "failed", said: said("refused") }} />
</Story>
<Story asChild name="add, a bank from before">
  <AddWay {...add} sample={{ step: "failed", said: said("older") }} />
</Story>
<Story asChild name="tax form"><TaxPage {reload} form={tax} /></Story>
<Story asChild name="tax form, somewhere else"><TaxPage {reload} form={{ ...tax, where: "other" }} /></Story>
<Story asChild name="tax form, to fix"><TaxPage {reload} form={{ ...tax, state: "fix", where: "us" }} /></Story>
<Story asChild name="tax form, open"><TaxPage {reload} form={tax} sample={{ url: form }} /></Story>
<Story asChild name="tax form, not done yet">
  <TaxPage {reload} form={tax} sample={{ said: { outcome: "unfinished" } }} />
</Story>
<Story asChild name="tax form, it didn't load">
  <TaxPage {reload} form={tax} sample={{ said: { outcome: "down" } }} />
</Story>
<Story asChild name="tax form, done"><TaxPage {reload} form={taxDone} /></Story>
<Story asChild name="tax form, under 18"><TaxPage {reload} form={{ ...tax, young: true }} /></Story>
<Story asChild name="tax form, signed out">
  <TaxPage {visit} {reload} form={tax} sample={{ said: { outcome: "gone" } }} />
</Story>
<Story asChild name="tax form, done and maybe not sent again">
  <TaxPage {reload} form={taxDone} sample={{ kept: true }} />
</Story>
<Story asChild name="tax form, changing it"><TaxPage {reload} form={taxDone} sample={{ change: true }} /></Story>
