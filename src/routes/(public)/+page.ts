import { redirect } from "@sveltejs/kit";
import { inApp } from "../../lib/in-app.ts";
import type { PageLoad } from "./$types";

/** The front page tells people on the web what Ruken is. The apps never show it (the owner, 2026-12-29 15:56 UTC). */
export const load: PageLoad = ({ data }) => {
  if (inApp()) redirect(307, "/feed");
  return data;
};
