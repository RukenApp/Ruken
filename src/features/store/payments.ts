import type { AppRoot } from "../../lib/server/root.ts";
import { fakePayments } from "./fake-payments.ts";
import type { StorePayments } from "./ports.ts";

/** Both throw. `declined` would promise that nothing was taken, and `off` has asked nobody. */
const off: StorePayments = {
  name: "off",
  open: async () => {
    throw new Error("Buying is off");
  },
  pay: async () => {
    throw new Error("Buying is off");
  },
};

/** Production sells nothing before paid launch, and never uses the fake. */
export const storePaymentsOf = (root: Pick<AppRoot, "auth">): StorePayments =>
  root.auth.production ? off : fakePayments;
