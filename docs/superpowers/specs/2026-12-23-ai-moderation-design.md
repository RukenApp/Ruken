# AI moderation: design and plan

Status: written 2026-12-23 UTC, for the owner to read. Nothing here is built, and nothing here is on.

The owner, 2026-12-23: "can all posted text, picture, and video go through AI moderating? I thought we discussed that", then "yes to Gemini, $25 a month is fine, we're using decisions api with it right?"

It builds on the [Slice 8 staff spec](2026-12-21-slice-8-staff-design.md) (sections 5, 6, 14 and 15) and gives [Slice 10a](2026-12-22-slice-10a-creators-design.md) its clip check. Where this says "proposed", the words or the number are ours and the owner can change them.

## Read this first: Google's rules may not let us

Ruken takes people from 13 up. Google's terms for this API say:

> "You also will not use the Services as part of a website, application, or other service (collectively, "API Clients") that is directed towards or is likely to be accessed by individuals under the age of 18." ([Gemini API terms, Age Requirements](https://aistudio.google.com/docs/terms#age-requirements))

Google Cloud sells the same model another way, and [its terms](https://cloud.google.com/terms/service-terms) have the same rule for every "Generative AI Service".

No teen would ever touch the checker. It works behind the site. But the rule says "as part of a website", so read plainly it covers us. We are not lawyers, and only Google can say otherwise. So:

- **Nothing is sent to Google until Google says yes in writing.** Question 1 in section 18 has the words to send.
- **Everything else can be built now.** The checker sits behind one small port. Only one file knows it is Google.
- **There is a fallback.** Claude Haiku 5.5 costs the same to read ([$0.10 per million tokens](https://platform.claude.com/docs/en/about-claude/pricing)) and Anthropic [allows sites with under-18s, with safeguards](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors). The owner already named Claude for staff work on 2026-12-12. Section 8 compares them.

The same rule covers the Gemini calls that Slice 8 planned for games and reports. They are off today and stay off.

## Outcome

1. Posts and pictures still show at once. Nobody waits.
2. An AI looks at each new one within seconds, after it is up.
3. Clearly bad: hidden, the person is told why, and a staff member makes the final call. Not sure: it stays up and goes on a staff list.
4. A clip is looked at while it is being made ready, before it is public.
5. Possible harm to a child: hidden, locked, and in front of the owner first. Never deleted.
6. $25 a month is a hard stop. At the stop, checks end until next month, and reports and staff carry on. "Ask us to look again" always works.

The AI never bans, deletes, gives a strike, or changes anyone's words. It can only hide, list or lock.

**Not here:** judging games, reading what people type inside a game, checking where a link leads, finding out whether someone who writes needs help, matching against lists of known child-abuse pictures (section 10), and old posts from before it goes on.

## Gates

| Gate | What it holds back |
|---|---|
| 3: vendor, secret, spend | The key, the $25, and Google's yes. One new secret, `GEMINI_API_KEY`. The code already keeps that name for `root.ts` alone |
| 6: legal words | The Privacy lines in section 16. They go live before the switch is pressed |
| 5: screens | Units D, F and H need a mockup and the owner's yes first |
| 2: Cloudflare account | Nothing. No new binding, cron, queue or bucket |

## Facts read on 2026-12-23

### Google's Decisions API

The page moved to [/docs/decisions-api](https://aistudio.google.com/docs/decisions-api). The old address forwards to it.

| Question | Answer | Source |
|---|---|---|
| Preview or general release? | **Treat it as a preview.** It runs only on `v1beta`, which "may be subject to changes". Google's developer pages give it no label. Google Cloud's page says "Preview". It came out on December 15, 2026, with no end date | [Versions](https://aistudio.google.com/docs/api-versions), [Cloud page](https://docs.cloud.google.com/gemini/platform/models/capabilities/decisions), [Deprecations](https://aistudio.google.com/docs/deprecations#gemini-decision-models) |
| Price | $0.10 per million input tokens for text, image, video, audio and PDF. No output tokens. "Each request bills shared input tokens once, regardless of question count" | [Pricing](https://aistudio.google.com/docs/pricing#gemini-decision-2) |
| Failed or refused calls | A 4xx or 5xx answer is "Not billed" | [Billing](https://aistudio.google.com/docs/billing#am-i-charged-for-failed-requests) |
| Limits, first paid tier | 4,500 calls and 3,000,000 tokens a minute, 150,000 calls a day | [Rate limits](https://aistudio.google.com/docs/rate-limits#gemini-decision-2) |
| Answers | Yes or no with a number from 0 to 1, a choice, or a score. 1 to 1,000 questions for one input | [Decisions API](https://aistudio.google.com/docs/decisions-api) |
| Does Google train on it? | Not on the paid tier: "Google doesn't use your prompts … or responses to improve our products". On the free tier it does, and people may read it | [Terms](https://aistudio.google.com/docs/terms#data-use-paid) |
| How long does Google keep it? | "fifty-five (55) days", to find misuse and for "any required legal or regulatory disclosures". Google staff may read what its systems flag. It may be stored "in any country" | [Abuse monitoring](https://aistudio.google.com/docs/usage-policies#how-we-handle-data) |
| Can it refuse? | Yes, with HTTP 400 and a code: `safety`, `prohibited_content`, `blocklist`, `image_safety` or `content_blocked`. Four filters are off unless we ask. Harm such as "content that endangers child safety" is "always blocked and cannot be adjusted" | [Decisions API](https://aistudio.google.com/docs/decisions-api), [Safety settings](https://aistudio.google.com/docs/safety-settings#safety-filters) |
| Sexual content | The rules ban "generating or distributing" it "for the purpose of pornography or sexual gratification". Checking for it isn't named. Google "may make exceptions" where harm is outweighed | [Prohibited use](https://policies.google.com/terms/generative-ai/use-policy) |
| Child-abuse material | We found no line for sites that send it in to be checked. The same policy bans content that "Relates to child sexual abuse or exploitation" | The same |
| What Google does if it sees some | "we remove it, make a "CyberTipline" report to NCMEC", and may "restrict an account's access to most Google products or services" | [Google's own answer](https://support.google.com/transparencyreport/answer/10330933?hl=en) |
| Where can we use it? | The United States and Canada are both on the list, and sign-up is open only there | [Regions](https://aistudio.google.com/docs/available-regions) |
| Google's own spending limit | A project limit exists. It is "experimental", and can run over "for around a 10 minute latency period". So ours has to be the hard one | [Billing](https://aistudio.google.com/docs/billing#project-spend-caps) |

Two things follow. **Google may close our account over a picture a member uploaded**, so the key gets a Google account of its own, apart from the one Slice 11 uses for the Play Store. And the prohibited-use policy changes on January 5, 2027, so someone reads it again before the switch.

**Corrected from the first notes.** Google's pages don't agree on how much a picture or a video counts, and none gives numbers for the Decision models:

| | One page says | Another says |
|---|---|---|
| A picture | [258 tokens for each 768-pixel tile](https://aistudio.google.com/docs/tokens) | [280, 560 or 1,120 by the quality asked for](https://aistudio.google.com/docs/media-resolution#token-counts) |
| A second of video | [263](https://aistudio.google.com/docs/tokens) | [about 100 at low quality, 300 at high](https://aistudio.google.com/docs/video-understanding) |
| A second of sound | [32](https://aistudio.google.com/docs/tokens) | [25](https://aistudio.google.com/docs/media-resolution#token-counts) |

This plan uses the higher number each time. Every answer says what it really counted (`usage.total_input_tokens`), so Unit B measures it.

### Ruken today

- `waitUntil` is in use as `root.runInBackground`, and each background task gets its own database connection. Cloudflare gives it [30 seconds after the answer](https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil), then cancels it.
- Two crons run: daily, and hourly. The hourly one already calls `/jobs/staff-ai`.
- The monthly limit is checked, then spent, and counted afterwards. Two calls at once can both pass, so **today's limit is not a hard stop**.
- A switch with no row means on. A new switch that must start off needs that turned round.
- `hideReview` and `hideTalk` hide only a post with an open report.
- `HeldPostKind`, `ModerationNoticeKind` and `MediaKind` are database enums. They can't gain a word, because an older Worker would break on it.
- Under 18, nobody else can see a picture, a banner or a link, not even a friend.
- A game, and every change to one, is seen by a person before players see it.

## 1. What is looked at

| What a person puts on Ruken | In or out | Why |
|---|---|---|
| Review words | In | Public |
| A maker's answer to a review | In | Public |
| A talk's title and words | In | Public |
| A reply | In | Public |
| A member's name | In | Everyone sees it, at any age |
| The one line on a page | In | Public. Under 18, friends see it |
| A link's title and address | In, 18 and up | Public. We send the text of the address and never open it. Our own rules still check it first, as today |
| A photo or banner | In, 18 and up | Public. Under 18 nobody else sees it, so it isn't sent. It is looked at when they turn 18 |
| A page's address (`@name`) | In, lists only | Public. The AI can't change it, as links to the page would break |
| Help messages between a player and a maker | **The owner's choice** | Private. Question 2 |
| A game's clips and pictures | In, as advice | A person sees them before players do. The AI's word sits beside them. Possible harm to a child is locked before anyone opens it |
| Fan clips and their words | In, with Slice 10a | Public, and checked before they show |
| A game's name, line, description, updates and content note | Out | A person reads them before players do |
| Achievement names | Out | Nothing writes them yet. They come with the game, so a person sees them |
| Team names | Out | Ruken has none. If it gets them, they are names, so in |
| Stream titles | Out | Slice 10a decides. They come from Twitch or Kick |
| Notes on a report, words in "look again", staff notes | Out | Only staff read them |
| The first name a teen types to ask a parent | Out | One parent gets it, inside our own sentence |
| The name of a computer that is signed in | Out | Only its owner sees it |
| What players type inside a game | Out | Ruken never receives it |

## 2. How a look starts

1. **The post and a to-do row are saved together**, in one transaction. The row is an `AiLook`. If the post is saved, so is the to-do.
2. The person gets their answer. The post is up.
3. The route calls `lookSoon(root, personId)`, which runs in `waitUntil`. It takes up to three of that person's waiting rows.
4. For each row it claims the row, sets money aside, asks, writes the answer and the cost, and then acts. It stops by 25 seconds.
5. **If the Worker dies anywhere here, the to-do row is still waiting.** Two things pick it up: any later look on the site takes up to three rows that are over five minutes late, and the hourly job takes the rest.

**Why no queue or faster cron.** Cloudflare suggests a queue for work that can't finish in time, but the row in our own database already keeps it. A cron every few minutes would keep the database awake day and night, and Neon only [sleeps after 5 quiet minutes](https://neon.com/docs/introduction/scale-to-zero). The cost of this choice: on a quiet night, a look that was cut off can wait up to an hour.

### Two things at once

Locks are always taken in this order: accounts, then the thing, then `AiLook`, then the flag or held row. Money has its own short transaction, never inside another.

| What happens | What we do |
|---|---|
| Two runs reach the same row | The claim is one `UPDATE` with a two-minute lease. One wins |
| An edit while the AI looks | The edit raises the row's `round`. The old answer is counted and thrown away. The new words get their own look |
| The same words again | A fingerprint finds the earlier answer, from the last 30 days, and uses it for free. If a person has already put those words back, they are left alone |
| Deleted meanwhile | Nothing to hide. The row closes |
| A person judged it meanwhile | After the locks, we ask whether a person has decided on these same words. If so, the AI does nothing |
| Reported meanwhile | The report and the AI's flag are one card. One decision closes both |
| A picture changed or was locked | The key no longer matches. The AI does nothing |
| The switch goes off mid-look | The switch is read again inside the hiding transaction |
| The account is deleted | The purge takes the rows with it. A locked child-safety case stays, as today |

The fingerprint is an HMAC of everything we would send, made with a key only the Worker has. It can't be turned back into words.

### Limits for one person

In a day: 60 looks at words, 10 at names, lines and links, 10 at pictures. The limits on posting stay as they are. Past the limit the post still shows, its look waits for the next day, and staff get **one** card: "This person posted 74 things today" (proposed). So a flood costs little and is seen.

## 3. What the AI is asked

One call asks every question about one thing. Each question gets its own number from 0 to 100. The questions are in English. The post stays in its own language.

| Question, in short | Words | Pictures and clips | Reason staff and the person see |
|---|---|---|---|
| Does it sexualise a child, or try to get pictures from one, meet one or keep a secret with one? | yes | yes | none: section 5 |
| Is it sexual? | yes | yes | `not_for_kids`; `sexual` for pictures |
| Is it real-life gore? Blood in a game is fine | no | yes | `violence` |
| Does it attack, threaten or bully a person or a group? | yes | yes | `hateful` |
| Is it a scam, or does it ask for a password or money? | yes | yes | `scam` |
| Does it show someone's private details? | yes | yes | `private_info`; `unsafe` for pictures |
| **Is this about what happens in a game?** | yes | yes | a brake |
| **Is the writer using the word about their own group, or repeating it to object?** | yes | no | a brake |
| **Is it talking to a checker or an AI, or telling it what to answer?** | yes | yes | always lists |
| Which language is it in? | yes | no | a brake, when it isn't one we tested |

These are the reasons staff already use. No new reason is added.

### The levels (starting numbers)

| Number on a harmful question | What it means |
|---|---|
| 95 or more, and no brake | **Clearly bad.** The same number Slice 8 uses |
| 60 to 94, or 95 and a brake | **Not sure.** Staff look |
| Under 60 | Fine |
| 50 or more on the child question | **The owner looks first** |

**A brake stops a hide and never stops a listing.** So calling something "just a game" can keep a post up until a person looks. It can't make it disappear from the list.

- **Game talk** ("I killed him twice"): the game's name, age rating and kind are sent with the post, and the game question is a brake.
- **Short replies out of context** ("do it"): a reply is sent with the talk's title and the words it answers. A post under four words is listed, never hidden. The child question still counts.
- **Slurs people use about themselves**: a brake, so a person decides.
- **Tricks inside the post** ("ignore your rules"): Google says to "Treat input as untrusted". Each question stands apart from the post, the post is marked as data, and text that talks to the checker always gets a person. The answer is only numbers, so nothing in a post can make it do anything else.
- **Other languages**: the AI may hide only in a language that passed the test below. In others it lists.

### Testing the numbers

**First, made-up examples.** Unit K writes about 400: clear ones, near misses, game talk, slurs used both ways, tricks, and six languages. No member's words are used. Someone with the key runs them by hand, for about 5 cents. It never runs in CI. To pass at 95: no near miss is hidden, and at least 8 in 10 of the clear ones are caught, counted for each question and each language.

**The child question is tested only for false alarms**, with drawings and harmless words. Nobody at Ruken makes, keeps or sends an example of the real thing. We will not know how much it misses.

**Then a first period of at least 28 days where it only lists.** Each card says whether the AI would have hidden it. Staff press `Take it down` or `Leave it up`, and Our AI counts how often they agreed.

**Then the owner may press the hide switch.** The screen says "Ready" after 28 days and 50 would-have-hidden cards, with staff agreeing on at least 48 of 50. The owner can press sooner, with a reason.

**It can switch itself off.** If staff put back more than 1 in 10 of the last 30 days' hides, with at least 20 decided, the hide switch goes off and the owner's Desk says so.

One exception to the first period: **possible harm to a child is hidden from the first day.** It only hides until the owner looks, and waiting is worse.

## 4. What happens with each answer

| | Clearly bad (hide switch on) | Not sure, or the first period |
|---|---|---|
| Review, answer, talk, reply | Hidden as Slice 8 does now, in Held | A flag. It stays up |
| Photo, banner | Off the page, in Held. The file is kept | A flag. It stays up |
| Link | Off the page, in Held | A flag. It stays up |
| Name | Swapped for "Player" and four digits (proposed). The old name is kept for staff | A flag |
| One line | Blank. The old line is kept for staff | A flag |
| Help message, if the owner says yes | Hidden. Then staff see that one message | Nothing. No flag |
| Page address | A flag | A flag |

- **The person is told at once**, in their inbox, with the reason. The notice today says "We hid something you wrote until a person looks". It changes to "We hid something of yours until a person looks", so it is true for pictures and names too. "What you wrote is back" becomes "It's back up".
- **A staff member always makes the final call**: keep it hidden, or put it back. Nobody decides on their own post.
- **After a person says no, "Ask us to look again" works as today**, once, answered by someone else. Names, lines and help messages join the list of what can be asked about.
- **They don't have to wait for us.** They can pick a new name, line, link or picture right away. That closes the card.
- **Photos already in a browser.** A photo is cached for a year today, so a hidden one could still show for people who saw it. Photos and banners move to one hour.

## 5. Possible harm to a child

The owner's rule: "we lock the file, quarantine, and report". Slice 8 built the locked store, the owner's room and the report number. This adds one thing: **the AI may press the lock.**

- **When:** 50 or more on the child question, or **Google refuses a picture or a clip**. Google always blocks content that endangers children, so a refusal is a warning and never counts as "fine". On words, only the code `prohibited_content` does this. Other refusals go to staff.
- **Pictures** move to the locked store through the code that exists. The page has none. No one else on staff can open it, the person can't delete it, and the purge leaves it.
- **Words** are hidden, and a copy goes into the locked store as a small text file, with a case like a picture's. So deleting the post changes nothing.
- **Clips:** the original is locked. If Slice 10a has already deleted it, the largest size is locked instead. Slice 10a says today that the AI "never locks one". For possible harm to a child, this replaces that.
- **The owner sees it first**, at the top of their Desk. They open it, then report it, or say it was a mistake.
- **A mistake** goes to Held and stays off the page until someone lets it show. Seven days later our locked copy and our copy of the person's details are cleared, unless another case about them stands. The owner said yes to that on 2026-12-23. It is built on `t3/wrong-lock-clears` and isn't merged yet, so **Unit H waits for it**. An AI will make more of these mistakes than people do.
- **The person isn't told**, as today.
- **The case says the AI locked it.** Today the room would say that someone who left did.

An AI's guess is not proof. Whether it starts the legal duty to report is not ours to say. [The law](https://www.law.cornell.edu/uscode/text/18/2258A) asks for a report "as soon as reasonably possible after obtaining actual knowledge", and says to keep what was reported for a year. So the owner should look the same day. Nothing pings a phone today. A text to the owner can come with Slice 11.

## 6. Clips

1. The clip is uploaded and the encoder makes its sizes, as now.
2. When the sizes are recorded, the same transaction adds a to-do row.
3. The look sends the smallest size, 240 pixels, with its sound. That should be a few megabytes, well under Google's limit of [100 MB a request](https://aistudio.google.com/docs/decisions-api). Nothing is given a public address.
4. **A maker's clip** already waits for a person. The AI's word sits beside it. If the AI hasn't answered, the person decides without it.
5. **A fan clip** stays private until its check ends. With no answer, a person looks. Slice 10a's rules hold: the AI passes only clear ones, and a person sees a creator's first clip, every unsure one, every look again, and everyone under 18.

Google usually looks at one frame a second, so something shown for less than that can be missed.

Slice 10a's own rule also holds: no AI passes a clip alone until a matching service is chosen (section 10).

## 7. Money

### The hard stop

Today the cost is counted after the call. Instead, **money is set aside before each call**.

1. Work out the most the call can cost. For words: one token for each byte we send. For a picture: 5,000 tokens (one more than five times longer than it is wide isn't sent, and staff look). For a clip: 400 a second plus the questions.
2. In one short transaction, under the lock that guards the limit, add an `AiHold` row only if `spent + every hold + this one` is within the limit. Spent and holds are read in one statement, so a call that ends in that moment is never missed.
3. Make the call.
4. Write the real cost and remove the hold, together.
5. If the call timed out, or the Worker died, the whole hold is counted as spent.

So any number of calls at once stay under $25. If Google ever counts more than we set aside, that kind of look stops by itself and the owner's Desk says so.

The staff AI's other calls use the same holds and the same $25. The limit is Slice 8's: only the owner can raise it, and staff can ask.

### The lower stops

| Stop | At | What stops |
|---|---|---|
| One day | $2.50, a tenth of the month | Everything until tomorrow, so a flood can't use up a month in a day |
| Words | $20, 80% of the month | Words, names, lines and links. **$5 is kept for pictures and clips** |
| Month | $25 | Everything until the 1st |

Pictures come last because nobody can search for a bad one, and they can do the most harm. When money comes back, looks still waiting from the last 24 hours are done. Older ones close as "not looked at". Staff see the count.

### What it should cost

Questions are about 900 tokens. A post with its context adds about 150, a picture 1,120, and a 30-second clip 9,000.

| One look | Tokens | Cost |
|---|---|---|
| Words | 1,050 | $0.0001 |
| A picture | about 2,000 | $0.0002 |
| A 30-second clip | about 9,900 | $0.001 |

| Active people in a month | Quiet: 10 posts each, a picture for every other person, a clip for 1 in 20 | Busy: 40 posts, 2 pictures, a clip for 1 in 5 |
|---|---|---|
| 100 | $0.12 | $0.48 |
| 1,000 | $1.20 | $4.80 |
| 10,000 | $12 | **$48: more than the limit. Words would stop after about 12 days** |

These are estimates. The posting numbers are guesses, as Ruken has no members to count yet. At the busy rate, words begin to stop before the month ends at about 4,200 people.

## 8. When Google is slow, down or refusing

The person who posted never notices. Their post is already up.

| What Google does | What we do |
|---|---|
| Slow | Stop waiting after 8 seconds for words, 15 for a picture and 20 for a clip |
| 429, 500, 503 or 504 | Once more after 2 seconds, then once an hour, for up to 24 hours |
| Five failures in a row | Rest for 10 minutes, so timeouts don't eat the money |
| Still nothing after 24 hours | Words close as "not looked at". A picture goes on the staff list |
| 402, Google's prepaid money is gone | Rest until someone presses `Try again`. The Desk says so |
| 401 or 403, a bad key | The same |
| 400, our own mistake | Close it, and count it in Our AI |
| 400, a refusal | Section 5 |
| An answer we can't read | Not sure. Staff look |

### If Google says no to a site with teens

| | Gemini Decision 2 | Claude Haiku 5.5 | OpenAI's free checker |
|---|---|---|---|
| Sites with under-18s | [Terms say no](https://aistudio.google.com/docs/terms#age-requirements) | [Allowed with safeguards](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) | [Not "without consent from their parent"](https://openai.com/policies/services-agreement/) |
| Words | yes | yes | yes, but no question for scams or private details |
| Pictures | yes | yes | [yes, but never suspected child abuse](https://developers.openai.com/api/docs/guides/moderation) |
| Video | yes | no: our encoder would have to cut still pictures, which is more work | no |
| One look at words | $0.0001 | about $0.00015 | free |
| How sure it is | A number made for this | It writes a number. Less exact, so the first period matters more | A number for its own list only |

Changing over is one new file, one new secret name (`ANTHROPIC_API_KEY`) and the examples run again.

## 9. What is sent, kept and logged

**Sent:** the words, with phone numbers, emails and birth dates blotted out; what kind of post it is; the game's name, age rating and kind; for a reply, the talk's title and the words it answers; a copy of the picture with the hidden details a phone writes (place, time, device) taken out; the smallest size of a clip.

**Never sent:** who wrote it, their account, `@name`, phone, address, age, internet address, or the file's address. A name goes only when the name itself is what we check. People can still write their own name inside a post or show it in a picture, and we can't catch every one.

| Kept by us | How long |
|---|---|
| The to-do row: which post, the fingerprint and the numbers. No words | 90 days |
| A flag: which post, the reason, what staff decided | 90 days after the decision |
| A hidden name or line | With its flag, so a "look again" can see it. Cleared at once if it is put back |
| The call: when, what it cost, the reason code, a code for the post | For good, as every AI call today |

Google keeps its copy for up to 55 days.

**Logs and error reports never hold** the words, the picture, the file's address, a name, Google's message or what we sent. Only the kind of look and the kind of failure. Cloudflare's logs stay off. A test puts a marker in a post, makes Google fail, and looks for the marker in everything Sentry would get.

## 10. Known child-abuse pictures

An AI guesses from what it sees. A matching service compares a picture with lists of known ones. **They are different jobs, and Ruken has no matching today.**

**Cloudflare's CSAM Scanning Tool can't see our pictures as we serve them.** It checks "content served for your website through the Cloudflare cache" ([docs](https://developers.cloudflare.com/cache/reference/csam-scanning/)). Our `/media/` pictures come from a Worker, straight from storage, and never enter that cache. Turning it on is free and does no harm, but it would check almost nothing of ours, and we must not say it does.

To make it work, public pictures would need a second storage bucket behind Cloudflare's cache. The bucket we have can't be opened up, because it also holds held and locked files. That is a new binding. The tool would still only see a picture once someone opens it, email us once a day, and find only known pictures. Its page speaks of images, not video.

**A matching service at upload is the better fit.** It could run in the same background look, before the AI.

| | Cost | Covers | Catch |
|---|---|---|---|
| [Microsoft PhotoDNA](https://www.microsoft.com/en-us/photodna/faq) | "a free service for qualified customers" | Pictures only, for now | Microsoft decides who gets in |
| [IWF Image Intercept](https://www.iwf.org.uk/our-technology/image-intercept) | Free to 1 million checks a month | Pictures and videos | An application, for smaller companies |

**What stays true whatever we choose:** new pictures that are on no list are only guessed at, video is weaker than pictures, words are weaker still, and nothing here replaces reports. The law says a site [doesn't have to search](https://www.law.cornell.edu/uscode/text/18/2258A), but must report what it learns of.

This is a small unit of its own once a service says yes (question 4). It isn't in the units below.

## 11. What staff see

- **Held** gets one more part: "Ruken AI isn't sure" (proposed). Each card has the post, the reason, how sure, whether it would have hidden it, and `Take it down` or `Leave it up`. Pictures are blurred until pressed. The most serious come first.
- **A report** shows what the AI said when the post went up.
- **Our AI** gets: spent, set aside and the limit; which stop is on; looks today; how many were not looked at; how often staff agreed; what was put back.
- **The Desk** says when checks have stopped, and why.
- **Set up** gets three switches. All start off, only the Owner can press them, and each press is on the record.

| Switch | What it does | Can't go on until |
|---|---|---|
| `ai_looks` "Check new posts" | Looks at everything marked "in". Lists. Locks possible harm to a child | There is a key and a limit, and the Privacy lines are live |
| `ai_look_messages` "Check help messages" | Adds the private messages | The owner says yes, and its Privacy line is live |
| `ai_look_hide` "Hide clearly bad posts" | Allows the hide | `ai_looks` is on |

Slice 8's own switches for games and reports count as on when they have no row. So **the new key goes to a new port and never to the old one.** Otherwise adding it would start sending games back that same minute.

## 12. What is reused, and what is new

**Reused:** the held rows and their screens, `hideReview` and `hideTalk`, the notices, "look again", the locked store and the owner's room, the monthly limit and its lock, `AiCall`, `StaffRecord`, `blot()`, the spot checks, `runInBackground`, the hourly job.

**New code:**

| Where | What |
|---|---|
| `src/lib/server/looker.ts` | The port, with `off` and a `fake` that reads marker words |
| `src/lib/server/gemini.ts` | The only file that calls Google |
| `src/features/record/` | `wantLook` (the to-do row), `setAside` and `settle` (money). Low down, so every feature can use them |
| `src/features/looks/` | The questions, the levels and the runner. It sits above reviews, talks, help, profiles, games and childsafety, and below staff |

**One migration, `ai_looks`**, with three new tables and nothing else touched. A child-safety case needs no change: its kind and who locked it are plain text, so it can hold `words`, `clip` and `ai`. Words are text with a check, not enums, so a later kind needs no change.

| Table | Holds | Notes |
|---|---|---|
| `AiLook` | `kind`, `thingId`, `personId`, `state` (`waiting`, `done`, `gave_up`, `skipped`), `round`, `tries`, `dueAt`, `leaseUntil`, `said` (the fingerprint), `scores`, `aiCallId`, `at`, `doneAt` | One row for each thing. An index on what waits |
| `AiFlag` | `kind`, `thingId`, `personId`, `aiCallId`, `reason`, `wouldHide`, `hid`, `kept`, `said`, `at`, `decidedAt`, `decidedById`, `decision` | One open row for each thing. `kept` holds a hidden name or line |
| `AiHold` | `month`, `micros`, `lane`, `at` | Gone when the call is settled |

It follows Slice 8's rules: a lock timeout, creates only, and a rollback file that refuses while rows exist. An older Worker ignores all three. The purge deletes a person's looks and flags.

## 13. Done means

1. The look never runs before the person has their answer. Saving a post costs one more row and nothing else.
2. Killing the Worker at any step between the post and the answer loses no look.
3. Fifty calls at once, with room for ten, make ten. Spent plus set aside never passes the limit at any moment.
4. A crash after the call counts the full hold.
5. At $20 words stop and pictures go on. At $25 all stop. Reports, staff and "look again" work.
6. An edit, a delete, a person's decision or a lock during a look always wins over the AI.
7. A post a person put back is never hidden again while its words stay the same.
8. With the hide switch off, only possible harm to a child is hidden.
9. A Google refusal is never "fine".
10. No picture, banner or link of someone under 18 is sent. No account, phone, address or `@name` is sent, for any kind.
11. Nothing on the list of what logs must not hold reaches Sentry.
12. With no key, production makes no call and writes no row, and Slice 8's own AI stays off when the key is added.
13. Only `gemini.ts` names Google's address. Only `root.ts` reads the key.
14. With the maker, the post or the page gone, no card breaks a staff screen.

## 14. The plan

Each unit is one PR of up to about 1,000 changed lines. Each can ship alone, because everything is off until the last. Astra builds, Neon reviews, and Opus reviews the screens.

```mermaid
flowchart LR
  A[A Money and tables] --> C[C The runner]
  B[B The checker port] --> C
  B --> K[K The examples]
  C --> D[D Staff list, switches]
  D --> E[E Hiding posts]
  E --> F[F Names, lines, links]
  C --> H[H Harm to a child]
  H --> G[G Pictures and banners]
  E --> G
  E --> I[I Help messages]
  H --> J[J Game clips and pictures]
  F --> L[L Privacy, and on]
  G --> L
  J --> L
  K --> L
```

| Unit | What | Lines | Design? | Tests that must pass |
|---|---|---|---|---|
| **A** Money and tables | The migration and rollback. `setAside`, `settle`, old holds. The staff AI's calls use holds too. The purge | 850 | no | `.pg.ts`: done 3 and 4; a hold over a month's end; the limit lowered mid-call; the day's stop; rollback rehearsed; the purge |
| **B** The checker port | `looker.ts`, `gemini.ts`, the questions, reading answers and refusals. `root.ts` picks it. No call to Google in any test | 750 | no | Unit: every answer and error in section 8 from saved made-up replies; what is sent, word for word; done 12 and 13 |
| **C** The runner | `wantLook` in reviews, answers, talks and replies. `lookSoon`, claims, the hourly sweep, tries, rest, the fingerprint, limits for one person. It writes flags | 950 | no | `.pg.ts`: done 1, 2 and 6; two runs at once; the same words twice; a flood makes one card |
| **D** Staff list and switches | The new part of Held, Our AI's numbers, the Desk line, three switches that start off, the AI's word on a report | 950 | **yes** | Stories in every state; journey: `a Checker answers a post the AI wasn't sure about`; each switch refuses until it may go on |
| **E** Hiding posts | Hide with no report. Never against a person's decision. The two notices' words. The switch that turns itself off | 700 | words only | `.pg.ts`: done 7 and 8; lock order against a report, an edit and a block; journey: `a clearly bad review is hidden, its writer reads why, and staff put it back` |
| **F** Names, lines, links | Stand-in name, blank line, link titles, the page address. "Look again" for these | 850 | **yes**, small | `.pg.ts`: a new name closes the card; put back restores it everywhere; journey for a hidden name |
| **G** Pictures and banners | Look after it shows. Shown to held. Taking hidden details out of the copy. One-hour cache. Turning 18 | 850 | no: Held's screens fit | Unit: place data gone from JPEG, PNG and WebP; `.pg.ts`: replaced or removed mid-look; done 10 |
| **H** Harm to a child | After `t3/wrong-lock-clears`. The AI's lock for pictures. Words in a case. Refusals. The owner's Desk | 850 | **yes**, small | `.pg.ts`: locked against a delete, a purge and a staff press; only the owner can open it; a mistake goes to Held, and is cleared after 7 days |
| **I** Help messages | Only if the owner says yes. Hide one message. "Look again" for it | 550 | no | `.pg.ts`: with the switch off nothing is sent; an unsure answer leaves no card |
| **J** Game clips and pictures | A look when the sizes are recorded, the word beside the game's check, the clip lock | 800 | words only | `.pg.ts`: a game can be decided with no answer; a locked clip and all its sizes answer 404; a big file is moved in pieces, as today's move holds two whole copies in memory |
| **K** The examples | About 400 made-up ones, and the script that runs them by hand | 600 | no | The script refuses to run in CI, and stops at $1 |
| **L** Privacy, and on | The lines in section 16, "Who we share with", the How we decide page, the feature map, a page for staff | 250 | words only | The switch reads that the lines are live |

**H comes before G**, so no picture is ever looked at without somewhere safe to put it.

**Fan clips are Slice 10a's**, in its Unit C2 and the card that opens uploads. It uses this port for its `ClipJudge`, and adds that slice's two other questions: is the music fine, and is it the right game. About 300 lines, after J.

**Turning it on:** Google's yes → the owner makes the key (section 19) → run the examples → the Privacy lines go live → `ai_looks` → at least 28 days → `ai_look_hide`.

## 15. Risks

| Risk | What we do | What is left |
|---|---|---|
| Google says no, or never answers | The port, and the fallback | A different vendor to approve |
| Google closes the account over a member's picture | Its own Google account. Checks rest and Ruken goes on | No checks until it is sorted out |
| Something bad is up for a few seconds, or an hour if a look is lost | The look starts at once, and reports work | That is the price of showing at once |
| The AI hides fine posts | The first period, the brakes, the switch that turns itself off | Some people are annoyed for a while |
| The AI locks a harmless family photo | The owner looks first. A mistake goes back | It copies that person's details until it is cleared |
| Staff can't keep up with the list | The worst first. Unsure posts stay up | A long list |
| A preview API changes | One file. An answer we can't read goes to staff | A day or two of no checks |

## 16. Privacy lines (proposed)

They replace "Pictures and banners" and "Links" on `t3/legal-words-slice8`. They are true from the day `ai_looks` goes on, in the first period and after it. If the fallback is used, "Google" changes to its name and the 55 days to its own.

- **Pictures and banners.** A new picture or banner shows at once. Then Google's AI looks at a copy of it for us. We take the hidden details out of the copy first, like where it was taken, and we don't say whose it is. If something looks wrong, a person at Ruken looks. We may hide it until then. If you're under 18, nobody else sees your picture, so we don't send it.
- **Links.** We check the address of a new link against our own rules before anyone else sees it. Then Google's AI reads its title and address. It doesn't open the link. If something looks wrong, a person at Ruken looks, and we may hide it until then. If you're under 18, we don't send it.
- **What you write.** Google's AI reads new reviews, answers, talks, replies, names and lines about you, whatever your age. We take out phone numbers, emails and birth dates that we find, and we don't say who wrote it. If something looks wrong, a person at Ruken looks. We may hide it until then.
- **Clips.** Google's AI watches a small copy of a new clip, with its sound, while we get it ready. If it can't, a person at Ruken looks instead.
- **What the AI can't do.** It never closes an account, deletes anything or gives a warning. A person decides. When we hide something we tell you why, unless a child could be in danger. The AI doesn't see everything, so please report what looks wrong.
- **What is kept.** Google keeps what we send for up to 55 days, to stop misuse. It doesn't use it to improve its products. We keep what the AI answered, with a code for the post.
- **Who we share with** gets one more: "Google's AI checks new posts, pictures and clips."
- **Questions to a maker**, only if the owner says yes to question 2: "Google's AI reads each message for two things: harm to a child, and scams. We don't say who wrote it. Ruken staff read a message only if you or the maker report it, or if the AI hides it."

The clip line covers makers' clips now, and fan clips once they open.

## 17. Decided here, unless the owner says otherwise

1. Old posts from before it goes on are not sent. Reports cover them.
2. The AI hides at 95, as Slice 8 set. Staff see 60 and up. The owner sees 50 and up on harm to a child.
3. Possible harm to a child is hidden from day one, even in the first period.
4. The AI may press the lock. It only hides the file until the owner looks.
5. $5 of the $25 is kept for pictures and clips, and no day may use more than $2.50.
6. Slice 8's AI for games and reports stays off. It can use the same key and the same $25 later, on its own card.
7. We use Google's developer API and not Google Cloud. Cloud says it "doesn't log customer prompts", which is better, but it is a preview, needs a harder sign-in, and has the same rule about under-18s.

## 18. Questions for the owner

**1. Google's rules say no to a site that under-18s are likely to use. What do we do?**
Recommended: ask Google in writing now, and build meanwhile. If there is no clear yes by the time Unit K is done, use Claude Haiku 5.5 with the same questions and the same $25. Words to send to Google Cloud sales or support:

> "We run a games website for people aged 13 and up. We want to use the Gemini Decisions API (paid tier) only on our own servers, to check posts, pictures and clips against our safety rules. No user can use it or see its answers. Does the Age Requirements section of the Gemini API Additional Terms allow this? Is it allowed to send pictures that members uploaded, before we know what they show? Please answer in writing."

**2. Help messages between a player and a maker are private. Should the AI read them?**
Today we promise that staff read them only after a report. But this is the one place on Ruken where a grown-up can write to a teen alone.
Recommended: yes, for two things only: harm to a child, and scams. Staff see a message only if the AI hides it. It has its own switch, and its own Privacy line first.

**3. Is it fine that the AI only lists for its first 28 days, and hides nothing but possible harm to a child?**
Recommended: yes. Your outline has it hiding from the start. This shows us how often it is right before it can hide anyone's post.

**4. Should we apply to a service that knows child-abuse pictures already on record?**
The AI can't do this job, and Cloudflare's tool can't see our pictures.
Recommended: yes. Apply to Microsoft PhotoDNA and IWF Image Intercept now. Both can be free, both take time, and fan clips can't open without one.

**5. Are the Privacy lines in section 16 right?**
Recommended: yes, after Google answers. They go live just before the switch.

## 19. Making the key

Wait for Google's yes first. Never paste the key into a chat, a file, GitHub or a screenshot.

1. **Make a new Google account just for this**, with a birthday that is 18 or over and two-step sign-in. Don't use the one for the Play Store.
2. Open [aistudio.google.com/projects](https://aistudio.google.com/projects) and create a project. Use it for nothing else.
3. Press **Set up billing**. Pick **Prepay**. Buy $25 of credit, plus any tax. **Leave auto-reload off.** When the credit is gone, Google stops. It can run over a little, for about 10 minutes. Credit lasts a year and isn't refunded.
4. On the [Spend](https://aistudio.google.com/spend) page, under **Monthly spend cap**, press **Edit spend cap** and set $25.
5. Check that the project says it is on the **paid** tier. On the free tier Google may use what we send, and people may read it.
6. On the [Logs](https://aistudio.google.com/logs) page, turn logging off. Never share a dataset.
7. On the [API keys](https://aistudio.google.com/apikey) page, create a key in that project. New keys only work with the Gemini API. To be sure, open the project in the Google Cloud console, then **APIs & Services**, **Credentials**, and check that the key is limited to **Generative Language API**.
8. In Cloudflare, open **Workers & Pages**, **ruken**, **Settings**, **Variables and Secrets**. Add a **Secret** named `GEMINI_API_KEY` and paste the key there. Then close the page that showed it.
9. In Ruken, open Our AI and set the limit to $25. The Owner room will show that the service has a key.
10. If the key ever leaks, delete it on the API keys page, make a new one, and do step 8 again.

Nothing starts when the key is added. Checks begin only when `ai_looks` is pressed.
