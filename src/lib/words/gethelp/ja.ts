import type { GetHelpWordsShape } from "./shape.ts";

export const words = {
  locale: "ja",
  title: (maker: string) => `${maker}に問い合わせる`,
  hint: "相手のチームが見ます。どちらかが通報した場合は、Rukenのスタッフも見ます。返信は受信箱に届きます。",
  topics: { wont_start: "起動しない", save: "セーブデータ", other: "その他" },
  happened: "何が起きましたか？", pick: "何についてか選んでください", say: "何が起きたか書いてください",
  send: (name: string) => `${name}に送る`, sending: "送信しています", retry: "もう一度試す",
  failed: "送信できませんでした。Wi‑Fiやモバイル通信を確認して、もう一度お試しください。",
  sent: (maker: string) => `${maker}に送りました`, sentHint: "返信は受信箱に届きます。", done: "完了",
  /** Under a question that nobody can write in any more. It doesn't say why, as that would tell where the other one lives. */
  shut: "ここではもうメッセージを送れません。",
  thread: {
    title: "問い合わせ", hint: (maker: string) => `自分と${maker}のチームが見られます。どちらかが通報した場合は、Rukenのスタッフも見ます。`,
    hidden: "この返信は非表示になりました。", hiddenMessage: "このメッセージは非表示になりました。", checking: "このメッセージを確認しています。",
    sent: (maker: string) => `${maker}に届きました。返信があったら、受信箱でお知らせします。`,
    add: "書き足す", waiting: (maker: string) => `2日たちましたが、${maker}からまだ返信がありません。`,
    waitingHint: "書き足すか、ヘルプを見てみてください。", help: "ヘルプ", ask: "Rukenに聞く",
    fix: "解決しました", reply: "返信する", report: "この返信を通報",
    replyTo: (maker: string) => `${maker}に返信`, addTo: "問い合わせに書き足す",
    write: "ここに入力…", failed: "送信できませんでした。書いた内容は残っています。",
    fixed: (maker: string) => `解決してよかったです。${maker}にも知らせました。`,
    reopen: "まだ困っています", loadFailed: "問い合わせを読み込めませんでした",
  },
  answer: {
    title: (player: string) => `${player}さんが困っています`,
    hint: (player: string) => `${player}さんと自分のチームが見られます。どちらかが通報した場合は、Rukenのスタッフも見ます。返信は${player}さんの受信箱に届きます。`,
    details: (game: string, topic: string, time: string) => `${game} · ${topic} · ${time}`,
    write: (player: string) => `${player}さんに書く`, sending: "送信しています…",
    failed: "送信できませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
    sent: (player: string) => `${player}さんの受信箱に届きました。`,
    sentHint: (player: string) => `${player}さんから返信があると、スタジオの受信箱に表示されます。`,
    back: "スタジオの受信箱に戻る", report: "このメッセージを通報",
  },
  report: {
    title: "どんな問題がありますか？",
    reasons: { hateful: "悪口や差別的な内容", scam: "パスワードやお金を求めてくる", spam: "迷惑メッセージ", other: "その他" },
    note: "問題の内容を教えてください（空欄でもかまいません）", send: "通報を送る", thanks: "お知らせいただき、ありがとうございます",
    sent: "Rukenの担当者が確認します。問い合わせは続けられます。",
    sentMaker: "Rukenの担当者が確認します。結果はスタジオの受信箱でお知らせします。",
  },
  checks: {
    all: "RukenのAIが、詐欺や子どもへの危害がないかメッセージを確認しています。そうしたメッセージは非表示にすることがあり、その場合はRukenのスタッフがそのメッセージを見ます。",
    harm: "RukenのAIが、子どもへの危害がないかメッセージを確認しています。そうしたメッセージは非表示にすることがあり、その場合はRukenのスタッフがそのメッセージを見ます。",
  },
} satisfies GetHelpWordsShape;
