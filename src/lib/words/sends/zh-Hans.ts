import type { SendWords } from "./shape.ts";

export const words = {
  yourTurn: {
    sentBy: "发送者：",
    unseenLabel: "轮到你了，有新游戏",
    empty: { title: "还没有人发给你游戏", line: "好友发给你的游戏会显示在这里。" },
    end: { title: "好友发来的就这些了", line: "好友发给你的游戏，你都看过了。" },
    back: "回到最新",
    remove: "移除",
    removeLabel: "从“轮到你了”移除",
    removed: "已从“轮到你了”移除",
  },
  pick: "选择一位或多位好友。他们会在“轮到你了”里看到。",
  full: "一次最多可以发送给50位好友。",
  undoing: "正在撤销",
  loadingFailed: "你的好友没有加载出来。",
  queued: "正在等待网络连接。",
} satisfies SendWords;
