import type { AppsWordsShape } from "./shape.ts";

// Get the apps, while the apps come from Ruken alone and no store. The names of buttons are the device's own, in its own language.
export const words = {
  title: "アプリを入手 - Ruken",
  description: "Rukenをパソコンや Android のスマホに入れたり、iPhone のホーム画面に置いたりできます。",
  headline: "アプリを入手",
  intro: "ブラウザの枠がない、Rukenだけのウィンドウです。ゲームもアカウントも同じです。",
  download: "ダウンロード",
  size: (megabytes: number, version: string) => `バージョン${version}、${megabytes} MB`,
  after: "次にすること",
  other: "ほかの端末用",
  inApp: { title: "もうアプリの中です。", line: "ほかの端末に入れるには、ブラウザで ruken.io を開いてください。" },
  notYet: "こちらはまだ準備中です。Rukenはブラウザで使えて、できることも同じです。",
  play: "フィードを見る",
  why: "どうして警告が出るの？",
  whyLine:
    "MacとWindowsは、有料の証明書があるかを確認します。Rukenはまだ購入していません。Androidは、ストア以外のアプリすべてに警告を出します。Rukenのアプリは、必ずここ ruken.io から入手してください。",
  update: "新しいバージョンにするには？",
  updateLine:
    "アプリには ruken.io の内容が表示されるので、ほとんどの変更は自動で届きます。アプリ自体が変わったときは、ここからもう一度ダウンロードしてください。",
  systems: {
    mac: {
      name: "Mac",
      own: "このMac用のRuken",
      about: "どのMacでも使えます",
      steps: [
        { title: "ファイルを開く", detail: "Rukenを「アプリケーション」にドラッグして、そこから開きます。" },
        { title: "MacがRukenを確認できないと表示します", detail: "「完了」を押します。ゴミ箱には入れないでください。" },
        {
          title: "「システム設定」の「プライバシーとセキュリティ」を開く",
          detail:
            "「セキュリティ」まで下がって「このまま開く」を押します。ボタンが出るのは、開こうとしてから約1時間です。",
        },
        {
          title: "Macがもう一度確認します",
          detail:
            "開くことを選び、求められたらMacのパスワードを入力します。そのあとは、Rukenもほかのアプリと同じように開きます。",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "このPC用のRuken",
      about: "Windows 10と11用",
      steps: [
        {
          title: "ファイルを開く",
          detail: "「WindowsによってPCが保護されました」と出ることがあります。「詳細情報」、「実行」の順に押します。",
        },
        { title: "手順どおりに進める", detail: "終わると、Rukenがスタートメニューに入ります。" },
        {
          title: "「実行」が出ないときは",
          detail:
            "スマート アプリ コントロールがオンで、Rukenのような新しいアプリを止めています。オンのままにして、ブラウザでRukenを使ってください。",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "Linux用のRuken",
      about: "Ubuntu 24.04、Debian 13以降用。IntelかAMDのパソコンで動きます",
      steps: [
        { title: "ファイルを開く", detail: "パソコンのアプリストアで開きます。「インストール」を押します。" },
        { title: "Rukenを開く", detail: "ほかのアプリと同じ場所にあります。" },
      ],
    },
    android: {
      name: "Android",
      own: "このスマホ用のRuken",
      about: "Android 8以降用",
      steps: [
        { title: "ファイルを開く", detail: "保存してよいか聞かれることがあります。「はい」を選びます。" },
        {
          title: "ブラウザにアプリのインストールを許可するか聞かれます",
          detail: "許可をオンにして、前の画面に戻ります。",
        },
        { title: "「インストール」を押す", detail: "Rukenは、ほかのアプリと同じ場所にあります。" },
        {
          title: "スマホにブロックされましたか？",
          detail:
            "一部のGalaxyのスマホではブロックされます。その保護はオンのままにして、Rukenをブラウザで使ってください。",
        },
      ],
    },
    iphone: {
      name: "iPhoneとiPad",
      own: "iPhoneとiPad用のRuken",
      about: "ダウンロードできるアプリはまだありませんが、Rukenをアプリのようにホーム画面に置けます。",
      steps: [
        {
          title: "Safariで ruken.io を開く",
          detail: "共有ボタンを押します。見えないときは、先に … ボタンを押します。",
        },
        { title: "「ホーム画面に追加」を押す", detail: "リストの下のほうにあります。そのあと「追加」を押します。" },
        { title: "ホーム画面からRukenを開く", detail: "もう一度サインインが必要なことがあります。" },
      ],
    },
  },
} satisfies AppsWordsShape;
