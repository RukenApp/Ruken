import { ADULT_AGE, MIN_AGE, MIN_AGE_QUEBEC } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "すべてのゲームを、公開前に人が遊んで確認します。";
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
    // Where younger people may join is YOUNGER_PLACES in account-rules.ts, which is in English.
    ages: `Rukenは${MIN_AGE}歳以上（ケベック州では${MIN_AGE_QUEBEC}歳以上）の方が対象です。アメリカとカナダ以外では、${ADULT_AGE}歳以上の方が対象です。`,
    short:
      "バスでも、ソファでも、休憩中でも遊べる、短くて良いゲーム。まず数秒見て、気に入ったものを遊びましょう。5分でも1時間でも、いつでもやめられます。",
    picky: "厳選する理由",
    getsIn: "良いゲームだけを公開します。だからこそ、選ばれることに意味があります。",
    who: "ゲームを作る人",
    makers:
      "ゲームを作るのは制作者で、ゲームはずっと制作者のものです。正式公開後は、ゲームが遊ばれると収入になります。Rukenも自分たちのゲームを8本作っています。公開後はずっと無料で、ログインもいりません。制作者の分配プールからは何も受け取りません。",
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
          "18歳未満の方のページは、フレンド限定です。ほかの人に見えるのは、名前、アドレス、数、「フォロー」だけです。画像は、フレンドを含め、ほかの誰にも見えません。",
          "お互いにフォローすると、フレンドになれます。フレンド同士はゲームを送り合えます。今遊んでいるゲームもフレンドに見えますが、「設定」でオフにできます。",
          "どの相手でも、ミュート、制限、ブロックできます。相手に知らせることはありません。",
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
          "正式公開までは無料で参加でき、カードの情報も必要ありません。正式公開後は月額$9.99です。お支払い方法を追加しない限り、請求されません。",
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
    paragraph: `Rukenは、すぐに遊べる楽しいゲームのウェブサイトです。見つけたゲームを、スマホ、タブレット、パソコンのブラウザでそのまま遊べます。${plays}広告はありません。正式公開までは無料で、その後は月額$9.99です。正式公開後は、税金と決済手数料を引いたすべてのメンバーシップ料金の半分が、ゲームを作る人たちに渡ります。Rukenも自分たちのゲームを8本作っています。公開後はずっと無料で、ログインもいりません。`,
    know: "基本情報",
    facts: {
      name: { label: "名前", text: "Ruken" },
      where: { label: "場所", text: "ruken.io" },
      since: "公開した日",
      first: { label: "最初のゲーム", text: "Floor Fifty" },
      getsIn: "公開の基準",
      price: { label: "料金", text: "正式公開までは無料、その後は月額$9.99" },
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
    taken: "2026年12月22日にruken.ioで撮影",
    computer: { line: "パソコンのフィード", alt: "パソコンのフィードに、Floor Fiftyが表示されている" },
    phone: { line: "スマホのフィード", alt: "スマホのフィードに、Floor Fiftyが表示されている" },
  },
} satisfies CompanyWordsShape;
