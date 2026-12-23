<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { gettingIn } from "../features/accounts/accounts.browser.ts";
  import Stage from "./Stage.svelte";
  const { Story } = defineMeta({ title: "Accounts/GettingInSheets" });
  const GettingInSheets = (await gettingIn()).default;
  const phone = { phone: "3125550142" };
  const filled = { ...phone, password: "eight123" };
  const identity = { name: "Dana", handle: "dana", suggestions: ["dana1", "dana2", "dana3"] };
  const challenge = { ...filled, code: "481927" };
</script>

<Story asChild name="signin blank"><Stage clip><GettingInSheets start="signin" sample={{state: "blank"}} /></Stage></Story>
<Story asChild name="signin typing"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "typing"}} /></Stage></Story>
<Story asChild name="signin sending"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "sending"}} /></Stage></Story>
<Story asChild name="signin badphone"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "badphone"}} /></Stage></Story>
<Story asChild name="signin nophone"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "nophone"}} /></Stage></Story>
<Story asChild name="signin wrongpw"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "wrongpw"}} /></Stage></Story>
<Story asChild name="signin locked"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "locked"}} /></Stage></Story>
<Story asChild name="signin noconn"><Stage clip><GettingInSheets start="signin" sample={{...filled, state: "noconn"}} /></Stage></Story>
<Story asChild name="signup blank"><Stage clip><GettingInSheets start="signup" sample={{state: "blank"}} /></Stage></Story>
<Story asChild name="signup typing"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "typing"}} /></Stage></Story>
<Story asChild name="signup ccpick"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "ccpick"}} /></Stage></Story>
<Story asChild name="signup yrpick"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "yrpick"}} /></Stage></Story>
<Story asChild name="signup sending"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "sending"}} /></Stage></Story>
<Story asChild name="signup nobday"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "nobday"}} /></Stage></Story>
<Story asChild name="signup noprovince"><Stage clip><GettingInSheets start="signup" country="CA" sample={{...filled, state: "noprovince"}} /></Stage></Story>
<Story asChild name="signup badphone"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "badphone"}} /></Stage></Story>
<Story asChild name="signup short"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "short"}} /></Stage></Story>
<Story asChild name="signup taken"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "taken"}} /></Stage></Story>
<Story asChild name="signup noconn"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "noconn"}} /></Stage></Story>
<Story asChild name="signup closed"><Stage clip><GettingInSheets start="signup" sample={{...filled, state: "joining-closed", says: "Joining is closed for a bit. Try again later."}} /></Stage></Story>
<Story asChild name="signup canada"><Stage clip><GettingInSheets start="signup" country="CA" sample={{...filled, state: "blank"}} /></Stage></Story>
<Story asChild name="signup quebec"><Stage clip><GettingInSheets start="signup" country="CA" region="QC" sample={{...filled, state: "blank"}} /></Stage></Story>
<Story asChild name="code waiting"><Stage clip><GettingInSheets start="code" sample={{...phone, state: "waiting"}} /></Stage></Story>
<Story asChild name="code checking"><Stage clip><GettingInSheets start="code" sample={{...challenge, state: "checking"}} /></Stage></Story>
<Story asChild name="code wrong"><Stage clip><GettingInSheets start="code" sample={{...challenge, state: "wrong"}} /></Stage></Story>
<Story asChild name="code old"><Stage clip><GettingInSheets start="code" sample={{...challenge, state: "old"}} /></Stage></Story>
<Story asChild name="code many"><Stage clip><GettingInSheets start="code" sample={{...challenge, state: "many"}} /></Stage></Story>
<Story asChild name="code resent"><Stage clip><GettingInSheets start="code" sample={{...phone, state: "resent"}} /></Stage></Story>
<Story asChild name="code noconn"><Stage clip><GettingInSheets start="code" sample={{...challenge, state: "noconn"}} /></Stage></Story>
<Story asChild name="name blank"><Stage clip><GettingInSheets start="name" sample={{state: "blank"}} /></Stage></Story>
<Story asChild name="name picked"><Stage clip><GettingInSheets start="name" sample={{...identity, state: "picked"}} /></Stage></Story>
<Story asChild name="name saving"><Stage clip><GettingInSheets start="name" sample={{...identity, state: "saving"}} /></Stage></Story>
<Story asChild name="name taken"><Stage clip><GettingInSheets start="name" sample={{...identity, state: "taken"}} /></Stage></Story>
<Story asChild name="name badaddr"><Stage clip><GettingInSheets start="name" sample={{...identity, state: "badaddr"}} /></Stage></Story>
<Story asChild name="name failed"><Stage clip><GettingInSheets start="name" sample={{...identity, state: "failed"}} /></Stage></Story>
<Story asChild name="about adult"><Stage clip><GettingInSheets start="about" adult sample={{...phone, state: "adult"}} /></Stage></Story>
<Story asChild name="about minor"><Stage clip><GettingInSheets start="about" region="TX" sample={{...phone, state: "minor"}} /></Stage></Story>
<Story asChild name="about ca"><Stage clip><GettingInSheets start="about" country="CA" region="ON" sample={{...phone, state: "ca"}} /></Stage></Story>
<Story asChild name="about sg"><Stage clip><GettingInSheets start="about" country="SG" sample={{...phone, state: "sg"}} /></Stage></Story>
<Story asChild name="about pickc"><Stage clip><GettingInSheets start="about" region="TX" sample={{...phone, state: "pickc"}} /></Stage></Story>
<Story asChild name="about pick"><Stage clip><GettingInSheets start="about" region="TX" sample={{...phone, state: "pick"}} /></Stage></Story>
<Story asChild name="about saving"><Stage clip><GettingInSheets start="about" region="TX" sample={{...phone, state: "saving"}} /></Stage></Story>
<Story asChild name="about too-young"><Stage clip><GettingInSheets start="about" country="CA" region="QC" sample={{...phone, state: "too-young"}} /></Stage></Story>
<Story asChild name="about failed"><Stage clip><GettingInSheets start="about" region="TX" sample={{...phone, state: "failed"}} /></Stage></Story>
<Story asChild name="parent blank"><Stage clip><GettingInSheets start="parent" sample={{state: "blank"}} /></Stage></Story>
<Story asChild name="parent sending"><Stage clip><GettingInSheets start="parent" sample={{...phone, state: "sending"}} /></Stage></Story>
<Story asChild name="parent badphone"><Stage clip><GettingInSheets start="parent" sample={{...phone, state: "badphone"}} /></Stage></Story>
<Story asChild name="parent own"><Stage clip><GettingInSheets start="parent" sample={{...phone, state: "own"}} /></Stage></Story>
<Story asChild name="parent failed"><Stage clip><GettingInSheets start="parent" sample={{...phone, state: "failed"}} /></Stage></Story>
<Story asChild name="parentsent sent"><Stage clip><GettingInSheets start="parentsent" sample={{...phone, state: "sent"}} /></Stage></Story>
<Story asChild name="parentsent resent"><Stage clip><GettingInSheets start="parentsent" sample={{...phone, state: "resent"}} /></Stage></Story>
<Story asChild name="forgot blank"><Stage clip><GettingInSheets start="forgot" sample={{state: "blank"}} /></Stage></Story>
<Story asChild name="forgot sending"><Stage clip><GettingInSheets start="forgot" sample={{...phone, state: "sending"}} /></Stage></Story>
<Story asChild name="forgot nophone"><Stage clip><GettingInSheets start="forgot" sample={{...phone, state: "nophone"}} /></Stage></Story>
<Story asChild name="forgot many"><Stage clip><GettingInSheets start="forgot" sample={{...phone, state: "many"}} /></Stage></Story>
<Story asChild name="forgot noconn"><Stage clip><GettingInSheets start="forgot" sample={{...phone, state: "noconn"}} /></Stage></Story>
<Story asChild name="newpw blank"><Stage clip><GettingInSheets start="newpw" sample={{state: "blank"}} /></Stage></Story>
<Story asChild name="newpw typing"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "typing"}} /></Stage></Story>
<Story asChild name="newpw checking"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "checking"}} /></Stage></Story>
<Story asChild name="newpw wrong"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "wrong"}} /></Stage></Story>
<Story asChild name="newpw old"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "old"}} /></Stage></Story>
<Story asChild name="newpw many"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "many"}} /></Stage></Story>
<Story asChild name="newpw resent"><Stage clip><GettingInSheets start="newpw" sample={{...phone, state: "resent"}} /></Stage></Story>
<Story asChild name="newpw short"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "short"}} /></Stage></Story>
<Story asChild name="newpw noconn"><Stage clip><GettingInSheets start="newpw" sample={{...challenge, state: "noconn"}} /></Stage></Story>
<Story asChild name="young too-young"><Stage clip><GettingInSheets start="young" sample={{...phone, state: "too-young"}} /></Stage></Story>
<Story asChild name="young quebec"><Stage clip><GettingInSheets start="young" country="CA" region="QC" sample={{...phone, state: "too-young"}} /></Stage></Story>
<Story asChild name="nocountry country-closed"><Stage clip><GettingInSheets start="nocountry" sample={{...phone, state: "country-closed"}} /></Stage></Story>
<Story asChild name="nocountry told"><Stage clip><GettingInSheets start="nocountry" sample={{...phone, state: "told"}} /></Stage></Story>
