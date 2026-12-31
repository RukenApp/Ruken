import { fail, redirect, type Actions } from "@sveltejs/kit";
import { copyAuthCookies } from "../../../features/accounts/accounts.ts";
import { dropStaffCookie, keepStaffCookie, STAFF_SIGN_IN, staffDoor } from "../../../features/staff/staff.ts";
import type { DoorProblem } from "../../../features/staff/staff.browser.ts";
import type { PageServerLoad } from "./$types";

const refuse = (status: number, problem: Exclude<DoorProblem, "changed">) => fail(status, { problem });
const REFUSED = { badphone: 400, wrongpw: 401, many: 429, failed: 503 } as const;

export const load: PageServerLoad = async ({ locals }) => {
  if (locals.staff) redirect(303, "/staff");
  return { fullBleed: true, menu: false, topRow: false, door: await staffDoor(locals.root).open(locals.viewer) };
};

export const actions = {
  "sign-in": async ({ request, locals, cookies, url, getClientAddress }) => {
    const form = await request.formData();
    const field = (name: string) => {
      const value = form.get(name);
      return typeof value === "string" ? value : "";
    };
    const door = staffDoor(locals.root),
      { viewer } = locals;
    if (form.has("code")) {
      if (!viewer) redirect(303, STAFF_SIGN_IN);
      const result = await door.code(viewer, field("code"));
      if (result.outcome === "refused") redirect(303, STAFF_SIGN_IN);
      if (result.outcome !== "in") return refuse(result.outcome === "locked" ? 429 : 401, result.outcome);
      keepStaffCookie(cookies, url, result.token);
      redirect(303, "/staff");
    }
    const result = await door.password({
      viewer,
      country: field("country"),
      phone: field("phone"),
      email: field("email"),
      password: field("password"),
      address: getClientAddress(),
      request,
    });
    if (typeof result === "string") return refuse(REFUSED[result], result);
    copyAuthCookies(cookies, result);
    redirect(303, STAFF_SIGN_IN);
  },

  "set-up": async ({ request, locals, cookies, url }) => {
    const code = (await request.formData()).get("code"),
      { viewer } = locals;
    if (!viewer) redirect(303, STAFF_SIGN_IN);
    const door = staffDoor(locals.root),
      result = await door.setUp(viewer, typeof code === "string" ? code : "");
    if (result.outcome === "refused") redirect(303, STAFF_SIGN_IN);
    if (result.outcome === "changed") {
      const next = await door.open(viewer);
      if (next.state !== "set-up") redirect(303, STAFF_SIGN_IN);
      return fail(409, { problem: "changed" as const, door: next });
    }
    if (result.outcome === "wrong") return refuse(401, "wrong");
    keepStaffCookie(cookies, url, result.token);
    redirect(303, "/staff");
  },

  "lost-phone": async ({ locals }) => {
    if (!locals.viewer || !(await staffDoor(locals.root).lostPhone(locals.viewer.userId)))
      return refuse(409, "refused");
    redirect(303, STAFF_SIGN_IN);
  },

  "sign-out": async ({ locals, cookies, url }) => {
    if (locals.staff) await staffDoor(locals.root).signOut(locals.staff);
    dropStaffCookie(cookies, url);
    redirect(303, STAFF_SIGN_IN);
  },
} satisfies Actions;
