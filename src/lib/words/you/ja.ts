import type { YouWords } from "./shape.ts";

export const words = {
  title: "マイページ", private: "これを見られるのは自分だけです。", keep: "続きから遊ぶ",
  wishlistNews: "それぞれの公開日に、受信箱でお知らせします。",
  library: "ゲームライブラリ", tabName: "ライブラリ", owned: "購入したもの", mine: "自分のゲーム", find: "ゲームを探す",
  games: (n: number) => !n ? "まだありません" : `ゲーム${n}本`,
  tabs: { played: "プレイ済み", wishlist: "ほしいものリスト", playtests: "テストプレイ" },
  lists: { saved: "保存", liked: "いいね", reposts: "リポスト", sent: "送ったもの" },
  empty: {
    played: ["まだ何も遊んでいません", "遊んだゲームがここに表示されます。"],
    wishlist: ["ほしいものリストはまだ空です", "まだ公開されていないゲームで「ほしいものリスト」をタップしてください。"],
    playtests: ["テストプレイはまだありません", "制作者からテストプレイに招待されると、ここに表示されます。"],
    owned: ["まだ何も購入していません", "ゲームで購入した追加コンテンツがここに表示されます。"],
    saved: ["まだ何も保存していません", "保存したゲームがここに表示されます。"],
    liked: ["「いいね」はまだありません", "「いいね」したゲームがここに表示されます。"],
    reposts: ["リポストはまだありません", "リポストがここに表示されます。"],
    sent: ["まだ何も送っていません", "フレンドに送ったゲームがここに表示されます。"],
  },
  friends: (n: number) => `フレンド${n}人に送信済み`,
  gone: "Rukenでの公開は終了 · セーブデータは残っています", today: "今日", yesterday: "昨日",
  daysAgo: (days: number) => `${days}日前`,
  weeksAgo: (weeks: number) => weeks === 1 ? "先週" : `${weeks}週間前`,
  // `month` is "12月", or "2025年12月" a year on.
  inMonth: (month: string) => month,
  failed: "保存できませんでした。", undoFailed: "元に戻せませんでした。",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60);
    return hours ? `${hours}時間` : minutes ? `${minutes}分` : "1分未満";
  },
  // `day` and `month` have their own 日 and 月.
  played: (time: string) => `${time}プレイ`, out: (day: string, month: string, time: string) => `${month}${day} ${time}に公開`, now: "公開中",
  invited: "テストプレイに招待されています", asked: "テストプレイを希望しました", remove: "ほしいものリストに追加済み。外す",
  play: (game: string) => `「${game}」を遊ぶ`, history: (time: string, day: string) => `${time} · ${day}`,
  about: "フィードは、見たもの、遊んだもの、タップしたものから好みを学習します。",
  parent: "みんなと同じゲームが表示されています。保護者の許可が出ると、フィードが好みを学習します。",
  on: "オフにすると、みんなと同じゲームが表示されます。", off: "オフです。みんなと同じゲームが表示されています。",
  more: "増やすもの", less: "減らすもの", nothing: "まだ何もありません", watch: "クリップをいくつか見ると、学習が始まります。",
  fresh: "フィードをリセット", starting: "リセットしています", started: "リセットしました",
  again: "フィードが、使い始めた日と同じ状態に戻ります。", removeChip: (name: string) => `外す：${name}`,
} satisfies YouWords;
