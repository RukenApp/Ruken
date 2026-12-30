import { code } from "../../lib/machines/code.ts";

export function dialedNumber(dialing: string, phone: string) {
  const trimmed = phone.trim();
  return trimmed.startsWith("+") ? trimmed : dialing + " " + trimmed;
}

export function rejectedCode(
  challenge: ReturnType<typeof code.create>,
  digits: string,
  tries: number,
  outcome: string,
) {
  if (outcome === "failed" || outcome === "short") {
    return { challenge: code.create(), digits, tries, reason: outcome };
  }
  if (outcome === "wrong") tries++;
  const exhausted = outcome === "many" || tries >= 3;
  challenge.send(exhausted ? "tooMany" : outcome === "old" ? "tooOld" : "wrong");
  return { challenge, digits: "", tries, reason: exhausted ? "many" : outcome };
}
