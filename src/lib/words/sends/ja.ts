import type { SendWords } from "./shape.ts";

export const words = {
  yourTurn: {
    // Read out before the senders' names: "送り主：Leo、Rosa".
    sentBy: "送り主：",
    unseenLabel: "あなたの番、新着あり",
    empty: { title: "まだ何も届いていません", line: "フレンドがゲームを送ると、ここに表示されます。" },
    end: { title: "フレンドから届いたゲームは以上です", line: "フレンドから届いたゲームは、すべて見ました。" },
    back: "新着に戻る",
    remove: "外す",
    removeLabel: "「あなたの番」から外す",
    removed: "「あなたの番」から外しました",
  },
  pick: "フレンドを1人以上選んでください。相手の「あなたの番」に届きます。",
  full: "一度に送れるフレンドは50人までです。",
  undoing: "取り消しています",
  loadingFailed: "フレンドを読み込めませんでした。",
  queued: "接続を待っています。",
} satisfies SendWords;
