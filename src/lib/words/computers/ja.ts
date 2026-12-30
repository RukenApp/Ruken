import type { ComputersWords } from "./shape.ts";

export const words = {
  defaultName: "パソコン",
  somewhere: "不明な場所",
  warning: (here: string) =>
    `今いる場所は${here}です。たった今npx @ruken/cli sign-inと入力した覚えがなければ、「いいえ」を押してください。`,
  title: "このパソコンでRukenを使えるようにしますか？",
  type: "パソコンでRukenを使えるようにしますか？",
  instructions:
    "パソコンでnpx @ruken/cli sign-inと入力すると、コードが表示されます。そのコードをここに入力してください。",
  code: "コード",
  named: (name: string) => `パソコン側の名前：${name}`,
  from: (place: string, seconds: number) =>
    `${place}から${seconds < 60 ? `${seconds}秒` : `${Math.floor(seconds / 60)}分`}前にリクエストがありました。`,
  caution: "自分でnpx @ruken/cli sign-inと入力したばかりの場合だけ、「はい」を押してください。",
  yes: "はい",
  no: "いいえ",
  done: "このページを閉じて、ターミナルに戻れます。",
  see: "接続したパソコンを見る",
  refused: "わかりました",
  stopped: "そのパソコンからRukenは使えません。",
  back: "アカウントに戻る",
  problem: {
    wrong: "コードが違います。もう一度npx @ruken/cli sign-inを実行してください。",
    ran_out: "コードの期限が切れました。もう一度npx @ruken/cli sign-inを実行してください。",
    answered: "このコードにはすでに回答済みです。もう一度npx @ruken/cli sign-inを実行してください。",
    too_many_wrong: "コードを何度も間違えました。10分待ってから、もう一度お試しください。",
    too_many_computers: "パソコンが20台あります。先に1台削除してください。",
    too_many_keys: "キーが20個あります。先に1個削除してください。",
    no_role: "その権限はもう渡せません。できることを選び直してください。",
    limited: "試した回数が多すぎます。しばらく待ってから、もう一度お試しください。",
  },
} satisfies ComputersWords;
