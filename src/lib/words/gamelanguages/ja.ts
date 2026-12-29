import type { LanguagesWords } from "./shape.ts";

const lines = (n: number) => `${n}行`;

export const words = {
  locale: "ja",
  title: "言語",
  lede: "言語を追加すると、プレイヤーは自分の言語でページを読めます。",
  add: "言語を追加",
  english: { name: "英語", line: "自分で書いた文章 · ページとストア", pill: "原文" },
  foot: { ai: "AIの翻訳は、自分で確認するまで表示されません。変更は、ほかの変更と同じように審査します。", own: "追加した言語は、審査のあとプレイヤーに表示されます。変更は、ほかの変更と同じように審査します。" },
  tile: (on: number, all: number) => all === 1 ? "ページをほかの言語でも表示" : `${all}言語中${on}言語でページを表示中`,
  failed: "言語を読み込めませんでした", connection: "Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
  gameOff: "ゲームがRukenから外れているため、審査できません。先にゲームを戻してください。",
  state: { draft: "作成中", waiting: "審査待ち", sent_back: "差し戻し", live: "ページに表示中" },
  row: {
    done: "すべて完了 · 自分で確認済み", translating: "AIがページを翻訳しています…", look: "確認する", write: "書く",
    ai: (n: number) => `AIが翻訳 · 確認するのは${lines(n)}`, blank: (n: number) => `自分で書くのは${lines(n)}`,
    aiFailed: (n: number) => `AIの翻訳が終わりませんでした · 自分で書くのは${lines(n)}`, fresh: (n: number) => `新しい${lines(n)}が、まだこの言語になっていません`,
    seen: "すべて確認済み", send: "すべて確認済み · 審査に出してください", back: "理由を読んで、もう一度送ってください",
  },
  card: {
    find: "言語を探す", none: "その名前の言語はありません。別の名前で試してください。",
    line: { ai: "AIがページを翻訳します。プレイヤーに表示される前に、自分で確認できます。", own: "すべての行を自分で書きます。プレイヤーに表示される前に審査します。" },
    yes: (name: string) => `${name}を追加`, pick: "言語を追加", busy: "追加しています",
  },
  look: {
    title: { ai: (name: string) => `${name}を確認`, own: (name: string) => `${name}を書く` },
    ai: (done: number, all: number) => `AIが書いた文章です。不自然なところを直してください。${all}行中${done}行を確認済み。`,
    own: (done: number, all: number) => `ゲームのプレイヤーが使う言い方で、行ごとに書いてください。${all}行中${done}行が完了。`,
    live: (all: number) => `ページに表示中です。${lines(all)}すべて、自分で確認済みです。`,
    liveNew: (n: number) => `ページに表示中です。新しい${lines(n)}はまだこの言語になっていないため、プレイヤーには英語で表示されます。`,
    waiting: "審査待ちです。終わったら、スタジオの受信箱でお知らせします。",
    right: "問題なし", change: "直す", write: "書く", wrote: "自分で書いた行", nothing: "まだ何もありません", save: "保存", cancel: "キャンセル", saving: "保存しています",
    says: (name: string, line: string) => `${name}：${line}`,
    left: (n: number) => `確認が残っているのは${lines(n)}`, leftOwn: (n: number) => `書くのは残り${lines(n)}`, send: "審査に出す", sending: "送信しています",
    sent: (name: string) => `送りました。審査が終わると、プレイヤーに${name}が表示されます。`, asked: "オーナーの承認を待っています。まだ変更できます。",
    again: "残りをAIに頼む", aiFailed: "AIの翻訳が終わりませんでした。足りない行を自分で書くか、もう一度AIに頼んでください。", why: "差し戻した理由",
  },
  off: {
    ask: (name: string) => `ページから${name}を外しますか？`, button: (name: string) => `ページから${name}を外す`,
    line: (name: string) => `${name}を使うプレイヤーには、ページが英語で表示されます。書いた内容はここに残るので、いつでもまた追加できます。`,
    yes: "外す", keep: "残す", busy: "外しています", done: (name: string) => `ページから${name}を外しました`,
  },
  remove: { button: "この言語を削除", change: "変更を削除", line: "書いた内容は元に戻せません。", keep: "残す" },
  wrong: {
    missing: "ゲームはまだその言語になっていません。", pick: "リストから言語を選んでください。", twice: (name: string) => `ゲームには、すでに${name}があります。`,
    nothing: "ゲームに翻訳できる文章がまだありません。先に紹介を書いてください。", words: "ふつうの文字で書いてください。", empty: "先にこの行を書いてください。",
    long: (most: number) => `${most}文字以内にしてください。`, changed: "ここにいる間に変更されました。ページを読み込み直してください。", nothingToSend: "送る変更がありません。先に変更してください。",
    left: (n: number) => `確認が残っている行が${n}行あります。`, notSent: "先にゲームを審査に出してください。", often: "今日はこのゲームのAI翻訳が多すぎます。自分で書くか、明日もう一度お試しください。",
    noAi: "AIはまだ翻訳できません。自分で書いてください。", notOn: "その言語はページにありません。", onlyTakeOff: "削除する変更がありません。代わりに、ページから言語を外してください。",
    failed: "うまくいきませんでした。もう一度お試しください。", gameOff: "ゲームがRukenから外れています。先に戻してください。",
  },
  check: {
    english: "英語", now: "今プレイヤーに表示中",
    ask: (name: string) => `行ごとに英語と見比べてください。${name}は同じ意味で、失礼な表現はありませんか？`, count: (n: number) => `確認するのは${lines(n)}`,
  },
} satisfies LanguagesWords;
