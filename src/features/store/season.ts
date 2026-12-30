/** The last day a season may end that is picked on a day: 365 days on. Both are days in Chicago, such as 2027-03-31. */
export const lastSeasonDay = (today: string) =>
  new Date(Date.parse(today) + 365 * 86_400_000).toISOString().slice(0, 10);
