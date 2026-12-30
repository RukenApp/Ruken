/** Whether this is a time zone this server knows, as "America/Chicago". */
export function isZone(zone: string) {
  try {
    return zone.length <= 64 && !!new Intl.DateTimeFormat("en-US", { timeZone: zone });
  } catch {
    return false;
  }
}

/** Notices go out from 9:00 until 20:00 where the person is. */
export function awake(zone: string, now: number) {
  if (!isZone(zone)) return false;
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(now),
  );
  return hour >= 9 && hour < 20;
}
