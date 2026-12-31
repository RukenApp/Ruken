import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "ja",
  title: "Rukenからのメール",
  line: (email: string) => `${email}に送るものを選んでください。アカウントに関するメールは常に届きます。`,
  kinds: {
    playtest: { title: "テストプレイ", line: "参加できるようになったとき" },
    wishlist: { title: "ほしいものリスト", line: "リストのゲームが公開されたとき" },
    follow: { title: "フォロー中の制作者", line: "新しいゲームを公開したとき" },
  },
  failed: "保存できませんでした。Wi‑Fiやモバイル通信を確認して、もう一度お試しください。",
  count: (on: number) => (on === 0 ? "オフ" : `${on}件オン`),
  mail: {
    subject: "Rukenからゲームのお知らせ",
    playtest: (game: string) => `「${game}」のテストプレイに参加できます`,
    wishlist: (game: string) => `ほしいものリストの「${game}」が公開されました`,
    follow: (game: string) => `フォロー中の制作者が「${game}」を公開しました`,
    hello: "新しいお知らせです。",
    change: "メールで受け取るものを選ぶには：",
    open: (game: string) => `「${game}」を開く`,
    pick: "メールで受け取るものを選ぶ",
  },
} satisfies PlayerNewsWords;
