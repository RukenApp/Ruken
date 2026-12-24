import { localeOf, makeFormat } from "../../../lib/words/format.ts";
import type { Day, Month } from "../../money/money.browser.ts";

/** Amounts, months and days as the pages about fans write them. A month and a day of the money calendar are whole, so no time zone may move them. */
export function fanFormat(language: string) {
  const place = { language, country: "US" }, { price } = makeFormat(place);
  const date = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(localeOf(place), { ...options, timeZone: "UTC" });
  const months = date({ month: "long", year: "numeric" }), days = date({ dateStyle: "long" });
  return {
    // A minus as it is printed. A hyphen is easy to miss.
    dollars: (cents: number) => price(cents, "USD").replace("-", "−"),
    month: (month: Month) => months.format(new Date(month)), day: (day: Day) => days.format(new Date(day)),
  };
}
