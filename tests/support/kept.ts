const NAMES =
  "Ruken|Coinflow|Twilio|Didit|Discord|GitHub Desktop|GitHub|Git|Steam|Epic|Unity Hub|Unity|Unreal Engine|Unreal|Godot|GameMaker|Bevy|Phaser|PixiJS|Three\\.js|Vite|itch\\.io|Stripe|WhatsApp|Facebook|Reddit|Substack|YouTube|TikTok|Twitch|Kick|Google|Apple|Cloudflare|Phantom|Solana|Neon|Zoho|Resend|Sentry|PostHog|CyberTipline|Illinois|Claude|Anthropic|Chrome|Firefox|Safari|Edge|Microsoft|Windows|Intel|AMD|macOS|Mac|Linux|Ubuntu|Debian|Android|iPhone|iPad|QuickTime Player|Xbox|PlayStation|Wi-Fi|WebP|WebGL|WebM|Wasm|JavaScript|Lifeline|Kids Help Phone";

/** Words that are the same in every language: addresses, commands, kinds of file, companies and what people type. An address
    ends at the first letter it can't hold, as Japanese and Chinese put no space after it. */
export const KEPT = new RegExp(
  [
    String.raw`https?:\/\/[\w\-./@#?=&%:~]+`,
    String.raw`\bruken\.io(?:\/[\w\-./@#?=&%]*)?`,
    String.raw`[\w.+-]+@[\w-]+\.[\w.]+`,
    String.raw`npx @ruken\/cli(?: [a-z]+)*`,
    String.raw`\/[a-z]+\/[a-z/]+`,
    String.raw`\B\.[a-z]{2,5}\b`,
    String.raw`\b[\w-]+\.(?:html|zip|exe|json|png)\b`,
    String.raw`\b(?:${NAMES})\b`,
    String.raw`\b(?!LIVE\b)[A-Z][A-Z0-9]{2,}\b`,
  ].join("|"),
  "g",
);
