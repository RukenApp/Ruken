/** A calendar month in Chicago, such as 2027-03. Only `toMonth` and the functions here make one, so a day can't pass for it. */
export type Month = string & { readonly isMonth: true };
/** A calendar day in Chicago, such as 2027-03-31. */
export type Day = string;

export const isMonth = (text: string): text is Month => /^\d{4}-(0[1-9]|1[0-2])$/.test(text);

export function toMonth(text: string): Month {
  if (!isMonth(text)) throw new RangeError(`"${text}" is not a month such as 2027-03`);
  return text;
}

export const monthOfDay = (day: Day) => toMonth(day.slice(0, 7));
