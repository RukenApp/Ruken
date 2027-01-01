import type { ActionWords } from "./shape.ts";

export const words = {
  taste: {
    title: "似たゲームを増やす・減らす",
    genre: "ジャンル",
    mood: "雰囲気",
    stopLine: "今後、このゲームはフィードに表示されません。",
    gone: "今後、このゲームはフィードに表示されません。",
    game: "このゲーム",
    maker: "制作者",
    more: "増やす",
    less: "減らす",
    report: "このゲームを通報",
    stop: "このゲームを表示しない",
    notLearning: "今、フィードは好みを学習していません。",
  },
  followed: {
    empty: {
      title: "制作者をまだフォローしていません",
      line: "制作者をフォローすると、そのゲームがここに表示されます。",
    },
    end: { title: "フォロー中の制作者のゲームは以上です", line: "フォロー中の制作者のゲームは、すべて見ました。" },
    back: "新着に戻る",
  },
  unfollowed: (name: string) => `${name}のフォローをやめました`,
  /** After a press made as a studio. */
  as: {
    like: (name: string) => `${name}としていいねしました`,
    save: (name: string) => `${name}として保存しました`,
    follow: (name: string) => `${name}としてフォローしました`,
  },
  wishlist: (game: string) => `「${game}」が公開されたらお知らせします`,
  removed: "ほしいものリストから外しました",
  updates: (game: string) => `「${game}」のお知らせが受信箱に届きます`,
  stopped: (game: string) => `「${game}」のお知らせを止めました`,
  lookAgain: {
    asked: "もう一度確認します。結果は受信箱でお知らせします。",
    kept: "もう一度確認しました。判断は変わりません。",
    later: "今日は再確認のお願いが多すぎます。明日、もう一度お試しください。",
    gone: "書いている間に状況が変わりました。このページを開き直して、今の状態を確認してください。",
  },
  failed: "保存できませんでした",
} satisfies ActionWords;
