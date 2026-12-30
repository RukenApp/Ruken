import type { PageServerLoad } from "./$types";
import { refundsOf } from "../../../../features/membership/membership.ts";
import { accountRoom, staffLoad } from "../../../../features/staff/staff.ts";
import { storePaymentsOf } from "../../../../features/store/store.ts";

export const load: PageServerLoad = async event => ({
  view: await staffLoad(event, "look_up", access =>
    accountRoom(
      access,
      event.params.id,
      refundsOf(event.locals.root),
      storePaymentsOf(event.locals.root).name !== "off",
    ),
  ),
});
