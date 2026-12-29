import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

const you = "自分";
const extra = (name: string) => name ? `「${name}」` : "追加コンテンツ";

// The app writes a line as "<who> <what they did>", so each `did` starts with the particle が: "Leoが「Moss Runner」の名前を変更しました".
export const words = {
  locale: "ja", ago: agoIn("ja", "たった今"),
  rooms: {
    back: "自分のゲーム", studio: (people: number, games: number) => `自分のスタジオ · ${people === 1 ? "自分だけ" : `${people}人`} · ゲーム${games}本`,
    tile: "自分のスタジオ", tileLine: "チーム、アシスタント、履歴", tileOwn: "AIアシスタント、キー、履歴", team: "チーム", start: "自分だけ · チームでスタジオを始める",
    asked: (names: string, n: number) => n ? `${names} · 返事待ちの招待${n}件` : names,
    helpers: "AIアシスタントとキー", keys: (n: number) => n === 0 ? "キーはまだありません" : `キー${n}個`, github: "GitHubからのバージョン", history: "履歴", historyLine: "誰が何を変更したか",
  },
  page: {
    title: "履歴", lede: "自分やチームがゲームに加えた変更を、新しい順に表示します。ほとんどはオーナーが元に戻せます。", ledeOwn: "ゲームへの変更を新しい順に表示します。ほとんどは元に戻せます。",
    kept: "変更の記録は1年間残します。言語と、プレイヤーが選べるバージョンは、まだここに含まれていません。", empty: "変更はまだありません", emptyLine: "自分やチームが変更すると、ここに表示されます。", emptyOwn: "変更すると、ここに表示されます。",
    see: "見る", undo: "元に戻す", undone: "元に戻しました", more: "もっと見る", moreFailed: "読み込めませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
    seeOf: (title: string) => `見る：${title}`, undoOf: (title: string) => `元に戻す：${title}`,
  },
  who: { you, left: "チームを抜けた人", yours: "自分のAIアシスタント", of: (name: string) => `${name}のAIアシスタント`, using: (key: string) => `「${key}」を使用`, github: "GitHub" },
  parts: {
    name: "名前", one_line: "ひとこと紹介", about: "紹介", kind: "ジャンル", facts: "基本情報", other_websites: "ウェブサイト", files: "ゲームのファイル", age_rating: "対象年齢",
    release: "公開日", page_look: "ページの色", banner: "バナー", clips: "クリップ", pictures: "画像",
  },
  did: {
    part: (game: string, part: string) => `が「${game}」の${part}を変更しました`, noBanner: (game: string) => `が「${game}」のページからバナーを外しました`,
    news: { added: (title: string) => `がアップデート「${title}」を書きました`, changed: (title: string) => `がアップデート「${title}」を変更しました`, gone: (title: string) => `がアップデート「${title}」を削除しました` },
    extra: {
      added: (name: string) => `が${extra(name)}をストアに追加しました`, changed: (name: string) => `が${extra(name)}を変更しました`, price: (name: string) => `が${extra(name)}の価格を変更しました`,
      gone: (name: string) => `が${extra(name)}を削除しました`, off: (name: string) => `が「${name}」をストアから外しました`, on: (name: string) => `が「${name}」をストアに戻しました`,
    },
    award: { added: (name: string) => `が実績「${name}」を追加しました`, changed: (name: string) => `が実績「${name}」を変更しました`, gone: (name: string) => `が実績「${name}」を削除しました`, off: (name: string) => `が実績「${name}」を終了しました` },
    sent: (version: string | null, game: string) => version ? `が「${game}」のバージョン${version}を送りました` : `が「${game}」を審査に出しました`,
    used: (version: string, back: boolean) => `がバージョン${version}に${back ? "戻しました" : "進めました"}`,
    state: { draft: (game: string) => `が「${game}」を追加しました`, taken_off: (game: string) => `が「${game}」をRukenから外しました`, live: (game: string) => `が「${game}」をRukenに戻しました`, thrown_away: (game: string) => `が「${game}」を削除しました` },
    joined: "がチームに参加しました", undid: (whose: string, what: string) => `が${whose}${what}を元に戻しました`, yourOwn: "自分による", their: (name: string) => `${name}による`, nobodys: "この",
    change: { extra: (name: string) => `${extra(name)}の変更`, price: (name: string) => `${extra(name)}の価格の変更`, award: (name: string) => `「${name}」の変更`, news: (title: string) => `「${title}」の変更`, part: (part: string) => `${part}の変更` },
  },
  line: {
    ok: (who: string) => who === you ? "自分が承認" : `${who}が承認`, checked: "Rukenが審査済み", waits: "プレイヤーには未公開", role: (role: string) => role, team: "「チーム」で変更できます",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: { before: "変更前", after: "変更後", empty: "まだ何もありません", gone: "削除済み", done: "完了", game: "ゲーム", inStore: "ストアで販売中", outOfStore: "ストアにありません", title: (change: string) => change, name: "名前", words: "説明文", price: "価格", lastDay: "最終日", how: "獲得方法", secret: "隠し", yes: "はい", no: "いいえ", update: "アップデート", colours: "色とタイトルのフォント", own: "Ruken標準の色" },
  undo: {
    ask: (change: string) => `${change}を元に戻しますか？`, now: "すぐに、変更前の内容がプレイヤーに表示されます。元に戻すのに審査は必要ありません。チームは「履歴」で確認できます。",
    nowOwn: "すぐに、変更前の内容がプレイヤーに表示されます。元に戻すのに審査は必要ありません。",
    unsent: "この変更はプレイヤーに届いていないため、プレイヤーには影響ありません。", check: "変更前の内容は、審査に出すまでゲームの画面で待機します。それまで、プレイヤーには今のものが表示されます。",
    yes: "元に戻す", keep: "このままにする", busy: "元に戻しています", failed: "元に戻せませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
    done: "元に戻しました。", waits: "元に戻しました。ゲームの画面から審査に出してください。",
  },
  wrong: {
    newer: "このあとに別の変更があるため、ここからは元に戻せません。先に最新の変更を元に戻すか、ゲームの画面で変更してください。",
    sendYourself: "このキーではゲームを変更できますが、審査に出すことはできません。スタジオで変更点を確認し、そこから送ってください。", many: "1分ほど待ってから、もう一度お試しください。", closed: "見つかりませんでした。",
  },
  cli: { row: (id: number | null, title: string, line: string, undo: boolean) => `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · 元に戻せます" : ""}`, none: "変更はまだありません。", undone: "元に戻しました。変更がプレイヤーに届いていた場合は、ゲームを審査に出してください。" },
} satisfies HistoryWords;
