import { redirect } from "@sveltejs/kit";
import { staffLoad } from "../../features/staff/staff.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = event => staffLoad(event, "every_job", () => redirect(303, "/staff/desk"));
