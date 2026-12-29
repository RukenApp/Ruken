import type { InboxWordsShape } from "./shape.ts";

const decision = (thing: string) => ({
  taken_down: `通報いただいた${thing}を非表示にしました。ありがとうございます。`,
  left_up: `通報いただいた${thing}は、そのまま残ります。ルール違反はありませんでした。お知らせいただき、ありがとうございます。`,
});

/** One country's help line. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `ひとりで抱え込まなくて大丈夫です。専門の訓練を受けた人と、今すぐ話せます。${how}。今、危険な状況にある場合は、${danger}に電話してください。`,
  call: `${call}に電話する`, callTo: call.replaceAll(" ", ""),
  text: text && `${text}にSMSを送る`, textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "ja",
  title: "受信箱", alerts: "お知らせ", everything: "すべて", answers: "返信", games: "ゲーム",
  new: "新着", earlier: "以前", more: "もっと見る", loading: "読み込んでいます", retry: "もう一度試す",
  shown: (n: number) => `お知らせを${n}件表示`,
  empty: "まだ何もありません", emptyHint: "返信や、フォロー中のゲームのお知らせがあると、ここに表示されます。",
  noAnswers: "返信はまだありません", noGames: "ゲームのお知らせはまだありません",
  failed: "受信箱を読み込めませんでした", check: "Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
  signedOut: "受信箱", signInHint: "ログインすると、自分への返信や、フォロー中のゲームのお知らせを見られます。",
  signIn: "ログイン", makeAccount: "アカウントを作る",
  parentAgreed: "保護者の許可が出ました", learns: "これから、フィードがゲームの好みを学習します。",
  parentDeclined: "保護者の許可が出ませんでした", same: "これまでどおり、みんなと同じゲームが表示されます。自分のページの「フィード設定」から、もう一度お願いできます。",
  talkReply: (name: string) => `${name}さんがトークで返信しました`,
  talk: (game: string, title: string) => `${game} · 「${title}」`,
  helpAnswer: (maker: string) => `${maker}が質問に返信しました`,
  reviewAnswer: (maker: string) => `${maker}がレビューに返信しました`,
  review: (game: string, n: number) => `${game} · 自分の星${n}つのレビュー`,
  playtest: (game: string) => `「${game}」をテストプレイできます`,
  accepted: (maker: string) => `${maker}が承認しました。`,
  invited: (maker: string) => `${maker}から招待されました。`,
  out: (game: string) => `「${game}」が公開されました`, wished: "ほしいものリストに入れていたゲームです。",
  likedReview: (name: string, n: number) => n === 1 ? `${name}さんがレビューに「いいね」しました` : `${n}人がレビューに「いいね」しました`,
  likedTalk: (name: string, n: number) => n === 1 ? `${name}さんがトークに「いいね」しました` : `${n}人がトークに「いいね」しました`,
  likedAnswer: (name: string, n: number) => n === 1 ? `${name}さんが返信に「いいね」しました` : `${n}人が返信に「いいね」しました`,
  update: (game: string) => `「${game}」がアップデートされました`,
  follower: (name: string) => `${name}さんにフォローされました`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name}さんからトークが届きました`,
  report: "通報の内容を確認しました",
  outcomes: {
    game: { ...decision("ゲーム"), taken_down: "通報いただいたゲームの公開を停止しました。ありがとうございます。" }, review: decision("レビュー"), talk: decision("トーク"),
    answer: decision("返信"), reply: decision("返信"), help_answer: decision("返信"),
  },
  // What a person at Ruken sends someone who may want to hurt themselves. Say no more and no less than the English.
  care: {
    title: "Rukenのスタッフからのメッセージ",
    lines: [
      "こんにちは。書いてくれたことを読みました。話してくれてよかったです。書いたことで、怒られたり罰を受けたりすることはありません。",
    ],
    /** Who to call, by country. Someone whose country has none here gets the first. The numbers are the English file's. */
    help: {
      US: help("988に電話するか、SMSを送ってください。昼でも夜でも、無料で話せます", "911", "988", "988"),
      AU: help("Lifeline（13 11 14）に電話するか、0477 13 11 14にSMSを送ってください。昼でも夜でも大丈夫です", "000", "13 11 14", "0477 13 11 14"),
      NZ: help("1737に電話するか、SMSを送ってください。昼でも夜でも、無料で話せます", "111", "1737", "1737"),
      JP: help("よりそいホットライン（0120-279-338、福島県からは0120-279-226）に電話してください。昼でも夜でも、無料で話せます", "119", "0120-279-338"),
    },
    canada: "若い方は、Kids Help Phone（1-800-668-6868）に電話するか、686868に「CONNECT」とSMSで送ることもできます。",
    more: [
      "できれば、保護者や信頼できる大人に話してください。",
      "このメッセージは、Rukenのスタッフが送っています。ここに返信をいただいても読めないので、上の番号に電話するかSMSを送ってください。",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly: "このメッセージは、Rukenのスタッフが送っています。ここに返信をいただいても読めないので、上の番号に電話してください。",
  },
  refund: (price: string) => `${price}を返金しています`, refundLine: "お支払いに使った方法に戻ります。",
  told: {
    page_report_left_up: "通報いただいたページを確認しました", page_report_taken_down: "通報いただいたページを確認しました",
    page_taken_down: "Rukenがページの公開を停止しました", page_back: "ページの公開を再開しました",
    picture_refused: "新しい画像は使えませんでした", picture_back: "新しい画像を表示しました",
    link_refused: "リンクの1つが使えませんでした", link_back: "リンクを表示しました",
    post_hidden: "担当者が確認するまで、載せた内容の一部を非表示にしました", post_back: "非表示にしていた内容を、また表示しました",
    message_taken_down: "書いた内容を非表示にしました",
    strike: "警告を受けました", hold: "アカウントが一時停止されました", hold_lifted: "アカウントが再開されました",
    appeal_changed: "もう一度確認し、判断を変更しました", appeal_kept: "もう一度確認しました",
  },
  toldBanner: { picture_refused: "新しいバナーは使えませんでした", picture_back: "新しいバナーを表示しました" },
  toldOther: "Rukenからお知らせがあります",
  toldMore: {
    page_report_left_up: "ルール違反はありませんでした。お知らせいただき、ありがとうございます。",
    page_report_taken_down: "公開を停止しました。ありがとうございます。", appeal_kept: "判断は変わりません。",
    picture_refused: "別の画像を選べます。",
  },
  pickAgain: "その画像は使えます。もう一度選んでください。",
  why: (reason: string) => `理由：${reason}`,
  whys: {
    sexual: "性的な内容。", hateful: "悪口や差別的な内容。", copied: "ほかの人のもののコピー。",
    scam: "詐欺、または危険なリンク。", spam: "スパム。", harassment: "特定の人への嫌がらせ。",
    child_safety: "認められていない内容。", fraud: "詐欺行為。", threats: "脅し。", not_for_kids: "子どもに見せられない内容。",
    private_info: "誰かの個人情報。", other: "認められていない内容。",
  },
  pings: {
    title: "通知の設定", hint: "すべて受信箱に表示されます。ベルを光らせるものを選んでください。",
    answers: "自分への返信", answersHint: "レビュー、トーク、質問への返信",
    playtests: "テストプレイの招待", playtestsHint: "制作者が参加を認めたとき",
    wishlist: "ほしいものリストのゲームの公開", updates: "フォロー中のゲームのアップデート", updatesHint: "新しいバージョンとお知らせ",
    likes: "いいねと新しいフォロワー", failed: "保存できませんでした。もう一度お試しください。",
  },
} satisfies InboxWordsShape;
