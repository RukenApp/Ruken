import type { SellingWords } from "./shape.ts";

const connection = "Wi-Fiやモバイル通信を確認して、もう一度お試しください。";
const change = "変更";
const checked = "変更は、プレイヤーに表示される前に審査します。";
const send = "審査に出す";
const asked = "審査が終わったら、スタジオの受信箱でお知らせします。";
const letters = (used: number, most: number) => `${most}文字中${used}文字。`;
const step = (now: number, all: number) => `質問${now}/${all}`;

export const words = {
  copy: "コピー", change, connection, back: "戻る", next: "次へ", later: "あとで続ける", send, letters, step,
  failed: "うまくいきませんでした。もう一度お試しください。", missing: "見つかりませんでした。", wait: "1分ほど待ってから、もう一度お試しください。",
  state: {
    draft: "作成中", waiting: "審査待ち", sent_back: "差し戻し", live: "公開中", retired: "終了",
    in_store: "ストアで販売中", over: "シーズン終了", off: "販売停止",
  },
  goOn: (question: number) => `質問${question}から続ける`,
  store: {
    title: "ストア", add: "コンテンツを追加",
    line: (game: string) => `プレイヤーが購入できる「${game}」の追加コンテンツです。いつでもストアから外せます。購入した人の手元には残ります。`,
    empty: "ストアにはまだ何もありません", emptyLine: "追加のステージ、新しいモード、シーズンパスなどを販売できます。プレイヤーは一度買えば、ずっと使えます。",
    tile: (selling: number, waiting: number) => `販売中${selling}個${waiting ? ` · 審査待ち${waiting}個` : ""}`,
    noRefunds: "追加コンテンツはプレイヤーに返金できないため、ストアに出す前に1つずつ審査します。",
    notOpen: "購入できるようになると、プレイヤーにストアが表示されます。", ruken: "通報を確認している間、ストアを停止しています。",
    gameOff: "ゲームがRukenから外れているため、ストアも停止しています。先にゲームを戻してください。",
    failed: "ストアを読み込めませんでした", sold: (count: string) => `${count}個販売`, yours: (amount: string) => `手数料を引いた受け取り額${amount}`, fresh: "新着", unnamed: "名前はまだありません", full: "1つのゲームに追加できるのは20個までです。",
    until: (day: string) => `${day}まで`,
  },
  kinds: {
    keep: { name: "ずっと使えるもの", line: "ステージ、モード、帽子など。一度買えば、ずっと自分のものです。" },
    pass: { name: "シーズンパス", line: "選んだ日までに追加するものすべて。お支払いは一度だけで、自動更新はありません。" },
  },
  extra: {
    kind: "何を販売しますか？", untilWhen: "いつまでにしますか？", otherDay: "別の日",
    passLine: (day: string) => `${day}までに追加したものは、すべてパスに含まれます。その日を過ぎても、購入した人の手元にはすべて残ります。`,
    name: "名前は何ですか？", nameHint: "ストアでプレイヤーに表示される名前です。", code: "コード：",
    says: "プレイヤーは何を受け取れますか？", picture: "画像を追加", newPicture: "画像を変更", noPicture: "画像を削除", none: "画像なし",
    price: (name: string) => `「${name}」はいくらにしますか？`, youGet: (cut: string) => `受け取り額は約${cut}`,
    cut: (cut: string, price: string) =>
      `${price}で1個売れるごとに、約${cut}を受け取れます。先にカード手数料と税金を引き、残りの70%が受け取り額になります。価格はあとで変更できます。`,
    last: "確認して送信", lastLine: "追加コンテンツはプレイヤーに返金できないため、ストアに出す前に、正しく動くか人が確認します。",
    rows: { kind: "種類", name: "名前", says: "プレイヤーが受け取るもの", picture: "画像", price: "価格", lastDay: "最終日" },
    waiting: (name: string) => `「${name}」は審査待ちです`, asked, toStore: "ストアに戻る", checked, sentBack: "差し戻した理由", change: "変更内容",
    off: "ストアから外す", offAsk: (name: string) => `「${name}」をストアから外しますか？`, offYes: "外す", offNo: "販売を続ける",
    offLine: (count: number) => "新しく購入できなくなります。" +
      (count === 0 ? "" : `購入した${count}人の手元には残ります。`) + "いつでもストアに戻せます。",
    offDone: (name: string) => `「${name}」をストアから外しました。`, on: "ストアに戻す",
    remove: "この追加コンテンツを削除", removeAsk: "この追加コンテンツを削除しますか？", removeChange: "この変更を削除", removeChangeAsk: "この変更を削除しますか？",
  },
  wrong: {
    kind: "販売するものを選んでください。", lastDay: "今日から1年後までの日を選んでください。", name: "名前を1～40文字で入力してください。",
    code: "コードに使えるのは、英小文字、数字、ハイフンで、40文字までです。", codeUsed: "そのコードは、すでにゲームで使われています。別の名前かコードにしてください。",
    noCode: "この名前には、コードのもとになるAからZの文字や数字がありません。frog-islandのようなコードを自分で付けてください。",
    codeSent: "ゲームがコードを使っている可能性があるため、審査に出したあとは変更できません。",
    says: "プレイヤーが受け取るものを、300文字以内で書いてください。", price: (prices: string) => `次の価格から選んでください：${prices}。`,
    noChange: "削除する変更がありません。この追加コンテンツをストアから外すには、take-offを使ってください。",
    onlyRetire: "削除する変更がありません。公開したことのある実績は削除できず、終了だけができます。",
    notOut: "この実績はまだ誰も獲得できないので、代わりに削除してください。", retired: "この実績は終了したため、変更できません。",
    how: "獲得方法を80文字以内で書いてください。", secret: "プレイヤーが獲得するまで隠しますか？「はい」か「いいえ」で答えてください。",
    unfinished: "先にすべての質問に答えてください。", nothingToSend: "送る変更がありません。先に変更してください。", notSent: "先にゲームを審査に出してください。",
    changed: "ここにいる間に変更されました。ページを読み込み直してください。",
  },
  achievements: {
    title: "実績", add: "実績を追加", starting: "新しい実績", line: "プレイヤーが実績を獲得すると、ゲームからRukenに知らせます。コードをコピーしてゲームに入れてください。",
    empty: "実績はまだありません", emptyLine: "「コインを100枚集める」のような目標をプレイヤーに用意しましょう。達成すると、ゲームからRukenに知らせます。",
    closed: "実績はまだ審査に出せません。作ったものは保存されています。",
    gameOff: "ゲームがRukenから外れているため、審査できません。先にゲームを戻してください。",
    tile: (live: number, waiting: number) => `公開中${live}個${waiting ? ` · 審査待ち${waiting}個` : ""}`,
    full: "1つのゲームに作れる実績は100個までです。終了したものは数に入りません。", failed: "実績を読み込めませんでした", have: "が獲得", fresh: "新着", secret: (name: string) => `隠し実績：${name}`,
    secretLine: "プレイヤーが獲得するまで隠します", kept: "獲得したプレイヤーの手元には残ります", how: "ゲームからRukenに知らせる方法",
    name: "名前は何ですか？", code: "コード：", codeLine: "プレイヤーが獲得したときに、ゲームがこれを送ります。",
    earn: (name: string) => `プレイヤーは「${name}」をどうやって獲得しますか？`, earnHint: "名前の下でプレイヤーに表示されます。",
    hide: (name: string) => `プレイヤーが獲得するまで「${name}」を隠しますか？`, hideYes: "はい、隠します",
    hideYesLine: "獲得するまで、各プレイヤーには「隠し実績」と表示されます。", hideNo: "いいえ、表示します", hideNoLine: "プレイヤーに名前と獲得方法が表示されます。",
    share: (percent: string) => `プレイヤーの${percent}が獲得しています。`, rows: { name: "名前", how: "獲得方法", secret: "隠し実績", code: "コード" },
    isSecret: "はい、プレイヤーが獲得するまで", isShown: "いいえ、プレイヤーに表示します", checked, asked, waiting: (name: string) => `「${name}」は審査待ちです`,
    retire: "この実績を終了", retireAsk: (name: string) => `「${name}」を終了しますか？`,
    retireLine: "獲得したプレイヤーの手元には残ります。新しく獲得することはできなくなり、元には戻せません。", retireChange: "この実績への変更も削除されます。", retireYes: "終了する", retireNo: "残す",
    toRoom: "実績に戻る", remove: "この実績を削除", removeAsk: "この実績を削除しますか？", removeChange: "この変更を削除", removeChangeAsk: "この変更を削除しますか？",
  },
  kit: {
    title: "Rukenキット", line: "ゲームで使える小さな部品です。1行追加するだけで、必要なものを使えます。", guide: "ガイド",
    guideTo: (piece: string) => `ガイド：${piece}`, tile: "実績、購入カード", tileClosed: "購入カード、一時停止とサウンド",
    failed: "設定した内容を読み込めませんでした", first: "ゲーム自身のスクリプトより前に入れてください。", setUp: (count: number) => `${count}個設定済み。`,
    achievements: "プレイヤーが獲得すると、ゲームが1行送ります。", card: "購入カード", cardLine: "ゲームの中でストアを開きます。",
    events: "「データ」のためのイベント", eventsLine: "ステージの開始と終了を知らせると、プレイヤーがどこでやめたかがわかります。",
    lines: {
      earn: "プレイヤーが獲得するところに入れてください。", buy: "ゲームの購入ボタンに入れてください。お支払いの前に、Rukenがプレイヤーに確認します。",
      owns: "プレイヤーが持っていればtrueになります。Rukenから答えが返るまではfalseなので、必要なときに毎回確認してください。", event: "それが起きるところに入れてください。", stat: "スコアや時間を整数で送ってください。",
      onpause: "pausedがtrueの間は、ゲームを止めてください。", onmute: "mutedがtrueの間は、音を消してください。ゲームにこの行を入れると、Rukenに「サウンド」ボタンが表示されます。",
    },
    example: (code: string) => `${code}は例です。自分のコードに置き換えてください。`,
    awardCodes: "それぞれの実績のコードを見る", extraCodes: "それぞれの追加コンテンツのコードを見る", pauses: "一時停止とサウンド",
    pause: "Rukenが一時停止してもゲームが止まらないと、メニューの後ろで進み続けます。",
    add: "追加する", stat: "最高スコアや時間", event: "起きたこと", name: "何を記録しますか？",
    lower: "低いほど良い", higher: "高いほど良い", stop: "止める", stopped: "停止済み",
    full: "1つのゲームに作れる記録とイベントは、止めたものも含めて20個までです。", closed: "記録とイベントはまだ追加できません。",
    yours: "記録とイベント", better: "どちらが良い結果ですか？", toOne: (does: string, name: string) => `${does}：${name}`, stopAsk: (name: string) => `「${name}」を止めますか？`,
    stopLine: "これ以上は記録されません。これまでの数字は「データ」に残り、いつでも再開できます。", keep: "続ける", again: "再開する",
  },
  numbers: {
    most: "最も獲得された実績", rarest: "最も珍しい実績", stats: "最高スコアと時間", events: "ゲームの中で起きたこと",
    people: (shown: string) => `${shown}人`, times: (shown: string) => `${shown}回`, middle: (value: string) => `中央値は${value}`,
    none: "まだ何もありません", earned: "収入", fees: "追加コンテンツから、手数料を引いた額",
  },
  check: {
    extra: "追加コンテンツ", achievement: "実績", language: "言語", edition: "バージョン", locked: "ロック中", unlocked: "ロック解除", now: "今ストアにあるもの", waiting: "審査待ち",
    play: "追加コンテンツがロックされた状態と、解除された状態の両方で遊んでください。", earn: "ゲームの中で獲得してください。ゲームがコードを送ると、メモが表示されます。",
    editionPlay: "このバージョンを最初から遊んでください。回答に書かれていないものがないか確認してください。",
    editionRows: { says: "プレイヤーに表示される文章", age: "対象年齢", files: "ファイル", content: "制作者が答えた表現", scan: "スキャンの結果" },
    editionPlays: { live: "ファイルは、今プレイヤーに公開中のものと同じです。変わったのは文章か回答だけです。", waiting: "このファイルは、まだプレイヤーに公開されていません。" },
    editionBytes: (size: string) => `合計${size}`, newFiles: "ファイル",
    letInVersion: { new: (name: string) => `「${name}」の公開を認めますか？プレイヤーはすぐに選べるようになります。`, change: (name: string) => `「${name}」の変更を認めますか？すぐにプレイヤーに公開されます。` },
    plays: { live: "今プレイヤーに公開中のバージョンです。", waiting: "審査待ちのバージョンです。ゲームはまだ公開されていません。" },
    letIn: { new: (name: string) => `「${name}」を認めますか？承認はすぐに有効になります。`, change: (name: string) => `「${name}」の変更を認めますか？承認はすぐに有効になります。` },
    noKit: "このゲームはRukenキットを使っていません。", why: "差し戻す理由は何ですか？", note: "制作者に詳しく伝える", accepted: "承認しました。",
    returned: "差し戻しました。制作者にお知らせしました。", reason: "理由を選んでください。", old: "制作者が変更しました。新しいものを確認してください。",
    noGame: "このゲームには遊べるバージョンがないため、まだ認められません。差し戻すか、ゲームのファイルを待ってください。",
    closed: "Rukenはまだ実績を受け付けていません。待たせておくか、差し戻してください。",
    over: "このシーズンはすでに終わっています。制作者が新しい最終日を選べるように、差し戻してください。",
  },
  off: {
    title: "ストア", go: "ストアを停止する", ask: (game: string) => `「${game}」のストアを停止しますか？`,
    line: (game: string, maker: string) => `再開するまで、「${game}」の追加コンテンツを新しく購入できなくなります。すでに始まったお支払いは完了できます。` +
      `プレイヤーが購入したものは残り、ゲームの公開も続きます。` +
      `${maker}には「通報を確認している間、ストアを停止しています。」と表示されます。`,
    why: "理由は何ですか？", by: (who: string, when: string) => `ストア停止中 · ${who} · ${when}。プレイヤーが購入したものは残ります。`, on: "ストアを再開する",
  },
} satisfies SellingWords;
