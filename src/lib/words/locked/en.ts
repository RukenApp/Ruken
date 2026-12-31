// The one page of someone under 18 while Ruken is 18+ (docs/superpowers/adults-only.md).
export const words = {
  locale: "en",
  title: "Ruken is 18+ for now",
  kept: "Your account is locked, not deleted. Everything on it stays.",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `It opens again by itself on ${day}, when you turn 18.`,
  download: "Download my details",
} as const;
