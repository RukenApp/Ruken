import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty, fingerprint, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { mayLockPosts } from "../../looks/looks.ts";
import { gatesOf } from "../../record/record.ts";
import { may, ROOMS, type StaffJob, type Tick } from "../jobs.ts";
import { changedPages, changeHow, pressOnce, stillHere, type HowChange } from "../repository.ts";
import { HOW_LONGEST, stepsOf, type HowView } from "./how.browser.ts";
import { refuse, staying } from "./people.ts";
import type { Access, PressRun } from "./shell.ts";

const {
  shell: words,
  how: { first, harm },
} = pickStaffWords("en");
/** Each page's address and the words it starts with, which go by the room it is about. Someone in danger shows up in Held. */
const PAGES = {
  "to-check": "games",
  reports: "reports",
  held: "held",
  "in-danger": "care",
  safety: "safety",
  "set-up": "set_up",
} as const;
type Slug = keyof typeof PAGES;
const SLUGS = Object.keys(PAGES) as Slug[];
const isPage = (slug: string | undefined): slug is Slug => slug !== undefined && Object.hasOwn(PAGES, slug);
const roomOf = (slug: Slug) => (slug === "in-danger" ? "held" : PAGES[slug]);
type Looks = Pick<Access, "looker">;
/** The pages there are now. The one for someone in danger isn't there until the Owner said yes to what it tells staff to do. */
const shown = ({ looker }: Looks) =>
  SLUGS.filter(slug => slug !== "in-danger" || !gatesOf("ai_look_care", looker.name).includes("guide"));
/** The steps for someone in danger, as that page says them now. */
export const careSteps = async () =>
  stepsOf((await changedPages()).find(({ slug }) => slug === "in-danger")?.body ?? first.care.steps.join("\n"));

export const howTitle = (slug: string) => (isPage(slug) ? first[PAGES[slug]].title : null);
/** The pages about the rooms a job and its ticks open, which someone new reads first. */
export const pagesFor = ({ job, ticks }: { job: StaffJob; ticks: readonly Tick[] }, looks: Looks) =>
  shown(looks)
    .filter(slug => may(job, ticks, ROOMS[roomOf(slug)]))
    .map(slug => ({ slug, title: first[PAGES[slug]].title }));

/** Every page, opened at the one that was asked for, or at the first about a room of this person's. */
export async function howRoom({ staff, looker, looks }: Access, asked?: string): Promise<HowView> {
  const slugs = shown({ looker });
  if (asked !== undefined && !(isPage(asked) && slugs.includes(asked))) throw new GameError("", 404);
  const rows = await changedPages(),
    mayChange = may(staff.job, staff.ticks, "handbook");
  return {
    open: asked ?? pagesFor(staff, { looker })[0]?.slug ?? slugs[0]!,
    mayChange,
    mayDecide: may(staff.job, staff.ticks, "owner"),
    pages: slugs.map(slug => {
      const { title, steps: always } = first[PAGES[slug]],
        steps = slug === "held" ? [...always, ...harm[mayLockPosts(looks) ? "open" : "closed"]] : always,
        row = rows.find(one => one.slug === slug);
      return {
        slug,
        title,
        body: row?.body ?? steps.join("\n"),
        changed: row ? { at: row.changedAt.toISOString(), by: row.by } : null,
        suggestion: (mayChange && row?.suggestion) || null,
      };
    }),
  };
}

/** The change that was pressed, or null when it is none of them. */
function readChange({ do: act, ...rest }: Record<string, unknown>): HowChange | null {
  const only = (...names: string[]) =>
    Object.keys(rest).length === names.length && names.every(name => Object.hasOwn(rest, name));
  const { since: typed, body: text, suggestion } = rest,
    since = typeof typed === "string" && !Number.isNaN(Date.parse(typed)) ? new Date(typed) : null;
  if (act === "edit" && only("body", "since") && (since || typed === null)) {
    const body =
      typeof text === "string" && text.length <= HOW_LONGEST && !text.includes("\0") ? stepsOf(text).join("\n") : "";
    return body ? { do: act, body, since } : null;
  }
  if (typeof suggestion !== "string" || !/^[\w-]{1,64}$/.test(suggestion)) return null;
  if (act === "take" && only("suggestion", "since") && since) return { do: act, suggestion, since };
  return act === "leave" && only("suggestion") ? { do: act, suggestion } : null;
}

/** Changes a page by hand, or says yes or no to what Ruken AI suggests for it, which only the owner may. */
export const decideHow: PressRun = async (access, fields, { request, params }) => {
  const { staff, userId, needs } = access,
    slug = params.page;
  if (!isPage(slug) || !shown(access).includes(slug)) return empty(404);
  if (fields.do === "take" || fields.do === "leave") needs("owner");
  const change = readChange(fields);
  if (!change) return empty(400);
  const kind = "staff-how",
    said = { slug, ...change, since: "since" in change ? (change.since?.toISOString() ?? null) : null },
    by = { actorId: userId, job: staff.job, doneAlone: false },
    page = { slug, room: slug.replaceAll("-", "_"), title: first[PAGES[slug]].title };
  const now = async () => ((await stillHere(staff)) ? howRoom(access, slug) : null);
  try {
    const answer = await keyed(request, async id =>
      pressOnce(
        { userId, id, kind, fingerprint: await fingerprint(kind, said) },
        staff,
        undefined,
        refuse(staying),
        (tx, at) => changeHow(tx, at, by, page, change),
      ),
    );
    const view = answer.ok && (await now());
    return !answer.ok ? answer : view ? Response.json(view) : empty(404);
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    // The page was old, so it gets the page as it is now, and the next press is about that.
    const view = await now();
    return view ? Response.json({ says: words.fresh, now: view }, { status: 409 }) : empty(404);
  }
};
