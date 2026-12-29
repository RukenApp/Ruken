import type { PublicWordsShape } from "./shape.ts";

export const words = {
  skip: "本文へ移動",
  menu: {
    name: "メイン", open: "メニュー", close: "メニューを閉じる",
    explore: "見てまわる", home: "ホーム", choose: "ゲームの選び方", makers: "制作者の方へ", more: "その他",
    help: "ヘルプ", makerHelp: "制作者向けヘルプ",
    ruken: "Ruken", about: "Rukenについて", news: "ニュース", press: "プレスキット", apps: "アプリを入手",
    smallPrint: "規約など", terms: "利用規約", privacy: "プライバシー", cookies: "クッキー", agreement: "制作者規約",
  },
  join: {
    title: "無料でアカウントを作る", line: "ゲームをあとで遊ぶために保存したり、好きな制作者をフォローしたりできます。", button: "無料で参加", signIn: "ログイン",
  },
  back: "フィードに戻る",
  closing: "Ruken, 2026. SMSの送信元はRukenだけです。コードをお聞きすることは決してありません。",

  home: {
    title: "Ruken - 毎日遊べるゲーム機",
    description: "ブラウザですぐに遊べる楽しいゲーム。公開前に、すべて人が遊んで確認しています。",
    headline: "すぐに遊べる、楽しいゲーム。", anywhere: "どこでも。",
    played: "すべてのゲームを、公開前に人が遊んで確認しています。", none: "手抜きゲームなし。広告なし。ダウンロード不要。",
    choose: "ゲームの選び方", watch: "フィードを見る",
    today: "今日のおすすめ", pick: "Rukenのおすすめ", by: (maker: string) => `制作：${maker}`, play: "プレイ",
    terms: "遊ぶにはログインが必要です。公開ベータ版の間は無料、正式公開後は月額$9.99です。",
    clip: (game: string) => `「${game}」を遊んでいるクリップ`, playClip: "クリップを再生",
    whyTitle: "おすすめの理由", whyBy: "Rukenの担当者",
    why: {} as Readonly<Record<string, string>>,
    good: "つまらないゲームをたくさん並べるより、良いゲームを1本お見せしたいと思っています。",
    check: {
      person: "公開するゲームは、すべて人が遊んで確認します。確認なしに公開されるゲームはありません。",
      ai: "最初にRukenのAIが確認し、起動しないゲームや広告の入ったゲームなど、明らかに問題があるものだけを断ります。それ以外はすべて、人が遊んで確認します。",
    },
    send: "ゲームを送る",
    soon: {
      title: "Rukenの近日公開ゲーム", mark: "近日公開",
      line: "Ruken自身のゲームを8本作っています。公開後はずっと無料で、ログインもいりません。",
    },
    own: {
      "dust-bunny": "小さな掃除機、30秒、ほこりだらけの家。",
      "night-market": "おやつを組み合わせて、並んだお客さんが帰る前に出そう。",
      "who-lives-where": "ヒントを読んで、全員を正しい家へ。1日1問。",
      "rooftop-golf": "街の屋上でパット。毎日新しいホール。",
      "one-more-lap": "押してドリフト、離してまっすぐ。自己ベストを更新しよう。",
      "still-water": "糸を垂らして、アタリを待って、変わった魚の図鑑を埋めよう。",
      lamplighter: "とにかく動き続けよう。ランタンが闇と戦う。",
      "soup-of-the-day": "鍋にカードを入れて、好みのうるさいお客を満足させよう。",
    },
    cost: {
      title: "料金",
      parts: [
        { when: "今（公開ベータ版）", price: "無料", line: "無料のアカウントで、すべてのゲームを遊べます。" },
        { when: "正式公開後", price: "月額$9.99", line: "ほかの制作者のゲームをすべて遊べます。お支払い方法を追加しない限り、請求されません。" },
        { when: "ずっと", price: "無料、ログイン不要", line: "Rukenが作るゲームです（公開後）。アカウントもメンバーシップも、ずっと必要ありません。" },
      ],
    },
    apps: { title: "アプリを入手", line: "Rukenはブラウザで使えます。お好みでアプリもどうぞ。" },
    promises: {
      label: "Rukenの約束",
      list: [
        { title: "手抜きゲームなし", line: "すべてのゲームを、公開前に人が遊んで確認します。" },
        { title: "広告なし", line: "ゲームの前にも、途中にもありません。" },
        { title: "ダウンロード不要", line: "スマホ、タブレット、パソコンで遊べます。" },
        { title: "コントローラーも使えます", line: "すべてのゲームが対応しています。" },
      ],
    },
  },
} satisfies PublicWordsShape;
