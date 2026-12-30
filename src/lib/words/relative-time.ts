/** How long ago, in a language's own words: "2 days ago", "yesterday". `justNow` is its word for under a minute. */
export function agoIn(locale: string, justNow: string) {
  return (ms: number) => {
    const minutes = Math.floor(ms / 60_000),
      hours = Math.floor(minutes / 60);
    if (minutes < 1) return justNow;
    const written = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    return minutes < 60
      ? written.format(-minutes, "minute")
      : hours < 24
        ? written.format(-hours, "hour")
        : written.format(-Math.floor(hours / 24), "day");
  };
}
