import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickKindWords } from "../../lib/words/kinds/index.ts";
import { pickStaffWords } from "../../lib/words/staff/index.ts";
import { pickWords } from "../../lib/words/index.ts";
import { GAME_PARTS, heldParts, standing, type Case, type ReviewSnapshot } from "../checks/checks.ts";
import { ladderFolderOf, languageNames, mergedAnswers, type HeldAnswers, type Part } from "../games/games.ts";
import { momentOf, type Media } from "./views.ts";

const { questions, checks, studio, content, staff, gameFiles } = pickMakerWords("en");
const { gameCase } = pickStaffWords("en");
const page = pickWords("en").gamePage;
const label = (labels: Record<string, string>, key: string) => (Object.hasOwn(labels, key) ? labels[key]! : key);
const list = (labels: Record<string, string>, codes: string[]) => codes.map(key => label(labels, key)).join(", ");

export function revision({ id, state, pendingPullId, livePullId, pendingSince, changedAt }: ReviewSnapshot) {
  return JSON.stringify([id, state, pendingPullId, livePullId, pendingSince, changedAt]);
}

function answers(game: Case) {
  const topics = Object.entries(game.contentAnswers ?? {}).flatMap(([key, value]) =>
    Object.hasOwn(content.topics, key)
      ? [label(content.topics, key) + " · " + label(content.choices, String(value))]
      : [],
  );
  return {
    name: game.name,
    one_line: game.oneLine,
    about: game.about,
    kind: list(pickKindWords("en"), [...game.genres, ...game.moods]),
    facts: [
      list(studio.controls, game.controls),
      list(questions.playerModes, game.playerModes),
      list(languageNames("en"), game.languages),
      list(studio.areas, game.serverAreas),
      list(studio.good, game.goodToKnow),
      game.playsOffline === null ? null : staff.offline + " · " + (game.playsOffline ? studio.yes : studio.no),
    ]
      .filter(Boolean)
      .join("\n"),
    age_rating: [
      game.ageRating && page.ages[game.ageRating],
      list(
        page.marks,
        game.contentMarks.filter(m => m !== "none"),
      ),
      game.contentNote,
      ...topics,
    ]
      .filter(Boolean)
      .join("\n"),
    other_websites: checks.sites(game.connectHosts),
    release: game.releasedAt ? momentOf(game.releasedAt, "en") : questions.now,
  };
}

const media = (key: string) => "/media/" + key;
/** One set of what a game shows of itself: what players see, or what waits for a check. The banner is first. */
function mediaOf(clips: Case["clips"], pictures: Case["pictures"], banner: string | null, held: boolean): Media {
  return {
    clips: clips.flatMap(({ key, shape, ladder }) => {
      const size = ladder.find(n => n >= 720) ?? ladder.at(-1),
        folder = media(ladderFolderOf(key));
      return size
        ? [
            {
              key,
              src: folder + size + ".mp4",
              poster: folder + "poster.jpg",
              label: shape === "wide" ? studio.wide : studio.upright,
              held,
            },
          ]
        : [];
    }),
    pictures: [...(banner ? [banner] : []), ...pictures.map(({ key }) => key)].map(key => ({
      key,
      src: media(key),
      held,
    })),
  };
}

/** What players see of a game: its clips, its pictures and those of the extras in its store. Whoever bought one that was taken out sees it still. */
function upNow({ clips, pictures, bannerKey, extras }: Case): Media {
  const own = mediaOf(clips, pictures, bannerKey, false);
  return {
    ...own,
    pictures: [
      ...own.pictures,
      ...extras.flatMap(({ name, pictureKey: key }) =>
        key ? [{ key, src: media(key), held: false, extra: name }] : [],
      ),
    ],
  };
}

/** What players see of a game now. What still waits for a check is in To check. */
export const shownOf = (game: Case) => ({
  maker: game.maker.name,
  oneLine: game.oneLine,
  about: game.about,
  href: game.state === "live" ? "/g/" + game.slug : null,
  ...upNow(game),
});

/** What a machine found in a game's files, in words. */
export const findingsOf = ({
  flags,
  outsideHosts,
  unlistedHosts,
}: {
  flags: string[];
  outsideHosts: string[];
  unlistedHosts: string[];
}) =>
  flags.map(flag => {
    if (flag === "offline_mismatch") return gameFiles.mismatch(outsideHosts.join(", "));
    if (flag === "unlisted_host") return gameCase.unlisted + " · " + unlistedHosts.join(", ");
    if (flag === "service_worker") return staff.worker;
    return staff.incomplete;
  });

export function caseView(game: Case, files: { path: string; bytes: number }[]) {
  const { kind, day } = standing(game);
  const held = new Set(heldParts(game));
  const next = { ...game, ...mergedAnswers({ ...game, heldAnswers: game.heldAnswers as HeldAnswers | null }) };
  const current = answers(game);
  const rows = Object.entries(answers(next)).map(([key, value]) => ({
    title: checks.parts[key as Part][0],
    value,
    before: held.has(key as Part) ? current[key as keyof typeof current] : null,
  }));
  const pull = game.pendingPull?.gameId === game.id ? game.pendingPull : null;
  const open = !!(pull && game.pendingSince && !day);
  const scan = pull?.scan;
  const findings = scan ? findingsOf(scan) : undefined;
  const changes = GAME_PARTS.filter(part => held.has(part)).map(part => checks.parts[part][0]);
  if (game.livePullId && pull && game.livePullId !== pull.id) changes.push(staff.newFiles);
  const waiting = mediaOf(game.heldClips, game.heldPictures, game.heldBannerKey, true),
    live = upNow(game);
  const clips = [...waiting.clips, ...live.clips],
    pictures = [...waiting.pictures, ...live.pictures];
  const updates = game.updates.map(u => {
    const key = u.heldPictureKey ?? u.pictureKey;
    return {
      title: u.heldTitle ?? u.title,
      body: u.heldBody ?? u.body,
      picture: key ? { key, src: media(key) } : null,
      held: !!u.heldPictureKey,
    };
  });
  return {
    slug: game.slug,
    name: next.name,
    maker: game.maker.name,
    admitted: game.maker._count.games,
    kind,
    day,
    version: revision(game),
    rows,
    clips,
    pictures,
    updates,
    changes,
    findings,
    files,
    size: pull && checks.files(pull.fileCount, Math.ceil(Number(pull.totalBytes) / 1_000_000)),
    sites: pull && gameCase.sites(pull.connectHosts.join(", ")),
    outside: scan?.outsideHosts,
    canPlay: !!(pull && game.pendingSince),
    waiting: open && !game.pullProblem,
    notCopied: open && !!game.pullProblem,
    canRemove: !day && (kind !== "game" || game.state === "taken_off"),
    parts: GAME_PARTS.filter(p => game.state !== "live" || ["name", "one_line", "files"].includes(p) || held.has(p)),
  };
}
