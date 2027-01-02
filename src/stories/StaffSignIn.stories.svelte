<script module lang="ts">
  import photo from "./clips/ladder/maker-photo.jpg";
  import { defineMeta } from "@storybook/sveltekit";
  import { SignIn, type Door } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const key = "OJ2WWZLOFVYHEZLWNFSXOLLTMVRXEZLU";
  const setUp: Door = {
    state: "set-up",
    name: "Ivy",
    key,
    link: `otpauth://totp/Ruken%20staff:ivy?secret=${key}&issuer=Ruken%20staff`,
  };
  const code = { state: "code", name: "Ava", photo, ask: "lead", asked: false } as const;
</script>

<Story asChild name="SignIn password"><SignIn door={{ state: "password", name: null }} /></Story>
<Story asChild name="SignIn password wrong">
  <SignIn door={{ state: "password", name: null }} sample={{ problem: "wrongpw" }} />
</Story>
<Story asChild name="SignIn password bad phone">
  <SignIn door={{ state: "password", name: null }} sample={{ problem: "badphone" }} />
</Story>
<Story asChild name="SignIn password too many">
  <SignIn door={{ state: "password", name: null }} sample={{ problem: "many" }} />
</Story>
<Story asChild name="SignIn password again"><SignIn door={{ state: "password", name: "Ivy" }} /></Story>
<Story asChild name="SignIn set up"><SignIn door={setUp} sample={{ code: "38" }} /></Story>
<Story asChild name="SignIn set up typed"><SignIn door={setUp} sample={{ typing: true }} /></Story>
<Story asChild name="SignIn set up wrong"><SignIn door={setUp} sample={{ problem: "wrong" }} /></Story>
<Story asChild name="SignIn set up typed wrong">
  <SignIn door={setUp} sample={{ typing: true, problem: "wrong" }} />
</Story>
<Story asChild name="SignIn set up changed"><SignIn door={setUp} problem="changed" /></Story>
<Story asChild name="SignIn set up busy"><SignIn door={setUp} sample={{ code: "381604", busy: true }} /></Story>
<Story asChild name="SignIn code"><SignIn door={code} sample={{ code: "419027" }} /></Story>
<Story asChild name="SignIn code long name">
  <SignIn door={{ ...code, photo: null, name: "Maximiliana Featherstonehaugh-Wolverhampt" }} />
</Story>
<Story asChild name="SignIn wrong"><SignIn door={code} sample={{ problem: "wrong" }} /></Story>
<Story asChild name="SignIn busy"><SignIn door={code} sample={{ code: "419027", busy: true }} /></Story>
<Story asChild name="SignIn failed"><SignIn door={code} sample={{ code: "419027", problem: "failed" }} /></Story>
<Story asChild name="SignIn offline"><SignIn door={code} sample={{ code: "419027", problem: "noconn" }} /></Story>
<Story asChild name="SignIn locked"><SignIn door={{ ...code, state: "locked" }} /></Story>
<Story asChild name="SignIn locked asked"><SignIn door={{ ...code, state: "locked", asked: true }} /></Story>
<Story asChild name="SignIn locked owner"><SignIn door={{ ...code, state: "locked", ask: "self" }} /></Story>
<Story asChild name="SignIn lost"><SignIn door={code} sample={{ asking: true }} /></Story>
<Story asChild name="SignIn lost owner"><SignIn door={{ ...code, ask: "self" }} sample={{ asking: true }} /></Story>
<Story asChild name="SignIn lost sent"><SignIn door={{ ...code, state: "lost-sent", asked: true }} /></Story>
<Story asChild name="SignIn out"><SignIn door={{ state: "out" }} /></Story>
<Story asChild name="SignIn paused"><SignIn door={{ state: "paused" }} /></Story>
