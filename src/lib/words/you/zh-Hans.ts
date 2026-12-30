import type { YouWords } from "./shape.ts";

// A month named by itself comes in as 十二月, and a full date is written 12月29日.
const MONTHS = ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
const monthOf = (name: string) => (MONTHS.includes(name) ? `${MONTHS.indexOf(name) + 1}月` : name);

export const words = {
  title: "我",
  private: "只有你能看到。",
  keep: "继续玩",
  wishlistNews: "每款游戏上线当天，我们会在你的收件箱里通知你。",
  library: "游戏库",
  tabName: "游戏库",
  owned: "已购内容",
  mine: "我的游戏",
  find: "查找游戏",
  games: (n: number) => (!n ? "还没有" : `${n}款游戏`),
  tabs: { played: "玩过", wishlist: "愿望单", playtests: "测试" },
  lists: { saved: "收藏", liked: "赞过", reposts: "转发", sent: "已发送" },
  empty: {
    played: ["还没有玩过游戏", "你玩过的游戏会显示在这里。"],
    wishlist: ["愿望单还是空的", "在还没上线的游戏上点“加入愿望单”。"],
    playtests: ["还没有测试", "制作者邀请你测试游戏时，会显示在这里。"],
    owned: ["还没有买过东西", "你在游戏里买的附加内容会显示在这里。"],
    saved: ["还没有收藏", "你收藏的游戏会显示在这里。"],
    liked: ["还没有赞过", "你赞过的游戏会显示在这里。"],
    reposts: ["还没有转发", "转发会显示在这里。"],
    sent: ["还没有发送过", "你发给好友的游戏会显示在这里。"],
  },
  friends: (n: number) => `已发送给${n}位好友`,
  gone: "已不在Ruken上 · 你的存档会保留",
  today: "今天",
  yesterday: "昨天",
  daysAgo: (days: number) => `${days}天前`,
  weeksAgo: (weeks: number) => (weeks === 1 ? "上周" : `${weeks}周前`),
  inMonth: (month: string) => monthOf(month),
  failed: "没有保存成功。",
  undoFailed: "没有撤销成功。",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600),
      minutes = Math.floor(seconds / 60);
    if (hours) return `${hours}小时`;
    return minutes === 0 ? "不到一分钟" : `${minutes}分钟`;
  },
  played: (time: string) => `玩了${time}`,
  out: (day: string, month: string, time: string) => `${monthOf(month)}${day} ${time}上线`,
  now: "已上线",
  invited: "你受邀参加测试",
  asked: "你已申请测试",
  remove: "已在愿望单。移除",
  play: (game: string) => `玩《${game}》`,
  history: (time: string, day: string) => `${time} · ${day}`,
  about: "你的推荐会从你看的、玩的和点的内容中了解你的喜好。",
  parent: "你看到的游戏和大家一样。家长同意后，你的推荐会了解你喜欢什么。",
  on: "关闭后，你看到的游戏和大家一样。",
  off: "已关闭。你看到的游戏和大家一样。",
  more: "多看",
  less: "少看",
  nothing: "还没有内容",
  watch: "看几个片段，它就会开始了解你。",
  fresh: "重置我的推荐",
  starting: "正在重置",
  started: "已重置",
  again: "你的推荐会从头开始，就像第一天一样。",
  removeChip: (name: string) => `移除：${name}`,
} satisfies YouWords;
