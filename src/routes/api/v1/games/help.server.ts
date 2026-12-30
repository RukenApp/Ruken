import { makerHelp } from "../../../../features/gethelp/gethelp.ts";
import { pickGetHelpWords } from "../../../../lib/words/gethelp/index.ts";
import { problem } from "../api.server.ts";

const messages: Record<number, string> = {
  400: "Check your answer and try again.",
  403: pickGetHelpWords("en").shut,
  404: "We can't find that game or question.",
  409: "Read the question again before sending a new answer.",
  413: "That answer is too long.",
  415: "Send your answer as JSON.",
  429: "Please wait and try again.",
};

const reporting: typeof messages = {
  400: "Check your reason and note, then try again.",
  404: "We can't find that message.",
  409: "That report changed. Send it again.",
  413: "That report is too long.",
  415: "Send your report as JSON.",
};

export async function apiHelp(...args: Parameters<typeof makerHelp>) {
  const response = await makerHelp(...args);
  if (response.ok) return response;
  const answer = problem(
    response.status,
    (args[4] && reporting[response.status]) ??
      messages[response.status] ??
      "We couldn't help with that question. Try again.",
  );
  const retry = response.headers.get("retry-after");
  if (retry) answer.headers.set("retry-after", retry);
  return answer;
}
