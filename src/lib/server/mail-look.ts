// How every email looks: Ruken's dark green, its name, one heading and one big button, as the site has them. Mail apps know no
// stylesheet and no variables, so the values are written into each part; a test holds them to tokens.css. Each email also goes as
// plain text, which says the same.

/** What emails take from tokens.css. A test holds each to its token. */
export const MAIL_TOKENS = {
  ground: "#112f2c",
  raised: "#004f46",
  text: "#ffffff",
  soft: "#b4cdc2",
  main: "#006eb8",
  link: "#a7d4e4",
  button: "30px",
  box: "14px",
} as const;
const t = MAIL_TOKENS;

export interface MailButton {
  label: string;
  href: string;
}
export interface MailLook {
  language?: string;
  /** What it says under the subject, a paragraph each. */
  lines?: string[];
  /** The numbers to type, on their own and big. */
  code?: string;
  /** What to do next. */
  button?: MailButton;
  /** Several things to tell, each with its own button. */
  things?: { line: string; button: MailButton }[];
  /** Said small at the end: what to do if it isn't theirs. */
  small?: string;
  /** Where to change what comes. */
  change?: MailButton;
  /** Where to stop them all, without signing in. */
  stop?: MailButton;
}

const SYSTEM = "'Schibsted Grotesk',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
  DISPLAY = "'Young Serif',Georgia,'Times New Roman',serif";

const escaped = (text: string) => text.replace(/[&<>"']/g, mark => `&#${String(mark.charCodeAt(0))};`);

/** Words from makers and players end up in mails, so everything is escaped, and only our own addresses become links. */
export function mailHtml(
  site: string,
  title: string,
  { language, lines = [], code, button, things = [], small, change, stop }: MailLook,
): string {
  const said = (text: string) =>
    text
      .split(/(https?:\/\/[^\s<>"]*[^\s<>".,:;!?)])/)
      .map((part, nth) => (nth % 2 && isOurs(part) ? link({ label: shortOf(part), href: part }) : escaped(part)))
      .join("");
  const isOurs = (url: string) => URL.canParse(url) && new URL(url).origin === new URL(site).origin;
  const link = ({ label, href }: MailButton) =>
    `<a href="${escaped(href)}" style="color:${t.link};text-decoration:underline">${escaped(label)}</a>`;
  const p = (text: string, style: string) =>
    `<p style="margin:0 0 18px;font:${style};color:${t.text}">${said(text)}</p>`;
  // The cell carries the colour, so Outlook, which ignores a link's padding, draws a button too.
  const pressed = ({ label, href }: MailButton) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px"><tr><td bgcolor="${t.main}" style="background:${t.main};border-radius:${t.button}"><a href="${escaped(href)}" style="display:inline-block;padding:15px 28px;font:600 17px/1.2 ${SYSTEM};color:${t.text};text-decoration:none">${escaped(label)}</a></td></tr></table>`;
  const box = (inside: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr><td bgcolor="${t.raised}" style="background:${t.raised};border-radius:${t.box};padding:20px">${inside}</td></tr></table>`;
  // A long address or name breaks where it must, or the mail would be wider than a phone. Korean breaks a line between words, as English does.
  const words = `overflow-wrap:anywhere;word-break:${language === "ko" ? "keep-all" : "break-word"}`;
  return (
    `<!doctype html><html${language ? ` lang="${escaped(language)}"` : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${escaped(title)}</title></head>` +
    `<body bgcolor="${t.ground}" style="margin:0;padding:0;background:${t.ground}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${t.ground}" style="background:${t.ground}"><tr><td align="center" style="padding:32px 24px 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px"><tr><td align="left" style="${words}">` +
    `<a href="${escaped(site)}" style="font:400 26px/1 ${DISPLAY};color:${t.text};text-decoration:none">Ruken</a>` +
    `<h1 style="margin:32px 0 14px;font:400 31px/1.15 ${DISPLAY};color:${t.text}">${escaped(title)}</h1>` +
    lines.map(line => p(line, `400 17px/1.45 ${SYSTEM}`)).join("") +
    (code
      ? box(
          `<div style="font:600 38px/1.1 ${SYSTEM};letter-spacing:8px;text-align:center;color:${t.text}">${escaped(code)}</div>`,
        )
      : "") +
    things.map(({ line, button: next }) => box(p(line, `600 18px/1.35 ${SYSTEM}`) + pressed(next))).join("") +
    (button ? pressed(button) : "") +
    (small ? `<p style="margin:18px 0 0;font:400 15px/1.45 ${SYSTEM};color:${t.soft}">${said(small)}</p>` : "") +
    `<p style="margin:32px 0 0;padding:18px 0 0;border-top:1px solid ${t.raised};font:400 14px/1.45 ${SYSTEM};color:${t.soft}">${[stop, change].map(one => (one ? link(one) + " · " : "")).join("")}${link({ label: new URL(site).host, href: site })}</p>` +
    `</td></tr></table></td></tr></table></body></html>`
  );
}

/** An address as a person reads it: ruken.io/sign-in. */
const shortOf = (url: string) => url.replace(/^https?:\/\//, "");

/**
 * The look of a mail that is only words. An address at its end becomes the button, called `label`, or the address itself without one.
 * A first sentence that only says the subject again is left out, because the subject is the heading.
 */
export function lookOf(subject: string, text: string, label?: string): MailLook {
  const said = [".", "。"].reduce(
    (rest, stop) => (rest.startsWith(subject + stop) ? rest.slice(subject.length + 1).trimStart() : rest),
    text,
  );
  const [, before, colon, href] = /^(.*?)(\s*[:：]\s*|\s+)?(https?:\/\/\S*[^\s.。])$/s.exec(said) ?? [];
  if (!href) return { lines: [said] };
  // Without a colon the address belongs to the sentence, as in "change it on ruken.io", so it stays there too.
  const line = colon?.trim() ? before + (colon.includes("：") || /[\u3040-\u9fff]$/.test(before!) ? "。" : ".") : said;
  return { lines: before ? [line] : [], button: { label: label ?? shortOf(href), href } };
}

/** The look of a code's mail: how long it works, the numbers big and by themselves, then what to do with them. */
export function codeLook(text: string, code: string): MailLook {
  const after = text.slice(text.indexOf(code) + code.length).replace(/^[^.。]*[.。]\s*/, "");
  const [, line, small] = /^(.*?[.。])\s*(.*)$/s.exec(after) ?? [];
  return { lines: [line ?? after], code, small };
}
