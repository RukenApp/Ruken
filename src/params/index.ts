import { defineParams } from "@sveltejs/kit/params";
import { match } from "./at.ts";

export const params = defineParams({ at: value => match(value) ? value : undefined });
