import type { UsingWords } from "./shape.ts";

export const words: UsingWords = {
  locale: "ja",
  title: "Rukenを使うアカウント",
  open: name => `${name}。別のアカウントでRukenを使う`,
  you: "あなた",
  news: n => `新着${n}件`,
  start: "新しいスタジオを作る",
  yours: "どのアカウントでRukenを使っても、ゲーム、セーブデータ、設定はあなたのものです。",
  failed: "うまくいきませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
  gone: "そのスタジオとしてRukenを使うことはできなくなりました。",
  changed: {
    title: "このページは最新ではありません",
    line: "ページを開いたあとにRukenを使うアカウントが変わったため、何も保存されていません。",
    go: "もう一度読み込む",
  },
  team: "これを見られるのは、オーナーと編集できる人だけです。",
  followBack: "フォローバック",
  level: {
    owner: studio => `すべて：チーム、価格、ページと名前、${studio}としてRukenを使うこと。`,
    edit: studio =>
      `${studio}としてRukenを使います：フォロー、いいね、保存、受信箱の確認。ゲームの変更はオーナーの承認を待ちます。`,
    numbers: studio => `データを見られます。${studio}としてRukenを使うことはできません。`,
  },
  did: {
    title: "チームがしたこと",
    way: "だれが何をフォロー、いいね、保存、変更したか",
    today: "今日",
    yesterday: "昨日",
    left: "チームを抜けた人",
    follow: (who, whom) => `${who ?? "あなた"}が${whom}をフォローしました`,
    unfollow: (who, whom) => `${who ?? "あなた"}が${whom}のフォローをやめました`,
    like: (who, game) => `${who ?? "あなた"}が${game}にいいねしました`,
    unlike: (who, game) => `${who ?? "あなた"}が${game}のいいねを取り消しました`,
    save: (who, game) => `${who ?? "あなた"}が${game}を保存しました`,
    unsave: (who, game) => `${who ?? "あなた"}が${game}を保存から外しました`,
    as: studio => `${studio}として`,
    only: studio => `これを見られるのは、オーナーと編集できる人だけです。ほかの人には${studio}とだけ表示されます。`,
    empty: "まだ何もありません",
    emptyLine: "チームがフォロー、いいね、保存、変更したものがここに表示されます。",
  },
};
