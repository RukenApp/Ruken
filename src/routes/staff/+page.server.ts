import { redirect } from "@sveltejs/kit";
import { staffLoad } from "../../features/staff/staff.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  await staffLoad(event, ({ checks, userId }) => checks.requireStaff(userId));
  redirect(303, "/staff/games");
};
