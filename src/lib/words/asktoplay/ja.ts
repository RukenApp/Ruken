import type { AskToPlayWords } from "./shape.ts";

export const words = {
  ask: "テストプレイを希望",
  asked: "テストプレイを希望しました",
  tell: "選ばれたらお知らせします。",
  stop: "希望を取り消す",
  question: "テストプレイの希望を取り消しますか？",
  keep: "取り消さない",
  again: (maker: string) => `希望は${maker}に表示されなくなります。あとでまた希望できます。`,
  picked: "テストプレイに参加中",
  free: "Rukenの公開まで無料です。",
  early: (maker: string) => `${maker}に選ばれました。みんなより先に遊べます。`,
  leave: "テストプレイをやめる",
  leaving: "テストプレイをやめますか？",
  stay: "続ける",
  later: (name: string) => `「${name}」が公開されれば、また遊べます。`,
  declined: "今回は選ばれませんでした",
  other: (maker: string) => `${maker}はほかのテストプレイヤーを選びました。公開されたら遊べます。`,
  soon: (day: string) => `${day}に公開`,
} satisfies AskToPlayWords;
