import type { LegalWordsShape } from "../../lib/words/legal/shape.ts";
import { cookieList } from "./legal/cookies.ts";
import { BEAT_EVERY_MS } from "../../lib/play-beat.ts";

// One part of a page to read (src/features/pages/LongRead.svelte).
export interface Part {
  /** The part's address on the page, which its chip jumps to. */
  id: string;
  title: string;
  inContents?: boolean;
  text?: string;
  bullets?: readonly string[];
  after?: string;
  /** Shows the address people can email Ruken at. */
  email?: boolean;
  links?: readonly { href: string; label: string }[];
  items?: readonly { name: string; purpose: string; duration: string }[];
}

export function termsSections({ terms }: LegalWordsShape): Part[] {
  const links: Record<string, Part["links"]> = {
    what: [{ href: "/licenses", label: terms.licensesLink }],
    copied: [{ href: "/copyright", label: terms.copiedLink }],
    disagree: [{ href: "/contact", label: terms.contactLink }],
    makers: [{ href: "/legal/maker-agreement", label: terms.makerLink }],
    changes: [
      { href: "/help/how-the-feed-works", label: terms.feedLink },
      { href: "/privacy", label: terms.privacyLink },
    ],
  };
  return (
    [
      "what",
      "who",
      "account",
      "membership",
      "games",
      "rules",
      "fair",
      "post",
      "copied",
      "pause",
      "makers",
      "wrong",
      "disagree",
      "changes",
    ] as const
  ).map(id => ({
    id,
    ...terms[id],
    inContents: !["what", "rules", "fair", "changes"].includes(id),
    links: links[id],
    email: id === "disagree",
  }));
}

/**
 * `pays` is whether anyone can be paid here. Until they can, the page says nothing of banks, wallets or tax. `shares` is whether a
 * studio's money can be shared, `fans` whether a maker's link can bring someone, `team` whether people can start studios, `editors` whether someone can be let edit a studio's games, `history` whether changes to games are kept and helpers can have keys with a role, and `asStudio` whether someone can use Ruken as a studio. Until they can, the page says nothing of that.
 * `deeper` is whether what brought a play, and how clips do, is kept and shown to makers, and `notices` whether makers are emailed about their games.
 * `playerEmails` is whether players are emailed about their playtests and wishlist, and `translates` whether our AI translates what people read.
 */
export function privacyParts(
  words: LegalWordsShape,
  {
    pays = false,
    shares = false,
    fans = false,
    team = false,
    editors = false,
    history = false,
    asStudio = false,
    deeper = false,
    notices = false,
    playerEmails = false,
    translates = false,
  } = {},
): Part[] {
  const { privacy } = words;
  return (
    [
      "keep",
      "safe",
      "age",
      "texts",
      "membership",
      "play",
      "feed",
      "clip",
      "friends",
      "wish",
      "reviews",
      "testing",
      "makers",
      "cookies",
      "share",
      "where",
      "police",
      "errors",
      "logs",
      "long",
      "choices",
      "ask",
      "under",
      "delete",
      "changes",
    ] as const
  ).map((id): Part => {
    const part = {
      id,
      ...privacy[id],
      inContents: ["keep", "age", "share", "texts", "choices", "ask", "delete"].includes(id),
    };
    if (id === "keep")
      return {
        ...part,
        bullets: [
          ...privacy.keep.bullets,
          ...(shares ? [privacy.shares] : []),
          ...(fans ? [privacy.fans] : []),
          ...(team ? [privacy.team, privacy.moved] : []),
          ...(editors ? [privacy.editors] : []),
          ...(history ? privacy.history : []),
          ...(asStudio ? privacy.using : []),
          ...(notices ? [privacy.notices.keep] : []),
          ...(playerEmails ? [privacy.playerEmails.keep] : []),
          ...(pays ? privacy.paid : []),
        ],
      };
    if (id === "play") {
      const [start, ...rest] = privacy.play.bullets;
      return {
        ...part,
        bullets: [start, privacy.play.beat(BEAT_EVERY_MS / 1000), ...rest, ...(deeper ? privacy.deeper.play : [])],
        links: [{ href: "/help/how-the-feed-works", label: privacy.feedLink }],
      };
    }
    if (id === "share") {
      const { resend } = playerEmails ? privacy.playerEmails : privacy.notices,
        emails = notices || playerEmails;
      return {
        ...part,
        bullets: [
          ...privacy.share.bullets.map(line => (emails && line.startsWith("Resend") ? resend : line)),
          ...(translates ? [privacy.translations] : []),
        ],
      };
    }
    if (id === "clip" && deeper) return { ...part, bullets: [...privacy.clip.bullets, privacy.deeper.clip] };
    if (id === "ask") return { ...part, email: true, links: [{ href: "/contact", label: privacy.contactLink }] };
    if (id === "cookies")
      return { ...part, items: cookieList(words), links: [{ href: "/cookies", label: privacy.cookiesLink }] };
    if (id === "changes") return { ...part, links: [{ href: "/terms", label: privacy.termsLink }] };
    return part;
  });
}

export function cookieParts(words: LegalWordsShape): Part[] {
  return (["choices", "use", "long"] as const).map(id => ({
    id,
    ...words.cookiePage[id],
    ...(id === "use" && { items: cookieList(words) }),
  }));
}
