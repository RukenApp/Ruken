import type { PayingWords } from "./shape.ts";

export const words: PayingWords = {
  cardForm: {
    number: "カード番号",
    expires: "有効期限",
    code: "裏面のコード",
    name: "カードの名義",
    applePay: "Apple Pay",
    googlePay: "Google Pay",
    crypto: "暗号資産で支払う",
    loading: "カードの入力欄を読み込んでいます",
    failed: "カードの入力欄を読み込めませんでした。",
    wrongNumber: "カード番号が正しくないようです。確認して、もう一度お試しください。",
    orCard: "またはカードで支払う",
  },
  buy: {
    title: (name: string) => `${name}を購入`,
    how: "お支払い方法",
    addCard: "カードを追加",
    payWith: "お支払いに使うもの",
    change: "変更",
    total: "合計",
    pay: (price: string) => `${price}を支払う`,
    paying: "支払い処理中です",
    otherCard: "別のカードを使う",
    crypto: "暗号資産で支払う",
    declined:
      "カードでのお支払いができませんでした。代金は引かれていません。もう一度試すか、別のカードをお使いください。",
    offline: "オフラインのため、代金は引かれていません。Wi\u2011Fiやモバイル通信を確認して、もう一度お試しください。",
    safe: "カード情報はCoinflowが安全に管理します。",
    walletWhere: "ウォレットがある場所を選んでください。",
    walletHere: {
      phone: "このスマホのウォレット",
      tablet: "このタブレットのウォレット",
      computer: "このパソコンのウォレット",
    },
    walletOther: {
      phone: "別のスマホのウォレット",
      tablet: "自分のスマホのウォレット",
      computer: "自分のスマホのウォレット",
    },
    walletWaiting: "ウォレットで承認してください",
    walletScan: "ウォレットが入っているスマホで、これを読み取ってください。",
    walletNo:
      "ウォレットで承認されなかったため、代金は引かれていません。ウォレットを選び直すか、別の方法でお支払いください。",
    walletSafe: "ウォレットの安全はCoinflowが守ります。このお支払いは返金できません。",
    storeWaiting: "ストアの画面で承認してください",
    storeCancelled: "購入しませんでした。代金は引かれていません。",
    storeFailed: "ストアで処理できませんでした。代金は引かれていません。",
    bought: (name: string) => `${name}を手に入れました`,
    playNow: "今すぐ遊ぶ",
  },
};
