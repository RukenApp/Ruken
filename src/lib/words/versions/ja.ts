import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

const connection = "Wi-Fiやモバイル通信を確認して、もう一度お試しください。";
const didntSend = "送信できませんでした。" + connection;
const span = (days: number) =>
  days < 7
    ? `${days}日`
    : days < 30
      ? `${Math.floor(days / 7)}週間`
      : days < 365
        ? `${Math.floor(days / 30)}か月`
        : `${Math.floor(days / 365)}年`;
const ago = (days: number) => (days < 1 ? "今日" : `${span(days)}前`);

export const words = {
  ago,
  zip: {
    computer: "パソコンの中",
    hint: "index.htmlの入った.zipをドロップしてください。",
    limit: "500 MBまで。ウェブブラウザで起動できるものに限ります。",
    pick: ".zipを選ぶ",
    drop: "またはここにドロップ",
    sending: (name: string) => `${name}を送信しています`,
    progress: (sent: string, all: string) => `${sent}/${all}送信済み`,
    opening: "開いています…",
    stop: "中止",
    done: "送信しました。ゲームは起動します。",
    change: "変更",
    another: "別のものを選ぶ",
    retry: "もう一度試す",
    failed: "送信できませんでした",
    failedLine: connection,
    big: (size: string) => `サイズは${size}です`,
    bigLine: "ゲームは500 MBまでです。小さくして、もう一度選んでください。",
    refused: "この.zipは使えません",
    noIndex: "index.htmlがありません。.zipのいちばん上のフォルダーにindex.htmlを入れて、もう一度選んでください。",
    notZip: "名前の最後が.zipのファイルを選んでください。",
    broken: "その.zipを開けませんでした。作り直して、もう一度選んでください。",
    locked: "その.zipにはパスワードがかかっています。パスワードなしで作り直して、もう一度選んでください。",
    link: (path: string) =>
      `${path}は別のファイルへのリンクです。ファイルそのものを.zipに入れて、もう一度選んでください。`,
    lfs: (path: string) =>
      `${path}はGit LFSで保存されているため、ファイルそのものが.zipに入っていません。ファイルを入れて、もう一度選んでください。`,
    expired: "送信に時間がかかりすぎました。もう一度.zipを選んでください。",
  },
  send: {
    title: "新しいバージョン",
    line: "最新のファイルを送ってください。新しいバージョンの審査が終わるまで、プレイヤーは今のバージョンを遊べます。",
    have: "プレイヤーのバージョン",
    newest: (label: string) => `GitHubの最新版（${label}になります）`,
    ago: agoIn("ja", "たった今"),
    noGit: (label: string) =>
      `GitHubに接続していません。index.htmlの入った.zipをドロップしてください。${label}になります。`,
    git: "今、GitHubから応答がありません。最新のファイルを送ることはできます。",
    post: "「新しいお知らせ」に投稿",
    postLine: "公開されると、ゲームページに次のように表示されます：",
    change: "文章を変更",
    postTitle: "タイトル",
    body: "新しい内容",
    letters: (n: number, of: number) => `${of}文字中${n}文字。`,
    send: "審査に出す",
    sending: "送信しています…",
    retry: "もう一度試す",
    failed: didntSend,
    needZip: "先に、最新のファイルが入った.zipを選んでください。",
  },
  list: {
    title: "バージョン",
    line: "これまでに送ったすべてのバージョンです。試したり、送ったり、ワンタップで前のものに戻したりできます。",
    send: "最新版を送る",
    tile: (label: string) => `プレイヤーのバージョンは${label}`,
    tileNone: "新しいものを送るか、前に戻す",
    named: (label: string, name: string) => `${label} · 「${name}」`,
    first: (label: string) => `${label} · 最初のバージョン`,
    live: "公開中",
    waiting: "審査待ち",
    waits: (days: number) => `送信：${ago(days)} · 審査待ち`,
    has: (days: number, size: string) =>
      days < 1 ? `プレイヤーに公開中 · 今日から · ${size}` : `プレイヤーに公開中 · ${span(days)}前から · ${size}`,
    before: (days: number, size: string) => `${ago(days)} · ${size}`,
    unused: (days: number, size: string) => `送信：${ago(days)} · プレイヤーには未公開 · ${size}`,
    sentBack: (days: number) => `差し戻し：${ago(days)}`,
    again: "もう一度送る",
    try: "試す",
    back: "これに戻す",
    forward: "これに進める",
    one: "新しいバージョンを送ると、前のものがここに表示され、いつでも戻せます。",
    note: "前に戻しても、セーブデータは引き続き使えます。各バージョンは1年間残ります。",
    askBack: (label: string) => `${label}に戻しますか？`,
    askForward: (label: string) => `${label}に進めますか？`,
    ask: (label: string, from: string, back: boolean) =>
      `プレイヤーにはすぐに${label}が公開されます。審査済みなので、待つ必要はありません。いつでもまた${from}に${back ? "進められます" : "戻せます"}。`,
    yesBack: (label: string) => `${label}に戻す`,
    yesForward: (label: string) => `${label}に進める`,
    keep: (label: string) => `${label}のままにする`,
    now: (label: string) => `プレイヤーのバージョンが、また${label}になりました。`,
    failedBack: (label: string) => `戻せませんでした。プレイヤーのバージョンは${label}のままです。`,
    failedForward: (label: string) => `進められませんでした。プレイヤーのバージョンは${label}のままです。`,
  },
  notReady:
    "そのバージョンをまたプレイヤーに公開するには、審査が必要です。ファイルを新しいバージョンとして送ってください。",
} satisfies VersionWords;
