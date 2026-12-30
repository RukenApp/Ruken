import { switches } from "../../features/staff/staff.ts";
import { storePaymentsOf } from "../../features/store/store.ts";

/**
 * Who takes the payments here, and whether staff have buying turned off in Set up. The switch is read only when the store asks, so
 * nothing is read where nobody takes a payment. A purchase asks again in its own transaction, `db`.
 */
export const buyingOf = (root: Parameters<typeof storePaymentsOf>[0]) => ({
  payments: storePaymentsOf(root),
  paused: async (db?: Parameters<typeof switches>[0]) => !(await switches(db)).buying,
});
