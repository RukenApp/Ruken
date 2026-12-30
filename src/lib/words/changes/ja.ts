import type { ChangesWords } from "./shape.ts";

const who = (name: string | null) => (name === null ? "チームの誰か" : `${name}さん`);

export const words = {
  locale: "ja",
  title: {
    page: (name: string | null, game: string) => `${who(name)}が「${game}」のページを変更しました`,
    first: (name: string | null, game: string) => `${who(name)}が「${game}」を審査に出したいそうです`,
    new: (game: string) => `「${game}」の変更点`,
    award: (name: string | null, award: string, game: string) =>
      `${who(name)}が「${game}」の実績「${award}」を書きました`,
    language: (name: string | null, language: string, game: string) =>
      `${who(name)}が「${game}」に${language}を追加しました`,
  },
  needs: "審査に出す前に、オーナーの承認が必要です。",
  needsLine: "審査の前にオーナーの承認が必要",
  look: "内容を見る",
  page: {
    lede: "内容を確認してください。承認すると審査に進み、そのあとプレイヤーに表示されます。",
    back: "自分のゲーム",
    yes: "承認して審査に出す",
    busy: "送信しています",
    no: (name: string | null) => (name === null ? "差し戻す" : `${name}さんに差し戻す`),
    before: "変更前",
    nothing: "変更前（消された部分はありません）",
    change: (name: string | null) => (name === null ? "変更後" : `${name}さんの変更`),
    empty: "まだ何もありません",
    pictures: (n: number) => `新しい画像${n}枚`,
    clips: (n: number) => `新しいクリップ${n}本`,
    allPictures: "画像",
    allClips: "クリップ",
    noPicture: "画像なしに変更",
    tells: "公開されると、フォロワーに知らせが届きます。",
    files: "新しいゲームファイル",
    clip: (n: number) => `クリップ${n}`,
    see: (n: number) => `画像${n}`,
    banner: "バナー画像",
    colours: "色とタイトルのフォント",
    post: (title: string) => `アップデート：${title}`,
    getting: "このクリップはまだ準備中です。",
    deal: "先に制作者規約に同意する",
    failed: "送信できませんでした。Wi-Fiやモバイル通信を確認して、もう一度お試しください。",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "差し戻しますか？" : `${name}さんに差し戻しますか？`),
    line: (name: string | null) =>
      name === null
        ? "変えてほしいところを書いてください。ゲームの画面でチームに表示されます。"
        : `${name}さんに、変えてほしいところを伝えてください。スタジオの受信箱に届きます。`,
    label: "どこを変えてほしいですか？",
    letters: (n: number, most: number) => `${n}/${most}文字`,
    yes: "差し戻す",
    busy: "送信しています",
    done: (name: string | null) =>
      name === null ? "差し戻しました。" : `${name}さんに差し戻しました。理由はスタジオの受信箱に届きます。`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "このチームではメモを送れません。変えてほしいところは直接伝えてください。",
    instead: "このチームではメモを送れません。どこを変えるかは、オーナーに聞いてください。",
  },
  sent: "審査に出しました。結果はスタジオの受信箱でお知らせします。",
  mine: {
    ask: "オーナーに承認を頼む",
    again: "もう一度頼む",
    asked: "オーナーの承認を待っています。まだ変更できます。",
    unasked: "プレイヤーには、まだ前のバージョンが表示されています。変更が終わったら、オーナーに頼んでください。",
    by: (name: string) => `変更した人：${name}さん`,
    back: (name: string | null) => (name === null ? "オーナーが差し戻しました" : `${name}さんが差し戻しました`),
    files: "ゲームのファイルと、使うウェブサイトは、オーナーが追加します。",
    checking: "今、Rukenが審査しています。終わったら、また変更できます。",
    draftAsked: "オーナーの承認を待っています",
    awardAsked: "オーナーの承認を待っています。まだ変更できます。",
    up: "すでにプレイヤーに表示されているものを消せるのは、オーナーです。",
    unsent: "保存しました。ほかの変更と一緒に待機しています。スタジオのゲーム画面から送ってください。",
    saved: "保存しました。スタジオのゲーム画面で、オーナーに承認を頼んでください。",
  },
  inbox: {
    back: (name: string | null, what: string) =>
      name === null ? `${what}が差し戻されました` : `${name}さんが${what}を差し戻しました`,
    page: (game: string) => `「${game}」のページ`,
    award: (award: string) => `「${award}」`,
    language: (language: string, game: string) => `「${game}」の${language}`,
  },
  yourGames:
    "ここでは編集ができます。ゲームページ、クリップ、アップデート、実績、言語、トークを変更でき、変更ごとにオーナーが承認します。ゲームを追加できるのはオーナーだけです。",
  wrong: {
    owner: "これができるのはオーナーだけです。",
    checking: "今、Rukenが審査しています。終わったら、また変更できます。",
    up: "すでにプレイヤーに表示されています。消したい場合は、オーナーに頼んでください。",
    changed: "見ている間に変更されました。もう一度確認してください。",
    why: "どこを変えてほしいか書いてください。",
    long: "300文字以内にしてください。",
    gone: "今、オーナーの承認が必要なものはありません。",
    off: "オーナーがこのゲームをRukenから外したため、今変更できるのはオーナーだけです。",
    left: "このゲームはもう変更できません。",
    award: "スタジオで内容を確認して、そこから送ってください。",
    look: "チームのほかの人も、このゲームを変更しました。スタジオのゲーム画面で変更点を確認して、そこから送ってください。",
  },
  cli: {
    ok: (game: string) => `「${game}」を審査に出しました。`,
    back: "差し戻しました。",
    none: "このスタジオに、オーナーの承認が必要なものはありません。",
    ownStudio: "自分のスタジオで作業しているので、オーナーの承認は必要ありません。",
  },
} satisfies ChangesWords;
