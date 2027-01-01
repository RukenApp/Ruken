import type { ActionWords } from "./shape.ts";

export const words = {
  taste: {
    title: "多看或少看这类？",
    genre: "类型",
    mood: "氛围",
    stopLine: "它不会再出现在你的推荐里。",
    gone: "你的推荐里不会再出现这款游戏。",
    game: "这款游戏",
    maker: "制作者",
    more: "多看",
    less: "少看",
    report: "举报这款游戏",
    stop: "不再给我看这款游戏",
    notLearning: "你的推荐目前没有在了解你的喜好。",
  },
  followed: {
    empty: { title: "还没有制作者", line: "关注制作者后，他们的游戏会显示在这里。" },
    end: { title: "你关注的制作者就这些了", line: "你关注的制作者的游戏，你都看过了。" },
    back: "回到最新",
  },
  unfollowed: (name: string) => `已取消关注${name}`,
  /** After a press made as a studio. */
  as: {
    like: (name: string) => `已以${name}的身份点赞`,
    save: (name: string) => `已以${name}的身份收藏`,
    follow: (name: string) => `已以${name}的身份关注`,
  },
  wishlist: (game: string) => `《${game}》上线时，我们会通知你`,
  removed: "已从愿望单移除",
  updates: (game: string) => `《${game}》的动态会发送到你的收件箱`,
  stopped: (game: string) => `不再接收《${game}》的动态`,
  // Ask us to look again. The card itself is in the shared words.
  lookAgain: {
    asked: "我们会重新审核。我们会在你的收件箱里通知你。",
    kept: "我们重新审核了。决定不变。",
    later: "你今天申请重新审核的次数太多了。请明天再试。",
    gone: "在你填写时，这里有了变化。请重新打开此页面，查看现在的情况。",
  },
  failed: "没有保存成功",
} satisfies ActionWords;
