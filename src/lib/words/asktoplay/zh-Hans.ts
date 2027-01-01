import type { AskToPlayWords } from "./shape.ts";

export const words = {
  ask: "申请测试",
  asked: "你已申请测试",
  tell: "如果选中你，我们会通知你。",
  stop: "取消申请",
  question: "取消测试申请？",
  keep: "保留申请",
  again: (maker: string) => `${maker}不会再看到你的申请。以后可以再次申请。`,
  picked: "你可以参加测试了",
  free: "Ruken正式开放前免费。",
  early: (maker: string) => `${maker}选中了你。抢先玩到这款游戏。`,
  leave: "退出测试",
  leaving: "退出测试？",
  stay: "继续参加",
  later: (name: string) => `《${name}》上线后你仍然可以玩。`,
  declined: "这次没有选中",
  other: (maker: string) => `${maker}选了其他测试者。游戏上线后你就可以玩。`,
  soon: (day: string) => `${day}上线`,
} satisfies AskToPlayWords;
