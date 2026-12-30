const hosts = {
  youtube: ["youtube.com", "youtu.be"],
  twitch: ["twitch.tv"],
  discord: ["discord.gg", "discord.com"],
  x: ["x.com", "twitter.com"],
  bluesky: ["bsky.app"],
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  steam: ["steampowered.com", "steamcommunity.com"],
  itchio: ["itch.io"],
  github: ["github.com"],
};

export type SocialSite = keyof typeof hosts;

export function socialSiteOf(url: string): SocialSite | null {
  const host = URL.parse(url)?.hostname;
  if (!host) return null;
  return (
    (Object.keys(hosts) as SocialSite[]).find(site =>
      hosts[site].some(domain => host === domain || host.endsWith("." + domain)),
    ) ?? null
  );
}
