import type { StudiosWords } from "./shape.ts";

const people = (n: number) => n === 1 ? "自分だけ" : `${n}人`;

export const words = {
  locale: "ja",
  role: { owner: "オーナー", edit: "編集可", numbers: "データ閲覧のみ" },
  roleLine: {
    owner: "チーム、価格、ゲームをRukenから外すことを含む、すべての操作。",
    edit: "ゲームページ、クリップ、アップデート、実績、トーク。変更ごとに、審査の前にオーナーが承認します。チームや価格の変更と、ゲームを外すことはできません。",
    numbers: "データとレビューを見るだけです。変更はできません。",
  },
  tile: { own: "自分だけのスタジオ", team: (role: string) => `${role} · チームと設定`, switch: "所属するスタジオ", yours: "作業中のスタジオ" },
  numbersOnly: "ここではデータを見られます。ゲームをタップすると、データとレビューが表示されます。変更はできません。",
  notLive: "まだ公開されていないため、データもレビューもありません。",
  noGames: "ここにはまだゲームがありません。オーナーが追加します。",
  switch: {
    title: "所属するスタジオ", line: "作業するスタジオを選んでください。", own: "自分だけ", row: (role: string, n: number) => `${role} · ゲーム${n}本`,
    now: "作業中", start: "新しいスタジオを作る", team: (studio: string) => `${studio}のチーム`,
  },
  paused: {
    title: (studio: string) => `${studio}は一時停止中です`, closed: (studio: string) => `${studio}は閉鎖されました`, row: (role: string) => `${role} · Rukenが一時停止中`,
    askOwner: "理由はオーナーが知っています。", stays: "ゲームはそのまま残ります。期間が終わると、スタジオは自動的に再開されます。", leaveLine: "スタジオが再開されたら、オーナーがまた招待できます。",
    until: (day: string) => `${day}まで。`, forGood: "永久に閉鎖されています。", why: "理由",
    reasons: {
      hateful: "悪口や差別的な行為", sexual: "性的な内容", scam: "詐欺、または個人情報を集める行為", copied: "ほかの人の作品のコピー",
      harassment: "特定の人への嫌がらせ", fraud: "詐欺行為", threats: "脅し", other: "ルール違反",
    },
    asked: "もう一度確認します。結果は近いうちにお知らせします。", kept: "もう一度確認しました。判断は変わりません。", help: "問い合わせる",
  },
  start: {
    title: "スタジオの名前は何ですか？", line: "新しいスタジオには、専用のページ、ゲーム、チームがあります。自分のページとゲームはそのままです。",
    name: "スタジオの名前", address: "アドレス", hint: (handle: string) => `ページ：ruken.io/@${handle || "..."}`,
    go: "スタジオを作る", busy: "作っています", young: "スタジオを作れるのは18歳からです。それまでも、フレンドのスタジオに招待してもらえます。",
  },
  team: {
    title: (studio: string) => `${studio}のチーム`, count: people, back: "自分のゲーム", you: (name: string) => `${name}（自分）`,
    shown: "ページに表示中", hidden: "ページで非表示", show: "スタジオのページに自分を表示", young: "18歳未満の間は、スタジオのページに表示されません。",
    invite: "招待する", waiting: (role: string) => `${role} · 返事待ち`, takeBack: "取り消す", takeBackOf: (name: string) => `${name}さんへの招待を取り消す`,
    change: (name: string) => `${name}さんができることを変更`, who: "役割ごとにできること", page: "スタジオのページ",
    money: "チームに入っても、誰の収入の取り分も変わりません。", leave: (studio: string) => `${studio}を抜ける`,
  },
  invite: {
    title: (studio: string) => `${studio}に招待`, address: "相手のRukenの名前かリンク", example: "leo または ruken.io/@leo", role: "できること",
    go: "招待を送る", busy: "送信しています", sent: (name: string) => `${name}さんに招待を送りました`, back: (name: string) => `${name}さんへの招待を取り消しました`,
  },
  change: {
    title: (name: string) => `${name}さんができること`, save: "保存", busy: "保存しています", remove: (name: string) => `${name}さんをチームから外す`,
    owner: (name: string) => `${name}さんをオーナーにしますか？`, ownerLine: (name: string) => `${name}さんが、価格やチームを変更したり、ゲームをRukenから外したりできるようになります。いつでも元に戻せます。`,
    ownerYes: "オーナーにする", keep: "このままにする",
    removeAsk: (name: string) => `${name}さんをチームから外しますか？`, removeLine: (name: string) => `${name}さんは、スタジオのゲームを開けなくなります。${name}さんが作ったものは残ります。`, removeYes: "外す",
    saved: { owner: (name: string) => `${name}さんがオーナーになりました`, edit: (name: string) => `${name}さんが編集できるようになりました`, numbers: (name: string) => `${name}さんはデータを見るだけになりました` }, removed: (name: string) => `${name}さんをチームから外しました`,
    notOwner: "この人は今、オーナーにはなれません。", notEditor: "この人は今、データを見ることしかできません。",
  },
  leave: {
    ask: (studio: string) => `${studio}を抜けますか？`, line: "スタジオのゲームを開けなくなります。オーナーがまた招待できます。", yes: "抜ける", stay: "チームに残る",
    who: (studio: string) => `${studio}を誰に引き継ぎますか？`, whoLine: "オーナーは自分だけなので、抜けたあとに誰かがゲームを管理する必要があります。選ばれた人はすぐにオーナーになり、本人にお知らせします。",
    heir: "オーナーになります。ほかはすべてそのままです。",
    keep: "ゲームをRukenに任せる", keepLine: "スタジオは閉鎖されます。ゲームの公開は続くので、プレイヤーのセーブデータと購入したものは残ります。",
    off: "ゲームをRukenから外す", offLine: "スタジオは閉鎖されます。プレイヤーはゲームを見つけることも遊ぶこともできなくなります。",
    go: (name: string) => `${name}さんをオーナーにして抜ける`, busy: "処理しています", next: "次へ",
    sure: (studio: string) => `${studio}を完全に閉鎖しますか？`, sureKeep: "ページとチームはなくなり、ゲームはRukenが管理します。誰にも元に戻せません。", sureOff: "ページ、チーム、ゲームがなくなります。誰にも元に戻せません。", sureYes: "閉鎖する",
  },
  join: {
    title: (by: string, studio: string) => `${by}さんから${studio}に招待されました`,
    as: { owner: "オーナーとしての招待です。チーム、価格、ゲームをRukenから外すことを含め、すべてを変更できます。",
      edit: "編集する人としての招待です。ゲームページ、クリップ、アップデート、実績、トークを変更でき、変更ごとに、Rukenの審査の前にオーナーが承認します。",
      numbers: "スタジオのデータとレビューを見る人としての招待です。変更はできません。" },
    seen: "名前と写真がスタジオのページに表示されます。いつでもオフにできます。", seenYoung: "チームの人には名前が見えます。18歳未満の間は、スタジオのページに表示されません。",
    yes: (studio: string) => `${studio}に参加`, no: "参加しない", busy: "参加しています",
    gone: "この招待は取り消されました", goneLine: "間違いだと思う場合は、送ってくれた人に聞いてください。", inbox: "受信箱に戻る", inboxName: "受信箱",
  },
  notice: {
    asked: (by: string, studio: string) => `${by}さんから${studio}に招待されました`, askedLine: "できることを見る",
    handed: (studio: string) => `${studio}のオーナーになりました`, handedLine: "スタジオのすべてを変更できます。",
    held: (studio: string) => `Rukenが${studio}を一時停止しました`, back: (studio: string) => `${studio}が再開されました`, warned: (studio: string) => `${studio}が警告を受けました`,
    joined: (name: string) => `${name}さんがチームに参加しました`,
  },
  wrong: {
    name: "名前を1～40文字で入力してください。", handle: "英小文字か数字で、3～30文字で入力してください。", taken: "そのアドレスはすでに使われています。別のものをお試しください。",
    most: "1人が持てるスタジオの上限に達しています。", young: "これは18歳以上の方だけができます。",
    person: "その名前の人は招待できません。つづりを確認するか、相手にruken.ioのリンクを聞いてください。", notOwner: "この人は今、オーナーにはなれません。", notEditor: "この人は今、データを見ることしかできません。",
    member: "この人はすでにチームにいます。", asked: "すでに招待済みで、返事を待っています。", full: "チームは満員です。",
    last: "先に、誰が引き継ぐか選んでください。", gone: "見ている間に変更されました。ページを読み込み直してください。", many: "短い間に多すぎます。しばらく待ってから、もう一度お試しください。",
    failed: "完了できませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。", signedOut: "ログアウトしています。ログインしてから、もう一度お試しください。",
  },
  cli: {
    ownStudio: "自分だけのスタジオで作業しているため、チームはありません。ほかのスタジオを見るには npx @ruken/cli studios を実行してください。", noStudio: "その名前のスタジオでは作業できません。所属するスタジオを見るには npx @ruken/cli studios を実行してください。",
    noInvite: "そのスタジオからの招待はありません。届いている招待を見るには npx @ruken/cli invites を実行してください。", noMember: "その名前の人はチームにいないか、ここでは変更できません。",
    badRole: "招待する人にできるのは、データを見ることか、編集することです。オーナーにするには ruken.io で変更してください。",
    numbersOnly: "このスタジオではデータを見ることしかできません。変更はオーナーに頼んでください。", ownerOnly: "このスタジオではできません。オーナーに頼んでください。",
  },
} satisfies StudiosWords;
