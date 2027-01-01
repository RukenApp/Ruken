import type { MessageWords } from "./shape.ts";

// Each text must fit two parts of 67 letters with its link (src/features/accounts/text-words.ts).
export const words = {
  locale: "ja",
  letIn: {
    subject: "Rukenを始められます",
    button: "ログイン",
    body: (site: string) => `Ruken: 参加できるようになりました。ログインして遊びましょう: ${site}/sign-in`,
  },
  onList: {
    subject: "Rukenの順番待ちに登録しました",
    button: "クリップを見る",
    body: (site: string) =>
      `順番待ちに登録しました。少しずつご案内しています。順番が来たらメールでお知らせします。お待ちの間も、すべてのクリップを見られます：${site}/feed`,
  },
  already: {
    subject: "Rukenのアカウントはすでにあります",
    button: "ログイン",
    body: (site: string) =>
      `Ruken: アカウントはすでにあります。ログインするか、パスワードを再設定してください：${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Rukenのパスワードが変更されました",
    button: "新しいパスワードを決める",
    body: (site: string) =>
      `Ruken: パスワードが変更され、すべての端末からログアウトしました。心当たりがない場合は、新しいパスワードを決めてください：${site}/forgot-password`,
  },
  deleting: {
    subject: "Rukenのアカウントが削除されます",
    button: "アカウントを残す",
    body: (site: string) =>
      `Ruken: 14日後にアカウントが削除されます。残したい場合や心当たりがない場合は、それまでにログインしてください：${site}/sign-in`,
  },
  newSignIn: {
    subject: "Rukenに新しいログインがありました",
    button: "新しいパスワードを決める",
    device: { phone: "スマホ", tablet: "タブレット", computer: "パソコン" },
    body: (site: string, where: string) =>
      `Ruken: アカウントに新しいログインがありました（${where}）。心当たりがない場合は、新しいパスワードを決めてください：${site}/forgot-password`,
  },
  signInPaused: {
    subject: "Rukenへのログインを一時停止しました",
    button: "新しいパスワードを決める",
    body: (site: string) =>
      `Ruken: パスワードの間違いが多いため、ログインを1時間停止しました。心当たりがない場合は、新しいパスワードを決めてください：${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Rukenの電話番号が変更されました",
    body: (site: string) => `Rukenの電話番号が変更されました。心当たりがない場合は、${site} でヘルプをご覧ください。`,
  },
  emailChanged: {
    subject: "Rukenのメールアドレスが変更されました",
    body: (site: string) =>
      `Rukenのメールアドレスが変更されました。心当たりがない場合は、${site} でヘルプをご覧ください。`,
  },
  parent: {
    button: "回答する",
    subject: (name: string) => `${name}さんからRukenについてのお願いです`,
    body: (name: string, link: string) =>
      `お子さんの${name}さんが、好みを学習するRukenのフィードを使いたいそうです。「はい」か「いいえ」でお答えください：${link}`,
  },
  code: {
    subject: "Rukenのコード",
    body: (code: string) =>
      `Rukenのコードは${code}です。本人であることを確認するためのもので、10分間有効です。誰にも教えないでください。心当たりがない場合は、何もする必要はありません。`,
  },
  texts: {
    playtest: (game: string, link: string) =>
      `Ruken: 「${game}」のテストプレイに参加できます。${link} 停止するにはSTOPと返信。`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker}が「${game}」に「${extra}」を追加しました。${link} 停止するにはSTOPと返信。`,
    wishlist: (game: string, link: string) =>
      `Ruken: ほしいものリストの「${game}」が公開されました。${link} 停止するにはSTOPと返信。`,
    answer: (link: string) => `Ruken: Rukenの担当者から返信がありました。${link} 停止するにはSTOPと返信。`,
  },
} satisfies MessageWords;
