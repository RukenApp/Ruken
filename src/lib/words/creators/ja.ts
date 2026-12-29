import { agoIn } from "../relative-time.ts";
import type { CreatorsWords } from "./shape.ts";

// Three rules hold for every line here, as in en.ts: nothing says when something will happen (but for how long we keep an
// unlinked channel), nothing says or hints why a post is being checked, and nothing says that a person looks at every clip.
const connection = "Wi-Fiやモバイル通信を確認して、もう一度お試しください。";
const didntSend = "送信できませんでした。" + connection;
const retry = "もう一度試す";
const tell = "受信箱でお知らせします。";
const looks = "ファンクリップは、ほかの人に表示される前に、すべてRukenのAIが確認します。";
const length = "ファンクリップは15～60秒です。";
const nobodyElse = "今、ほかの人には表示されていません。";

export const words = {
  locale: "ja",
  connection, retry, loading: "読み込んでいます", failed: "読み込めませんでした", missing: "見つかりませんでした。",
  limited: "回数が多すぎます。少し待ってから、もう一度お試しください。", changed: "開いたあとに変更されました。もう一度確認してください。",
  places: { twitch: "Twitch", kick: "Kick" },

  tile: {
    title: "クリエイター\u200bスタジオ", count: (n: number) => `ファンクリップ${n}本`, linked: (places: string) => `${places}と連携中`,
    both: "TwitchとKick", /** After how many there are: "3件が審査待ちです". */ waiting: "件が審査待ちです",
    empty: {
      both: "好きなゲームのクリップを投稿したり、TwitchやKickの配信を紹介したりできます。", clips: "好きなゲームのクリップを投稿できます。",
      streams: "TwitchやKickの配信を紹介できます。",
    },
    post: "ファンクリップを投稿", link: "配信を連携",
  },

  home: {
    title: "クリエイター\u200bスタジオ", studio: "スタジオに戻る", studioName: "スタジオ", back: "クリエイタースタジオに戻る", post: "ファンクリップを投稿", clips: "自分のファンクリップ", streams: "自分の配信", /** Links one. */ link: "連携",
    none: "ファンクリップはまだありません", noneLine: "好きなゲームのクリップを投稿しましょう。自分の名前付きでフィードに表示されます。",
    streamsLine: "Rukenのゲームを遊びながらTwitchやKickで配信すると、フィードに配信が表示されます。",
    live: (place: string) => `${place}で配信中です`, liveLine: (game: string) => `「${game}」をプレイ中。配信がフィードとゲームのページに表示されています。`, see: "見る",
    notHere: (place: string) => `${place}で配信中ですが、Rukenには表示されていません`,
    notHereWhy: {
      game: "配信を認めているRukenのゲームを遊んでいないため、Rukenには表示されません。",
      grown_ups: "配信が全年齢向けではない設定になっているため、Rukenには表示されません。",
      unsure: "全年齢向けの配信かどうか判断できないため、Rukenには表示されません。",
    },
    how: "Rukenでゲームを遊びながら配信すると、ここに表示されます。",
  },

  state: {
    draft: "作成中", making: "準備中", failed: "失敗しました", waiting: "審査待ち", shown: "フィードに表示中", "sent-back": "差し戻し",
    "asked-again": "再確認を依頼中", "taken-down": "違反で非表示", hidden: "非表示", checking: "このクリップを確認しています",
  },
  why: {
    sexual: { what: "性的な映像や発言が含まれています。", fix: "その部分を取り除いて、もう一度送ってください。" },
    violence: { what: "流血や残酷な表現が強すぎます。", fix: "その部分を取り除いて、もう一度送ってください。" },
    hateful: { what: "悪口や差別的な内容です。", fix: "ファンクリップはみんなが見るものです。その部分を取り除いて、もう一度送ってください。" },
    scam: { what: "詐欺のように見えるか、パスワードを聞いています。", fix: "その部分を取り除いて、もう一度送ってください。" },
    private_info: { what: "誰かの個人情報が含まれています。", fix: "名前、電話番号、住所などを取り除いて、もう一度送ってください。" },
    not_for_kids: { what: "子どもに見せられない内容です。", fix: "ファンクリップはみんなが見るものです。その部分を取り除いて、もう一度送ってください。" },
    other_game: { what: "選んだゲームの映像ではありません。", fix: "このゲームのクリップを選ぶか、正しいゲームを選んで投稿してください。" },
    unsure: { what: "問題がないか、はっきり判断できませんでした。", fix: "動画の別の部分で試してください。" },
    music: { what: "使えない音楽が入っています。", fix: "曲を取り除くか、自分で作った音楽を使って、もう一度送ってください。" },
    copied: { what: "ほかの人の動画です。", fix: "自分で作った動画だけを投稿してください。" },
    blurry: { what: "ぼやけていてよく見えません。", fix: "もっと鮮明なものを送ってください。" },
    shows_you: { what: "本人が特定できる内容が含まれています。", fix: "顔、フルネーム、学校がわからないようにして、もう一度送ってください。" },
    other: { what: "ルールに違反しています。", fix: "別のクリップで試してください。" },
  },
  broke: {
    too_short: `短すぎます。${length}`, too_long: `長すぎます。${length}`, too_slow: "このクリップの準備に時間がかかりすぎました。別のもので試してください。",
    unreadable: "この動画は開けません。動画として保存し直してから、選んでください。", ours: "Ruken側の問題で、クリップを準備できませんでした。もう一度お試しください。",
  },

  clip: {
    back: "自分のファンクリップ", of: (game: string) => `「${game}」のファンクリップ`, by: (maker: string) => `制作：${maker}`, play: "クリップを再生", noSound: "このクリップには音がありません。",
    sent: (ago: string) => `送信：${ago}`, tell, looks,
    draft: "途中から続けられます。", goOn: "続ける",
    sentBack: "差し戻した理由", takenDown: "非表示にした理由", pickAnother: "別の動画を選ぶ",
    // `game` is one line for several reasons, a block among them, so that nobody can tell from it that they were blocked.
    hidden: {
      game: (game: string) => `今、「${game}」ではこのクリップが表示されないため、ほかの人には見えません。状況が変われば、自動的にまた表示されます。`,
      ready: "クリップをもう一度準備しています。" + nobodyElse, else: nobodyElse,
    },
    watched: (shown: string) => `${shown}回視聴`, tapped: (shown: string) => `「プレイ」のタップ${shown}回`, likes: (shown: string) => `いいね${shown}件`,
    see: "フィードで見る", share: "共有", remove: "クリップを削除", removed: "クリップを削除しました", notRemoved: "削除できませんでした。" + connection,
    askAgain: "再確認をお願いする",
    dontAgree: "納得できませんか？",
  },

  post: {
    title: "ファンクリップを投稿", at: (n: number, of: number) => `${n}/${of}ページ`, back: "戻る", next: "次へ", toGame: "選んだゲームに戻る", toClip: "クリップに戻る",
    signIn: "ログインしてファンクリップを投稿", age: "先に誕生日を教えてください", young: "ファンクリップを投稿できるのは18歳からです。",
    closed: "現在、ファンクリップの投稿を一時停止しています。", rest: "ファンクリップはお休み中です。明日、もう一度お試しください。",
    limit: {
      going: (n: number) => n === 1 ? "処理中のクリップが1本あります。終わってから、次を投稿してください。" : `処理中のクリップが${n}本あります。どれかが終わってから、次を投稿してください。`,
      hour: (n: number) => `この1時間でクリップを${n}本投稿しました。少し休んでから、次を投稿してください。`,
      day: (n: number) => `今日はクリップを${n}本投稿しました。明日、もう一度お試しください。`,
      everyone: "今日はたくさんのクリップが届きました。明日、もう一度お試しください。",
      kept: (n: number) => `ファンクリップが${n}本あり、残せる数の上限です。投稿するには1本削除してください。`,
    },
    game: {
      title: "どのゲームですか？", search: "ゲームを検索", hint: "クリップに映っているゲームを検索してください。", none: (typed: string) => `「${typed}」というゲームはありません。入力に間違いがないか確認してください。`,
      failed: "検索できませんでした。" + connection, played: "遊んだゲーム", off: "ファンクリップはオフ",
      isOff: (game: string) => `「${game}」はファンクリップを受け付けていません`, isOffLine: (maker: string) => `${maker}がこのゲームのファンクリップをオフにしています。`,
      no: "このゲームのクリップは投稿できません", another: "別のゲームを選ぶ",
    },
    file: {
      title: (game: string) => `「${game}」のクリップを追加`,
      again: (game: string) => `「${game}」の新しいクリップを選ぶ`, againLine: "書いた文章はそのまま残ります。新しいクリップが前のものと入れ替わります。",
      line: "スマホかパソコンにある編集済みの動画で、15～60秒のもの。縦長でも横長でもかまいません。自分で作っていない曲は使えません。",
      pick: "動画を選ぶ", another: "別の動画を選ぶ", sending: "クリップを送信しています", part: (percent: string) => `${percent}送信済み`, stop: "中止", stopped: "中止したため、何も送信されていません。",
      failed: "送信できませんでした", failedLine: connection, ready: "準備完了", shape: { upright: "縦長", wide: "横長" }, about: (shape: string, time: string) => `${shape} · ${time}`,
      is: (minutes: number, seconds: number) => `長さは${minutes !== 0 ? `${minutes}分` : ""}${minutes === 0 || seconds !== 0 ? `${seconds}秒` : ""}です`,
      tooLong: `${length}短くして、もう一度選んでください。`, tooShort: `${length}もっと長いものを選んでください。`,
      unreadable: "この動画は開けません", unreadableLine: "スマホか編集アプリで動画として保存し直してから、選んでください。",
      tooBig: "この動画は大きすぎます", tooBigLine: (most: string) => `ファンクリップは${most}までです。短くするか小さくして、もう一度お試しください。`,
      sample: "ここで送れるのは、Rukenの見本のクリップだけです。",
      daily: "今日はこのクリップに動画を5本追加しました。明日、もう一度お試しください。",
      total: "このクリップに動画を20本追加しました。削除して、新しく始めてください。",
    },
    say: {
      title: "ひとことどうぞ（任意）", hint: "どんなことをしたか、コツなど", seen: "クリップと一緒に表示されます。",
      left: (n: string, of: string) => `${n}/${of}文字`, most: (of: string) => `${of}文字まで。`,
      preview: "フィードでの見え方", yours: "自分で作ったもので、共有してよいものだけを投稿してください。",
      young: "ほかの人にはニックネームが表示され、自分の画像は表示されません。", money: "このクリップで収入が発生しても、18歳になるまではお支払いできません。",
      wait: "クリップをまだ送信しています。このページを開いたままにしてください。", send: "審査に出す", sending: "送信しています…", failed: didntSend,
    },
    sent: { title: "審査に出しました", line: `${looks}${tell}`, another: "別のクリップを投稿する" },
  },

  channel: {
    preview: { title: (place: string) => `${place}との連携を試す`, line: "練習用のチャンネルを選んでください。Rukenの外には送られません。", no: "許可しない", down: "障害を試す" },
    title: "配信先を連携", line: "遊んでいるゲームの横に、ライブ配信を名前と視聴者数と一緒にRukenで表示します。",
    sees: "Rukenに見えるのは、そこでの名前、配信中かどうか、配信のタイトル、視聴者数だけです。投稿や変更はできません。",
    link: (place: string) => `${place}と連携`, opens: (place: string) => `${place}が開くので、そこで許可してください`, young: "配信を連携できるのは18歳からです。",
    asking: (place: string) => `${place}で許可してください。ここで待っています。`, cancel: "キャンセル",
    linked: (place: string) => `${place}と連携しました`, unlinked: (place: string) => `${place}との連携を解除しました`,
    is: { none: "未連携", linked: "連携済み", "on-air": "配信中", "not-here": "配信中（Rukenでは非表示）", stopped: "非表示" },
    wrong: {
      failed: (place: string) => `${place}と連携できませんでした。Wi-Fiやモバイル通信を確認し、もう一度試して、${place}で許可してください。`,
      said_no: (place: string) => `${place}で許可しなかったため、何も連携されていません。`, stale: (place: string) => `時間がかかりすぎました。もう一度「${place}と連携」を押してください。`,
      taken: (place: string) => `その${place}は、別のメンバーと連携されています。自分のアカウントで${place}にログインして、もう一度お試しください。`,
      down: (place: string) => `${place}から応答がありません。あとでもう一度お試しください。`, kept: (place: string) => `今はその${place}を連携できません。`,
    },
    gone: (place: string) => `${place}が見つからなくなりました。もう一度連携してください。`,
    reported: "配信が通報されたため、先に担当者が確認します。", off: "今、配信はRukenに表示されていません。", offLine: tell,
    unlink: {
      go: "連携を解除", ask: (place: string) => `${place}との連携を解除しますか？`, line: "配信がRukenに表示されなくなります。いつでもまた連携できます。",
      keeps: "すぐに非表示にし、7日後に削除します。担当者の確認が必要な配信がある場合は、確認が終わるまで残します。", stay: "連携を続ける", failed: (place: string) => `${place}との連携を解除できませんでした。${connection}`,
    },
  },

  feed: {
    fanClip: "ファンクリップ", live: "ライブ", liveNow: "配信中", more: "続きを読む", less: "閉じる",
    who: (name: string) => `${name}のページ。これは${name}が作ったもので、ゲームの制作者によるものではありません。`,
    watching: (shown: string) => `${shown}人が視聴中`, watchingSaid: (shown: string) => `配信中、${shown}人が視聴中`,
    ago: agoIn("ja", "たった今"), was: (name: string, place: string) => `${name}が${place}で配信していました`, ended: (ago: string) => `終了：${ago}`,
    watch: "ここで見る", watchOn: (place: string) => `${place}で見る`, openOn: (place: string) => `${place}で開く`,
    preview: { clip: "Rukenのファンクリップ", stream: "Rukenのライブ配信" },
    report: { clip: "このクリップを通報", stream: "この配信を通報" }, notForMe: "興味がない",
    stop: { clip: (name: string) => `${name}のクリップを表示しない`, stream: (name: string) => `${name}の配信を表示しない` },
    stopLine: "この人のクリップと配信がフィードに表示されなくなります。", stopped: (name: string) => `${name}のクリップと配信は、フィードに表示されなくなりました。`,
    gone: "これはもう公開されていません。",
  },

  viewer: {
    title: (name: string) => `${name}のライブ配信`, on: (place: string) => `${place}で配信中`, wasOn: (place: string) => `${place}で配信していました`, back: "フィードに戻る",
    first: (place: string) => `この配信は${place}が再生し、端末にクッキーを保存することがあります。`, loading: "配信を読み込んでいます",
    narrow: "ここで見るには、スマホを横向きにしてください。", wont: "この配信を再生できません", wontLine: connection,
    over: (name: string) => `${name}の配信は終了しました`, overLine: (game: string) => `ご視聴ありがとうございました。ワンタップで「${game}」を遊べます。`, play: (game: string) => `「${game}」を遊ぶ`,
  },

  report: {
    clip: "このファンクリップを通報", stream: "この配信を通報", aboutClip: (name: string, game: string) => `${name}のファンクリップ · 「${game}」`,
    aboutStream: (name: string, place: string, game: string) => `${name}、${place}で配信中 · 「${game}」をプレイ中`,
    reasons: {
      clip: {
        other_game: "このゲームではない", child: "子どもに危害が及ぶおそれがある", not_for_kids: "子どもに見せられない内容", hateful: "悪口や差別的な内容", scam: "詐欺、またはパスワードを聞いてくる",
        copied: "ほかの人のクリップを使っている", other: "その他",
      },
      stream: {
        other_game: "このゲームではない", child: "子どもに危害が及ぶおそれがある", not_for_kids: "子どもに見せられない内容", hateful: "悪口や差別的な内容", scam: "詐欺、またはパスワードを聞いてくる",
        copied: "ほかの人の配信を使っている", other: "その他",
      },
    },
    told: "子どもに危害が及ぶおそれがあると、すでにお知らせいただいています。現在、確認しています。",
    secret: "通報した人が誰かを、相手に知らせることは決してありません。", there: (place: string) => `${place}にも通報する`, thereLine: (place: string) => `配信を止められるのは${place}だけです。`,
  },

  game: {
    title: { both: "ファンクリップと配信", clips: "ファンクリップ", streams: "ライブ配信" },
    none: "ファンクリップはまだありません", first: "最初の1本を投稿しましょう。", noStreams: "今、配信している人はいません。", post: "ファンクリップを投稿",
    mine: { both: "自分のゲームのファンクリップと配信はオンです。", clips: "自分のゲームのファンクリップはオンです。", streams: "自分のゲームのライブ配信はオンです。" },
    mineOff: { both: "自分のゲームのファンクリップと配信はオフです。", clips: "自分のゲームのファンクリップはオフです。", streams: "自分のゲームのライブ配信はオフです。" }, change: "変更",
  },

  profile: {
    clips: "ファンクリップ", streams: "配信", noClips: "ファンクリップはまだありません", noClipsLine: "ファンクリップがここに表示されます。",
    live: (place: string) => `${place}で配信中`, playing: (game: string) => `「${game}」をプレイ中`, notLive: "今は配信していません",
    opens: (place: string) => `${place}が開きます`,
    own: {
      row: "クリエイタースタジオ", rowLine: "自分のファンクリップ", none: "連携した配信はまだありません", noneLine: "TwitchかKickと連携すると、ここに表示されます。", link: "TwitchかKickと連携",
      change: "連携または解除", line: "Rukenのゲームの配信は、配信中にフィードに表示されます。",
    },
    mute: "この人のファンクリップと配信をフィードに表示しません。", muted: "この人のファンクリップと配信は、フィードに表示されません。",
  },

  maker: {
    title: "フィードでの表示", music: "ゲームの音楽を共有できない場合は、オフにしてください。", up: (n: number) => n === 0 ? "まだありません。" : `${n}本のクリップを公開中です。`,
    away: (game: string) => `「${game}」がRukenから外れている間は非表示です。`, off: "オフにする", stay: "オンのままにする", failed: "保存できませんでした。" + connection,
    both: {
      title: "ファンクリップと配信", on: (game: string) => `メンバーは「${game}」のクリップを投稿したり、配信したりできます。クリップは、先にRukenのAIがすべて確認します。`,
      isOff: "オフ。ファンクリップは非表示で、配信も表示されません。オンにすると、また表示されます。", ask: "ファンクリップと配信をオフにしますか？",
      hidden: (n: number) => `オフ。${n}本のクリップは非表示で、配信も表示されません。オンにすると、また表示されます。`,
      line: (game: string) => `「${game}」の新しいクリップは誰も投稿できなくなり、公開中のものは非表示になり、配信も表示されなくなります。いつでもオンに戻せて、また表示されます。`,
    },
    clips: {
      title: "ファンクリップ", on: (game: string) => `メンバーは「${game}」のクリップを投稿できます。先にRukenのAIがすべて確認します。`,
      isOff: "オフ。ファンクリップは非表示です。オンにすると、また表示されます。", ask: "ファンクリップをオフにしますか？",
      line: (game: string) => `「${game}」の新しいクリップは誰も投稿できなくなり、公開中のものは非表示になります。いつでもオンに戻せて、また表示されます。`,
    },
    streams: {
      title: "ライブ配信", on: (game: string) => `メンバーがTwitchやKickで「${game}」を配信すると、Rukenに表示されます。`,
      isOff: "オフ。配信は表示されません。オンにすると、また表示されます。", ask: "ライブ配信をオフにしますか？",
      line: (game: string) => `「${game}」の配信がRukenに表示されなくなります。いつでもオンに戻せて、また表示されます。`,
    },
    told: { title: "自分のゲームにファンクリップが登場します", line: "メンバーがゲームの短いクリップを投稿できるようになります。すべてのゲームでオンになっていて、スタジオのゲームのページでオフにできます。" },
  },

  notice: {
    shown: "ファンクリップがフィードに表示されています。", sent_back: "ファンクリップをフィードに表示できませんでした。", failed: "ファンクリップを使えませんでした。", taken_down: "ファンクリップが非表示になりました。",
    streams_stopped: "今、配信はRukenに表示されていません。", streams_on: "配信がまたRukenに表示されています。",
    of: (game: string) => `「${game}」のクリップ`,
  },
} satisfies CreatorsWords;
