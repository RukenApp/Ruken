import { redirect } from "@sveltejs/kit";
import { staffLoad } from "../../features/staff/staff.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = event => staffLoad(event, "to_check", () => redirect(303, "/staff/games"));
