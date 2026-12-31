import { expect, it } from "bun:test";
import { stayAwake } from "../../../src/features/play/awake.ts";

// The screen stays on while a game is played, because a gamepad doesn't count as touching the phone.

function phone(answer?: Promise<void>) {
  const page = Object.assign(new EventTarget(), { hidden: false });
  let asked = 0,
    held = 0;
  const lock = {
    async request() {
      asked++;
      await answer;
      held++;
      return {
        release: () => {
          held--;
          return Promise.resolve();
        },
      };
    },
  };
  return { page, lock, asked: () => asked, held: () => held };
}
const settled = () => new Promise(resolve => setImmediate(resolve));

it("holds the screen on until it is let go", async () => {
  const { page, lock, held } = phone();
  const stop = stayAwake(lock, page);
  await settled();
  expect(held()).toBe(1);
  stop();
  await settled();
  expect(held()).toBe(0);
});

it("asks again when the person comes back to the tab, since the browser lets go when they leave", async () => {
  const { page, lock, asked } = phone();
  const stop = stayAwake(lock, page);
  await settled();
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(asked()).toBe(1);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(asked()).toBe(2);
  stop();
  page.dispatchEvent(new Event("visibilitychange"));
  expect(asked()).toBe(2);
});

it("lets go of a lock that comes after the game was left", async () => {
  const late = Promise.withResolvers<void>();
  const { page, lock, held } = phone(late.promise);
  stayAwake(lock, page)();
  late.resolve();
  await settled();
  expect(held()).toBe(0);
});

it("does nothing where the browser can't, or says no", async () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  stayAwake(undefined, page)();
  stayAwake({ request: () => Promise.reject(new Error("Low battery")) }, page)();
  await settled();
});
