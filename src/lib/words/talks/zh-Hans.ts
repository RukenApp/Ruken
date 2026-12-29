import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

export const words = {
  title: "一起讨论", start: "发起讨论", all: (count: number) => `全部${count}个讨论`,
  count: (count: number) => `${count}个讨论`,
  sortLabel: "讨论排序", stop: "停止",
  empty: "还没有讨论", tip: "提个问题，或分享一个技巧。",
  sorts: { busy: "正在热议", newest: "最新", maker: "来自制作者" },
  maker: "制作者", pinned: "已置顶", closed: "制作者已关闭",
  closedBy: (name: string) => `${name}关闭了这个讨论。不能再回复。`,
  players: (game: string) => `玩《${game}》的人可以在这里回复。`,
  replies: (count: number) => `${count}条回复`,
  replying: (name: string) => `正在回复${name}`,
  more: (count: number, name: string) => `再显示${count}条给${name}的回复`,
  started: (when: string) => `${when}发起`, last: (when: string) => `最近回复：${when}`,
  signIn: "登录后回复", reply: "回复", change: "修改", changed: "· 已修改", remove: "删除",
  name: "给讨论起个标题", missing: "请先给讨论起个标题。", body: "多说一点",
  bodyPlaceholder: "提个问题，分享技巧或有趣的瞬间。", bodyHint: "请友善一些。其他人会看到。",
  post: "发布", posting: "正在发布", failed: "没有发布成功。请重试。",
  posted: "你的讨论已发布", deleted: "你的讨论已删除", hidden: "Ruken已撤下这条内容。",
  question: "想聊什么？", postTalk: "发布我的讨论", gone: "这个讨论已经不在了。", none: "还没有回复",
  edit: "修改你的讨论", save: "保存更改", cancel: "取消", signStart: "登录后发起讨论",
  playFirst: (game: string) => `先玩《${game}》，才能发起讨论。`,
  write: "写回复", changing: "正在修改你的回复", send: "发布回复", share: "分享",
  actionFailed: "操作没有成功。请重试。",
  ago: agoIn("zh-Hans", "刚刚"),
} satisfies TalkWords;
