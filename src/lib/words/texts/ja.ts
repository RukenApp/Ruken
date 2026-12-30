import type { TextWordsShape } from "./shape.ts";

export const words = {
  locale: "ja",
  title: "RukenからのSMS",
  line: "SMSで受け取るものを選んでください。ログイン用のコードは常に届きます。",
  kinds: {
    playtest: { title: "テストプレイの招待", line: "制作者が参加を認めたとき" },
    answer: { title: "Rukenからの返信", line: "Rukenの担当者が返信したとき" },
    extra: { title: "新しい追加コンテンツ", line: "持っているゲームのもの" },
    wishlist: { title: "ほしいものリストのゲームの公開", line: "" },
  },
  stopped: {
    title: "STOPと送信したため、すべてオフです",
    line: "同じ番号にSTARTと送信してから、受け取りたいものをオンにしてください。",
    account: "それまでは、パスワードの変更など、アカウントに関するSMSも送れません。ログイン用のコードは届きます。",
  },
  fine: "SMSに含まれるリンクは1通に1つまでで、必ずruken.ioです。どのSMSでも、STOPと返信するとすべて止まります。メッセージ料金やデータ通信料がかかる場合があります。",
  failed: "保存できませんでした。Wi‑Fiやモバイル通信を確認して、もう一度お試しください。",
  count: (on: number) => (on === 0 ? "オフ" : `${on}件オン`),
} satisfies TextWordsShape;
