import type { Counted } from "../counts.ts";

const retry = "Try again";
const connection = "Check your Wi‑Fi or data, then try again.";
const restrictLine = "Their replies to you show only to them.";

export const words = {
  locale: "en",
  menu: {
    more: "More", signIn: "Sign in first", report: "Report this page",
    mute: "Mute", unmute: "Unmute", restrict: "Restrict", unrestrict: "Unrestrict", block: "Block", unblock: "Unblock",
    memberMute: "Hide their reposts and reviews. They aren't told.",
    makerMute: "Hide their clips from your feed. Games you own still play.",
    unrestrictLine: "Their replies to you show to everyone again.",
    restrictLine, memberBlock: "They can't see your page or find you.",
    makerBlock: "Hides their games and stops following. Games you own still play.",
    muteToo: (name: string) => "Mute " + name + " too",
    mutedToo: (name: string) => name + " is muted too.",
    failed: "That didn't go through. " + connection, retry,
  },
  ask: {
    block: (name: string) => "Block " + name + "?",
    blocking: "Blocking", blockLine: "They can't see your page, find you or answer you.",
    blockHint: "They aren't told. Unblock them any time in Settings, People.",
    maker: "Their games leave Search and your feed, and you stop following them. Games and extras you own still play from your library.",
    restrict: (name: string) => "Restrict " + name + "?",
    restricting: "Restricting",
    restrictLine: "Their replies to your reviews and talks show only to them. You can still see their page. They aren't told.",
    cancel: "Cancel", retry,
  },
  toast: {
    undo: "Undo", muted: (name: string) => name + " muted.",
    unmuted: "Their reposts and reviews show again.", makerUnmuted: "Their clips show again.",
    restricted: (name: string) => name + " restricted. " + restrictLine,
    unrestricted: (name: string) => name + " unrestricted.",
    blocked: (name: string) => name + " blocked.", unblocked: (name: string) => name + " unblocked",
  },
  list: {
    title: "People", unmuted: (name: string) => name + " unmuted", blocked: "Blocked", muted: "Muted", restricted: "Restricted",
    count: (n: number) => n === 0 ? "Nobody" : n === 1 ? "1 person" : n + " people",
    empty: "Nobody here", hint: "People you block, mute or restrict show here.",
    failed: "This list didn't load", connection, retry, more: "Show more", loading: "Loading",
  },
  friendsSee: {
    title: "What friends see", line: "Friends are people you follow who follow you back. They see these on your page.",
    playing: "What I'm playing now", played: "What I played", earned: "What I earned",
    hint: "Achievements in games", failed: "That didn't save. " + connection,
  },
  activity: {
    title: "What friends see", playing: "Playing now", played: "Played this week", earned: "Just earned",
    award: (title: string, game: string) => title + ", in " + game,
  },
  follows: {
    // Under the number on a page. `counted` is the number and its word on one line.
    followers: (n: number) => n === 1 ? "Follower" : "Followers", following: (() => "Following") as (n: number) => string,
    counted: { followers: (shown: string, n: number) => shown + (n === 1 ? " Follower" : " Followers"), following: ((shown) => shown + " Following") as Counted },
    search: "Search", follow: "Follow", unfollow: "Unfollow",
    noFollowers: "No followers yet", followersHint: "People who follow show here.",
    noFollowing: "Not following anyone yet", followingHint: "People they follow show here.",
    noMatch: "Nothing found", spelling: "Check the spelling, or try a shorter word.", everyone: "Show everyone",
    failed: "This list didn't load", moreFailed: "More didn't load", connection, retry, more: "Show more", loading: "Loading",
  },
  video: {
    title: "Video quality", auto: "Auto", autoLine: "The best your connection can play",
    save: "Save data", saveLine: "Clips look softer and use less data",
    best: "Best", bestLine: "Sharpest clips, uses the most data",
    hint: "For clips in the feed and on game pages. Games pick their own.", device: "On this device",
  },
  page: {
    friends: "Only friends can see more.", private: "Only you can see your page", publish: "Put my page up",
    reposts: "Reposts", reviews: "Reviews", reviewCount: (n: number) => n === 1 ? "Review" : "Reviews", noReposts: "No reposts yet", repostsHint: "Reposts show up here.",
    noReviews: "No reviews yet", reviewsHint: "Reviews show up here.", showAgain: "Show again",
    failed: "That didn't load. " + connection, retry, back: "Back to the feed", more: "Show more",
  },
  search: { signIn: "Sign in to find people.", games: (n: number) => n === 1 ? "1 game" : `${n} games` },
};
