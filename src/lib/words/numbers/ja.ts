import type { NumbersWords } from "./shape.ts";

export const words = {
  locale: "ja",
  emptyLine: (game: string) => `「${game}」が遊ばれるようになると、何人が遊んだか、また戻ってきたかがわかります。`,
  onLast: { "7d": (change: string) => `前の週より${change}`, "28d": (change: string) => `その前の28日間より${change}`, "12m": (change: string) => `その前の年より${change}` },
  ofPlayers: (percent: string) => `プレイヤーの${percent}`,
  best: (day: string, people: string) => `いちばん多かったのは${day}の${people}人です。`,
  everyDay: "日ごとに見る",
  people: (shown: string) => `${shown}人`,
  since: (day: string) => `${day}から数え始めました。`,
  none: "表示できるものはまだありません。",
  feed: {
    title: "フィードからプレイまで", lede: "それぞれの段階の回数です。",
    shown: "クリップを表示", watched: "3秒見た", played: "「プレイ」をタップ", stayed: "5分遊んだ",
    ofWatched: (percent: string) => `見た人の${percent}`, ofPlayed: (percent: string) => `タップした人の${percent}`,
  },
  clips: {
    title: "自分のクリップ", lede: "どのクリップが「プレイ」につながっているかを見られます。", best: "トップ",
    upright: (n: number) => `縦長のクリップ${n}`, wide: (n: number) => `横長のクリップ${n}`,
    shown: (times: string) => `${times}回表示`, shownFew: "表示は10回未満",
    tapped: (percent: string) => `${percent}が「プレイ」をタップ`, tappedFew: "「プレイ」のタップは10人未満",
  },
  alike: (game: string, percent: string) => `「${game}」に似たゲームでは、約${percent}が翌日も戻ってきます。`,
  sources: { title: "どこから来たか", feed: "フィード", maker_page: "自分のページ", friend: "フレンドの紹介", search: "検索", other: "その他" },
  devices: { title: "何で遊んだか", phone: "スマホ", computer: "パソコン", tablet: "タブレット" },
  places: { title: "どこに住んでいるか", other: "その他の場所" },
  money: {
    title: "お金", pool: "メンバーのプレイ時間", poolLine: "制作者の分配プールからの取り分",
    rule: "追加コンテンツは手数料を引いた金額で、売れた日に計上します。プレイ時間の分は、その月の明細が確定したときに加えます。クリエイターへの支払いは、ここでは引いていません。",
  },
  reviews: {
    title: "レビュー", score: "今の評価", fresh: "新しいレビュー", all: "すべてのレビュー", few: "評価は、レビューが3件になると表示されます。",
    moved: { up: (was: string) => `${was}から上昇`, down: (was: string) => `${was}から下降`, same: "前と同じ" },
  },
  share: (game: string) => `「${game}」を共有`,
  exact: "売上とレビューは1件ずつ正確に数えています。",
  privacy: "プレイヤーが誰かは決して表示しません。人数は10人単位のおおよその数で、10人未満のグループは数を表示しません。同じデータをRuken CLIでも見られます。",
  sheet: {
    get: "表計算ファイルを入手", short: "表計算ファイル", making: "作成しています", ready: "ファイルができました。", failed: "ファイルを作成できませんでした。", before: "前の評価",
    // A file's name, kept in plain letters so that every computer can save it.
    name: (game: string, period: string) => `ruken-${game}-numbers-${period}.csv`,
    columns: { part: "分類", what: "項目", number: "数値", unit: "単位" },
    since: "集計を始めた日", alike: "翌日（似たゲーム）", all: "全体", people: "人", percent: "パーセント", minutes: "分", times: "回", dollars: "米ドル",
    percentPlayed: "「プレイ」をタップした割合（パーセント）", middle: "中央値", sold: "個", stars: "星", reviews: "件",
  },
} satisfies NumbersWords;
