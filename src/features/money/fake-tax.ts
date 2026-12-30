import type { TaxForms } from "./ports.ts";
import type { FakeRows } from "./store/fake-rows.ts";

/** The tax form with no company behind it. The test form writes the row that `state` reads. */
export const fakeTaxForms = (rows: Pick<FakeRows, "person">): TaxForms => ({
  name: "fake",
  form: async (_, where, back) => ({
    url: "/studio/money/pay/test-form?" + new URLSearchParams({ form: "tax", where, back }),
  }),
  state: async person => ({ state: (await rows.person(person)).tax }),
});
