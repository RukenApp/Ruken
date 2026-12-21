// A failed optional mute cannot turn an accepted report into a retry.
export async function afterReport(response: Response, mute: boolean, sendMute: () => Promise<void>) {
  if (response.status !== 204) throw new Error();
  if (!mute) return false;
  try {
    await sendMute();
    return true;
  } catch {
    return false;
  }
}
