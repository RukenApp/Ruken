import type { SentBackWords } from "./shape.ts";

export const words = {
  game: {
    name: {
      rude: "この名前は失礼な表現を含むため、Rukenでは表示できません。別の名前にしてください。",
      not_this_game: "この名前は別のゲームのものです。独自の名前を付けてください。",
    },
    one_line: {
      rude: "このひとこと紹介は失礼な表現を含むため、Rukenでは表示できません。別のものを書いてください。",
      not_this_game: (name: string) =>
        `このひとこと紹介は、ゲームの内容と違います。「${name}」がどんなゲームかを書いてください。`,
    },
    files: {
      wont_start: "ゲームが起動しませんでした。GitHubで直して、もう一度送ってください。",
      breaks: "遊んでいる途中でゲームが動かなくなりました。GitHubで直して、もう一度送ってください。",
      past_limit: "ゲームの容量がRukenの上限を超えています。GitHubでファイルを減らして、もう一度送ってください。",
      pornography: "Rukenではポルノを受け付けていません。",
      gambling: "Rukenではギャンブルは認められていません。",
      ads: "Rukenのゲームには広告を入れられません。GitHubで広告を取り除いて、もう一度送ってください。",
      // Staff's own words follow.
      not_good_enough: (name: string) =>
        `「${name}」は動きますが、Rukenで公開するにはまだ十分な出来ではありません。まずここを変えてください：`,
      someone_elses: (name: string) =>
        `「${name}」に、ほかの人の作品が使われています。取り除くか、許可を得てから、もう一度送ってください。見つかったもの：`,
    },
    plays_on: {
      needs_keyboard: (name: string) =>
        `「${name}」にはキーボードが必要です。タッチ操作を追加するか、操作方法からタッチを外してください。`,
    },
    upright_video: {
      sideways: "動画が横向きになっています。正しい向きに直してください。",
      not_this_game: (name: string) => `別のゲームが映っています。「${name}」の動画を追加してください。`,
      too_dark: "暗すぎてよく見えません。もっと明るく撮り直してください。",
    },
    age_rating: {
      wrong_age: (name: string) => `「${name}」は、もっと年齢が上のプレイヤー向けだと思います。選び直してください。`,
    },
    other_websites: {
      not_listed: "リストにないウェブサイトをゲームが使っています。リストに追加してください。",
    },
    about: {
      rude: "失礼な表現を含むため、Rukenでは表示できません。書き直してください。",
      not_this_game: (name: string) =>
        `書かれている内容がゲームと違います。「${name}」がどんなゲームかを書いてください。`,
      ads: (name: string) => `「${name}」の紹介文から、リンクと広告を取り除いてください。`,
    },
    kind: {
      wrong_kind: (name: string) =>
        `「${name}」は、選ばれたジャンルのゲームには見えません。いちばん合うものを選んでください。`,
      wrong_tags: (name: string) => `選ばれたものの一部が「${name}」に合っていません。合うものだけを選んでください。`,
    },
    facts: {
      languages: (name: string) =>
        `選ばれた言語の一部が「${name}」に見つかりませんでした。対応している言語だけを選んでください。`,
      players: (name: string) => `「${name}」の遊べる人数や遊び方が、回答と違います。実際の遊び方を選んでください。`,
      flashing_lights: (name: string) =>
        `「${name}」には光の点滅があります。プレイヤーにわかるように、そう回答してください。`,
      wrong_facts: (name: string) =>
        `選ばれたものの一部が「${name}」に当てはまりません。当てはまるものだけを選んでください。`,
    },
    pictures: {
      not_this_game: (name: string) =>
        `画像には、「${name}」を遊んでいる様子が必要です。ゲームそのものの画像を追加してください。`,
      not_allowed: "Rukenで認められていないものが画像に写っています。取り除いて、別の画像を追加してください。",
    },
    release: {
      wrong_day: (name: string) => `「${name}」を公開する日を選んでください。`,
    },
    updates: {
      not_this_game: (name: string) => `「${name}」の新しい内容について書いてください。`,
    },
    page_look: {
      not_allowed: "このバナーはRukenでは表示できません。別のものを選んでください。",
    },
  },
  listing: {
    extra: {
      rude: "失礼な表現を含むため、Rukenでは表示できません。変更してください。",
      not_this_game: (name: string) =>
        `「${name}」についての内容ではありません。ゲームの中でどんなものかを書いてください。`,
      stays_locked: "試しましたが、ロックされたままでした。ゲームを直して、もう一度送ってください。",
      never_locked: "プレイヤーが購入しなくても使えてしまいます。ゲームの中でロックして、もう一度送ってください。",
      not_as_said: "プレイヤーが実際に受け取るものが、説明と違います。説明かゲームを変更してください。",
      wrong_picture: "プレイヤーが受け取るものが画像に写っていません。別の画像を選んでください。",
    },
    achievement: {
      never_comes:
        "条件を満たしましたが、ゲームから通知がありませんでした。ゲームのコードを確認して、もう一度送ってください。",
      cant_be_earned: "この実績は獲得できませんでした。プレイヤーが獲得できるようにして、もう一度送ってください。",
      not_how: "獲得方法が書かれていません。プレイヤーが何をすればよいかを書いてください。",
    },
    language: {
      says_other: "英語と意味が違うところがあります。行ごとに読み直して、直してください。",
      hard_to_read: "読みにくいところがあります。その言語を話す人と一緒に読んでから、もう一度送ってください。",
      other_language: "別の言語になっているところがあります。すべての行を、追加した言語で書いてください。",
    },
    edition: {
      wont_play: "このバージョンを遊べませんでした。ファイルを直して、もう一度送ってください。",
      other_game: (name: string) =>
        `これは「${name}」ではありません。バージョンとは、同じゲームを別の形にしたものです。別のゲームは、新しいゲームとして追加してください。`,
      wrong_age:
        "このバージョンには、回答になかった表現が含まれています。含まれる表現について、もう一度答えてください。",
    },
  },
} satisfies SentBackWords;
