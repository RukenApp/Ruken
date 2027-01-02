import type { IconName } from "../../../lib/ui/icons.ts";
import type { PublicWordsShape } from "../../../lib/words/public/index.ts";

export interface MenuLink {
  label: string;
  href: `/${string}`;
}
/** A link that may also leave ruken.io. */
export interface WayLink {
  label: string;
  href: MenuLink["href"] | `https://${string}`;
}
export interface PublicMenu {
  lines: (MenuLink & { icon: IconName })[];
  more: { label: string; links: MenuLink[] }[];
}

/** What the public pages' menu lists. A page's PR adds its own line: a line with no page fails links.test.ts. */
export function publicMenu({ menu: w }: PublicWordsShape, apps = true): PublicMenu {
  return {
    lines: [
      { icon: "compass", label: w.explore, href: "/feed" },
      { icon: "home", label: w.home, href: "/" },
      { icon: "check", label: w.choose, href: "/how-we-choose" },
      { icon: "code", label: w.makers, href: "/for-makers" },
    ],
    more: [
      {
        label: w.help,
        links: [
          { label: w.help, href: "/help" },
          { label: w.makerHelp, href: "/help/get-your-game-on-ruken" },
        ],
      },
      {
        label: w.ruken,
        links: [
          { label: w.about, href: "/about" },
          { label: w.changelog, href: "/changelog" },
          { label: w.press, href: "/press" },
          ...(apps ? [{ label: w.apps, href: "/apps" } as const] : []),
          { label: w.contact, href: "/contact" },
        ],
      },
      {
        label: w.smallPrint,
        links: [
          { label: w.rules, href: "/rules" },
          { label: w.terms, href: "/terms" },
          { label: w.privacy, href: "/privacy" },
          { label: w.cookies, href: "/cookies" },
          { label: w.copyright, href: "/copyright" },
          { label: w.access, href: "/accessibility" },
          { label: w.licenses, href: "/licenses" },
          { label: w.agreement, href: "/legal/maker-agreement" },
        ],
      },
    ],
  };
}
