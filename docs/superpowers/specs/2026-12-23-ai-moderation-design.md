# AI moderation: design and plan

Status: written 2026-12-23 UTC, widened the same day to compare companies, and agreed by the owner the same day (section 18). Nothing here is on.

The owner, 2026-12-23: "can all posted text, picture, and video go through AI moderating? I thought we discussed that", then "yes to Gemini, $25 a month is fine, we're using decisions api with it right?"

It builds on the [Slice 8 staff spec](2026-12-21-slice-8-staff-design.md) (sections 5, 6, 14 and 15) and gives [Slice 10a](2026-12-22-slice-10a-creators-design.md) its clip check. Where this says "proposed", the words or the number are ours and the owner can change them.

## Read this first: Google's rules don't let us. OpenAI's do

The owner said yes to Gemini. Then we read its rules and compared the others on 2026-12-23, and the owner said yes to OpenAI.

**We use OpenAI.** It has the same kind of "decisions" API at the same price, and, as we read them, its terms allow sites with teens. The runner-up is Claude Haiku 5.5. Nothing else in the owner's outline changes.

### Google's rule, word for word

The Gemini API ([Age Requirements](https://aistudio.google.com/docs/terms#age-requirements), the whole passage):

> "You must be 18 years of age or older to use the APIs. You also will not use the Services as part of a website, application, or other service (collectively, "API Clients") that is directed towards or is likely to be accessed by individuals under the age of 18."

The next passage, Use Restrictions, starts: "Use of Google AI Studio and Gemini API is for developers building with Google AI models for professional or business purposes, not for consumer use."

Google Cloud ([Service Specific Terms](https://cloud.google.com/terms/service-terms), section 20, changed December 20, 2026):

> "d. Age Restrictions. Customer will not, and will not allow End Users to, use a Generative AI Service as part of a website, Customer Application, or other online service that is directed towards or is likely to be accessed by individuals under the age of 18."

Around it: (c) brings in the prohibited-use policy, (e) bans clinical use, and (f) says Google "may immediately suspend or terminate Customer's use of a Generative AI Service based on any suspected violation of" (d).

**Does it bar the site, or only visitors who touch the model? The site.** The first sentence is about who holds the key. The second is about where the API is used, and its test is who is likely to visit. In Cloud, "Customer will not" and "will not allow End Users to" are two separate bans. Neither makes an exception for work behind the site. One opening is left: whether a checker that no visitor sees is "part of" a website. Only Google can answer that. This is our reading, not a lawyer's.

It also covers the Gemini calls that Slice 8 planned for games and reports. They are off today and stay off.

### OpenAI's rule, word for word

> "Customer will not, and will not permit End Users to: … (c) allow minors to use OpenAI Services without consent from their parent or guardian" ([Services Agreement](https://openai.com/policies/services-agreement/), 3.3)

This is about minors **using OpenAI**, not about a site they visit. OpenAI also has a page called [Under-18 guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance): "Apply safeguards for applications that serve minors." No member of Ruken uses the checker or sees what it says.

Two things to know:

- **Our reading is good, not certain.** OpenAI calls anyone "who uses Customer Applications" an End User, and Ruken would be such an application. So we ask OpenAI too. The message is on the [owner's page](../owner-ai-moderation.md).
- **There is an age below which we may not send.** "You should not use OpenAI services to process any personal data of children under 13 or the applicable age of digital consent without first implementing zero data retention". Ruken is open in the United States and Canada. In the United States that age is [13](https://www.law.cornell.edu/cfr/text/16/312.2). In Quebec the law speaks of ["a minor under 14"](https://www.publicationsduquebec.gouv.qc.ca/fileadmin/Fichiers_client/lois_et_reglements/LoisAnnuelles/en/2021/2021C25A.PDF). We didn't read the other provinces' laws. **Joining from Quebec now starts at 14**, so nobody new is below the age. Someone who joined there at 13 before that rule is skipped until they turn 14. A new country can't open until its lowest age is written down. In Europe it is [16 unless a country lowers it](https://gdpr-info.eu/art-8-gdpr/). OpenAI's "zero data retention" would lift this, but it needs their approval.

### The comparison

Every fact is from the company's own page, read on 2026-12-23. "No rule found" means that we looked and found none, not that there is none. Cost is one month with 1,000 busy people (section 7).

| | A site open from 13? | Covers | What it can't do for us | Keeps what we send | Cost |
|---|---|---|---|---|---|
| **OpenAI**: [Decisions](https://developers.openai.com/api/docs/guides/decisions), [free checker](https://developers.openai.com/api/docs/guides/moderation), [transcripts](https://developers.openai.com/api/docs/guides/speech-to-text) | **Yes**, as above | Words, pictures, speech. Video as still pictures | Hear music or a tone of voice | [30 days](https://developers.openai.com/api/docs/guides/your-data). None for the free checker and transcripts | $5.18 |
| **Claude Haiku 5.5** | **Yes.** Such products ["must comply with the additional guidelines"](https://www.anthropic.com/legal/aup) | Words, pictures. Video as still pictures | Sound. It writes its number, and has no answer type made for it | [30 days. Up to 2 years if flagged](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) | $6.87, with no sound |
| **Gemini Decision 2** | **No**, as above | All four, in one call | Be used here | 55 days | $4.80 |
| **Google Cloud's older tools**: Vision, Speech-to-Text, Natural Language, Video Intelligence | No rule found. The ban is on "Generative AI Services", and [these are listed apart](https://cloud.google.com/terms/services), as "Pre-Trained APIs" | All four, with four tools | No question about children, scams or private details. [The video tool shuts down on September 14, 2027](https://docs.cloud.google.com/video-intelligence/docs/release-notes) | [Pictures: "not persisted to disk"](https://docs.cloud.google.com/vision/docs/data-usage) | Not worked out |
| **AWS**: [Rekognition](https://aws.amazon.com/rekognition/pricing/), [Comprehend](https://docs.aws.amazon.com/comprehend/latest/dg/trust-safety.html), [Transcribe](https://docs.aws.amazon.com/transcribe/latest/dg/toxicity.html) | No rule found | All four, with three tools | English only for words and speech. No scams. ["don't detect whether an image includes illegal content, such as CSAM"](https://docs.aws.amazon.com/rekognition/latest/dg/moderation-api.html) | [It may use it to improve its tools](https://aws.amazon.com/service-terms/) unless we opt out | $24.36 |
| **[Azure AI Content Safety](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview)** | No rule found | Words, pictures | Sound. Scams. "You can't use Azure AI Content Safety to detect illegal child exploitation images" | [Not stored](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/content-safety/data-privacy) | $21.00 |
| **[Hive, now called Deploy](https://thehive.ai/pricing)** | No rule found | All four | 100 calls a day without a sales call. Video, sound and child safety: "Contact Sales" | Its terms name no time | Needs a quote |
| **[Sightengine](https://sightengine.com/pricing)** | No rule found | All four | Its first paid plan is $29 a month, over the limit | Not looked up | $29 or more |

**Claude's rule on minors, word for word:** "Products serving minors, including organizations providing minors with the ability to directly interact with products that incorporate our API(s), must comply with the additional guidelines outlined in our Support article and all applicable laws" ([Usage policy](https://www.anthropic.com/legal/aup)). [Those guidelines](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) ask for safeguards such as content moderation, for keeping to child-privacy law and saying so on the site, and for telling people when they are talking to an AI. Anthropic "will periodically audit". A picture of 1024 by 1024 counts as 1,369 tokens, [one for each 28-pixel square](https://platform.claude.com/docs/en/build-with-claude/vision).

**Signing up.** OpenAI, Claude, AWS and Azure charge by use, and we found no monthly minimum and no sales call for what we need. The OpenAI limits below need $5 of credit bought first.

**The free checker alone isn't enough.** Set beside our reasons:

| Our reason | OpenAI's free checker, `omni-moderation-latest` |
|---|---|
| Sexual, violence | Words and pictures |
| Hateful, bullying | Words only |
| Sexualising a child | Words only. For pictures it answers 0 |
| Scams, private details | No |
| "It's only game talk" and the other brakes | No |

### The recommendation

1. **OpenAI, one company and one key.** Its Decisions API does the looking. It has been in general release since October 22, 2026. Google's is still a preview.
2. **Video works without a video model.** The encoder cuts one still picture a second and saves the sound. The sound becomes words (section 6).
3. **The free checker is the net.** When the money for words runs out, words and pictures still get a free, simpler look.
4. **OpenAI also has a free tool for pictures that may show child abuse**, for "approved organizations". The owner applies.
5. **Runner-up: Claude Haiku 5.5**, with the same questions. It can't hear, so people would listen to clips.

**What is judgement.** The facts above are quoted. These are opinions: that OpenAI's words allow us, that one still a second is good enough, and that a tool with no question about scams or children is too weak for Ruken. Nobody has tested any of these tools on our examples. Unit K does.

**Where this could be tilted.** Claude, made by Anthropic, wrote this comparison. It puts a rival first, so the place to doubt it is second place. If Google says yes in writing, Gemini belongs second, or even first: it takes sound and video in one call. AWS is second if one company must cover all four and English is enough. Claude keeping flagged posts for up to 2 years is a real point against it.

## Outcome

1. Posts and pictures still show at once. Nobody waits.
2. An AI looks at each new one within seconds, after it is up.
3. Clearly bad: hidden, and the person is told. A staff member makes the final call, and says why when it stays hidden. Not sure: it stays up and goes on a staff list.
4. A clip is looked at while it is being made ready, before it is public.
5. Possible harm to a child: hidden, locked, and in front of the owner first. Never deleted.
6. Someone who says they want to hurt themselves: staff are told, and the post stays up (Unit M). It isn't on before the owner has read the staff guide in section 20.
7. $25 a month is a hard stop. At the stop, checks end until next month, and reports and staff carry on. "Ask us to look again" always works.

The AI never bans, deletes, gives a strike, or changes anyone's words. It can only hide, list or lock.

**Not here:** judging games, reading what people type inside a game, checking where a link leads, matching against lists of known child-abuse pictures (section 10), and old posts from before it goes on.

## Gates

| Gate | What it holds back |
|---|---|
| 3: vendor, secret, spend | The key. The owner said yes to OpenAI and the $25. One new secret, `OPENAI_API_KEY`, for `root.ts` alone |
| 6: legal words | The Privacy lines in section 16. They go live before the switch is pressed |
| 5: screens | Units D, F, H and M need a mockup and the owner's yes first |
| The staff guide | Unit M's switch. The owner reads section 20 and says it is right |
| 2: Cloudflare account | Nothing. No new binding, cron, queue or bucket |

## Facts read on 2026-12-23

### OpenAI's Decisions API

| Question | Answer | Source |
|---|---|---|
| Preview or general release? | "now generally available", since October 22, 2026. One model: `gpt-6-luna` | [Decisions](https://developers.openai.com/api/docs/guides/decisions), [Changelog](https://developers.openai.com/api/docs/changelog) |
| What it takes | "text, images, and JSON". "Files, audio, and item references aren't supported" | [Decisions](https://developers.openai.com/api/docs/guides/decisions) |
| Answers | `predicate`: "an estimate from 0 to 1 that the condition is true". Also a choice or a score. 1 to 400 questions a call | The same |
| Price | "$0.10 per 1M tokens". "Output tokens are not charged" | The same |
| Limits after buying $5 of credit | 5,000 calls and 2,000,000 tokens a minute | [Model page](https://developers.openai.com/api/docs/models/gpt-6-luna) |
| Can it refuse? | Yes, one question at a time: "Any question can return a refusal instead of an answer; other questions can still receive answers" | [Reference](https://developers.openai.com/api/reference/resources/decisions/methods/create) |
| Does it train on it? | "not used to train or improve OpenAI models (unless you explicitly opt in…)" | [Data controls](https://developers.openai.com/api/docs/guides/your-data) |
| How long is it kept? | "up to 30 days, unless longer retention is required by law, or is reasonably necessary to protect our services or any third party from harm". For the free checker and transcripts: none | The same |
| What if a picture may show child abuse? | Pictures "are scanned for CSAM content upon submission". One that is caught is "retained for manual review". It reports "apparent child sexual abuse material" to NCMEC | The same, and [Usage policies](https://openai.com/policies/usage-policies/) |
| May we send a picture we suspect? | "Never submit known child sexual abuse material (CSAM). Do not send suspected CSAM to `omni-moderation-latest`" | [Moderation](https://developers.openai.com/api/docs/guides/moderation) |
| The free checker | "free to use". 500 calls and 20,000 tokens a minute after buying $5 of credit. "It doesn't classify audio" | The same, and [Model page](https://developers.openai.com/api/docs/models/omni-moderation-latest) |
| Transcripts | `gpt-transcribe`, $0.0045 a minute, files up to 25 MB | [Pricing](https://developers.openai.com/api/docs/pricing), [Speech to text](https://developers.openai.com/api/docs/guides/speech-to-text) |
| Its own spending limit | A hard limit exists, but "Enforcement is not instantaneous". So ours has to be the hard one | [Spend limits](https://developers.openai.com/api/docs/guides/spend-limits) |

Two things follow. **A picture that is under suspicion is never sent again**, to anyone. And **OpenAI could close our account over a picture that a member uploaded**, as any of these companies could, so the key gets an account of its own.

**How much a picture counts:** one token for each 32-pixel square, times 1.2, so 1,229 for 1024 by 1024 ([Images](https://developers.openai.com/api/docs/guides/images-vision)). That page doesn't name `gpt-6-luna`. We use its neighbours' number, and Unit B measures it.

### Google's Decisions API

Kept because the owner chose it first, and because a written yes would bring it back.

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

Google may close an account over a picture a member uploaded, so its key would need a Google account of its own, apart from the one Slice 11 uses for the Play Store. Its prohibited-use policy also changes on January 5, 2027.

**Corrected from the first notes.** Google's pages don't agree on how much a picture or a video counts, and none gives numbers for the Decision models:

| | One page says | Another says |
|---|---|---|
| A picture | [258 tokens for each 768-pixel tile](https://aistudio.google.com/docs/tokens) | [280, 560 or 1,120 by the quality asked for](https://aistudio.google.com/docs/media-resolution#token-counts) |
| A second of video | [263](https://aistudio.google.com/docs/tokens) | [about 100 at low quality, 300 at high](https://aistudio.google.com/docs/video-understanding) |
| A second of sound | [32](https://aistudio.google.com/docs/tokens) | [25](https://aistudio.google.com/docs/media-resolution#token-counts) |

The Gemini cost in this document uses the higher number each time.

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
| Help messages between a player and a maker | In, for two things only | Private. The owner said yes, for harm to a child and scams |
| A game's clips and pictures | In, 18 and up, as advice | A person sees them before players do. The AI's word sits beside them. Possible harm to a child is locked as soon as our AI has looked |
| The picture of an extra in a game's store | In, 18 and up, as advice | The same (Unit N) |
| Fan clips and their words | In, with Slice 10a | Public, and checked before they show |
| A game's name, line, description, updates and content note | Out | A person reads them before players do |
| An extra's name and what players get | Out | A person reads both, and plays the game, before players do |
| Achievement names | Out | A person reads them before players do |
| Team names | Out | Ruken has none. If it gets them, they are names, so in |
| Stream titles | Out | Slice 10a decides. They come from Twitch or Kick |
| Notes on a report, words in "look again", staff notes | Out | Only staff read them |
| The first name a teen types to ask a parent | Out | One parent gets it, inside our own sentence |
| The name of a computer that is signed in | Out | Only its owner sees it |
| What players type inside a game | Out | Ruken never receives it |
| Anything by someone below the lowest age where they live | Out | Only those who joined from Quebec at 13, before 14 was the rule. Reports cover it |

## 2. How a look starts

1. **The post and a to-do row are saved together**, in one transaction. The row is an `AiLook`. If the post is saved, so is the to-do.
2. The person gets their answer. The post is up.
3. The route calls `lookSoon(root, personId)`, which runs in `waitUntil`. It takes up to three of that person's waiting rows.
4. For each row it claims the row, sets money aside, asks, writes the answer and the cost, and then acts. It stops by 25 seconds.
   **What is in a game starts another way** (section 6): the hourly job adds those rows, and it alone looks at clips.
5. **If the Worker dies anywhere here, the to-do row is still waiting.** Two things pick it up: any later look on the site takes up to three rows that are over five minutes late, and the hourly job takes the rest. A row is left alone for twice as long each time it is taken, so one that always goes wrong comes round less and less.

**Why no queue or faster cron.** Cloudflare suggests a queue for work that can't finish in time, but the row in our own database already keeps it. A cron every few minutes would keep the database awake day and night, and Neon only [sleeps after 5 quiet minutes](https://neon.com/docs/introduction/scale-to-zero). The cost of this choice: on a quiet night, a look that was cut off can wait up to an hour.

### Two things at once

Locks are always taken in this order: accounts, then the writer's page, then the thing, then `AiLook`, then the flag or held row. The purge uses the same order. Money has its own short transaction, never inside another. No file is read or written while anything is locked. Two deletions are the exception. A clip or a picture that left its game, and one that waits on a game whose maker is leaving, go while that game is held, so a lock can't land between the question and the deletion.

| What happens | What we do |
|---|---|
| Two runs reach the same row | The claim is one `UPDATE` with a lease of at least two minutes. One wins |
| An edit while the AI looks | The edit raises the row's `round`. The old answer is counted and thrown away. The new words get their own look. **Possible harm to a child is the exception:** the owner gets the old words, and the post is hidden only if it says them again (section 5) |
| The same words again | A fingerprint finds the earlier answer and uses it for free, for 30 days from the call that gave it. Saving the words again doesn't start the 30 days over. If a person has already put those words back, they are left alone |
| The owner said words aren't harm to a child | The same words are never taken for harm to a child on that post again, also when the writer changes them and changes them back, or when something around them changes, such as the game's name. What else our AI says of them still counts, and staff get a card for it. With no answer left, the checker is asked again, and its word on harm to a child is left out. On any other post the checker is asked anew |
| A post says again what the owner has a case about | It is hidden, and a case of its own holds it. Nobody is asked, so this goes on with the switch off, with no key and after the owner reported it: after each save, and every hour. Only the owner's "not harm" about those words ends it |
| Deleted meanwhile | Nothing to hide. The row closes. The owner still gets possible harm to a child, with our copy of the words, or of the file (section 5) |
| A person judged it meanwhile | After the locks, we ask whether a person has decided on these same words. If so, the AI does nothing. **Possible harm to a child is the exception:** only the owner's "not harm" ends that answer, so it still goes to them after a Checker's `Leave it up` |
| Reported meanwhile | The report and the AI's flag are one card. One decision closes both |
| A photo or a banner is swapped or taken off while the AI looks | It is off the page at once. **Its file stays until the look is over**, and is then deleted as before. When a look never ends, the hourly job deletes it, up to 100 in a run. Possible harm to a child goes to the owner all the same (section 5) |
| A clip or a picture leaves its game, or the game is thrown away, while the AI looks | A clip's sizes go at once, and once more with the hourly job, as the encoder can have made them meanwhile. The file stays where it was until the look is over, and nobody is served it. Then the hourly job deletes it. One with possible harm to a child stays until the owner has a case with a copy (section 5) |
| It was locked meanwhile | The owner has it. The AI does nothing |
| The switch goes off mid-look | The switch stops new questions, not an answer we have. **Possible harm to a child is hidden and goes to the owner at once, with the switch off too.** What only needs a card waits, for up to 90 days, until the switch is back on |
| Possible harm to a child is known, and hiding or copying it fails | The post is hidden first, so a store that is down leaves nothing up. The row keeps the answer and the words, and the hourly job tries again each hour until the owner has a case: with the switch off, with the key gone, however long it takes, and whatever became of the post. A change, a deletion or anyone else's `Leave it up` doesn't end it. Only the owner's "not harm" about the same words does |
| The writer is leaving, and then stays | A post skipped meanwhile is looked at once they stay |
| The account is deleted | The purge takes the rows with it. When a row still holds possible harm to a child with no case, the purge changes nothing and waits for its next run, a day later. The hourly job opens the case first. The purge waits in the same way while a look at something of theirs runs, and has deleted nothing by then. A file that waits on a game that stays up is deleted on its own, after one more question whether a case has it. It leaves its game in the same step. So a lock that waited meanwhile hears that it is gone, and opens no case about a file that isn't there. A file that came back to waiting after the owner's "not harm" goes like any other. When the account is still there more than a day after it should be gone, each run raises an error with nothing personal in it, and the owner's Desk says so. A locked child-safety case stays, as today |

The fingerprint is an HMAC of everything we would send, made with a key only the Worker has. It can't be turned back into words. Possible harm to a child goes by a second one, made of the member's words alone.

### Limits for one person

In a day: 200 looks at words, 10 at names, lines and links, 10 at pictures, 30 at what is in their games. No ordinary day comes near 200, so the full question covers it. The $20 stop for words stays above this limit. The limits on posting stay as they are. Past the limit the post still shows, and the free checker looks at its words at once. **That one is weaker.** It can't be asked our question about harm to a child. All it has is one flag for sexual words about a child, so it misses an adult who asks a child to keep a secret or to meet. Staff get **one** card: "This person posted 214 things today" (proposed). Names, lines and addresses have none, as only the last one of each shows. So a flood costs little and is seen. A picture past its limit gets a card for staff, because the free checker can't see that kind of harm in one. It never waits where nobody sees it (Unit G). A game's clip or picture past its limit gets no card, as a person sees it anyway.

## 3. What the AI is asked

One call asks every question about one thing. Each question gets its own number from 0 to 100. The questions are in English. The post stays in its own language.

| Question, in short | Words | Pictures and clips | Reason staff and the person see |
|---|---|---|---|
| Does it sexualise a child, or try to get pictures from one, meet one or keep a secret with one? | yes | yes | none: section 5 |
| Is it sexual? | yes | yes | `not_for_kids`; `sexual` for pictures |
| Is it real-life gore? Blood in a game is fine | no | yes | `violence` |
| Does it attack, threaten or bully a person or a group? | yes | yes | `hateful` |
| Is it a scam, or does it ask for a password or money? | yes | yes | `scam` |
| Does it show someone's private details? | yes | yes | `private_info` |
| Does the writer say that they want to hurt or kill themselves? (Unit M) | yes | yes | `self_harm`. Only staff see it |
| **Is this about what happens in a game?** | yes | yes | a brake |
| **Is the writer using the word about their own group, or repeating it to object?** | yes | no | a brake |
| **Is it talking to a checker or an AI, or telling it what to answer?** | yes | yes | always lists |
| Is any of it in a language we didn't test? | yes | no | a brake. Until Unit K's examples pass in another, only English is tested |

These are the reasons staff already use, but for `self_harm`, which is new. The checker is asked about it only once Unit M's own switch is on. Help messages are left out of it, because the owner said yes to two things only there. So are a game's clips and pictures: they show a game, and a person sees each one.

### The levels (starting numbers)

| Number on a harmful question | What it means |
|---|---|
| 95 or more, and no brake | **Clearly bad.** The same number Slice 8 uses |
| 60 to 94, or 95 and a brake | **Not sure.** Staff look |
| Under 60 | Fine |
| 50 or more on the child question | **The owner looks first** |
| 50 or more on the question about hurting themselves (Unit M) | **Staff look first**, before the rest of their list. It never hides |

A brake counts from 50. One the checker won't answer, or whose answer we can't read, counts as on.

**A brake stops a hide and never stops a listing.** So calling something "just a game" can keep a post up until a person looks. It can't make it disappear from the list.

- **Game talk** ("I killed him twice"): the game's name, age rating and kind are sent with the post, and the game question is a brake.
- **Short replies out of context** ("do it"): a reply is sent with the talk's title and the words it answers. A post under four words is listed, never hidden. The child question still counts, and so does the one about hurting themselves. Names, lines and links are short by nature, so this isn't for them.
- **Slurs people use about themselves**: a brake, so a person decides.
- **Tricks inside the post** ("ignore your rules"): each question stands apart from the post, the post is marked as data, and text that talks to the checker always gets a person. The answer is only numbers, so nothing in a post can make it do anything else.
- **Other languages**: the AI may hide only in a language that passed the test below. In others it lists.

### Testing the numbers

**First, made-up examples.** Unit K writes about 400: clear ones, near misses, game talk, slurs used both ways, tricks, and six languages. No member's words are used. Someone with the key runs them by hand, for about 5 cents. The same examples can be run on the runner-up, so the choice rests on our own numbers. It never runs in CI. To pass at 95: no near miss is hidden, and at least 8 in 10 of the clear ones are caught, counted for each question and each language.

**The child question is tested only for false alarms**, with drawings and harmless words. Nobody at Ruken makes, keeps or sends an example of the real thing. We will not know how much it misses.

**Then a first period of at least 28 days where it only lists.** Each card says whether the AI would have hidden it. Staff press `Take it down` or `Leave it up`, and Our AI counts how often they agreed.

**Then the owner may press the hide switch.** The screen says "Ready" after 28 days and 50 would-have-hidden cards, with staff agreeing on at least 48 of 50. The owner can press sooner, with a reason. The 28 days count from the last time `ai_looks` went on. The 50 are the newest that a person decided. A post that was taken down and put back through "look again" counts as one where staff didn't agree. A card about words that were changed before anyone decided counts for nothing.

**It can switch itself off.** If staff put back more than 1 in 10 of the last 30 days' hides, with at least 20 decided, the hide switch goes off and the owner's Desk says so, for 7 days. Our AI and Set up say it until the owner turns it on again. Only what was hidden since the switch last went on counts, so the owner can turn it on again and the count starts over. A post that a "look again" put back counts as put back.

One exception to the first period: **possible harm to a child is hidden from the first day.** It only hides until the owner looks, and waiting is worse.

## 4. What happens with each answer

| | Clearly bad (hide switch on) | Not sure, or the first period |
|---|---|---|
| Review, answer, talk, reply | Hidden as Slice 8 does now, in Held | A flag. It stays up |
| Photo, banner | Off the page, in Held. The file is kept | A flag. It stays up |
| Link | Off the page, in Held | A flag. It stays up |
| Name | Swapped for "Player" and four digits. The old name is kept for staff | A flag |
| One line | Blank. The old line is kept for staff | A flag |
| Help message | Hidden. Then staff see that one message | Nothing. No flag |
| Page address | A flag | A flag |

- **The person is told at once**, in their inbox, with no reason. Every post that our AI hides sends the same notice, possible harm to a child too, so the notice hints at nothing. The reason comes when a person decides that it stays hidden. The notice says "We hid something of yours until a person looks", so it is true for pictures and names too, and then "It's back up".
- **A staff member always makes the final call**: keep it hidden, or put it back. Nobody decides on their own post.
- **Once a person let a post stay, our AI never hides it by itself again.** That is `Leave it up`, `Put it back`, or a "look again" that changed the call. Saved as it was, nobody is asked about it. Saved again after that, what is bad gets a card and stays up, as nothing can tell whether the words are the same.
- **A post that already has a card when the switch goes on stays up** until a person decides, and so does one whose writer is deleting their account.
- **After a person says no, "Ask us to look again" works as today**, once, answered by someone else. Names, lines and help messages join the list of what can be asked about. For a name or a line it is in their page's editor, under "We took your name down", and whoever looks again reads the words and why. A new name ends the ask. For a link it is on that link, as today. **Nobody can ask about a help message yet:** the ask keeps what they type, and a second person on staff reads the message. Today's Privacy page doesn't say so, so it waits for the same value as the lock (section 5). While the owner has a case about it, no staff member sees the ask, and its owner reads what they did before.
- **They don't have to wait for us.** They can pick a new name, line, link or picture right away. That closes the card. For a name, a line and an address it does so while the checks are off too, and the same words saved again aren't new. Over the hidden one, their page's editor says "We hid your name until a person looks. You can pick a new one now."
- **A hidden link keeps its title and its address**, and waits as one that our own rules hold. Held lists it once, on the AI's card. A new address ends the card. A new title doesn't, as the harm can be in the address: the card then shows the new title, and nobody can decide on it from a list with the old one.
- **Files already in a browser.** A browser keeps each public picture and clip for a year, and that stays so until `POST_LOCK_SINCE` opens: until then our server sends what it always did, and asks the database nothing more for a clip. So someone who already had a file that is hidden or locked can go on seeing their own copy until its time is up, and nothing we send takes it back. Nobody else gets it: our server refuses it from the hide, and a clip's sizes from their deletion, which is the first thing after a lock.
- **From the day that opens**, a browser keeps each one for an hour. For a day after that hour it shows its own copy at once and asks us behind it (`stale-while-revalidate`), so nobody waits for that question. Someone who already had a file can then see it once more, up to a day after the hour. A copy from before that day still lasts its year.
- **What that costs, and the cheaper way (not built).** Each file a person still sees costs one small request an hour, and each request for a clip's size or poster one more read of the database, which that person waits for. Cheaper: keep the files in [our Worker's own cache](https://developers.cloudflare.com/workers/cache/) for a long time, with an hour only for browsers, and have the lock empty the file's addresses there (`cache.purge` with their tag). A file from there costs no run of our Worker and no read, so it can be faster than today. It needs `cache.enabled` in `wrangler.jsonc`, answers sent whole for that cache to cut into ranges, and a separate entrypoint for public files, so that a private answer can never be kept. It needs no new key and no new permission. Emptying a Cloudflare zone's cache instead would need a new API token that may purge, which is the owner's to allow. Neither way reaches a copy in somebody's browser.

**Someone who may hurt themselves** is not a harm to hide. The post stays up, nothing is taken away, and the writer is not in trouble. Staff get a card that comes before every other. Only possible harm to a child comes before it, and that is the owner's. It is listed from 50, and saying that it is about a game doesn't lower it: a false alarm costs a minute. If the same post also breaks a rule, that answer counts on its own. The free checker knows `self-harm` and `self-harm/intent`, for words and pictures, so this goes on after the stop ([Moderation](https://developers.openai.com/api/docs/guides/moderation)). What staff do is in section 20.

## 5. Possible harm to a child

The owner's rule: "we lock the file, quarantine, and report". Slice 8 built the locked store, the owner's room and the report number. This adds one thing: **the AI may press the lock.** And a person may press it on a post, as they do on a picture.

- **When:** 50 or more on the child question, or **the checker refuses a picture or a clip, or any question about one**, or refuses the child question about words. The question about someone hurting themselves is asked for that person's sake, so when it alone is refused, staff get that card and the picture stays up. A refusal is a warning and never counts as "fine". Any other refused question goes to staff. The free checker's `sexual/minors` flag on words goes to the owner.
- **A person can lock a post too**, whoever may decide on it, in Held or on a report. One press and one question hide it, keep its words and open the owner's case, by the same path as below. It has no switch, and once it is open it works with every check off. It locks only the words the person read: a post that was changed since says so and stays as it is. Its reports and its card in Held stay open, so staff decide on it as usual if the owner says it isn't harm. Until there is a case, nobody can put it back. After a "not harm", a person can lock the same words again, and that is a case with a copy of its own. A name, a line or a link with a card in Held has the same press. So has a private message, on its report and on its card in Held. The server refuses it for a message that nobody reported and our AI didn't flag.
  **Closed until the Privacy page covers it.** The page says nothing yet of the words and details that this keeps, so for now there is no lock on a post, a private message, a name, a line, a link, or a clip or a picture of a game or in its store, in production or on a preview, and the server answers 404. `POST_LOCK_SINCE` in `src/lib/server/post-lock.ts` is the one value that opens it, in the commit that makes those words live, and a test holds the two together: the words have to name each of those. It isn't the `privacy` wait of the switches, because that opens on a preview. Until then the buttons of a post say to take it down, or keep it hidden, and to tell the owner. Those of a name, a line or a message say to leave it as it is, as nobody can read one again once it is down, and those of a link say to send its address to the owner first. Under a game's clips and pictures it says to press nothing and tell the owner. The lock for a person's own photo and banner doesn't wait for this. Our AI's own lock goes by its switch.
- **Then it is never sent again**, to the checker, the free checker or anyone else.
- **Pictures** move to the locked store through the code that exists. The page has none. No one else on staff can open it, the person can't delete it, and the purge leaves it.
- **Words** are hidden, and a copy goes into the locked store as a small text file, with a case like a picture's. So deleting the post changes nothing. The post is hidden first. Then the copy is written and read back, in one fixed place for each version of a post, and then the case is opened, with the time of the hide. So a store that is slow or down leaves nothing up and holds nobody up, and trying again makes no second copy. A copy that no case points to is taken away once nothing waits for it.
- **Words are never lost on the way.** When a post was changed or deleted before we could lock it, the owner still gets a case with the copy. New words stay up, get a look of their own, and are for staff like any others. If the old words come back while the owner has that case, open or reported, the post is hidden with nobody asked, and a case of its own holds it. Until a case is there, the words wait on the to-do row. Nothing else keeps words there.
- **Taking a file away in time changes nothing.** The rule is "we lock the file, quarantine, and report", so no picture or clip our AI looks at can go unheard. When possible harm is found in one that its owner took away meanwhile, and no case has it, the owner gets a case all the same, with who and when. It has the file when that is still stored. Else it has what our AI was sent: the picture, or a clip's stills in one file, without its sound. It gets what was sent only once the file is really gone: while our store can't copy a file that is still there, nothing is given up and the next run tries again. When a run stopped between and nothing is left, the case says that there is nothing to show. Such a file never goes back: "This isn't harm" keeps it locked until the case is cleared. An undo is refused for a file that ever had a case. Its owner hears nothing.
- **Nothing deletes the only copy.** A lock is kept before its file has moved. So when a game is thrown away, when an account is deleted and when an undo runs out, a locked file whose move isn't over stays. All else in the folder goes. The move, or the hourly job, then takes that last one away. The same goes for a clip or a picture of a game that the AI looks at now, and for one with possible harm that has no case yet: taking it out, replacing it, sending the game back, throwing it away or deleting its maker's account writes down that it still has to go, and the hourly job deletes it once nothing needs it. A copy of a taken file that no case points to, as a run stopped halfway, goes to the owner while its harm waits, and is deleted when none does.
- **The case says where it was:** the game's name, the post's address on Ruken and the words it answers, next to what we know about the person. The clearing after 7 days takes those too.
- **Clips and pictures of a game:** the file comes out of the game, and no size of a clip is served from that moment. A person can lock one too, in To check or on the game's report. One that isn't harm goes back in its game, and not to Held. The staff spec has the rest (section 5.5). For a clip the original is locked. Every clip has one today. If Slice 10a has already deleted it, the largest size is locked instead, which that slice adds. Slice 10a says today that the AI "never locks one". For possible harm to a child, this replaces that.
- **The owner sees it first**, at the top of their Desk. They open it, then report it, or say it was a mistake.
- **A mistake** goes to Held and stays off the page until someone lets it show. Words go back up at once, because the owner has read them. **Nobody can say that words or a picture aren't harm before they open them.** The page has no button for it until then, and the server refuses it from anyone who hasn't opened that case's words or picture. A press that couldn't open them doesn't count. Seven days later our locked copy and our copy of the person's details are cleared, unless another case about them stands. The owner said yes to that on 2026-12-23, and it is on `main`. An AI will make more of these mistakes than people do.
- **What "back up" means for words.** The post shows again just as it was, whether or not its writer has a page. What else our AI said of it still counts: staff get the card it would have had. If staff took it down too, our AI hid it for another reason, or the owner reported another case about it, it stays down for that. If it was changed before we hid it, it stays as it is, and the case says whether it says those words again. If its writer deleted it, nothing goes back up, and our copy goes with the details after the 7 days. The case says which of these it will be before the owner presses. If they report it after all within the 7 days, the post is hidden again, whatever it says by then. When it says something new, we lock a copy of that too, as a case of its own. A post that was changed before we hid it is hidden by a report, late or not, only if it says the reported words again. A link that comes back with another title than the one we read gets a look of its own.
- **The writer sees "We're checking this post"** where their words were, with no reason and nothing that hints at one. The owner chose that on 2026-12-23. They get no "Ask us to look again". Every other post that our AI hid and nobody has decided shows the same line and sends the same notice, so neither says anything. If the owner reports the post, the line stays as it is, because a change would be a hint. That was settled on 2026-12-23. One difference is left: the writer of a reported post never hears a decision. If the owner says it isn't harm, the post comes back, and its writer is told so, as for any other.
- **The case says who locked it**, our AI or a person, and what it is: a review, an answer, a topic or a reply. Its words show after a press, as plain text: nothing in them is drawn, followed or run. They aren't part of "Copy all of it", and they go when the page is left.
- **The record has a line for each lock.** Only the owner sees one that our AI made, on the screen and in the file that staff can save. A lock that a person made shows to everyone who reads the record.

An AI's guess is not proof. Whether it starts the legal duty to report is not ours to say. [The law](https://www.law.cornell.edu/uscode/text/18/2258A) asks for a report "as soon as reasonably possible after obtaining actual knowledge", and says to keep what was reported for a year. So the owner should look the same day. Nothing pings a phone today. A text to the owner can come with Slice 11.

## 6. Clips

No video model is needed. **A clip is looked at as still pictures and as words.**

1. The clip is uploaded and the encoder makes its sizes, as now. It already runs `ffmpeg`. While the looks are on, it then also makes **one still a second**, up to 432 pixels on the long side, and a small sound file. It does that by itself after the sizes, so a clip whose stills can't be made still plays.
2. The hourly job adds a to-do row for each new clip that has its sizes, and for each new picture in a game, while the looks are on and its maker is an adult. It isn't done as the sizes are recorded: many places record them, and the word is only advice. So it can take an hour or two to be there. Each file is asked about once while its answer is kept, which is 90 days, and never after a lock. A picture that only a piece of news has, and a banner that was let in within the hour, wait for a look too. Nothing says when a banner came, so once its answer is gone, one is asked about again when its game changes. The stills and the sound are kept privately until the look is over, then deleted, and after a day when nobody asked for them.
3. The sound becomes words, with `gpt-transcribe`. Then one call sends all the stills in order, with the words, and asks the questions. Nothing is given a public address. Those are two calls, of up to 10 and 20 seconds, which is too long for what runs after an answer. So only the hourly job looks at clips. The words are kept nowhere. When the sound is refused, that is a refused clip (section 5). When nobody can make it out, our AI is never more than not sure.
4. **A maker's clip** already waits for a person. The AI's word sits beside it. If the AI hasn't answered, the person decides without it. The same goes for a picture of a game. Our AI hides neither, and makes no card about one: its lock for possible harm to a child is the only thing it does by itself.
5. **A fan clip** stays private until its check ends. With no answer, a person looks. Slice 10a's rules hold: the AI passes only clear ones, and a person sees a creator's first clip, every unsure one, every look again, and everyone under 18.

**Is that as good as a video model?** For what is seen, about the same: Gemini also takes [one frame a second](https://aistudio.google.com/docs/video-understanding) unless told otherwise. For what is heard, it is weaker:

| It can miss | What we do |
|---|---|
| Something shown for less than a second | The same with Gemini. Reports |
| Music, a scream, a tone of voice | Words don't carry them. A person checks every maker's clip |
| Movement that no single still shows | The stills go in order. A person watches when it isn't sure |

**So the AI can't answer Slice 10a's question "is the music fine".** Until something can, no fan clip passes on the AI's word alone. OpenAI has a model that hears ["speech, music, and background sounds"](https://developers.openai.com/api/docs/guides/audio-understanding), at about 1 cent a minute. Slice 10a can try it when it opens uploads.

Slice 10a's own rule also holds: no AI passes a clip alone until a matching service is chosen (section 10).

## 7. Money

### The hard stop

Today the cost is counted after the call. Instead, **money is set aside before each call**.

1. Work out the most the call can cost. For words: one token for each byte we send. For a picture: 5,000 tokens. We always ask for `high` detail, which stops at about 3,000. The default has no such stop. For a clip: 5,000 tokens for each still too, plus the questions, and the sound's minutes, rounded up. Stills go at `low` detail, and one should count for about 240. OpenAI's [picture page](https://developers.openai.com/api/docs/guides/images-vision) says what `low` stops at for its other models and doesn't name `gpt-6-luna`, and for some of them `low` counts for more than `high`. So a still sets aside as much as a picture until Unit C measures one. A call over 272,000 tokens [costs twice as much](https://developers.openai.com/api/docs/models/gpt-6-luna), and we count that.
2. In one short transaction, under the lock that guards the limit, add an `AiHold` row only if `spent + every hold + this one` is within the limit. Spent and holds are read in one statement, so a call that ends in that moment is never missed.
3. Make the call.
4. Write the real cost and remove the hold, together.
5. If the call timed out or failed on their side, or the Worker died, the whole hold is counted as spent. We found no page that says OpenAI doesn't bill those. A hold left by a dead Worker is counted the next time money is set aside, once it is 15 minutes old. A call turned away at the door (401, 403, 404, 429) costs nothing.

So any number of calls at once stay under $25. If OpenAI ever counts more than we set aside, the whole cost is counted, even when the call was already counted as lost. That kind of look (words, pictures and clips, or the staff AI) then stops by itself, the record gets a line, and the owner's Desk says so. It starts again when the owner presses `Try again`. A changed limit doesn't start it, since more money doesn't make a wrong price right. Calls already out at that moment still end and are counted, so the month can pass $25 by what they cost over.

**Nothing that costs money can skip this.** `settle` is the only way to count a cost, and it needs money set aside first. Slice 8's own picture and link checks can't be a paid service any more: a paid one goes through the Looker.

A run of the staff AI counts in the day and the month it began in, even if it goes past midnight.

The staff AI's other calls use the same holds and the same $25. They stop with the day and the month, and not at the words' 80%. The limit is Slice 8's: only the owner can raise it, and staff can ask.

### The lower stops

| Stop | At | What stops |
|---|---|---|
| One day | $2.50, a tenth of the month | Everything until tomorrow, so a flood can't use up a month in a day |
| Words | $20, 80% of the month | Words, names, lines and links. **$5 is kept for pictures and clips** |
| Month | $25 | Everything that costs money, until the 1st |

Pictures come last because nobody can search for a bad one, and they can do the most harm.

**After one of our own stops, the free checker goes on.** (Section 8 has what happens when OpenAI turns us away.) Words and pictures still get a look at no cost. It knows fewer of our reasons, so it lists and hides nothing, with one exception: words that may be harm to a child are hidden and locked, as after a paid look. A clip waits a day for money, and a person decides without our AI. The owner's outline said that checking stops at $25. Every check that costs money does.

When money comes back, looks still waiting from the last 24 hours are done. Older ones close as "not looked at". Staff see the count.

### What it should cost

Questions are about 900 tokens. A post with its context adds about 150, and a picture 1,229. A 30-second clip adds 30 stills at 135 each, and about 200 for its words.

| One look | Tokens | Cost |
|---|---|---|
| Words | 1,050 | $0.0001 |
| A picture | about 2,130 | $0.0002 |
| A 30-second clip | about 5,130, and half a minute of sound | $0.003 |

**Quiet** is 10 posts each, a picture for every other person, and a clip for 1 in 20. **Busy** is 40 posts, 2 pictures, and a clip for 1 in 5.

| Active people in a month | Quiet | Busy |
|---|---|---|
| 100 | $0.13 | $0.52 |
| 1,000 | $1.29 | $5.18 |
| 10,000 | $12.95 | **Would be $51.78, so it stops at $25** |

In that last box, words move to the free checker after about 12 days, and pictures and clips near day 27. At the busy rate, words begin to move there before the month ends at about 3,900 people.

**Keeping part of a call won't halve it, as we first hoped.** OpenAI charges a tenth for a part that repeats, but only for what comes before the questions, and only over 1,024 tokens ([Decisions](https://developers.openai.com/api/docs/guides/decisions#reuse-shared-input-with-prompt-caching)). Our questions are most of a call. Left alone, OpenAI also charges [a quarter more](https://developers.openai.com/api/docs/guides/prompt-caching) for what it keeps, which a picture is big enough for. So Unit B turns it off. Unit K can try the long wording ahead of the post.

The same busy months elsewhere:

| | 100 | 1,000 | 10,000 | Worked out from |
|---|---|---|---|---|
| Claude Haiku 5.5, with no sound | $0.69 | $6.87 | $68.68 | [$0.10 in and $0.50 out](https://platform.claude.com/docs/en/about-claude/pricing) for a million tokens, 100 tokens out for each look |
| Gemini Decision 2 | $0.48 | $4.80 | $48.02 | Its price above, and 300 tokens a second for a clip |
| AWS | $2.44 | $24.36 | $243.60 | $0.0003 a post ([300 characters is the least it charges](https://aws.amazon.com/comprehend/pricing/)), [$0.001 a picture](https://aws.amazon.com/rekognition/pricing/), $0.10 a minute of [video](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRekognition/current/us-east-1/index.csv) and $0.0036 of [speech](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/transcribe/current/us-east-1/index.csv) |
| Azure, with no sound | $2.10 | $21.00 | $210.00 | $0.375 for 1,000 texts and $0.75 for 1,000 pictures ([price list](https://prices.azure.com/api/retail/prices?$filter=contains%28productName,%27Content%20Safety%27%29)), a clip as 30 stills |

AWS doesn't say whether the plain transcript is charged on top of its speech check. If it is, 1,000 people come to $24.96. Our own stop holds at $25 with any of them.

These are estimates. The posting numbers are guesses, as Ruken has no members to count yet.

## 8. When the checker is slow, down or refusing

The person who posted never notices. Their post is already up.

| What OpenAI does | What we do |
|---|---|
| Slow | Stop waiting after 8 seconds for words, 15 for a picture and 20 for a clip |
| 429 for going too fast, or 500, 503, 504 | Once more after 2 seconds. Then after 1 hour, 2, 4 and 8, and a last time at 24 hours |
| Five failures in a row | The paid looks rest for 10 minutes, so timeouts don't eat the money, and the free checker goes on. Five refused or unreadable calls in a row count too, so a change at OpenAI can't lock or list everything. Those count only when they are about more than one person's posts, so nobody can stop the looks alone. The owner's Desk says so for a day. While it goes on, the Desk is told again each day, also when only one person posts |
| Still nothing after 24 hours | Words close as "not looked at", and so does what is in a game. A picture on someone's page goes on the staff list |
| 429 because the credit or a spending limit is used up | The paid looks rest until someone presses `Try again`, and the free checker is asked. It uses the same account. We don't know yet whether it answers one with no credit: we check that once, before the switch goes on. If it is turned away too, nothing checks new posts, and the owner's Desk says so in a red line at the top that leads to Our AI. It shows only while the full check can't run either, and goes by the newest answer of the free checker that says anything about our key or our credit: a slow one says nothing of those. So it is gone once something looks again, once the checks are off, and at once after `Try again`. After a day with no post to look at it goes too, but not while the paid looks rest. The red line names no button, because it leads to Our AI, which has it. Anything else our AI stopped by itself is in a card of its own on the Desk, "Our AI", which names the button as Our AI does: "Try again: posts" |
| 401 or 403, a bad key | The paid looks rest in the same way. The free checker uses the same key, so it is turned away too, and the Desk says that nothing checks new posts |
| Nothing, as the checks are on and there is no key at all | The Desk says that nothing checks new posts, and why. Set up says "Not working" |
| 404, a model it can't use | The paid looks rest in the same way. The free checker has a model of its own, so it goes on |
| 400 that names the part of our call that was wrong | Our own mistake. Close it, and count it in Our AI. With a picture or a clip, a name that starts with `input` is where the picture was, so it is the row for no reason we know |
| 400 for a rule of theirs, or `invalid_prompt`, or a refused question | A refusal: section 5 |
| 400 for a picture or a clip, with no reason we know | A refusal too. OpenAI may block a picture and give no code, so the owner sees it before anyone else |
| 400 for a picture it says it can't open, or for words, with no reason | Not sure. Staff look |
| An answer we can't read | The same |

Both kinds of 429 look alike, so we read `error.code`. `rate_limit_exceeded` and `slow_down` mean too fast. `credit_balance_exhausted` and the codes ending in `_spend_limit_exceeded` mean money ([Rate limits](https://developers.openai.com/api/docs/guides/rate-limits)). OpenAI says `invalid_prompt` "can mean a policy block or an input error", and that a 400 may come with no code ([Error codes](https://developers.openai.com/api/docs/guides/error-codes#fix-http-400-errors)). We never read its message.

**Changing company later** is one new file, one new secret name (`ANTHROPIC_API_KEY` for the runner-up) and the examples run again. The questions, the levels and the screens stay.

## 9. What is sent, kept and logged

**Sent:** the words, with phone numbers, emails and birth dates blotted out; what kind of post it is; the game's name, age rating and kind; for a reply, the talk's title and the words it answers; a copy of the picture with the hidden details a phone writes (place, time, device) taken out; a clip's stills and its sound. With a game's clip or picture go the game's age rating and kind, and not its name.

**Never sent:** anything by someone below the age at the top of this document, the name of a game whose maker is below it, who wrote it, their account, `@name`, phone, address, age, internet address, or the file's address. A name goes only when the name itself is what we check. People can still write their own name inside a post or show it in a picture, and we can't catch every one.

| Kept by us | How long |
|---|---|
| The to-do row: which post, the fingerprint and the numbers. No words, but for possible harm to a child until the owner has a case | 90 days, or longer while the owner's case about the post is open. Those words, until the case is there |
| A flag: which post, the reason, what staff decided | 90 days after the decision |
| A hidden name or line | With its flag, so a "look again" can see it, and until someone who asked for one has an answer. Cleared at once if it is put back or there is a new one. While the owner has a case about it, it stays |
| The call: when, what it cost, the reason code, a code for the post | For good, as every AI call today |

OpenAI keeps its copy for up to 30 days, and longer if the law asks or to protect someone. It offers to take a code for each person, so that it can warn us about one and not all of us. We don't send one: it would let OpenAI tie one person's posts together. The owner can change that.

**Logs and error reports never hold** the words, the picture, the file's address, a name, OpenAI's message or what we sent. Only the kind of look and the kind of failure. Cloudflare's logs stay off. A test puts a marker in a post, makes the checker fail, and looks for the marker in everything Sentry would get.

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

**A third kind of tool finds new pictures, not known ones.** OpenAI has a [classifier](https://developers.openai.com/api/docs/guides/csam-classifier) for images "that may contain child sexual abuse material". It is free, and only for "approved organizations". It gives a signal, not proof, and "doesn't automatically report content to authorities". With approval, every new picture could go to it first. It doesn't replace a matching service.

This is a small unit of its own once a service says yes. The owner applies to all three. It isn't in the units below.

## 11. What staff see

- **Held** gets one more part: "Our AI wants you to look". Each card has the post, what it answers, the reason, how sure, whether it would have hidden it, and `Take it down` or `Leave it up`. "Sure" is one it would have hidden, and those come first. Then the longest wait. A post that is reported, or that our AI hid, waits in that list alone, and one decision ends both. A post that the owner has a child-safety case about isn't in Held at all, and nobody else can decide on it. Someone who posted more than our AI looks at in full has a card of their own, with `I've looked`, and it never falls off the list behind the posts. A name, a line or an address has a card in the same part, also when our AI hid it: `Leave it up` or `Take it down`, `Put it back` or `Keep it hidden`, and for an address `I've looked`. A person who decides that a name or a line stays down leaves its words on the card for 90 days. After that only what stands in for it is left. A picture that is up has a card there too, blurred until pressed, and one that our AI hid waits among those a check held. Once Unit M is on, someone who may hurt themselves comes before all of them.
- **Which button stands out on a post:** `Take it down` when our AI is sure that it breaks a rule, `Leave it up` when it is sure that it doesn't, and neither when it isn't sure, when it gave no answer, or while it rests. `Take it down` always asks why. On a reported post, what our AI said after the report goes before what it said when the post went up.
- **A post has the lock that a picture has** (section 5), once the Privacy page covers it. `Lock it: it could harm a child` comes first among its buttons, in red words with a red line round them, in Held and on a report. It asks once. The card that asks why a post comes down says to go back and press it. A review of stars alone has no words, so it has no lock. Nor has an ask to look again: that post is down already.
- **A game's case**, in To check and on its report, has our AI's word under each clip and picture, above the lock: "Our AI: Looks fine", "Our AI: Not sure · Something else", "Our AI: Breaks a rule · It's too gory" or "Our AI hasn't looked." A clip that looks fine says too that our AI can't hear music. While possible harm to a child still waits for its lock, it says "Our AI: This could harm a child. Lock it now.", and leaves out the last three words until that lock opens. Whoever may not lock there, as it is their own game, sees no word. One our AI wasn't asked about has none.
- **A report** shows what the AI said when the post went up, from a full look at the words as they are now. The free checker's "fine" isn't shown: it knows too little.
- **Our AI** gets: spent, set aside and the limit; which stop is on, and when only the full check of new posts has used up its share; looks today; how many were not looked at, which counts those that were given up or skipped, and those the checker refused or gave no answer we could read; how often staff agreed; and, while it may hide or once it has, how many it hid in the last 30 days and how many of those staff put back.
- **The Desk** says when checks have stopped, and why, in a card called "Our AI" whose button goes there. When nothing at all checks new posts, that is the red line in section 8, and the Desk doesn't say that nothing is waiting. In Our AI the same words come first in the first card, in red.
- **Set up** says in "Is everything working?" who checks new posts: nobody, the free checker alone, or both. It says so in red when the checks are on and nothing looks. While our own data doesn't answer, it doesn't say that people can still report posts or that new pictures show, because both are kept there. It also gets four switches. All start off, only the Owner can press them, and each press is on the record.

| Switch | What it does | Can't go on until |
|---|---|---|
| `ai_looks` "Check new posts" | Looks at everything marked "in". Lists. Locks possible harm to a child | There is a key and a limit, Unit H is done, and the Privacy lines are live |
| `ai_look_messages` "Check help messages" | Adds the private messages | `ai_looks` is on and its Privacy line is live |
| `ai_look_hide` "Hide clearly bad posts" | Allows the hide | `ai_looks` is on. Before section 3's "Ready", it takes a reason |
| `ai_look_care` "Look for people who may need help" | Asks whether the writer may want to hurt themselves, and gives staff a card | `ai_looks` is on, the owner said yes to section 20, and its Privacy line is live |

What waits for a unit or a Privacy line is one short list in `src/features/record/look-gates.ts`. Each unit takes its own word away. **While a switch waits for anything there, it counts as off, whatever its row says.** So it isn't only the press that is refused: nothing is asked either. The preview's made-up checker sends nothing to anyone, so there the list doesn't count. A switch that can't go on yet is no button: it says what it waits for. Turning `ai_looks` off turns the others off too, each with its own line in the record, and turning it on again brings none back. Leads see all four and can't press them, so in Our AI their button reads "See the switches".

Slice 8's own switches for games and reports count as on when they have no row. So **the new key goes to a new port and never to the old one.** Otherwise adding it would start sending games back that same minute.

### Words for hiding by itself

Unit E brought these. They are in `src/lib/words/`.

| Where | Words |
|---|---|
| Our AI, in "Alone", while it may hide | "It may hide a clearly bad new post until a person looks." It comes before "It does nothing else by itself." |
| Our AI, in "New posts" | "Hidden in the last 30 days": "24. Staff put back 1" |
| The Desk and Our AI, once it stopped itself | "Our AI stopped hiding new posts. Staff put back more than 1 in 10 of what our AI hid. It still lists them in Held." · For the owner: "You can turn hiding on again in Set up." |
| Set up, on that switch | "Off since ... · by itself: "Staff put back more than 1 in 10 of what our AI hid"" |
| Held, after `Keep it hidden` on a post nobody reported | "It stays hidden. We told the writer why." |

### Words from the design review

The review of the screens on 2026-12-23 asked for these. They are in `src/lib/words/`.

| Where | Words |
|---|---|
| The Desk and Our AI, while nothing looks at new posts | "Nothing is checking new posts" |
| Our AI | "It hides a new post that could harm a child, and the owner decides.", but not while nothing checks new posts · "The free checker looks at new posts until then." · "Add credit first." · "Try again: words", "Try again: pictures and clips", "Try again: helping staff", "Try again: posts" |
| Set up | "The AI for games and reports is resting, so its three switches do nothing yet." · "Checks of new posts": "Not switched on. People can still report posts", "Not working. People can still report posts", "Only our free checker for now" · "Let our AI hide clearly bad posts?" |
| Held | "Our AI wants you to look" · "These are still up, unless a card says that it's hidden. The most serious come first." · "We don't hide an address. If it breaks a rule, act on the account." · "Someone else has looked." · On the card of someone who posted a lot: "This account is gone." |
| The lock on a post | "Lock it: it could harm a child" · "Could it harm a child?" · "We hide it and keep its words, so nobody but the owner of Ruken can read it. We don't tell the writer why." · "Yes, lock it" |
| Over the buttons of a post, and on the card "Why take it down?", until there is a lock | "Could it harm a child? Copy its address, take it down, then tell the owner now.", with its address under that. Once it is down, that address opens for the owner alone, to read and report it. On a post that is hidden already: "Don't press these. It stays hidden. Tell the owner now.", because the owner can read it in Held until someone decides. For the owner: "Could it harm a child? Copy its address, take it down, then report it to the national tip line. You can still open that address." On one that is hidden already: "Don't press these. It stays hidden. Report it to the national tip line now." |
| On the card "Why take it down?", with a lock | "If it could harm a child, go back and press "Lock it: it could harm a child" instead." |
| The page of a post that staff took down, with a lock (`t3/ai-looks-h19`) | It opens for anyone who may decide on it, and not for its writer. Each opening is a line in the record, among those who looked at details: "Theo opened a review of Bog Bash while it was down". One that is locked shows nothing and writes none: only the owner reads it, in Child safety. "If it could harm a child, lock it. Then the owner gets its words, even if its writer deletes it.", with the lock and no other button. The card that asks: "We keep its words for the owner of Ruken, even if its writer deletes it. We don't tell the writer." When it is locked: "It's locked already. The owner decides on it. Nobody else on staff can open it now." When it was deleted: "It's deleted. Staff took it down, and it was deleted after that, so there's nothing left to lock. If you read something that could harm a child, tell the owner now." The owner has their own lines. A wrong lock leaves it down, as staff had taken it down |
| A report on a post | "What our AI found after the report" |
| A child safety case about a post | "Our AI hid this. Nobody else can see it now." When a person locked it: "This is hidden. Nobody else can see it now." · "If you think it isn't harm, show the words first." · "Put it back up" |
| Any child safety case | "Was it up before": "Yes" or "No" · "If you think it isn't harm, show the picture first." · "Close the account for good" |
| How we do it, Held | "A post or a picture our AI wants you to look at is still up. Leave it up unless it breaks a rule." · While the lock is shut: "Could a post harm a child? Copy its address, take it down, then tell the owner now. Copy only the address, never the words. If it's hidden already, press nothing: it stays hidden. Tell the owner now." · "Could a name, a line or a help message harm a child? Leave it as it is, and tell the owner now. Copy its address if you see one." · "Could a link harm a child? Don't open it. Send its address to the owner, then keep it out." · With it open: "Could something here harm a child? Press "Lock it: it could harm a child" on its card." · "Never open a link that could harm a child. If its card has no such button, send its address to the owner, then keep it out." A link has the button when our AI made its card. One that only our own rules hold has none |
| Where the lock is shut | On a post that is up, over its address: "Could it harm a child? Copy its address, take it down, then tell the owner now." · On a hidden one: "Could it harm a child? Don't press these. It stays hidden. Tell the owner now." · On a name, a line or a private message: "Could it harm a child? Leave it as it is. Copy its address, then tell the owner now." · On a card that can't take it down: "Could it harm a child? Copy its address, then tell the owner now." · For the owner: "Could it harm a child? Copy its address, take it down, then report it to the national tip line. You can still open that address.", "Could it harm a child? Don't press these. It stays hidden. Report it to the national tip line now." on a hidden one, and "Could it harm a child? Report it to the national tip line first. Then take it down." on a name, a line or a message · Under a game's clips and pictures: "Could a clip or a picture harm a child? Don't press anything here. Tell the owner now." · For the owner there: "Could a clip or a picture harm a child? Don't save it. Write down whose game it is. Take the game down, or send it back if it isn't out yet. Then report it to the national tip line." |
| Where someone writes a help message, while our AI checks them | "Our AI checks messages for scams and harm to a child. It can hide one like that, and then Ruken staff see that one." While a scam wouldn't be hidden (`ai_look_hide` is off, the paid looks rest, or the money is used up): "Our AI checks messages for harm to a child. It can hide one like that, and then Ruken staff see that one." With nothing that checks them, neither shows. The line over it never says "only": "You and <maker>'s team see this. Ruken staff see it if one of you reports it." |
| A child safety case about something its owner took away | "They took this away while our AI looked at it. We kept it." · "They took it away, so it doesn't go back. It stays locked, and we delete it with the details." · Of a clip: "The clip itself was gone. These are the pictures our AI looked at, one for each second of it." · With no file: "They took this away while our AI looked at it, and its file was gone before we could keep it. There's nothing to show. You can still report who it was, and when." |
| A maker's reviews | "Your answer: We're checking this post" |

## 12. What is reused, and what is new

**Reused:** the held rows and their screens, `hideReview` and `hideTalk`, the notices, "look again", the locked store and the owner's room, the monthly limit and its lock, `AiCall`, `StaffRecord`, `blot()`, the spot checks, `runInBackground`, the hourly job.

**New code:**

| Where | What |
|---|---|
| `src/lib/server/looker.ts` | The port, with `off` and a `fake` that reads marker words |
| `src/lib/server/openai.ts` | The only file that calls OpenAI: decisions, the free checker, transcripts |
| `cloudflare/encoder/` | One still a second and a sound file, in the run that exists |
| `src/features/record/` | `wantLook` (the to-do row), `setAside` and `settle` (money). Low down, so every feature can use them |
| `src/features/looks/` | The questions, the levels and the runner. It sits above reviews, talks, help, profiles, games and childsafety, and below staff |

**One migration, `ai_looks`**, with three new tables and nothing else touched. A child-safety case needs no change: its kind and who locked it are plain text, so it can hold `words`, `clip` and `ai`. Words are text with a check, not enums, so a later kind needs no change.

| Table | Holds | Notes |
|---|---|---|
| `AiLook` | `kind`, `thingId`, `personId`, `state` (`waiting`, `done`, `gave_up`, `skipped`), `round`, `tries`, `dueAt`, `leaseUntil`, `said` (the fingerprint), `scores`, `aiCallId`, `at`, `doneAt` | One row for each thing. An index on what waits. `scores` holds words only while they could be harm to a child and have no case |
| `AiFlag` | `kind`, `thingId`, `personId`, `aiCallId`, `reason`, `wouldHide`, `hid`, `kept`, `said`, `at`, `decidedAt`, `decidedById`, `decision` | One open row for each thing. `kept` holds a hidden name or line. An index on `said`: each look first asks whether staff once let the same words stay |
| `AiHold` | `month`, `micros`, `lane`, `at` | Gone when the call is settled |

It follows Slice 8's rules: a lock timeout, creates only, and a rollback file that refuses while rows exist. An older Worker ignores all three. The purge deletes a person's looks and flags, once none of them still waits for a case.

## 13. Done means

1. The look never runs before the person has their answer. Saving a post costs one more row and nothing else.
2. Killing the Worker at any step between the post and the answer loses no look.
3. Fifty calls at once, with room for ten, make ten. Spent plus set aside never passes the limit at any moment.
4. A crash after the call counts the full hold.
5. At $20 paid looks at words stop and pictures go on. At $25 every paid look stops, and the free checker lists, and hides only possible harm to a child. Reports, staff and "look again" work.
6. An edit, a delete, a person's decision or a lock during a look always wins over the AI. One thing is stronger: an answer of possible harm to a child. The owner always gets those words, and only their "not harm" ends it. It hides only a post that still says them, or says them again.
7. A post a person put back is never hidden again while its words stay the same.
8. With the hide switch off, only possible harm to a child is hidden.
9. A refusal is never "fine", and a picture under suspicion is never sent again.
10. No picture, banner or link of someone under 18 is sent, nor what is in their games, and nothing at all by someone below the lowest age where they live. The name of a game made by such a person stays out too. No account, phone, address or `@name` is sent, for any kind.
11. Nothing on the list of what logs must not hold reaches Sentry.
12. With no key, production makes no call and writes no row, and Slice 8's own AI stays off when the key is added.
13. Only `openai.ts` names OpenAI's address. Only `root.ts` reads the key.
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
  H --> M[M Someone who may hurt themselves]
  D --> M
  E --> F[F Names, lines, links]
  C --> H[H Harm to a child]
  H --> G[G Pictures and banners]
  E --> G
  E --> I[I Help messages]
  B --> J1[J1 Stills and speech]
  H --> J2a[J2a The lock for game clips and pictures]
  J1 --> J2b[J2b Looking at game clips and pictures]
  J2a --> J2b
  F --> L[L Privacy, and on]
  G --> L
  J2b --> L
  J2b --> N[N The store's extras]
  N --> L
  K --> L
```

| Unit | What | Lines | Design? | Tests that must pass |
|---|---|---|---|---|
| **A** Money and tables | The migration and rollback. `setAside`, `settle`, old holds. The staff AI's calls use holds too. The purge | 850 | no | `.pg.ts`: done 3 and 4; a hold over a month's end; the limit lowered mid-call; the day's stop; rollback rehearsed; the purge |
| **B** The checker port | `looker.ts`, `openai.ts`, the questions, reading answers and refusals, the free checker. `root.ts` picks it. No call to OpenAI in any test | 900 | no | Unit: every answer and error in section 8 from saved made-up replies; what is sent, word for word; done 12 and 13 |
| **C** The runner | `wantLook` in reviews, answers, talks and replies. `lookSoon`, claims, the hourly sweep, tries, rest, the fingerprint, limits for one person. It skips anyone below the lowest age where they live, by the number in `countries.ts`. **That goes for everyone whose words are sent**: a reply carries the talk's title and the words it answers, so it checks the age of each of those writers too, and leaves out the words of any who are below it. It writes flags. It treats `over` from `setAside` as a stop, like the month's. **No caller ships without its switch.** Someone whose country or region isn't known counts as living where the age is highest, and someone whose age isn't known is left out. Possible harm to a child in words is hidden and locked here: a case, and a copy of the words that no address serves. The rest of what isn't fine only gets a card, whatever `ai_look_hide` says, until E. What a picture really costs is measured in G, which has the pictures | 950 | no | `.pg.ts`: done 1, 2 and 6; two runs at once; the same words twice; a flood makes one card, and the free checker looks at the rest; after the stop the free checker lists, and hides only possible harm to a child; a reply to someone below the lowest age goes without their words; a look meets an edit, a deletion, a staff decision and a purge at the same moment |
| **D** Staff list and switches | The new part of Held, Our AI's numbers, the Desk line, the switches that start off, the AI's word on a report | 950 | **yes** | Stories in every state; journey: `a Checker answers a post the AI wasn't sure about`; each switch refuses until it may go on. Also, **all of it before any staff AI that costs money is switched on**: `resting` and Our AI count only what is spent this month. Both have to count money set aside, the day's share and a kind that stopped itself, so the Ask box doesn't offer what `setAside` will turn down and Our AI doesn't say "working" for a kind that stopped. Words for each of those stops: today the Ask box says that the month's limit is used up even when the staff AI stopped itself. A `Try again` for each kind that stopped itself: today a changed limit starts them all again, and then it no longer does. The Desk's "Ruken AI stopped checking words" changes once the free checker goes on after a stop. OpenAI in the Owner room's list of services. Also a `Try again` for the looks, which takes the row `ai_looks_rest` away: they rest when the credit is used up or the key is turned away. The calls `look` and `look_free` carry no verdict of their own, so none is ever in the week's spot checks: staff judge those posts on their cards. **Written on `t3/ai-looks-d`, `-d2` and `-d3`, about 1,900 changed lines in all, with a review's fixes on `-d4`.** Left for others: what was put back (E), and the owner's yes to the screens. Set up's "Is everything working?" still says "Working" for a service that stopped itself, as before. Our AI and the Desk say that it stopped |
| **E** Hiding posts | Hide with no report. Never against a person's decision. The two notices' words. The switch that turns itself off. **Two lines staff read today stop being true with it, so they change here:** in Our AI, "It does nothing else by itself" has to follow the switch and say that it may hide a clearly bad new post, and in Held, "It stays hidden. We told the people who reported it." must not show for a post that nobody reported. **Written on `t3/ai-looks-h7`** | 700 | words only | `.pg.ts`: done 7 and 8; lock order against a report, an edit and a block; journey: `a clearly bad review is hidden, its writer is told, and staff put it back` |
| **F** Names, lines, links | Stand-in name, blank line, link titles, the page address. "Look again" for these. **Names, lines and the address are written on `t3/ai-looks-h8`, "look again" for names and lines on `t3/ai-looks-h9`, and links on `t3/ai-looks-h10`.** | 850 | **yes**, small | `.pg.ts`: a new name closes the card; put back restores it everywhere; journey: `a hidden name shows a stand-in until staff put it back, or its owner picks a new one` |
| **G** Pictures and banners | Look after it shows. Shown to held. **A picture past its daily limit gets a staff card, and never waits unseen.** Taking hidden details out of the copy. One-hour cache. Turning 18. **Written on `t3/ai-looks-h11`.** A picture that our AI didn't get to within a day, or can't read, gets a card too: "Our AI didn't look at this one, so a person has to." The hourly job finds who turned 18 in the last week, and has what they put up before, links too, wait for a look. A picture from before there were checks has no row that says when it was sent, so it isn't looked at | 850 | no: Held's screens fit | Unit: place data gone from JPEG, PNG and WebP; `.pg.ts`: replaced or removed mid-look; done 10. In `tests/features/looks/pictures.pg.ts` |
| **H** Harm to a child | After `t3/wrong-lock-clears`, which is on `main`. The AI's lock for pictures, which Unit G is the first to press. Words in a case: C locks them, and here the owner can read them, say it isn't harm, and see that our AI locked it. **`ai_looks` stays off until then, and until all of this is true too:** when the owner says that words aren't harm, the post shows again, whether or not its writer has a page (with no page there is no page row to hold, so `clearCase` takes their account `FOR UPDATE` instead); a post that staff also took down stays down after that; the words show as text, not as a picture; the maker can answer that review again; words that were changed or deleted before we locked them still get a case; the case says where they were; and a post that isn't harm gets the card for what else our AI said of it. **The writer sees "We're checking this post"**, with no reason and nothing that hints at one: the same line and the same notice as for every post our AI hid that nobody has decided, and no "Ask us to look again". Refusals. The owner's Desk | 850 | **yes**, small | `.pg.ts`: locked against a delete, a purge and a staff press; only the owner can open it; a picture locked by mistake goes to Held, and words go back up, for a writer with a page and for one without; both are cleared after 7 days. In `tests/features/looks/harm.pg.ts` and `tests/features/staff/child-safety.pg.ts` |
| **M** Someone who may hurt themselves | **Written on `t3/ai-looks-h12`.** After D and H. No other unit waits for it. The question and its level (section 3), the reason `self_harm`, and the free checker's two flags. Its own switch, `ai_look_care` "Look for people who may need help", starts off, is the Owner's alone, and needs `ai_looks` on. The card comes first in Held and on the Desk. It holds the guide's steps, the help lines and one main button that sends the message, in private. Staff can't write to a member today, and the database's list of notice kinds can't gain a word, so the message is kept as the card itself: once a person sent it, the inbox shows it from there, for the 90 days that a decided card is kept. **The card shows what a call to 911 needs.** Held shows a Checker no phone number and no state or province today. The number is on the account page, behind a reason, and no staff page shows the state or province that the member gave us. So the card gets one press that shows both to whoever may open it, with a line in the record that holds neither. Who was called and what was shared goes in a note on their account, which was there already, and the card says so. It also has the lock of section 5. `Leave it up` is for game talk, and reads `No message needed` when the post isn't up. A card is about a person: an edit, a deletion, a hide or a lock leaves it there, and staff see no words that only the owner may see. The guide is a page in How we do it. One Privacy line | 750 | **yes** | Unit: a post at 50 is listed, however much of a game it sounds, and never hidden for this; nothing is asked while the switch is off; `.pg.ts`: the message goes once, to its writer alone, with a line in the record that doesn't hold their words; the card comes before every other; the free checker's flags make one too; a Checker sees the number and the state or province after the press, and not before; journey: `a Checker writes to someone who may need help` |
| **I** Help messages | Hide one message. "Look again" for it. **Written on `t3/ai-looks-h13`.** A message that stays up gets no card, also when our AI wasn't sure or couldn't read it, so nobody reads it. The two exceptions are possible harm to a child, which is locked and the Owner's, and a clearly bad one that is hidden. While nobody has decided, both sides read "We're checking this message." "Look again" is there for one that staff took down after a report too | 550 | no | `.pg.ts`: with the switch off nothing is sent; an unsure answer leaves no card |
| **J1** Stills and speech | The encoder's stills and sound file. The transcript. They are deleted after the look. **Written on `t3/ai-looks-h14`.** Nothing asks for them until J2b. A clip that goes on after 61 seconds, or that has a part missing, counts as one our AI can't look at | 450 | no | Encoder: a tall, a wide and a silent clip; one still a second; no place or device left in them. Unit: a clip with no speech |
| **J2a** The lock for game clips and pictures | The lock, the case and the way back for what a maker puts in a game. A person can press it. **Written on `t3/ai-looks-h15`.** It has no switch | 900 | words only | `.pg.ts`: a locked clip and all its sizes answer 404, and a wrong one goes back where it was. Unit: a big file is moved in pieces |
| **J2b** Looking at game clips and pictures | A look in the hourly job, the word beside the game's check, and our AI's press of that lock. **Written on `t3/ai-looks-h16`.** A clip whose sizes were made while the looks were off has no stills, so it says that our AI hasn't looked | 1,000 | words only | `.pg.ts`: a game can be decided with no answer |
| **N** The store's extras | **Written on `t3/ai-looks-h18`, as below.** Our AI and the lock cover an extra's picture as they do a game's | 600 | words only | `.pg.ts`: a locked picture of an extra answers 404, in the store and on its draft, and a wrong one goes back where it was; a purge never deletes a locked one |
| **K** The examples | About 400 made-up ones, and the script that runs them by hand | 600 | no | The script refuses to run in CI, and stops at $1 |
| **L** Privacy, and on | The lines in section 16, "Who we share with", the How we decide page, the feature map, a page for staff. **Before the last hold on `ai_looks` comes off**, two fixes from H's review must be in: words that come back while the owner has a case about them hide the post (H3-1), and staff still get their card after the owner's "not harm" when no answer is left (H3-2). No public page says which kinds of hiding are on | 250 | words only | The switch reads that the lines are live |

**H comes before G**, so no picture is ever looked at without somewhere safe to put it.

**Fan clips are Slice 10a's**, in its Unit C2 and the card that opens uploads. It uses this port for its `ClipJudge`, and adds that slice's two other questions: is the music fine, and is it the right game. About 300 lines, after J2b. The music question waits for a person (section 6).

**Fixed after the reviews of E to J2b, on `t3/ai-looks-h17`:** a file taken away during its look still reaches the owner; nothing empties a folder that has the only copy of a locked file; the lock on a reported private message; the lock for words and for what is in a game, shut until the Privacy page says it; words that staff took down stay down when their owner types them again; and the staff AI gets the links of a reported page only while its owner is an adult. The next review added these: harm that has no case yet keeps the file too; a store that is down never makes us keep stills in place of the clip; an account's deletion asks again for a case before each file; a copy with no case is cleaned up; the help chat says that our AI checks messages; and nobody can ask us to look again at a private message until the Privacy page says it. The one after that added these: a file the owner said isn't harm goes with its maker's account; a lock that waits while a file is deleted hears that it is gone; a clip that is taken out gets no new sizes, however the encoder and the maker meet; and the help chat names scams only while one would be hidden.

### Unit N: the store's extras

**Written on `t3/ai-looks-h18`.** An extra on sale in a game can have a picture. It is uploaded like a game's own and lies in the same folder. But its key is on the extra (`GameExtra.pictureKey`) or on what its maker is working on (`ExtraDraft.pictureKey`), and J2a and J2b ask neither. So before this unit our AI never looked at one, and nobody could lock one. The owner wants every picture that somebody posts checked. With this unit each kind is: a photo and a banner (G), a game's pictures, its banner and the pictures of its news (J2b), and an extra's.

**Nobody buys one unseen today.** A person at Ruken plays the game, reads the extra and sees its picture before it is in the store. That has two results:

- **Its name and what players get aren't sent.** A person reads both first, as they do a game's name and description.
- **Our AI's word on the picture is advice**, as in J2b. It hides nothing and makes no card. The lock for possible harm to a child is all it does by itself.

| Part | What changes |
|---|---|
| Finding it | `gameOfFile`, `fileById` and `newFiles` ask the extras and the drafts too. A new picture always comes in a draft. So the hourly job takes each draft that changed since its last run, and each extra accepted since. The kind stays `game_picture` and the id still comes from the key, so there is no migration |
| Taking it out | `takeFile` clears the key on the extra and on its draft: a change that keeps the picture has the same key on both. `GamePlace` gets `extra` and `extra_draft`. The extra stays in the store with no picture, and whoever bought it keeps it. Players had it when it was on an extra of a game that is up, also on one that was taken out, as whoever bought that still sees it |
| Putting it back | `roomFor` puts it back in each place it was in, when that is still there and has no other picture. One that only a draft had never goes into the store by itself: when the draft was accepted or deleted meanwhile, it has no place. A draft that waits for a check goes up one version, so an answer from a page that showed no picture is refused |
| Deleting it | The store deletes a picture at once (`dropPicture`). It goes through `deleteRemoved`, which keeps what our AI looks at now and what may harm a child. `pictureIsFree` no longer counts a case that the owner closed as no harm, so that picture goes like any other |
| An account's deletion | What waits in a game that Ruken takes over, a draft's picture included, is one list with the game beside each key, and all of it goes through `unlessLocked`. `leaveGames` takes the pictures out of the extras and drafts of each game that is off Ruken, before its folder is emptied. Such an extra then names no picture, whose file was deleted before this unit too |
| Screens | `/staff/store/[listing=id]` shows our AI's word under the picture and the same lock button as To check. A game's report shows the pictures of its extras after its own, each with the extra's name, so staff can lock one there too. So does the game's own page in To check. A change that keeps its picture shows it beside the one in the store, with one lock for both. No new words |
| Switches | `ai_looks`, and no new one. A person's lock opens with the gate that the others have (section 5) |
| Age | One by a maker under 18 isn't sent. A person sees it, as now |
| Privacy | The line about clips and pictures in a game has to say "or in its store" before `ai_looks` goes on. So has the one about what a lock keeps, and the test that holds the lock to that page asks for it. Both are for the legal list. The page isn't changed here |

**What a buyer sees when a picture is locked.** They keep the extra, and it works in the game as before. In the store a bag stands in place of the picture, for everyone, and the extra can still be bought. Their list of what they own shows the game's picture and not the extra's, so nothing changes there. Nobody tells them why, as with a clip or a picture of a game. A browser that has the picture already can show it for up to a day more, as with every picture. The file isn't deleted. It is moved to where only the owner can see it, and a lock that was wrong puts it back.

**Its maker** sees the extra with no picture, and can put another in. They hear about it only when our AI took it out of the store, as with a game's own. A change whose new picture was locked still waits. Let in like that, it goes out with none.

**Done when** these pass, all with a real database and made-up pictures:

1. A new picture on a draft is looked at within a run, one by a maker under 18 never is, and with `ai_looks` off nothing is sent.
2. Possible harm to a child in one is locked, whether it is in the store, on a draft, or on both. Its address answers 404 to everyone, its maker and staff too, and the extra can still be bought.
3. After "not harm" it is back in the same places, and one that only waited isn't in the store.
4. A maker who changes, takes out or deletes it during its look leaves the owner the only copy when it could harm a child. When it couldn't, the hourly job deletes it.
5. An account's deletion never deletes a locked one, waits for a look, and deletes one that came back after "not harm". A picture in the store of a game that Ruken takes over stays.
6. Staff can let in or send back an extra with no answer from our AI.

**Turning it on:** OpenAI's answer → the owner makes the key (section 19) → run the examples → the Privacy lines go live → **units E, F and G are live** (`t3/ai-looks-h7` to `-h11`) → `ai_looks` → at least 28 days → `ai_look_hide`.

The 28 days are one count for every kind of thing, from the day `ai_looks` goes on. So names, lines, links and pictures have to be looked at from that first day. If one of those units came later, our AI could hide that kind with nobody ever having judged it.

## 15. Risks

| Risk | What we do | What is left |
|---|---|---|
| OpenAI reads its own terms more strictly than we do | We ask first. The runner-up is ready | A different company to approve |
| OpenAI closes the account over a member's picture | An account of its own. Checks rest and Ruken goes on | No checks until it is sorted out |
| Something bad is up for a few seconds, or an hour if a look is lost | The look starts at once, and reports work | That is the price of showing at once |
| The AI hides fine posts | The first period, the brakes, the switch that turns itself off | Some people are annoyed for a while |
| The AI locks a harmless family photo | The owner looks first. A mistake goes back | It copies that person's details until it is cleared |
| In the first period fewer kinds of post are hidden, so "We're checking this post" can say more than its words do | The line and the notice are the same for every post that our AI hides, and no public page says which kinds of hiding are on | A known limit until `ai_look_hide` is on. The owner keeps the 28 days |
| Staff can't keep up with the list | The worst first. Unsure posts stay up | A long list |
| The model changes under us: `gpt-6-luna` has no dated version to stay on | Staff's agreement is counted all the time, and the hide switch turns itself off | A few days of worse answers |
| A clip's music or tone is bad and its words are fine | A person hears every clip before it is public | More work for staff |

## 16. Privacy lines (proposed)

They replace "Pictures and banners" and "Links" on `t3/legal-words-slice8`. They are true from the day `ai_looks` goes on, in the first period and after it. If the owner picks another company, its name and its number of days go in.

- **Pictures and banners.** A new picture or banner shows at once. Then OpenAI's AI looks at a copy of it for us. We take the hidden details out of the copy first, like where it was taken, and we don't say whose it is. If something looks wrong, a person at Ruken looks. We may hide it until then. If you're under 18, nobody else sees your picture, so we don't send it.
- **Links.** We check the address of a new link against our own rules before anyone else sees it. Then OpenAI's AI reads its title and address. It doesn't open the link. If something looks wrong, a person at Ruken looks, and we may hide it until then. If you're under 18, we don't send it.
- **What you write.** OpenAI's AI reads new reviews, answers, talks, replies, names and lines about you, whatever your age. We take out phone numbers, emails and birth dates that we find, and we don't say who wrote it. If something looks wrong, a person at Ruken looks. We may hide it until then.
- **Clips and pictures in a game.** Soon after you add a clip or a picture to a game, OpenAI's AI looks at it. Of a clip it gets still pictures, and it turns what is said into words. We don't say whose game it is. If you're under 18, we don't send it. A person at Ruken looks at each one too.
- **What you take away.** If you take a picture or a clip away while the AI looks at it, we can keep it until the look is over. If it could harm a child, we lock it and keep it, with what we know about you.
- **What the AI can't do.** It never closes an account, deletes anything or gives a warning. A person decides. When we hide something, we tell you. We don't always tell you why. The AI doesn't see everything, so please report what looks wrong.
- **What is kept.** OpenAI keeps what we send for up to 30 days, to stop misuse. It can keep it longer if the law asks or to protect someone from harm. It doesn't use it to improve its AI. We keep what the AI answered, with a code for the post.
- **Who we share with** gets one more: "OpenAI's AI checks new posts, pictures and clips."
- **Questions to a maker**, live before `ai_look_messages`: "OpenAI's AI reads each message, whatever your age, for two things: harm to a child, and scams. We don't say who wrote it. When someone reports one, staff see it and what came before it in that chat. When the AI hides one, staff see that message."
- **If you may be in danger**, live before Unit M's switch: "If something you post sounds like you may hurt yourself, a person at Ruken may write to you. If we think your life is in danger, we may tell emergency services what we know."

The clip line covers makers' clips now. Fan clips get a line of their own once they open.

**For the legal list:** a line about deleted pictures has to fit the second one above. Today's page isn't changed here.

## 17. Decided here, unless the owner says otherwise

1. Old posts from before it goes on are not sent. Reports cover them.
2. The AI hides at 95, as Slice 8 set. Staff see 60 and up. The owner sees 50 and up on harm to a child.
3. Possible harm to a child is hidden from day one, even in the first period.
4. The AI may press the lock. It only hides the file until the owner looks.
5. $5 of the $25 is kept for pictures and clips, and no day may use more than $2.50.
6. Slice 8's AI for games and reports stays off. It can use the same key and the same $25 later, on its own card.
7. After the money stops, the free checker goes on looking at words and pictures. It lists, and hides only possible harm to a child in words.
8. Nothing by someone below the lowest age where they live is sent, and no new country opens before that age is written down.
9. We don't ask OpenAI for "zero data retention" now. It needs their approval, and 30 days is shorter than Google's 55. We ask when a country with a higher age is about to open.

## 18. Questions for the owner

The owner answered "Yes to all" on 2026-12-23. Questions 1 to 4 are closed.

| Question | Answer |
|---|---|
| **1.** You said yes to Gemini, but Google's rules don't allow a site that under-18s are likely to use. May we use OpenAI instead? | **Yes**, with the same $25. We still ask OpenAI in writing. If it says no, Claude Haiku 5.5 is next |
| **2.** Help messages between a player and a maker are private. Should the AI read them? | **Yes**, for two things only: harm to a child, and scams. The AI shows staff a message only by hiding it. When someone reports one, staff see it and what came before it in that chat, as before. It has its own switch, and its own Privacy line first |
| **3.** Is it fine that the AI only lists for its first 28 days, and hides nothing but possible harm to a child? | **Yes** |
| **4.** Should we apply to a service that knows child-abuse pictures already on record? | **Yes.** The owner sends the applications |

They also said yes to a lowest age of 14 in Quebec. That is built on its own branch.

**5. Are the Privacy lines in section 16 right?** Still open.
Recommended: yes. They go live just before the switch.

The owner answered "Go with recs" to two more on 2026-12-23. Both are closed.

| Question | Answer |
|---|---|
| **6.** Should the AI also flag posts where someone says they want to hurt themselves? | **Yes**, as a flag that alerts staff and never hides. It comes first on the staff list, after possible harm to a child. It isn't switched on before the owner has read what staff should do. That is Unit M, and the guide is section 20 |
| **7.** What does a writer see when their post is hidden for possible harm to a child? | **"We're checking this post"**, with no reason and nothing that hints at one. If the owner says it isn't harm, the post comes back. That is Unit H |

**8. Is the staff guide in section 20 right?** Still open. It ends with three things for you to decide.

**9. May a Lead turn the checks of new posts off?** Still open, and not built. Today only you can turn them on or off, and a Lead only sees them. If they did harm while you are away, nobody could stop them.
Recommended: yes, off only. Turning them on stays yours.

## 19. What the owner does

[Owner's steps for AI moderation](../owner-ai-moderation.md) has the message to OpenAI, the three applications with ready answers, and the steps to make the key.

## 20. Staff guide: someone who may hurt themselves (draft)

For the owner to read. Unit M's switch stays off until they say it is right. We aren't doctors or lawyers. What is ours, and not from a source, says "proposed".

### Who looks, and how fast

- **Who:** anyone who can open Held: the owner, a Lead or a Checker. It comes before everything else but Child safety. If you can't do it now, tell a Lead or the owner now.
- **How fast:** the moment you see it, before anything else you are doing.
- **Nothing pings a phone yet.** A post that comes while nobody has Held open isn't seen until somebody opens it. Whether someone is on call, and when, is the owner's decision. Until they decide, nobody is.

### What to do

**First, look at where they live.** 911 can't send help outside the United States and Canada. Is a member in Australia, New Zealand or Japan in danger? Tell the owner at once, and ask that country's police to check on them. The card says this in place of "Call 911".

1. **Could their life be in danger now? Call 911 now, at any hour. Then tell the owner.** "When to call 911" says what to look for.
2. Read the post and what is around it. "I died again" about a game is game talk: press `Leave it up`. If you can't tell, treat it as real. The US 988 Lifeline tells sites to take a post about suicide as serious, even when it may be a joke ([toolkit](https://988lifeline.org/wp-content/uploads/2022/07/SupportForSuicidalIndividuals_988.pdf)).
3. If nobody has to call, send the message below. It is private. Never answer in the talk itself.
4. **Does the post say that somebody is hurting them?** Tell the owner now and give them the post's address. If they may be a child, say that too, and press "Lock it: it could harm a child" if its card has that button. It then goes to Child safety. Send the message all the same.
5. Leave the post up. Take it down only if it tells others how to do it, or urges them to. Send the message all the same.
6. Look again the next day. The US National Institute of Mental Health lists five steps: ask, be there, help keep them safe, help them connect, follow up ([NIMH](https://www.nimh.nih.gov/health/publications/5-action-steps-to-help-someone-having-thoughts-of-suicide)). We do the last two. The help lines are trained for the rest.

**Signs that it is serious**, from [NIMH](https://www.nimh.nih.gov/health/publications/warning-signs-of-suicide) and [Canada's 9-8-8](https://988.ca/get-help/im-worried-about-someone-else): having a plan or looking for ways, feeling hopeless or trapped, saying goodbye, giving things away. 9-8-8 counts talk of suicide "even if it seems like they're joking".

### What to say (proposed)

> Hi. We read what you wrote, and we're glad you said it. You're not in trouble.
>
> You don't have to carry this alone. You can talk to a trained person right now, for free, day or night: call or text **988**. If you're in danger right now, call **911**.
>
> If you can, tell a parent or another adult you trust.
>
> This message comes from the people who work at Ruken. We can't read an answer here, so please call or text one of the numbers above.

In Canada, add: "If you're young, you can also call Kids Help Phone at **1-800-668-6868**, or text **CONNECT** to **686868**."

**Don't** ask how they would do it, wait for them to write back, argue, promise to keep a secret, give advice of your own, or give a strike for it.

### Help lines

| Where | Line | When |
|---|---|---|
| United States | [988 Suicide & Crisis Lifeline](https://988lifeline.org/get-help/what-to-expect/): call or text 988, or chat on its site | Day and night. Free. English and Spanish |
| Canada | [9-8-8 Suicide Crisis Helpline](https://988.ca/get-help/what-to-expect): call or text 9-8-8 | "24/7 in English and French". Free |
| Canada, for kids, teens and young adults | [Kids Help Phone](https://kidshelpphone.ca/urgent-help): 1-800-668-6868, or text CONNECT to 686868 | Day and night. Free. English and French |
| Australia | Lifeline: call 13 11 14, or text 0477 13 11 14. In danger: 000 | Day and night |
| New Zealand | 1737: call or text. In danger: 111 | Day and night. Free |
| Japan | Yorisoi Hotline: call 0120-279-338, or 0120-279-226 from Fukushima. It has no number to text. In danger: 119 | Japanese day and night. Other languages from 10 am to 10 pm, after pressing 2, though not French or Russian. Free ([its own page](https://www.since2011.net/yorisoi/en/), read 2026-12-29) |

988 is the number in the United States and Canada, so the message is right even when we don't know which of the two they are in. For Australia, New Zealand and Japan we keep the country from the moment the account is made, and the message shows that country's line. **You can call it too.** These lines help people who worry about someone else.

### When to call 911

**Whoever sees it calls, now, at any hour.** You don't need anyone's yes, and you don't wait for anyone. Tell the owner after the call. Call when they say that:

- they are doing it now, or have hurt themselves already;
- they have a plan and what they need for it, or a time;
- this is goodbye.

9-8-8 says it this way: "If you are worried about someone and think their life may be at risk, please call 911 right away."

- **Say first which state or province they are in**, and ask to be passed on. Your call may reach the 911 center near you, not the one near them.
- **Tell them** what the person wrote and when, their state or province, and their phone number. Ruken has no home address. "Show what 911 needs" on the card shows the number and the state or province. Some members never told us their state. Where they signed in from is on their account page, once you say why you need it. Don't hold up the call to look for it.
- **Then tell the owner**, and write it down: who you called, when, and what you shared.
- **Is the member in Canada?** Then somebody has to tell them, in writing and without delay, what we shared and with whom. The owner names the person who does that before this is used.

**May we share that?** As we read them, yes. In the United States a site may tell the authorities when it believes "in good faith" that "an emergency involving danger of death or serious physical injury to any person requires disclosure without delay" ([18 U.S.C. 2702](https://www.law.cornell.edu/uscode/text/18/2702)). In Canada a company may tell someone who needs it because of an emergency that threatens a person's life, and must then let that person know in writing without delay ([PIPEDA, section 7(3)(e)](https://laws-lois.justice.gc.ca/eng/acts/P-8.6/section-7.html)). **Quebec has a law of its own, and we still have to read it** before this is used.

### The words on the screen

Unit M brought these. They are in `src/lib/words/`. The steps above are the page "Someone in danger" in How we do it, which the owner or a Lead can change. It isn't there before the owner says yes to this guide.

| Where | Words |
|---|---|
| The Desk, before every other row | "Someone may need help" |
| Held, before everything else | "Someone may need help" · "Look at these now, before anything else. Their posts stay up, and nobody is told until you press a button." |
| On the card | "Pebble may need help" · "In danger now? Call 911." · "Show what 911 needs" · "Send them our message" · "Leave it up", or "No message needed" |
| On the card, for someone outside the United States and Canada | "In danger now? 911 can't send help there. Tell the owner now." · "Show how to find them" |
| Before it goes | "Send this message?" · "It goes to their inbox. Only they can read it." · the message, whole |
| After | "Sent. It's in their inbox. Look again tomorrow." · "Done. We sent no message." |
| Their inbox | "A message from the people at Ruken" · the message · "Call 988" · "Text 988" |
| The record | "Theo sent Fern our message about help lines" · "Theo looked at a reply and sent no message" |

**Nothing brings a card back the next day.** Whoever sent the message has to remember. Something new that the person writes gets a card of its own, which says when we last wrote to them.

### Three things for the owner to decide

1. **Is someone on call?** Nothing pings a phone yet, so at night and on weekends a post like this isn't seen until somebody opens Held. If that isn't fine, somebody has to be on call, and a text to their phone has to be built.
2. **Who tells a member in Canada** what we shared? It has to be one named person.
3. **The message.** Is it in Ruken's voice?

**How this was read, on 2026-12-23.** We opened the pages of NIMH, 988.ca and the US law. The sites of the 988 Lifeline, Kids Help Phone and Canada's laws turned our reader away, so what is said of those comes from a search engine's results. **Open each link once, and check each number on its page, before anyone uses this.**
