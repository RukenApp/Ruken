# Owner's steps for AI moderation

What only you can do. You send each of these yourself. None of it holds up the build, and nothing is checked by an AI until you press the switch. The design is in the [spec](specs/2026-12-23-ai-moderation-design.md).

Read on 2026-12-23. The forms can change.

**Never put any of these in a chat, a file or GitHub:** a key, an ID paper, your address, or a picture of harm to a child, not even to test.

## In this order

| | Step | Why now |
|---|---|---|
| 1 | Get an email address on `ruken.io` | Microsoft turns down others: "applications will not be accepted unless the email domain is directly associated with your organization". OpenAI and IWF ask for a work email |
| 2 | Send OpenAI the message below | Its answer decides whether we can switch on |
| 3 | Ask NCMEC to register Ruken | OpenAI's child-abuse classifier needs it first. It is also how a site sends its reports |
| 4 | Apply to IWF and Microsoft | Both take time. Fan clips can't open without one |
| 5 | Apply for OpenAI's classifier | After step 3, and after the account in step 6 exists |
| 6 | Make the key | Any time. Adding it starts nothing |
| 7 | Read the [staff guide for someone who may hurt themselves](specs/2026-12-23-ai-moderation-design.md#20-staff-guide-someone-who-may-hurt-themselves-draft), and answer its three questions | The AI doesn't look for that before you say it is right |

## The message to OpenAI

Open the chat at [help.openai.com](https://help.openai.com) and ask for a person. Keep the answer in writing, with its date.

> We run ruken.io, a games website for people aged 18 and up. It is open in the United States, Canada, Australia, New Zealand and Japan. We want to use the API only on our own servers, to check posts, pictures, stills from clips and the words spoken in clips against our safety rules. No user can use it or see its answers.
>
> 1. A few accounts of people under 18 are locked, and what they posted before is still there. Do your terms allow this without asking each teen's parent? We mean section 3.3(c) of the Services Agreement and your Under-18 API guidance.
> 2. May we send pictures that members uploaded, before we know what they show? We never send one we already suspect.
> 3. If a member uploads something illegal and your scan finds it, what happens to our account?
>
> Please answer in writing.

## NCMEC

NCMEC runs the CyberTipline. There is no form on its page: "Are you an ESP who would like to register with NCMEC?" opens an email to its [provider team](https://www.missingkids.org/theissues/csam). Send this:

> We run ruken.io, a games website where members post words, pictures and clips. We are based in [country] and want to register as an electronic service provider, so that we can report apparent child sexual abuse material through the CyberTipline. Please tell us what you need from us.

Until then you report by hand from Child safety, as [today](owner-first-sign-in.md#a-picture-or-a-post-that-could-harm-a-child).

## The three applications

| | [Microsoft PhotoDNA](https://www.microsoft.com/en-us/photodna/cloudservice) | [IWF Image Intercept](https://www.iwf.org.uk/our-technology/image-intercept) | [OpenAI's classifier](https://openai.com/form/csam-classifier-intake/) |
|---|---|---|---|
| Finds | Known pictures | Known pictures and videos | New pictures. It wasn't tested on stills from video |
| Costs | Free, up to a monthly number it doesn't name | Free up to 1 million checks a month | Free |
| Who gets in | "case-by-case", after a check by another company | "smaller, eligible companies and startups" | Approved organizations |
| You need | A Microsoft account and an email on `ruken.io` | A company registration number, a registered address, yearly income | An OpenAI organization ID and NCMEC registration. You may need a government ID. "You don't need a registered business" |
| You promise | To report every match through its tool within 72 hours | To use it only to find, block and remove such pictures | To report to NCMEC in time, and never to send a known one |

**Two things to settle before you send:**

- **IWF's form has no way round a company registration number.** If Ruken isn't a registered company, email them from that page and ask first.
- **Microsoft's 72 hours** means a match has to go through its reporting tool. Today you report by hand, on the CyberTipline's own form. Building that is part of the matching unit, so switch the service on only when it is there.

### Ready answers

Only you know the ones in brackets. Say what is true on the day you send it. OpenAI says to answer No for "safeguards you haven't put in place yet".

| They ask | Answer |
|---|---|
| Name, job, department, email, phone | [yours] |
| Company name, addresses, number, start date, employees, income, parent company | [yours] |
| Website | https://ruken.io |
| Kind of organization (OpenAI) | Gaming platform |
| Countries | United States, Canada, Australia, New Zealand and Japan. Not the UK |
| Do people post their own content? | Yes |
| How much a month? | "We are new. We expect under 10,000 pictures and clips a month in our first year, and will tell you if that changes." This is our guess: 1,000 busy people make about 2,200 |
| How many a day? (Microsoft) | `< 1,000 requests`, the lowest choice |
| Is it for checking at upload? (IWF) | Yes |
| Other tools in use for this? | No |
| Do people review these by hand? | Yes, once Slice 8 is live on ruken.io: the Owner opens each locked picture |
| Is there a way to report to NCMEC? | Yes, once Slice 8 is live: the Owner files it on the CyberTipline's form and records its number |
| Registered with NCMEC? | Yes, only after step 3 |
| Worked with NCMEC or the police before? (Microsoft) | [yours] |
| Where did you hear about it? | [for OpenAI] Its developer guide. [for Microsoft] Its website |

**What Ruken is, and how it would use the tool** (for all three, under OpenAI's 1,000 characters):

> Ruken is a website where people aged 18 and up play games in the browser, watch short game clips and follow the makers. Members can post a profile picture and a banner, and later their own clips. Makers post pictures and clips of their games. We want to check each new picture at upload, before our other checks. If one matches or scores high, it will be hidden and locked away. Only the Owner of Ruken can open it. The Owner looks the same day, reports apparent child sexual abuse material to NCMEC's CyberTipline and records the report number. The file is kept, not deleted, so that the police can ask for it. Members can also report any picture, and staff can lock one. We don't use the result alone to report anyone: a person always looks first.

For OpenAI, add which parts are only planned. For Microsoft, the reporting answer is: "The Owner reviews each match and reports it through your reporting API within 72 hours."

## Making the key

Do this once OpenAI has answered, or once you decide to go on without an answer.

1. **Make a new OpenAI API account just for this**, at [platform.openai.com](https://platform.openai.com), with two-step sign-in. If it is ever closed, nothing else of ours goes with it.
2. In [Billing](https://platform.openai.com/settings/organization/billing/overview), buy $25 of credit, plus any tax. **Turn off "Use auto-reload"** before you confirm. It is on by default. Credit lasts one year and isn't refunded.
3. Open the project selector and press **Create project**. Use it for nothing else. If it asks for a region, keep **global** processing: [regional processing costs 10% more](https://developers.openai.com/api/docs/models/gpt-6-luna), and what we set aside doesn't count that.
4. In that project's settings, open **Limits**, then **Edit spend limit**. Set $25 and turn on **Enforce a hard limit**. It can run over a little, so our own stop stays the real one.
5. In [Data controls](https://platform.openai.com/settings/organization/data-controls), check that sharing data with OpenAI is off.
6. In [API keys](https://platform.openai.com/api-keys), press **Create new secret key** in that project. Choose **Restricted**, not **All**. Allow only the three things we call, decisions, moderations and audio transcriptions, under the names the page gives them. Leave the rest on **None**. Under **Monthly spend limit**, set a hard limit of $25.
7. In Cloudflare, open **Workers & Pages**, **ruken**, **Settings**, **Variables and Secrets**. Add a **Secret** named `OPENAI_API_KEY` and paste the key there. Then close the page that showed it.
8. In Ruken, open Our AI and set the limit to $25. The Owner room will show that the service has a key.
9. If the key ever leaks, delete it on the API keys page, make a new one, and do step 7 again.

**One check before the switch goes on.** Our free checker uses the same key. We don't know whether it still answers when the account has no credit. If it doesn't, used-up credit stops both, and nothing checks new posts. So we ask it once, about a made-up sentence, while the account has no credit. The easiest time is before you buy any: do step 2 last, and tell us before you do. We write what we find in the plan.

Nothing starts when a key is added. Checks begin only when `ai_looks` is pressed.
