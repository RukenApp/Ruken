import type { StoreWords } from "./shape.ts";

const retry = "もう一度試す";
const connection = "Wi-Fiやモバイル通信を確認して、もう一度お試しください。";
const failed = "完了できませんでした。" + connection;
const unsure = "完了したかどうか確認できませんでした。" + connection;
const back = "ストアに戻る";
const keeps = "購入したものは、すべてそのまま残ります。";

export const words = {
  title: "ストア", pass: "シーズンパス", extra: "追加コンテンツ",
  tile: {
    from: (maker: string) => `${maker}の追加コンテンツ`, all: (count: number) => count === 1 ? "追加コンテンツ1個" : `追加コンテンツ${count}個をすべて見る`,
    none: "追加コンテンツはまだありません", noneLine: (maker: string) => `${maker}はまだ何も追加していません。`,
  },
  buy: (price: string) => `購入 · ${price}`, buyPass: (name: string, price: string) => `${name}を購入 · ${price}`,
  owned: "購入済み", until: (day: string) => `${day}まで`,
  over: "このシーズンは終わりました。購入した人の手元には、すべてのステージが残ります。",
  page: {
    more: "ほかの追加コンテンツ", once: "お支払いは一度だけです。自動更新はなく、ずっと自分のものです。",
    noRefunds: "追加コンテンツは返金できません。購入前によく確認してください。", failed: "ストアを読み込めませんでした", failedLine: connection, retry,
  },
  paused: "現在、購入を一時停止しています。",
  card: {
    opened: (game: string) => `「${game}」がこの画面を開きました。`, noRefund: "このお支払いは返金できません。", back,
    unsure: "お支払いが完了したかどうか確認できませんでした。もう一度確認して完了させてください。二重に支払うことはありません。", check: "もう一度確認", checking: "確認しています",
    askHelp: "このお支払いで問題が起きました。ヘルプからお問い合わせください。",
    changed: "この追加コンテンツは、開いたあとに変更されました。お支払いの前に確認してください。", gone: "これはもうストアにありません。",
    older: "この追加コンテンツは、お支払いの途中で変更されました。お支払いいただくのは、手続きを始めたときの価格です。",
    test: "これはテストです。実際の支払いはありません。",
    signIn: (name: string) => `ログインすると、${name}がアカウントに残ります。ログイン後は、すぐに購入の画面に戻ります。`,
    join: (game: string) => `購入するには、Rukenへの参加が必要です。参加に進むと「${game}」は閉じます。`, stay: "ゲームを続ける",
    testCard: "テスト用カードを選ぶ", works: "使えるカード", turnedDown: "断られるカード",
    walletYes: "承認する", walletNo: "承認しない",
  },
  playing: {
    extras: "追加コンテンツ", failed: "追加コンテンツを読み込めませんでした", failedLine: connection, retry, keep: "続ける", whole: "ストアをすべて見る", back: "追加コンテンツに戻る",
  },
  note: {
    bought: (name: string) => `${name}を手に入れました`, achievement: "実績", have: (percent: string) => `プレイヤーの${percent}が獲得`,
    few: "獲得したプレイヤーは10人未満", fresh: "新着", freshLine: "新しいゲームのため、データはまだありません", test: "これはテストです。何も保存されません。",
  },
  own: {
    count: (extras: number) => `追加コンテンツ${extras}個`, none: "まだありません",
    bought: (day: string) => `${day}に購入`, play: "プレイ", gone: (game: string) => `「${game}」（Rukenでの公開は終了）`,
    everywhere: "ログインしているスマホ、タブレット、パソコンのどれでも使えます。", older: "購入したものの中には、今の年齢ではまだ使えないものがあります。",
  },
  membership: {
    title: "メンバーシップ", member: "メンバーです", cancelled: "解約済み", not: "メンバーではありません",
    now: "今は無料", free: "公開ベータ版の間は無料", freeLine: "正式公開後は月額$9.99です。同意しない限り、請求されることはありません。",
    paid: (price: string) => `月額${price}`, next: (day: string) => `次回のお支払い：${day}`,
    until: (day: string) => `${day}までメンバーです`, untilLine: "これ以上の請求はありません。" + keeps,
    none: "Rukenに参加して遊ぼう", join: "Rukenに参加", again: "もう一度参加",
    cancel: {
      go: "メンバーシップを解約", ask: "メンバーシップを解約しますか？", keep: "メンバーシップを続ける", sending: "解約しています", failed, unsure,
      paid: (day: string) => `${day}まではメンバーのままで、これ以上の請求はありません。`, paidLine: keeps + "いつでもまた参加できます。",
      free: `メンバーシップは今すぐ終了します。${keeps}いつでもまた参加できます。`,
    },
    refund: {
      go: "返金を申し込む", ask: (price: string) => `今月分の${price}を返金しますか？`,
      line: "お支払いに使った方法に返金され、メンバーシップは今すぐ終了します。追加コンテンツとシーズンパスはそのまま残り、返金はできません。",
      lineStays: "お支払いに使った方法に返金されます。同じ期間の別のお支払いがあるため、メンバーのままです。追加コンテンツとシーズンパスは返金できません。",
      yes: (price: string) => `${price}の返金を受ける`, sending: "送信しています", failed, unsure, back: "戻る",
      started: "返金は始まっていますが、まだ完了していません。",
      refused: "返金できなかったため、何も変わっていません。あとでもう一度試すか、ヘルプからお問い合わせください。",
      title: "返金", done: (price: string) => `${price}を返金しています`, doneLine: "メンバーシップは終了しました。" + keeps,
      stays: "同じ期間の別のお支払いがあるため、まだメンバーです。",
      only: "返金できるのはメンバーシップだけです。追加コンテンツとシーズンパスは返金できません。",
    },
  },
} satisfies StoreWords;
