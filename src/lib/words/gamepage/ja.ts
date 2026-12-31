import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

export const words = {
  translated: { from: "英語からの翻訳", original: "原文を表示", again: "翻訳を表示" },
  help: (maker: string) => `${maker}に問い合わせる`,
  bell: (game: string) => `「${game}」のお知らせを受け取る`,
  unreposted: "リポストを取り消しました",
  comesOut: (date: string, time: string) => `${date} ${time}に公開`,
  today: (time: string, hours: number, minutes: number) =>
    `今日${time}に公開 · あと${hours ? `${hours}時間` : ""}${minutes || !hours ? `${minutes}分` : ""}`,
  also: "そのほか",
  needsPad: "ここで遊ぶにはゲームパッドが必要です。",
  under: (size: string) => `${size}未満`,
  updated: (when: string) => `更新：${when}`,
  ago: agoIn("ja", "たった今"),
  comes: "公開予定",
  played: "人が遊びました",
  noDownload: "ダウンロード不要",
  own: { title: "これは自分のゲームです", line: "プレイヤーと同じ画面が見えています。", edit: "スタジオで編集" },
  retired: "終了",
  few: "獲得したのは10人未満",
  outNow: "公開されました！ほしいものリストに入れていたゲームです。",
  report: {
    review: "このレビューを通報",
    answer: "この返信を通報",
    talk: "このトークを通報",
    reply: "この返信を通報",
    change: "変更を保存",
    withdraw: "通報を取り消す",
    reasons: {
      not_for_kids: "子どもに見せられない内容",
      hateful: "悪口や差別的な内容",
      scam: "詐欺、またはパスワードを聞いてくる",
      private_info: "誰かの個人情報をさらしている",
    },
  },
} satisfies GamePageWords;
