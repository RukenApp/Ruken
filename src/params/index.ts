import { defineParams } from "@sveltejs/kit/params";
import { match } from "./at.ts";
import { match as question } from "./question.ts";

export const params = defineParams({
  at: value => match(value) ? value : undefined,
  question: value => question(value) ? value : undefined,
});
