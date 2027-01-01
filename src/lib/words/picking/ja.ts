import type { PickingWords } from "./shape.ts";

export const words: PickingWords = {
  file: {
    pick: "ファイルを選ぶか、ここにドロップ",
    drop: "ここにドロップ",
    going: (percent: number) => `アップロードしています（${percent}%）`,
    stop: "中止",
    up: "アップロードしました",
    failed: "アップロードできませんでした。",
    another: "別のファイルを選ぶ",
    why: {
      tooLong: "動画が長すぎます。1分未満のものを選んでください。",
      tooShort: "動画が短すぎます。5秒より長いものを選んでください。",
      tooBig: "ファイルが大きすぎます。もっと小さいものを選んでください。",
      cantOpen: "このファイルは開けません。別のファイルを選んでください。",
      noIndex: ".zipのいちばん上の階層にindex.htmlがありません。追加してから、もう一度選んでください。",
    },
  },
  crop: {
    smaller: "小さく",
    bigger: "大きく",
    label: "画像",
    move: "画像を押してから、矢印で動かします。ちょうどよくなったら、もう一度押してください。",
  },
  price: {
    youGet: (amount: string) => `受け取り額は約${amount}`,
    countries: "国ごとの価格を見る",
  },
};
