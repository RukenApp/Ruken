import type { HelpChatWordsShape } from "./shape.ts";

export const words = {
  locale: "ja",
  title: "Rukenに聞く",
  lede: "まずRukenのAIアシスタントが答えます。必要なら、Rukenの担当者に代わります。",
  first: "何にお困りですか？", write: "ここに入力…",
  back: "Rukenに返信", more: "書き足す", reply: "返信する",
  send: "Rukenに送る", sending: "送信しています", retry: "もう一度試す",
  notSent: "送信できませんでした。書いた内容は残っています。", notDone: "完了できませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
  many: "1日に送れるメッセージの数を超えました。明日また送れます。",
  you: "自分", helper: "Rukenアシスタント", ai: "AI", thinking: "アシスタントが入力しています", person: (name: string | null) => name ? `Rukenの${name}` : "Rukenの担当者",
  from: (title: string) => `詳しく読む：${title}`,
  unknown: "それについてはわかりません。もう少し詳しく教えてもらえますか？「まだ困っています」をタップすると、Rukenの担当者がお答えします。",
  failed: "アシスタントが答えられませんでした", check: "Wi-Fiやモバイル通信を確認して、もう一度お試しください。", loadFailed: "チャットを読み込めませんでした",
  waits: "Rukenの担当者に質問が届きました。ここで返信し、受信箱でもお知らせします。",
  has: (name: string) => `${name}が担当しています。返信があったら、受信箱でお知らせします。`,
  fix: "解決しました", still: "まだ困っています", fixed: "解決してよかったです。お知らせいただき、ありがとうございます。",
  closed: "このチャットは終了しました。", another: "別のことを聞く",
  report: "この返信を通報", reported: "Rukenの担当者が確認します。質問は続けられます。",
  answered: (name: string | null) => `${name ? `Rukenの${name}` : "Rukenの担当者"}が質問に返信しました`, about: (question: string) => `Rukenに聞く · 「${question}」`,
} satisfies HelpChatWordsShape;
