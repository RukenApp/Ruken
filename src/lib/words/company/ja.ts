import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "すべてのゲームを、公開前に人が遊んで確認します。";
const ages = `Rukenは${ADULT_AGE}歳以上の方が対象です。`;
const floorFifty = "Floor Fifty：夕暮れの街の上で、足場を跳ねながら登っていくレーサーたち";

export const words = {
  looks: {
    person: "公開するゲームは、すべて人が遊んで確認します。確認なしに公開されるゲームはありません。",
    ai: "最初にRukenのAIが確認し、起動しないゲームや広告の入ったゲームなど、明らかに問題があるものだけを断ります。それ以外はすべて、人が遊んで確認します。",
  },
  see: "ゲームを見る",
  join: "無料で参加",
  choose: "ゲームの選び方",
  floorFifty,
  about: {
    title: "Rukenについて - Ruken",
    description: "Rukenは、すぐに遊べる楽しいゲームを見つけて、ブラウザでそのまま遊べる場所です。",
    headline: "Rukenとは？",
    intro: `Rukenは、すぐに遊べる楽しいゲームを見つけて、ブラウザでそのまま遊べる場所です。${plays}`,
    anyone: "ゲーマーでなくても大丈夫。",
    ages,
    short:
      "バスでも、ソファでも、休憩中でも遊べる、短くて良いゲーム。まず数秒見て、気に入ったものを遊びましょう。5分でも1時間でも、いつでもやめられます。",
    picky: "厳選する理由",
    getsIn: "良いゲームだけを公開します。だからこそ、選ばれることに意味があります。",
    who: "ゲームを作る人",
    makers:
      "ゲームを作るのは制作者で、ゲームはずっと制作者のものです。Rukenも自分たちのゲームを8本作っています。公開後はずっと無料で、ログインもいりません。",
    forMakers: "制作者の方へ",
    never: "Rukenが決してしないこと",
    // Help says these four in the same words.
    nevers: [
      "Rukenに広告はありません。",
      "データを売ることはありません。",
      "お金を払ってフィードの上位に出すことは誰にもできません。",
      "プレイ数や「いいね」など、表示する数字はすべて本物の人によるものです。",
    ],
    open: "開発の中身も公開。",
    code: "Rukenのコードのほとんどは、GitHubで誰でも読めます。フィードに出すものを選ぶ部分と、不正を防ぐ部分は非公開です。",
    seeCode: "GitHubでコードを見る",
    github: "https://github.com/RukenApp/Ruken",
    close: "実際に見てみましょう。",
  },
  news: {
    title: "ニュース - Ruken",
    headline: "ニュース",
    intro: "Rukenの新しい情報です。",
    postTitle: (name: string) => `${name} - Ruken`,
    posts: {
      friends: {
        title: "自分のページとフレンド",
        line: "お互いにフォローすると、フレンドになれます。",
        main: "自分のページを作る",
        text: [
          "Rukenの全員がページを持てるようになりました。名前、画像、ひとこと自己紹介を載せられます。自分のページはいつでも非公開にできます。",
          "お互いにフォローすると、フレンドになれます。フレンド同士はゲームを送り合えます。今遊んでいるゲームもフレンドに見えますが、「設定」でオフにできます。",
          "どの相手でも、ミュートやブロックができます。相手に知らせることはありません。",
        ],
      },
      open: {
        title: "Rukenを公開しました",
        line: "ブラウザですぐに遊べる楽しいゲーム。公開前に、すべて人が遊んで確認しています。",
        main: "ゲームを見る",
        more: "ゲームの選び方",
        text: [
          "Rukenをruken.ioで公開しました。すぐに遊べる楽しいゲームを見つけて、スマホ、タブレット、パソコンのブラウザでそのまま遊べる場所です。",
          `${plays}広告はなく、ダウンロードも不要です。`,
          "最初のゲームはFloor Fiftyです。もっと高く跳ねて、みんなで競争しましょう。",
          "正式公開までは無料で参加でき、カードの情報も必要ありません。",
        ],
      },
      studio: {
        title: "スタジオからゲームを送ろう",
        line: "手順に沿ってゲームを追加し、試してから、審査に出せます。",
        main: "ゲームを送る",
        more: "制作者ガイドを読む",
        text: [
          "制作者は、スタジオからゲームを送れるようになりました。ゲームの名前、GitHubにあるファイル、実際に遊んでいるクリップ、含まれる表現を、1つずつ順番に答えていきます。",
          "先にゲームを試してから、「審査に出す」を押してください。人が遊んで確認するまで、何も公開されません。直すところがあれば、メモでお伝えします。",
        ],
      },
    },
  },
  press: {
    title: "プレスキット - Ruken",
    headline: "プレスキット",
    intro: "すぐに使える、Rukenの名前、色、画面です。",
    short: "Rukenの紹介文",
    copy: "コピー",
    paragraph: `Rukenは、すぐに遊べる楽しいゲームのウェブサイトです。見つけたゲームを、スマホ、タブレット、パソコンのブラウザでそのまま遊べます。${plays}${ages}広告はありません。正式公開までは無料です。Rukenも自分たちのゲームを8本作っています。公開後はずっと無料で、ログインもいりません。`,
    know: "基本情報",
    facts: {
      name: { label: "名前", text: "Ruken" },
      where: { label: "場所", text: "ruken.io" },
      since: "公開した日",
      first: { label: "最初のゲーム", text: "Floor Fifty" },
      age: { label: "年齢", text: `${ADULT_AGE}歳以上` },
      getsIn: "公開の基準",
      price: { label: "料金", text: "正式公開までは無料" },
    },
    logo: "ロゴ",
    logos: {
      white: { get: "白のロゴ", alt: "白いRukenのロゴ" },
      green: { get: "緑のロゴ", alt: "緑のRukenのロゴ" },
      icon: { get: "アイコン", alt: "Rukenのアイコン" },
    },
    colours: "色",
    named: {
      felt: "深いスレートグリーン",
      "felt-raised": "くすんだ緑",
      pay: "青",
      "pay-light": "淡いキングスブルー",
      sage: "青みがかった淡い緑",
      chalk: "白",
    },
    screens: "画面",
    taken: (day: string) => `${day}にruken.ioで撮影`,
    shots: {
      "home-computer": {
        line: "パソコンのトップページ",
        alt: "パソコンのトップページに、RukenのおすすめのFloor Fiftyが表示されている",
      },
      "feed-computer": { line: "パソコンのフィード", alt: "パソコンのフィードに、Floor Fiftyが表示されている" },
      "game-computer": { line: "パソコンのゲームページ", alt: "パソコンで見たFloor Fiftyのページ" },
      "maker-computer": { line: "パソコンの制作者ページ", alt: "パソコンで見たFloor Fiftyの制作者のページ" },
      "home-phone": {
        line: "スマホのトップページ",
        alt: "スマホのトップページに、RukenのおすすめのFloor Fiftyが表示されている",
      },
      "feed-phone": { line: "スマホのフィード", alt: "スマホのフィードに、Floor Fiftyが表示されている" },
      "game-phone": { line: "スマホのゲームページ", alt: "スマホで見たFloor Fiftyのページ" },
      "maker-phone": { line: "スマホの制作者ページ", alt: "スマホで見たFloor Fiftyの制作者のページ" },
    },
  },
  licenses: {
    title: "ライセンス - Ruken",
    description: "Rukenに使われている、ほかの人が作ったコード、フォント、アイコンと、そのライセンス。",
    headline: "ほかの人の作品に支えられています",
    intro:
      "Rukenは、ほかの人が公開しているコード、フォント、アイコンを使って作られています。作ってくれたみなさん、ありがとうございます。名前とライセンスをここに載せています。",
    site: {
      title: "ウェブサイト",
      text: "Rukenを開いたときにブラウザがダウンロードするものです。",
      way: "ウェブサイトの一覧を読む",
    },
    computer: {
      title: "パソコン用アプリ",
      text: "Windows、Mac、Linux用のRukenに入っているものです。",
      way: "パソコン用アプリの一覧を読む",
    },
    phone: {
      title: "Androidアプリ",
      text: "Androidスマホ用のRukenに入っているものです。",
      way: "Androidアプリの一覧を読む",
    },
    code: {
      title: "Rukenのコード",
      text: "ほとんどはGitHubにあり、だれでも読めます。何をしてよいかは、そこにあるライセンスに書いてあります。",
      way: "GitHubでコードを見る",
    },
    names: {
      title: "名前とロゴ",
      text: "Rukenに出てくるほかの会社の名前とロゴは、その会社のものです。ここにあっても、Rukenと提携しているという意味ではありません。",
    },
  },
} satisfies CompanyWordsShape;
