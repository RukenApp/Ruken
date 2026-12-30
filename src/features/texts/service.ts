import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { TextError, textFailureCode } from "../../lib/server/text.ts";
import { pickTextWords } from "../../lib/words/texts/index.ts";
import type { Player } from "../actions/actions.ts";
import { messagesIn } from "../accounts/accounts.ts";
import { noticeTextsOpen } from "./gate.ts";
import { awake, isZone } from "./hours.ts";
import { TEXT_KINDS, type TextKind } from "./kinds.ts";
import { answerText, extraText, playtestText, wishlistText } from "./notice-words.ts";
import {
  chooseText,
  claimAnswer,
  claimText,
  dueTexts,
  heardStart,
  heardStop,
  zonesToText,
  type Due,
} from "./repository.ts";
import { textIn } from "./twilio.ts";

type Root = Pick<AppRoot, "auth" | "opensAt" | "play" | "texter" | "texts">;

export function readChoice(fields: Record<string, unknown>) {
  const kind = TEXT_KINDS.find(one => one === fields.kind),
    { on, zone } = fields;
  if (!kind || Object.keys(fields).some(name => !["kind", "on", "zone"].includes(name))) return null;
  // A no needs nothing else, so it always saves.
  if (on === false) return { kind, on, zone: null };
  return on === true && typeof zone === "string" && isZone(zone) ? { kind, on, zone } : null;
}

/** Everything the card says about one switch, which is what a person says yes to. */
export function wordsOfYes(kind: TextKind, language: string | readonly string[]) {
  const w = pickTextWords(language),
    { title, line } = w.kinds[kind];
  return [w.title, w.line, title, line, w.fine].filter(Boolean).join("\n");
}

export const choose = (
  viewer: Player,
  id: string,
  choice: { kind: TextKind; on: boolean; zone: string | null },
  language: string | readonly string[],
  clock = systemClock,
) => chooseText(viewer, id, choice, wordsOfYes(choice.kind, language), clock);

/** Answers whether Twilio signed it. We send nothing back: Twilio answers STOP, START and HELP itself, in the words set there. */
export async function hearText(root: Pick<Root, "texts">, request: Request, clock: Clock = systemClock) {
  const text = await textIn(request, root.texts);
  if (!text) return false;
  if (text.says === "stop") await heardStop(text.from, text.line, clock);
  if (text.says === "start") await heardStart(text.from, text.line);
  return true;
}

async function bodyOf(host: string, { kind, game, slug, maker, extra, language }: Due) {
  const { texts } = await messagesIn(language);
  if (kind === "playtest") return playtestText(texts, host, { game, slug });
  return kind === "extra"
    ? extraText(texts, host, { maker, extra: extra ?? "", game, slug })
    : wishlistText(texts, host, { game, slug });
}

/** Twilio's answer when the number said STOP and we never heard it. */
const SAID_STOP = 21610;
/** An answer about this one text: another may still go, unless that many in a row get one. Anything else says that Twilio, or our account there, has a problem. */
const MOST_REFUSED = 5;
const onlyThisText = (error: unknown) => error instanceof TextError && error.responseCode === 400;

/** Sends each notice that is due, to the people it is day for. The hourly job calls it, and what waits goes an hour later. */
export async function sendNoticeTexts(
  root: Root,
  clock: Clock = systemClock,
  open = noticeTextsOpen(root, undefined, clock),
): Promise<number> {
  if (!open) return 0;
  const zones = (await zonesToText()).filter(zone => awake(zone, clock.epochMs()));
  const host = new URL(root.play.siteOrigin).host;
  let sent = 0,
    refused = 0;
  for (const due of await dueTexts(zones, { opensAt: root.opensAt, clock })) {
    if (!(await claimText(due, clock))) continue;
    try {
      if ((await root.texter.send({ to: due.phoneNumber, line: "news", body: await bodyOf(host, due) })).sent)
        sent += 1;
      refused = 0;
    } catch (error) {
      console.error(`notice texts: one did not go: ${textFailureCode(error)}`);
      if (error instanceof TextError && error.twilioCode === SAID_STOP) await heardStop(due.phoneNumber, "news", clock);
      if (!onlyThisText(error) || ++refused === MOST_REFUSED) break;
    }
  }
  return sent;
}

/** Tells somebody by text that a person at Ruken answered them, if they asked for that. It goes at once, because they are waiting for it. */
export async function textAnswer(
  root: Root,
  userId: string,
  messageId: string,
  clock: Clock = systemClock,
  open = noticeTextsOpen(root, undefined, clock),
): Promise<boolean> {
  const to = open ? await claimAnswer(userId, messageId, clock) : null;
  if (!to) return false;
  try {
    const { texts } = await messagesIn(to.language);
    return (
      await root.texter.send({
        to: to.phoneNumber,
        line: "account",
        body: answerText(texts, new URL(root.play.siteOrigin).host),
      })
    ).sent;
  } catch (error) {
    console.error(`notice texts: an answer did not go: ${textFailureCode(error)}`);
    if (error instanceof TextError && error.twilioCode === SAID_STOP) await heardStop(to.phoneNumber, "account", clock);
    return false;
  }
}
