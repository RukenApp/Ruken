// Payment: one machine for Join, the game page store, Extras while playing and buying in the apps (components.md
// section 9). `payNow` is a saved card, Apple Pay or Google Pay. `unsure` is a payment that may have been taken: its `retry` finishes
// that one and never starts another. `askHelp` is one that went wrong, and nothing more can be done here. `back` goes to the ways
// to pay, and a screen offers it only while nothing has been sent.
import { define } from "./machine.ts";

export const payment = define("choosing", {
  choosing: { card: "formLoading", payNow: "paying", crypto: "walletPick", store: "storeSheet" },
  formLoading: { failed: "formFailed", loaded: "filling" },
  formFailed: { retry: "formLoading" },
  filling: { complete: "ready", back: "choosing" },
  ready: { pay: "paying", back: "choosing" },
  paying: {
    paid: "paid",
    declined: "declined",
    no: "walletNo",
    offline: "offline",
    unsure: "unsure",
    askHelp: "askHelp",
  },
  declined: { retry: "paying", otherCard: "filling" },
  offline: { retry: "paying", otherCard: "filling" },
  unsure: { retry: "paying" },
  askHelp: {},
  walletPick: { thisDevice: "walletWaiting", otherPhone: "walletScan", back: "choosing" },
  walletWaiting: {
    paid: "paid",
    no: "walletNo",
    offline: "offline",
    unsure: "unsure",
    askHelp: "askHelp",
    back: "choosing",
  },
  walletScan: {
    paid: "paid",
    no: "walletNo",
    offline: "offline",
    unsure: "unsure",
    askHelp: "askHelp",
    back: "choosing",
  },
  walletNo: { retry: "walletPick", otherCard: "formLoading" },
  storeSheet: { confirm: "storeWaiting", cancel: "storeCancelled" },
  storeWaiting: { paid: "paid", failed: "storeFailed" },
  storeCancelled: {},
  storeFailed: {},
  paid: {},
});

export type PaymentState = keyof typeof payment.table;
