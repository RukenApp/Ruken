# Ruken is 18+ for now

The owner chose it on 2026-12-31, in every country, before three California laws about under-16s began the next day. It is the `ADULTS_ONLY` variable of `env.production` in `wrangler.jsonc`, beside `INVITE_ONLY`. Tests and previews run without it, so what Ruken does for people under 18 stays tested.

## While it is on

- Sign-up asks for 18 everywhere, and doesn't ask for a province first. It keeps nothing of anyone younger.
- Someone under 18 who has an account counts as signed out. Every page but Help, the legal pages and signing out leads to `/locked`. There they can download their details, delete the account or sign out. Someone whose age isn't known is treated the same, and nothing there lets them say it. Someone paused, or already leaving, sees that page first, which has no download.
- Nothing on the account is deleted. It opens by itself on their 18th birthday. Their computers' keys stop working and are kept, but a key that isn't used for 90 days ends for good, as anyone's does.
- What they made stays where it was, and their page stays for friends only. Someone under 18 on the wait list isn't shown there.

## Let people under 18 back in

It needs the owner's own yes, and a look at the law first.

1. Take `ADULTS_ONLY` out of `wrangler.jsonc`, and out of `tests/cloudflare/wrangler.test.ts`. The youngest ages in `src/lib/account-rules.ts` and `countries.ts` hold again, and everyone locked is in with their next page.
2. Put back what the public pages said about age: `legal`, `company`, `site` and `help` in `src/lib/words`, all languages, from the change that brought this file. The owner reads the Terms and Privacy lines again.
3. Put back the ages in [what the owner sends to OpenAI and the picture checks](owner-ai-moderation.md), and tell whoever was already sent "18 and up".
