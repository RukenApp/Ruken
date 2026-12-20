export type Poster = { slug: string; name: string; src: string };
type Candidate = {
  slug: string;
  name: string;
  upright: { poster: string } | null;
  wide: { poster: string } | null;
  soon?: boolean;
  playtestBadge?: boolean;
  earlyPlay?: string;
};

// The anonymous feed applies canList before ranking. It can mix in upcoming titles
// and repeat a game with a different clip, neither of which belongs on the wall.
export async function wall(first: () => Promise<{ clips: Candidate[] }>): Promise<Poster[]> {
  try {
    const posters = new Map<string, Poster>();
    for (const clip of (await first()).clips) {
      const { slug, name, upright, wide } = clip;
      const src = upright?.poster || wide?.poster;
      if (!src || clip.soon || clip.playtestBadge || clip.earlyPlay || posters.has(slug)) continue;
      posters.set(slug, { slug, name, src });
      if (posters.size === 6) break;
    }
    return [...posters.values()];
  } catch {
    return [];
  }
}
