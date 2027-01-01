// One answer for every visitor, kept a while at Cloudflare. The database sleeps when nobody asks it, and its free plan counts the
// hours it is awake, so a page that crawlers open all day must not ask each time.
export type AnswerStore = Pick<Cache, "match" | "put">;
const cloudflares = () => (globalThis as { caches?: { default?: AnswerStore } }).caches?.default;

/**
 * What `read` said at most `seconds` ago. `name` says which version of Ruken asks: the next may keep another shape. Only for what
 * every visitor may see and what JSON can hold. An empty answer isn't kept, so what couldn't be read is asked for again, and a
 * store that fails is as good as none. `read` can hand on an answer that comes after this visitor has left: it is kept for the
 * next one, which `background` waits for.
 */
export async function sharedAnswer<T>(
  name: string,
  seconds: number,
  read: (late: (answer: Promise<T | null>) => void) => Promise<T | null>,
  background: (task: () => Promise<void>) => void,
  store = cloudflares(),
): Promise<T | null> {
  const key = `https://shared.ruken.internal/${name}`;
  const kept = await store
    ?.match(key)
    .then(found => found?.json())
    .catch(() => undefined);
  if (kept) return kept as T;
  const keep = async (answer: T | null) => {
    if (answer !== null)
      await store
        ?.put(key, Response.json(answer, { headers: { "cache-control": `max-age=${seconds}` } }))
        .catch(() => undefined);
  };
  const answer = await read(late => background(async () => keep(await late)));
  await keep(answer);
  return answer;
}
