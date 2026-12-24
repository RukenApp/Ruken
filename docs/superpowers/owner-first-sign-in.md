# Owner's first sign-in to staff

How the Owner gets in to `/staff` the first time. There is one Owner, and a job makes that account, run by hand, once. Everyone after that is added in the **Staff** room.

**Before you start.** Running the job in step 2 is a write to real data, so it needs the Owner's own yes, that time. It works only while nobody is on staff. If it was run before, start at step 3.

**What you need.**

- A phone that gets texts, and a code app on it, such as Google Authenticator.
- The jobs secret, which is the `JOBS_SECRET` of the `ruken` Worker. If nobody kept it, [Owner lost their phone](owner-lost-phone.md) says how to set a new one.

**1. Join Ruken.** Open `/sign-up` and join with your own phone number, like any member. Use a password you use nowhere else: between step 2 and step 3 it is all that guards the staff pages. If you have an account already, use that one.

**2. Make that account the Owner.** Set `ACTIVE_ORIGIN` to the site's address, with `https://`. Paste the secret when the first line waits for it, and type the phone number when the second one does, with `+` and the country code. Neither is shown, kept in the shell's history or put on a command line.

```sh
read -rs JOBS_SECRET
read -rs OWNER_PHONE
printf 'header = "authorization: Bearer %s"\ndata = "{\\"phone\\":\\"%s\\"}"\n' "$JOBS_SECRET" "$OWNER_PHONE" | curl -sS -w '\n%{http_code}\n' -H "content-type: application/json" -K - "${ACTIVE_ORIGIN:?}/jobs/first-owner"
unset JOBS_SECRET OWNER_PHONE
```

| Answer | What it means |
|---|---|
| `{"granted":true}` and 200 | Done. That account is the Owner. Go on to step 3 right away. |
| `There is already a staff account.` and 409 | Somebody is on staff, so nothing changed. It is also what a second run says after one that worked. If you didn't run it before, stop and find out who it is. |
| `No account has that number. Sign up on the site first.` and 400 | Nothing changed. Check the number, or do step 1 first. |
| `Send the phone number of the account.` and 400 | Nothing changed. No number was sent. |
| 404 | The secret is wrong, or the address is. Nothing changed. |

If no answer comes back, run it again. It can't make a second Owner.

**3. Set up your code app, right away.** Open `/staff/sign-in`. Type your password again if it asks. Scan the picture with the code app, then type the 6 numbers it shows. On the same phone, press **Type a code instead** and copy the key into the app. The Desk opens.

Next time you sign in to Ruken with your password, then type the 6 numbers. A staff sign-in lasts 12 hours at most, and ends after 30 minutes without use. Five wrong tries in 15 minutes lock it for 15 minutes. Wait, then use the newest numbers.

**4. Check Set up.** Open **Set up** from the room list. Every switch should be on. **Is everything working?** says:

| Part | What it should say |
|---|---|
| Ruken itself, Our data | Working |
| Quick AI calls | Resting. People do its work |
| AI writing | Resting |
| Picture checks | Not switched on. New pictures show at once |
| Link checks | Working, with our own rules |

`Not answering` beside Our data means the database can't be reached. Press **Check again** first. The AI and the picture checks change only when you say yes to a service for them.

**5. Check the Record.** It has a `set up a code app` line with your name. If another sign-in line is there that you can't explain, change your password with **Forgot your password?** and follow [Owner lost their phone](owner-lost-phone.md).

## A picture or a post that could harm a child

Only you can open these. Nothing is sent to you when one is locked, so the person who locked it tells you, and **Child safety** goes first on your Desk. Ruken doesn't report it for you.

Until the Privacy page says what locking the rest keeps, staff can lock only a person's own photo or banner. They take a harmful post down and send you its address, or leave it in Held if it is hidden already. They leave a name, a line, a private message, or a clip or a picture in a game as it is, and send you its address. None of these has a case. Open it in Held, from its report or at its address, and report it, with what it says and who put it there, at `https://report.cybertip.org/` or 1-800-843-5678. A post that staff took down still opens for you, and for nobody else, at the address they send you. Take the rest down only after you reported it. Do it at once: it is gone if whoever put it there deletes it.

1. Open the case in **Child safety**. Don't save the picture or the words, send them to anyone or tell the account.
2. Press **Copy all of it** to copy what we know.
3. Press **Report it to the national tip line**. The CyberTipline's own form opens in a new tab. Paste in what we know and say what you saw. The case has its phone number too.
4. Come back and type the report number they gave you. Press **Reported**, then check the number and press it again. You can't change it later.

If it isn't harm, press **Show the picture**, **Show the clip** or **Show the words**, look, then press **This isn't harm** in place of steps 2 to 4. That button isn't there until you have looked. A picture of a person goes back to Held. A clip or a picture of a game goes back in its game. A post goes back up at once, unless something else hides it. You can't use it after the case is reported.

## Your code app has no way back but one

Nobody on staff can reset your code app, a Lead included, and there are no back-up codes. Keep [Owner lost their phone](owner-lost-phone.md) and the jobs secret where you can reach them without that phone.
