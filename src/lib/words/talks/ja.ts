import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

export const words = {
  title: "みんなのトーク", start: "トークを始める", all: (count: number) => `トーク${count}件をすべて見る`,
  count: (count: number) => `トーク${count}件`,
  sortLabel: "トークの並べ替え", stop: "やめる",
  empty: "トークはまだありません", tip: "質問やコツを書いてみましょう。",
  sorts: { busy: "にぎわっている順", newest: "新しい順", maker: "制作者から" },
  maker: "制作者", pinned: "固定", closed: "制作者が終了しました",
  closedBy: (name: string) => `${name}がこのトークを終了しました。新しい返信はできません。`,
  players: (game: string) => `「${game}」を遊ぶ人が返信できます。`,
  replies: (count: number) => `返信${count}件`,
  replying: (name: string) => `${name}への返信`,
  more: (count: number, name: string) => `${name}への返信をあと${count}件表示`,
  started: (when: string) => `開始：${when}`, last: (when: string) => `最後の返信：${when}`,
  signIn: "ログインして返信", reply: "返信", change: "変更", changed: "· 変更済み", remove: "削除",
  name: "トークのタイトル", missing: "先にトークのタイトルを付けてください。", body: "内容",
  bodyPlaceholder: "質問、コツ、面白かった瞬間などを書いてみましょう。", bodyHint: "思いやりのある言葉で書きましょう。ほかの人も読みます。",
  post: "投稿", posting: "投稿しています", failed: "投稿できませんでした。もう一度お試しください。",
  posted: "トークを投稿しました", deleted: "トークを削除しました", hidden: "Rukenが非表示にしました。",
  question: "何についてのトークですか？", postTalk: "トークを投稿", gone: "このトークはもうありません。", none: "返信はまだありません",
  edit: "トークを変更", save: "変更を保存", cancel: "キャンセル", signStart: "ログインしてトークを始める",
  playFirst: (game: string) => `トークを始めるには、先に「${game}」を遊んでください。`,
  write: "返信を書く", changing: "返信を変更中", send: "返信を投稿", share: "共有",
  actionFailed: "うまくいきませんでした。もう一度お試しください。",
  ago: agoIn("ja", "たった今"),
} satisfies TalkWords;
