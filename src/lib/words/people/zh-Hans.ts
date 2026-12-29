import type { Counted } from "../counts.ts";
import type { PeopleWordsShape } from "./shape.ts";

const retry = "重试";
const connection = "请检查Wi‑Fi或移动数据，然后重试。";
const restrictLine = "对方给你的回复只有对方自己能看到。";

export const words = {
  locale: "zh-Hans",
  menu: {
    more: "更多", signIn: "请先登录", report: "举报这个页面",
    mute: "屏蔽", unmute: "取消屏蔽", restrict: "限制", unrestrict: "取消限制", block: "拉黑", unblock: "取消拉黑",
    memberMute: "隐藏对方的转发和评价。我们不会告诉对方。",
    makerMute: "在你的推荐里隐藏对方的片段。你拥有的游戏仍然可以玩。",
    unrestrictLine: "对方给你的回复会重新对所有人显示。",
    restrictLine, memberBlock: "对方不能查看你的页面，也找不到你。",
    makerBlock: "隐藏对方的游戏并取消关注。你拥有的游戏仍然可以玩。",
    muteToo: (name: string) => `同时屏蔽${name}`,
    mutedToo: (name: string) => `也已屏蔽${name}。`,
    failed: `操作没有成功。${connection}`, retry,
  },
  ask: {
    block: (name: string) => `拉黑${name}？`,
    blocking: "正在拉黑", blockLine: "对方不能查看你的页面、找到你或回复你。",
    blockHint: "我们不会告诉对方。你可以随时在“设置”的“用户”里取消拉黑。",
    maker: "对方的游戏会从搜索和你的推荐里消失，你也会取消关注对方。你拥有的游戏和附加内容仍然可以从你的游戏库里玩。",
    restrict: (name: string) => `限制${name}？`,
    restricting: "正在限制",
    restrictLine: "对方在你的评价和讨论里的回复只有对方自己能看到。你仍然可以查看对方的页面。我们不会告诉对方。",
    cancel: "取消", retry,
  },
  toast: {
    undo: "撤销", muted: (name: string) => `已屏蔽${name}。`,
    unmuted: "对方的转发和评价会重新显示。", makerUnmuted: "对方的片段会重新显示。",
    restricted: (name: string) => `已限制${name}。${restrictLine}`,
    unrestricted: (name: string) => `已取消限制${name}。`,
    blocked: (name: string) => `已拉黑${name}。`, unblocked: (name: string) => `已取消拉黑${name}`,
  },
  list: {
    title: "用户", unmuted: (name: string) => `已取消屏蔽${name}`, blocked: "已拉黑", muted: "已屏蔽", restricted: "已限制",
    count: (n: number) => n === 0 ? "没有人" : `${n}人`,
    empty: "这里没有人", hint: "你拉黑、屏蔽或限制的人会显示在这里。",
    failed: "这个列表没有加载出来", connection, retry, more: "显示更多", loading: "正在加载",
  },
  friendsSee: {
    title: "好友能看到什么", line: "你和对方互相关注，就是好友。好友会在你的页面上看到这些。",
    playing: "我正在玩什么", played: "我玩过什么", earned: "我达成了什么",
    hint: "游戏里的成就", failed: `没有保存成功。${connection}`,
  },
  activity: {
    title: "好友能看到什么", playing: "正在玩", played: "本周玩过", earned: "刚刚达成",
    award: (title: string, game: string) => `《${game}》的“${title}”`,
  },
  follows: {
    // Under the number on a page. `counted` is the number and its word on one line.
    followers: () => "关注者", following: (() => "关注") as (n: number) => string,
    counted: { followers: (shown: string) => `${shown}位关注者`, following: (shown => `关注${shown}人`) as Counted },
    search: "搜索", follow: "关注", unfollow: "取消关注",
    noFollowers: "还没有关注者", followersHint: "关注者会显示在这里。",
    noFollowing: "还没有关注任何人", followingHint: "关注的人会显示在这里。",
    noMatch: "没有找到", spelling: "请检查拼写，或换个更短的词。", everyone: "显示所有人",
    failed: "这个列表没有加载出来", moreFailed: "没能加载更多", connection, retry, more: "显示更多", loading: "正在加载",
  },
  video: {
    title: "视频画质", auto: "自动", autoLine: "在你的网络下能流畅播放的最佳画质",
    save: "节省流量", saveLine: "片段画面稍模糊，流量用得更少",
    best: "最佳", bestLine: "片段最清晰，流量用得最多",
    hint: "适用于推荐和游戏页面里的片段。游戏的画质由游戏自己决定。", device: "仅限这台设备",
  },
  page: {
    friends: "只有好友可以看到更多。", private: "只有你能看到你的页面", publish: "公开我的页面",
    reposts: "转发", reviews: "评价", reviewCount: () => "评价", noReposts: "还没有转发", repostsHint: "转发会显示在这里。",
    noReviews: "还没有评价", reviewsHint: "评价会显示在这里。", showAgain: "重新显示",
    failed: `没有加载出来。${connection}`, retry, back: "回到推荐", more: "显示更多",
  },
  search: { signIn: "登录后可以查找用户。", games: (n: number) => `${n}款游戏` },
} satisfies PeopleWordsShape;
