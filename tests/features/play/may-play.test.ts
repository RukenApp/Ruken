import { describe, expect, it } from "bun:test";
import { mayPlay, deviceOf, playBasis, type PlayGame } from "../../../src/features/play/may-play.ts";

const game = { freeToPlay: false, makerUserId: "maker" };
const viewer = { userId: "u", isStaff: false, isMember: false };

describe("playBasis", () => {
  it("sends a stranger and a non-member to the paywall", () => {
    expect(playBasis({ game, viewer: null })).toBeNull();
    expect(playBasis({ game, viewer })).toBeNull();
  });

  it("lets a member in, as a member", () => {
    expect(playBasis({ game, viewer: { ...viewer, isMember: true } })).toBe("member");
  });

  it("requires an account even for a free game", () => {
    expect(playBasis({ game: { ...game, freeToPlay: true }, viewer: null })).toBeNull();
  });

  // Design 6: a free game, staff and a maker's own game never count for pay, so a member's play of a free game must
  // not be recorded as a member's.
  it("never records a member's play of a free game as a member's", () => {
    expect(playBasis({ game: { ...game, freeToPlay: true }, viewer: { ...viewer, isMember: true } })).toBe("free_game");
  });

  it("records staff as staff, and a maker on their own game as that, member or not", () => {
    expect(playBasis({ game, viewer: { ...viewer, isStaff: true, isMember: true } })).toBe("staff");
    expect(playBasis({ game, viewer: { userId: "maker", isStaff: true, isMember: true } })).toBe("own_game");
    expect(playBasis({ game, viewer: { userId: "maker", isStaff: false, isMember: false } })).toBe("own_game");
  });

  it("puts staff before a free game: of the reasons that hold, the first of the four wins", () => {
    expect(playBasis({ game: { ...game, freeToPlay: true }, viewer: { ...viewer, isStaff: true } })).toBe("staff");
  });

  it("treats a maker as a stranger on someone else's game", () => {
    expect(playBasis({ game, viewer: { ...viewer, userId: "other-maker" } })).toBeNull();
  });
});

describe("deviceOf", () => {
  const pixel =
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
  const ipad =
    "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
  const androidTablet =
    "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
  const desktop =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

  it("knows a phone by what it says it is", () => {
    expect(deviceOf(pixel)).toBe("phone");
    expect(deviceOf(iphone)).toBe("phone");
  });

  it("knows a tablet, which an iPad's Mobile word must not turn into a phone", () => {
    expect(deviceOf(ipad)).toBe("tablet");
    expect(deviceOf(androidTablet)).toBe("tablet");
  });

  it("calls anything else a computer", () => {
    expect(deviceOf(desktop)).toBe("computer");
    expect(deviceOf(null)).toBe("computer");
  });
});

describe("mayPlay", () => {
  const live: PlayGame = {
    ...game,
    state: "live",
    releasedAt: null,
    id: "game",
    publicId: "aaaaaaaaaa",
    livePullId: "p1",
    ageRating: "age_7",
    connectHosts: [],
  };
  const adult = { ...viewer, ageBand: "adult", ageVerified: false } as const;
  const rated = { ...live, ageRating: "age_18" } as const;
  const teen = { ...adult, ageBand: "under18" } as const;

  it("hides missing, unpublished and unrated games before asking anyone to sign in", () => {
    for (const unavailable of [
      null,
      { ...live, state: "draft" },
      { ...live, livePullId: null },
      { ...live, ageRating: null },
    ])
      expect(mayPlay(unavailable, null)).toEqual({ refused: "missing" });
  });
  it("hides 18+ even from teen staff, and hides 16+ only from younger teens", () => {
    for (const player of [null, teen, { ...teen, ageVerified: true, isStaff: true }])
      expect(mayPlay(rated, player)).toEqual({ refused: "missing" });
    const sixteen = { ...live, ageRating: "age_16" } as const;
    expect(mayPlay(sixteen, { ...teen, ageBand: "under16" })).toEqual({ refused: "missing" });
    expect(mayPlay(sixteen, teen)).toEqual({ refused: "join" });
    expect(mayPlay(sixteen, null)).toEqual({ refused: "sign-in" });
    expect(mayPlay({ ...live, freeToPlay: true }, null)).toEqual({ refused: "sign-in" });
  });
  it("keeps a future game private to staff and its maker until the exact release time", () => {
    const future = {
      ...live,
      releasedAt: new Date(1000),
      freeToPlay: true,
      testPullId: "new",
      waitingHosts: ["test.example"],
    };
    for (const viewer of [null, adult, { ...adult, isMember: true }])
      expect(mayPlay(future, viewer, new Date(999))).toEqual({ refused: "not-out" });
    expect(mayPlay(future, { ...adult, isStaff: true }, new Date(999))).toMatchObject({ basis: "staff", pullId: "p1" });
    expect(mayPlay(future, { ...adult, userId: "maker" }, new Date(999))).toMatchObject({
      basis: "own_game",
      pullId: "new",
      game: { connectHosts: ["test.example"] },
    });
    expect(mayPlay(future, adult, new Date(1000))).toMatchObject({ basis: "free_game", pullId: "p1" });
  });
  it("gives the files nobody checked yet to a studio's Owners and who can edit, and the ones that passed to the rest of its team", () => {
    const on = (role: "owner" | "edit" | "numbers") => ({
      teams: [{ id: "maker", name: "Pixel Fern", handle: "fern", role, working: true }],
    });
    const update = { ...live, testPullId: "new", waitingHosts: ["test.example"] };
    for (const role of ["owner", "edit"] as const)
      expect(mayPlay(update, { ...adult, ...on(role) })).toMatchObject({ basis: "own_game", pullId: "new" });
    // What they play never counts for pay either.
    for (const looker of [
      { ...adult, ...on("numbers") },
      { ...teen, ...on("numbers") },
    ]) {
      expect(mayPlay(update, looker)).toMatchObject({ basis: "own_game", pullId: "p1" });
      // Not by a playtester's try either.
      expect(mayPlay(update, { ...looker, isPlaytester: true, tries: true })).toMatchObject({
        basis: "own_game",
        pullId: "p1",
      });
      for (const state of ["draft", "sent_back", "checking"])
        expect(mayPlay({ ...update, state, livePullId: null }, looker)).toEqual({ refused: "missing" });
      // The feed offers them Play before it comes out, so it opens, with the files that passed.
      for (const isStaff of [false, true])
        for (const isPlaytester of [false, true])
          expect(
            mayPlay({ ...update, releasedAt: new Date(1000) }, { ...looker, isStaff, isPlaytester }, new Date(999)),
          ).toMatchObject({ basis: "own_game", pullId: "p1" });
    }
    expect(mayPlay({ ...update, ageRating: "age_18" }, { ...teen, ...on("numbers") })).toEqual({ refused: "missing" });
  });
  it("checks adulthood before access, including for a game's maker", () => {
    expect(mayPlay(rated, adult)).toEqual({ refused: "age-check" });
    expect(mayPlay(rated, { ...adult, userId: "maker" })).toEqual({ refused: "age-check" });
    expect(mayPlay(rated, { ...adult, ageVerified: true })).toEqual({ refused: "join" });
    expect(mayPlay(rated, { ...adult, ageVerified: true, isMember: true })).toMatchObject({ basis: "member" });
  });
});
