import type { TryWords } from "./shape.ts";

// The words of a game's try link: its page, the bar while someone tries, and what everyone else who opens the link sees.
export const words = {
  title: "先试玩",
  back: (game: string) => `返回《${game}》`,
  lede: (game: string) => `在任何手机或电脑上，用和玩家完全一样的方式玩《${game}》。`,
  team: "只有你和你的测试者可以打开这个链接。",
  you: "只有你可以打开这个链接。",
  /** The same two for a studio's game. */
  owners: { team: "只有你、其他所有者和你的测试者可以打开这个链接。", you: "只有你和其他所有者可以打开这个链接。" },
  days: "它的有效期为7天。",
  stopped: "这个链接已失效",
  renew: "试玩链接的有效期为7天。请生成新的链接来分享。",
  make: "生成新链接",
  failed: "操作没有成功。请重试。",
  copy: "复制",
  play: "在这里玩",
  point: "用手机摄像头对准这里",
  opens: "它会在你的手机上打开游戏。",
  code: (game: string) => `在手机上打开《${game}》的二维码`,
  /** The bar under the game. */
  bar: "这是试玩。你在这里达成或购买的内容都不会保留。",
  /** The way there from Check it, then send, and from a game's home. */
  phone: "在手机上试玩",
  hint: "抢在玩家之前，先在手机上玩",
  only: "现在只有测试者可以玩",
  soon: (game: string) => `《${game}》还没有上线。`,
  ask: (maker: string) => `你可以向${maker}申请参加测试。`,
  /** Under Made with, where a game's files are chosen. */
  guide: "简短指南",
  askUs: "不确定？问我们",
  asking: "申请测试",
  see: "查看游戏",
  old: "试玩链接的有效期为7天。请向发给你的人要一个新链接。",
  find: "查找游戏",
} satisfies TryWords;
