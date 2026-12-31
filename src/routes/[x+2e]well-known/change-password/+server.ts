import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

/** Where a password manager sends somebody to change their password here (W3C, "A Well-Known URL for Changing Passwords"). */
export const GET: RequestHandler = () => redirect(302, "/settings/password");
