import type { PeopleWordsShape } from "./shape.ts";

const retry = "もう一度試す";
const connection = "Wi‑Fiやモバイル通信を確認して、もう一度お試しください。";
const restrictLine = "この人からの返信は、返信した本人にしか表示されなくなります。";

export const words = {
  locale: "ja",
  menu: {
    more: "その他", signIn: "先にログインしてください", report: "このページを通報",
    mute: "ミュート", unmute: "ミュートを解除", restrict: "制限", unrestrict: "制限を解除", block: "ブロック", unblock: "ブロックを解除",
    memberMute: "この人のリポストとレビューを非表示にします。相手には知らせません。",
    makerMute: "この制作者のクリップをフィードに表示しません。持っているゲームは引き続き遊べます。",
    unrestrictLine: "この人からの返信が、また全員に表示されます。",
    restrictLine, memberBlock: "この人は、こちらのページを見ることも、こちらを見つけることもできなくなります。",
    makerBlock: "この制作者のゲームを非表示にし、フォローをやめます。持っているゲームは引き続き遊べます。",
    muteToo: (name: string) => `${name}もミュート`,
    mutedToo: (name: string) => `${name}もミュートしました。`,
    failed: "完了できませんでした。" + connection, retry,
  },
  ask: {
    block: (name: string) => `${name}をブロックしますか？`,
    blocking: "ブロックしています", blockLine: "この人は、こちらのページを見ることも、こちらを見つけることも、返信することもできなくなります。",
    blockHint: "相手には知らせません。「設定」の「ブロックとミュート」でいつでも解除できます。",
    maker: "この制作者のゲームは検索とフィードに出なくなり、フォローも外れます。持っているゲームと追加コンテンツは、ライブラリから引き続き遊べます。",
    restrict: (name: string) => `${name}を制限しますか？`,
    restricting: "制限しています",
    restrictLine: "自分のレビューやトークに付いたこの人の返信は、返信した本人にしか表示されなくなります。この人のページは引き続き見られます。相手には知らせません。",
    cancel: "キャンセル", retry,
  },
  toast: {
    undo: "元に戻す", muted: (name: string) => `${name}をミュートしました。`,
    unmuted: "この人のリポストとレビューがまた表示されます。", makerUnmuted: "この制作者のクリップがまた表示されます。",
    restricted: (name: string) => `${name}を制限しました。${restrictLine}`,
    unrestricted: (name: string) => `${name}の制限を解除しました。`,
    blocked: (name: string) => `${name}をブロックしました。`, unblocked: (name: string) => `${name}のブロックを解除しました`,
  },
  list: {
    title: "ブロックとミュート", unmuted: (name: string) => `${name}のミュートを解除しました`, blocked: "ブロック中", muted: "ミュート中", restricted: "制限中",
    count: (n: number) => n === 0 ? "いません" : `${n}人`,
    empty: "誰もいません", hint: "ブロック、ミュート、制限した人がここに表示されます。",
    failed: "リストを読み込めませんでした", connection, retry, more: "もっと見る", loading: "読み込んでいます",
  },
  friendsSee: {
    title: "フレンドに見せるもの", line: "お互いにフォローしている人がフレンドです。自分のページで、フレンドに次のものが表示されます。",
    playing: "今遊んでいるゲーム", played: "遊んだゲーム", earned: "獲得したもの",
    hint: "ゲームの実績", failed: "保存できませんでした。" + connection,
  },
  activity: {
    title: "フレンドに見せるもの", playing: "プレイ中", played: "今週遊んだゲーム", earned: "最近の獲得",
    award: (title: string, game: string) => `「${game}」の${title}`,
  },
  follows: {
    // Under the number on a page. `counted` is the number and its word on one line.
    followers: () => "フォロワー", following: () => "フォロー中",
    counted: { followers: (shown: string) => `フォロワー${shown}人`, following: (shown: string) => `フォロー中${shown}人` },
    search: "検索", follow: "フォロー", unfollow: "フォローをやめる",
    noFollowers: "フォロワーはまだいません", followersHint: "フォローした人がここに表示されます。",
    noFollowing: "まだ誰もフォローしていません", followingHint: "この人がフォローした人がここに表示されます。",
    noMatch: "見つかりませんでした", spelling: "入力に間違いがないか確認するか、短い言葉で試してください。", everyone: "全員を表示",
    failed: "リストを読み込めませんでした", moreFailed: "続きを読み込めませんでした", connection, retry, more: "もっと見る", loading: "読み込んでいます",
  },
  video: {
    title: "動画の画質", auto: "自動", autoLine: "接続状況に合わせた最高の画質",
    save: "データ節約", saveLine: "クリップは少しぼやけますが、通信量が減ります",
    best: "最高", bestLine: "クリップがいちばん鮮明。通信量は最も多くなります",
    hint: "フィードとゲームページのクリップの設定です。ゲームの画質はゲームごとに決まります。", device: "この端末の設定",
  },
  page: {
    friends: "これ以上はフレンドだけが見られます。", private: "ページを見られるのは自分だけです", publish: "ページを公開する",
    reposts: "リポスト", reviews: "レビュー", reviewCount: () => "レビュー", noReposts: "リポストはまだありません", repostsHint: "リポストがここに表示されます。",
    noReviews: "レビューはまだありません", reviewsHint: "レビューがここに表示されます。", showAgain: "また表示する",
    failed: "読み込めませんでした。" + connection, retry, back: "フィードに戻る", more: "もっと見る",
  },
  search: { signIn: "人を探すにはログインしてください。", games: (n: number) => `ゲーム${n}本` },
} satisfies PeopleWordsShape;
