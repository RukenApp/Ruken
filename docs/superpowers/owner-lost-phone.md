# Owner lost their phone

How the Owner gets back in to `/staff` when the phone with their code app is gone. Nobody on staff can reset the Owner's code app, so a job does it, run by hand. It resets the Owner's and nobody else's. Anyone else on staff presses **Lost your phone?** on the sign-in page instead. For the Owner's very first time, see [Owner's first sign-in to staff](owner-first-sign-in.md).

**Before you start.** Only the Owner asks for this. If the ask came by message or email, call the Owner back on a number you already had. Running the job is a write to real data, so it needs the Owner's own yes, that time.

**What you need.** The jobs secret, which is the `JOBS_SECRET` of the `ruken` Worker. Cloudflare never shows a secret again after it is saved. If nobody kept it, the Owner sets a new long random one, and the hourly and daily jobs use the new one too:

```sh
npx wrangler secret put JOBS_SECRET --name ruken
```

**If the phone was stolen, change the password first.** Use **Forgot your password?** on the sign-in page: that signs the account out everywhere. Changing it in Settings keeps the browser it was changed in signed in. After step 1 the password alone is enough to set up a code app, so a thief must not still have it.

**1. Reset the code app.** Set `ACTIVE_ORIGIN` to the site's address, with `https://`. Paste the secret when the first line waits for it. It is not shown, kept in the shell's history or put on a command line.

```sh
read -rs JOBS_SECRET
printf 'authorization: Bearer %s' "$JOBS_SECRET" | curl -sS -w '\n%{http_code}\n' -X POST -H @- -H "content-type: application/json" "${ACTIVE_ORIGIN:?}/jobs/staff-code-reset"
unset JOBS_SECRET
```

| Answer | What it means |
|---|---|
| `{"reset":true}` and 200 | Done. The old code app opens nothing, and every staff session the Owner had is over. |
| `{"reset":false}` and 409 | There was no code app to reset. Go on to step 2. |
| 404 | The secret is wrong, or the address is. |

**2. Set it up again, right away.** Until this is done, the Owner's password alone is enough to set up a code app. Sign in to Ruken, open `/staff/sign-in`, type the password again if it asks, scan the picture with the new phone and type the 6 numbers.

**3. Check.** The whole record has a `sign_in.reset` line from the system and then a `sign_in.set_up` line from the Owner. If a line is there that nobody can explain, reset the password with **Forgot your password?** and start again from step 1.
