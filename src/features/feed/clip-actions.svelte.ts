import { SvelteMap } from "svelte/reactivity";
import type { mark as markGame, Mark } from "../actions/actions.browser.ts";
import { startCommand } from "../../lib/machines/command.ts";
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { FeedClip } from "./service.ts";

type Action = Mark | "follow" | "wishlist";
type Progress = "queued" | "sending" | "failed";
export type Pending = Partial<Record<Action, Progress>>;
type By = { name: string; photo: string | null } | null | undefined;
type Notice = {
  message: string;
  kind: "failed" | "undo" | "plain";
  onretry?: () => void;
  onundo?: () => void;
  by?: By;
};
const flags = { like: "liked", save: "saved", repost: "reposted" } as const;

function messages(locale: string) {
  return Promise.race([
    import("../../lib/words/actions/index.ts").then(
      m => m.pickActionWords(locale),
      () => null,
    ),
    new Promise<null>(resolve => setTimeout(() => resolve(null), WAIT_BUDGET_MS)),
  ]);
}

// The same game can occur in multiple rounds, and one maker on several games.
// Keep server-confirmed changes by target, independent of the pager's current position.
export function clipActions(
  locale: string,
  failure: string,
  followed: () => void,
  /** The studio they press as. */ as: () => By,
) {
  const changes = $state<Record<string, { on: boolean; count: number }>>({});
  const progress = $state<Record<string, Progress>>({});
  /** The games that came out since the feed was read. They can be played now, and not wishlisted. */
  const out = $state<Record<string, true>>({});
  const commands = new SvelteMap<string, ReturnType<typeof startCommand>>();
  let notice = $state.raw<Notice>();
  let latest = 0;
  const key = (clip: FeedClip, kind: Action) =>
    kind + "/" + (kind === "follow" ? clip.maker?.handle : clip.post ? clip.id : clip.slug);

  function view(clip: FeedClip) {
    const marks = { ...clip.marks };
    const pending: Pending = {};
    for (const kind of ["like", "save", "repost", "follow", "wishlist"] as const) {
      const id = key(clip, kind);
      pending[kind] = progress[id];
      const saved = changes[id];
      if (saved && kind !== "follow" && kind !== "wishlist") {
        marks[flags[kind]] = saved.on;
        marks[`${kind}s`] = saved.count;
      }
    }
    const following = changes[key(clip, "follow")]?.on ?? clip.maker?.following ?? false;
    const wishlisted = changes[key(clip, "wishlist")]?.on ?? clip.wishlisted;
    const soon = out[clip.slug] ? undefined : clip.soon;
    return { ...clip, soon, marks, pending, wishlisted, maker: clip.maker && { ...clip.maker, following } };
  }

  function tap(clip: FeedClip, kind: Action, setOn = false, write?: typeof markGame) {
    const id = key(clip, kind);
    const existing = commands.get(id);
    if (existing) {
      if (existing.machine.state === "failed") {
        notice = undefined;
        existing.retry();
      }
      return;
    }
    const { maker, slug, name, marks, wishlisted } = clip;
    if (kind === "follow" && (!maker?.listed || maker.mine)) return;
    const on = setOn || !(kind === "follow" ? maker?.following : kind === "wishlist" ? wishlisted : marks[flags[kind]]);
    let saved: { on: boolean; count: number };
    const by = on && kind !== "wishlist" && kind !== "repost" ? as() : null;
    let words: ReturnType<typeof messages> | undefined;
    const command = startCommand(async token => {
      if (by || kind === "wishlist" || (kind === "follow" && !on)) words = messages(locale);
      // A signed-out feed never writes. Load the transport inside the command so a failed import can be retried.
      const { followMaker, wishlist, mark } = await import("../actions/actions.browser.ts");
      const response = await (kind === "follow"
        ? followMaker(maker!.handle, token, on)
        : kind === "wishlist"
          ? wishlist(slug, token, on)
          : (write ?? mark)(clip.post?.id ?? slug, kind, token, on));
      if (kind === "wishlist" && response.status === 409) out[slug] = true;
      if (!response.ok) return false;
      saved = await response.json();
      return saved.on === on;
    });
    commands.set(id, command);
    command.machine.subscribe(state => {
      if (state === "idle") return;
      if (state === "queued" || state === "sending" || state === "failed") progress[id] = state;
      if (state === "failed" && out[slug] && kind === "wishlist") {
        commands.delete(id);
        delete progress[id];
        return;
      }
      if (state === "failed") {
        latest++;
        notice = { kind: "failed", message: failure, onretry: () => tap(clip, kind) };
      }
      if (state !== "done") return;
      commands.delete(id);
      delete progress[id];
      changes[id] = saved;
      if (kind === "follow" && on) followed();
      if (!words) return;
      const version = ++latest;
      void words.then(w => {
        if (!w || version !== latest) return;
        notice = on
          ? { kind: "plain", by, message: by ? w.as[kind as "like"](by.name) : w.wishlist(name) }
          : {
              kind: "undo",
              message: kind === "follow" ? w.unfollowed(maker!.name) : w.removed,
              onundo: () => tap(clip, kind, true),
            };
      });
    });
    latest++;
    notice = undefined;
    command.tap();
  }

  return {
    view,
    tap,
    get notice() {
      return notice;
    },
    dismiss() {
      notice = undefined;
    },
    leave() {
      latest++;
      for (const command of commands.values()) command.leave();
    },
  };
}
