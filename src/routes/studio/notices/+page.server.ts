import { noticesOf } from "../../../features/notices/notices.ts";
import { sells, told } from "./notices.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => ({
  menu: "computer",
  choices: await noticesOf(told(event).userId, { sells: sells(event.locals), hides: event.locals.root.hides }),
});
