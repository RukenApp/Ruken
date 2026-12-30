import { agoIn } from "../relative-time.ts";
import type { Counted } from "../counts.ts";
import type { CreatorsWords } from "./shape.ts";

// Every word people read about fan clips and live streams. Three rules: nothing says when something will happen, but for how long
// we keep an unlinked channel, nothing says or hints why a post is being checked, and nothing says that a person looks at every clip, because our AI does.
// Names, days, counts and `ago` come in already written for the person's language. `place` is one of `places`.
const connection = "请检查Wi-Fi或移动数据，然后重试。";
const didntSend = `没有提交成功。${connection}`;
const retry = "重试";
const tell = "我们会在你的收件箱里通知你。";
const looks = "每个粉丝片段在其他人看到之前，我们的AI都会检查。";
const length = "粉丝片段要在15到60秒之间。";
const nobodyElse = "目前其他人都看不到它。";

export const words = {
  locale: "zh-Hans",
  connection,
  retry,
  loading: "正在加载",
  failed: "没有加载出来",
  missing: "找不到这项内容。",
  limited: "操作太频繁了。请稍等一会儿再试。",
  changed: "你打开后，它有了变化。请重新查看。",
  places: { twitch: "Twitch", kick: "Kick" },

  // The tile on the Studio's home. `clips` and `streams` are for while only one of the two is open.
  tile: {
    title: "创作者工作室",
    count: (n: number) => `${n}个粉丝片段`,
    linked: (places: string) => `已关联${places}`,
    both: "Twitch和Kick",
    /** After how many there are. */ waiting: "个等待审核",
    empty: {
      both: "发布你喜欢的游戏的片段，并展示你在Twitch或Kick上的直播。",
      clips: "发布你喜欢的游戏的片段。",
      streams: "展示你在Twitch或Kick上的直播。",
    },
    post: "发布粉丝片段",
    link: "关联你的直播",
  },

  home: {
    title: "创作者工作室",
    studio: "返回工作室",
    studioName: "工作室",
    back: "返回创作者工作室",
    post: "发布粉丝片段",
    clips: "你的粉丝片段",
    streams: "你的直播",
    /** Links one. */ link: "关联",
    none: "还没有粉丝片段",
    noneLine: "发布一个你喜欢的游戏的片段。它会带着你的名字显示在推荐里。",
    streamsLine: "玩Ruken游戏时在Twitch或Kick上开播，大家就会在推荐里看到你的直播。",
    live: (place: string) => `你正在${place}上直播`,
    liveLine: (game: string) => `正在玩《${game}》。大家会在推荐和游戏页面上看到你的直播。`,
    see: "查看",
    // Live there, and not here. The reasons are what they can change, and nothing else. All but `game` are words of `CreatorChannel.answer`.
    notHere: (place: string) => `正在${place}上直播，但没有显示在Ruken上`,
    notHereWhy: {
      game: "你没有在玩允许直播的Ruken游戏，所以它不会显示在Ruken上。",
      grown_ups: "你的直播被标记为不适合所有人，所以它不会显示在Ruken上。",
      unsure: "我们无法确定你的直播是否适合所有人，所以它不会显示在Ruken上。",
    },
    how: "直播时在Ruken上玩游戏，你的直播就会显示在这里。",
  },

  // Where one of your clips stands. The keys are `data-post`. Beside `checking` the page says nothing else, whatever it is checked for.
  state: {
    draft: "未完成",
    making: "正在准备",
    failed: "处理失败",
    waiting: "等待审核",
    shown: "在推荐里",
    "sent-back": "已退回",
    "asked-again": "已申请重新审核",
    "taken-down": "已撤下",
    hidden: "已隐藏",
    checking: "我们正在审核这个片段",
  },
  // Why one was sent back or taken down. The keys are the words of `CreatorPost.why`. `fix` is only for one that was sent back, because a new clip can take its place.
  why: {
    sexual: { what: "它的画面或声音里有性内容。", fix: "请去掉那部分，然后重新提交。" },
    violence: { what: "它过于血腥或残忍。", fix: "请去掉那部分，然后重新提交。" },
    hateful: { what: "它含有恶意攻击或仇恨内容。", fix: "粉丝片段要适合所有人。请去掉那部分，然后重新提交。" },
    scam: { what: "它看起来像诈骗，或索要密码。", fix: "请去掉那部分，然后重新提交。" },
    private_info: { what: "它泄露了他人的私人信息。", fix: "请去掉姓名、号码和地址，然后重新提交。" },
    not_for_kids: { what: "它不适合儿童。", fix: "粉丝片段要适合所有人。请去掉那部分，然后重新提交。" },
    other_game: { what: "它不是你选择的游戏。", fix: "请选择这款游戏的片段，或把你的片段发布到正确的游戏下。" },
    unsure: { what: "我们无法确定这个片段是否合适。", fix: "请试试视频的其他部分。" },
    music: { what: "它含有我们不能使用的音乐。", fix: "请去掉歌曲，或使用你自己制作的音乐，然后重新提交。" },
    copied: { what: "它是别人的视频。", fix: "请只发布你自己制作的视频。" },
    blurry: { what: "它太模糊，看不清。", fix: "请提交更清晰的片段。" },
    shows_you: { what: "它暴露了你是谁。", fix: "请不要露出你的脸、全名和学校，然后重新提交。" },
    other: { what: "它违反了我们的规则。", fix: "请换一个片段。" },
  },
  // Why one couldn't be made. The keys are the database's FanClipFailure. Only `ours` is our fault.
  broke: {
    too_short: `它太短了。${length}`,
    too_long: `它太长了。${length}`,
    too_slow: "准备这个片段花了太长时间。请换一个。",
    unreadable: "我们无法打开这个视频。请重新保存为视频，然后选择它。",
    ours: "我们没能准备好这个片段。请重试。",
  },

  // One of your clips, on its own page and as a row of the list.
  clip: {
    back: "你的粉丝片段",
    of: (game: string) => `《${game}》的粉丝片段`,
    by: (maker: string) => `制作者：${maker}`,
    play: "播放你的片段",
    noSound: "这个片段没有声音。",
    sent: (ago: string) => `${ago}提交`,
    tell,
    looks,
    draft: "从你上次停下的地方继续。",
    goOn: "继续",
    sentBack: "我们退回的原因",
    takenDown: "我们撤下的原因",
    pickAnother: "换一个视频",
    // Under Hidden. `game` is one sentence for a game that is off, a maker who takes no clips, a game for older players and a block, so nobody
    // can tell from it that they were blocked. `else` is for every other reason that isn't theirs to know.
    hidden: {
      game: (game: string) => `《${game}》目前不显示你的片段，所以其他人都看不到它。如果情况有变，它会自动恢复。`,
      ready: `正在重新准备你的片段。${nobodyElse}`,
      else: nobodyElse,
    },
    // How often, and never who.
    watched: (shown: string) => `被观看${shown}次`,
    tapped: (shown: string) => `“开始玩”被点${shown}次`,
    likes: (shown: string) => `${shown}个赞`,
    see: "在推荐里查看",
    share: "分享",
    remove: "删除片段",
    removed: "片段已删除",
    notRemoved: `没有删除成功。${connection}`,
    // The shared appeal card opens for a sent-back upload or a takedown.
    askAgain: "申请重新审核",
    dontAgree: "不同意？",
  },

  post: {
    title: "发布粉丝片段",
    at: (n: number, of: number) => `第${n}步，共${of}步`,
    back: "返回",
    next: "下一步",
    toGame: "返回你选择的游戏",
    toClip: "返回你的片段",
    signIn: "登录后发布粉丝片段",
    age: "请先告诉我们你的生日",
    young: "年满18岁后才能发布粉丝片段。",
    // A staff pause and an unavailable check. Say when to try again without promising a reopening date.
    closed: "暂时不能发布粉丝片段。",
    rest: "粉丝片段暂停一下。请明天再试。",
    limit: {
      going: (n: number) =>
        n === 1
          ? "你有1个片段正在处理。请等它完成，再发布下一个。"
          : `你有${n}个片段正在处理。请等其中一个完成，再发布下一个。`,
      hour: (n: number) => `你在过去一小时里发布了${n}个片段。休息一下，再发布下一个。`,
      day: (n: number) => `你今天发布了${n}个片段。请明天再试。`,
      everyone: "今天收到的片段很多。请明天再试。",
      kept: (n: number) => `你有${n}个粉丝片段，已达到可保留的上限。请删除一个，再发布新的。`,
    },
    game: {
      title: "这是哪款游戏？",
      search: "搜索游戏",
      hint: "搜索你片段里的游戏。",
      none: (typed: string) => `没有叫“${typed}”的游戏。请检查拼写。`,
      failed: `搜索没有成功。${connection}`,
      played: "你玩过的游戏",
      off: "粉丝片段已关闭",
      isOff: (game: string) => `《${game}》不接受粉丝片段`,
      isOffLine: (maker: string) => `${maker}为这款游戏关闭了粉丝片段。`,
      // For a block and for a game they are too young for. It never says which.
      no: "你不能发布这款游戏的片段",
      another: "选择其他游戏",
    },
    file: {
      title: (game: string) => `添加你的《${game}》片段`,
      again: (game: string) => `选择新的《${game}》片段`,
      againLine: "你写的文字会保留。新片段会取代旧片段。",
      line: "来自你手机或电脑的剪辑视频，15到60秒，竖屏或横屏都行。不能有不是你自己制作的歌曲。",
      pick: "选择视频",
      another: "换一个视频",
      sending: "正在上传你的片段",
      part: (percent: string) => `已上传${percent}`,
      stop: "停止",
      stopped: "你停止了上传，所以没有提交任何内容。",
      failed: "没有上传成功",
      failedLine: connection,
      ready: "准备好了",
      shape: { upright: "竖屏", wide: "横屏" },
      about: (shape: string, time: string) => `${shape} · ${time}`,
      // How long it is comes in as minutes and seconds, and a 0 isn't said.
      is: (minutes: number, seconds: number) =>
        `时长${minutes !== 0 ? `${minutes}分${seconds === 0 ? "钟" : ""}` : ""}${minutes === 0 || seconds !== 0 ? `${seconds}秒` : ""}`,
      tooLong: `${length}请剪短后重新选择。`,
      tooShort: `${length}请选择更长的片段。`,
      unreadable: "我们无法打开这个视频",
      unreadableLine: "请从手机或剪辑软件重新保存为视频，然后选择它。",
      tooBig: "这个视频太大了",
      tooBigLine: (most: string) => `粉丝片段最大${most}。请缩短或压缩，然后重试。`,
      // Only in a preview, never on the live site.
      sample: "这里只能提交Ruken的示例片段。",
      daily: "你今天已为这个片段添加了5个视频。请明天再试。",
      total: "你已为这个片段添加了20个视频。请删除它，重新创建一个。",
    },
    say: {
      title: "想说点什么吗？",
      hint: "例如你做了什么，或一个技巧",
      seen: "大家会和你的片段一起看到。",
      left: (n: string, of: string) => `${n}/${of}字`,
      most: (of: string) => `最多${of}字。`,
      preview: "在推荐里的样子",
      yours: "请只发布你自己制作并且可以分享的内容。",
      // Under 18. The first is what others see, and the second only while creators can earn.
      young: "其他人会看到你的昵称，但看不到你的图片。",
      money: "如果这个片段赚到钱，在你年满18岁之前，我们不能付给你。",
      wait: "你的片段还在上传。请不要关闭此页面。",
      send: "提交审核",
      sending: "正在提交…",
      failed: didntSend,
    },
    sent: { title: "已提交审核", line: `${looks}${tell}`, another: "再发布一个" },
  },

  // Linking Twitch or Kick. What they read before they go there is what they say yes to.
  channel: {
    preview: {
      title: (place: string) => `试试关联${place}`,
      line: "选择一个假想的频道。它只留在Ruken上。",
      no: "拒绝",
      down: "模拟服务中断",
    },
    title: "关联你直播的平台",
    line: "我们会在Ruken上展示你的直播，旁边是你正在玩的游戏，还有你的名字和观看人数。",
    sees: "我们只能看到你在那里的名字、你是否在直播、直播标题和观看人数。我们不能发布或更改任何内容。",
    link: (place: string) => `关联${place}`,
    opens: (place: string) => `会打开${place}，请你确认同意`,
    young: "年满18岁后才能关联直播。",
    asking: (place: string) => `请在${place}上点同意。我们在这里等你。`,
    cancel: "取消",
    linked: (place: string) => `已关联${place}`,
    unlinked: (place: string) => `已取消关联${place}`,
    is: {
      none: "未关联",
      linked: "已关联",
      "on-air": "正在直播",
      "not-here": "正在直播，未显示在Ruken上",
      stopped: "未显示",
    },
    // Why nothing was linked.
    wrong: {
      failed: (place: string) => `${place}没有关联成功。请检查Wi-Fi或移动数据，然后重试，并在${place}上点同意。`,
      said_no: (place: string) => `你在${place}上拒绝了，所以没有关联。`,
      stale: (place: string) => `等待时间太长了。请再按一次“关联${place}”。`,
      taken: (place: string) => `这个${place}账号已关联到另一位用户。请用你自己的账号登录${place}，然后重试。`,
      down: (place: string) => `${place}没有响应。请稍后再试。`,
      kept: (place: string) => `你现在不能关联这个${place}账号。`,
    },
    gone: (place: string) => `我们找不到你的${place}账号了。请重新关联。`,
    // None of their streams show. `reported` is while a person has to look, and `off` once one of their streams was taken down or is being checked: it says no more than that.
    reported: "有人举报了你的直播，所以会先由人工查看。",
    off: "你的直播目前不会显示在Ruken上。",
    offLine: tell,
    unlink: {
      go: "取消关联",
      ask: (place: string) => `取消关联${place}？`,
      line: "你的直播将不再显示在Ruken上。你可以随时重新关联。",
      keeps: "我们会立即隐藏它，并在7天后删除。如果你的某场直播还需要人工查看，我们会保留到查看完为止。",
      stay: "保持关联",
      failed: (place: string) => `${place}没有取消关联。${connection}`,
    },
  },

  // A post in the feed, on its own address and in the lists of what you liked, saved and reposted.
  feed: {
    fanClip: "粉丝片段",
    live: "直播",
    liveNow: "正在直播",
    more: "展开",
    less: "收起",
    who: (name: string) => `${name}的页面。这是${name}制作的，不是来自游戏的制作者。`,
    watching: (shown => `${shown}人在看`) as Counted,
    watchingSaid: (shown => `正在直播，${shown}人在看`) as Counted,
    ago: agoIn("zh-Hans", "刚刚"),
    was: (name: string, place: string) => `${name}在${place}上直播过`,
    ended: (ago: string) => `${ago}结束`,
    watch: "在这里看",
    watchOn: (place: string) => `在${place}上看`,
    openOn: (place: string) => `在${place}上打开`,
    // What a shared link shows. Never whose it is.
    preview: { clip: "Ruken上的粉丝片段", stream: "Ruken上的直播" },
    // Under More. Both of the last two are one press: it hides everything they post from this person's feed.
    report: { clip: "举报这个片段", stream: "举报这场直播" },
    notForMe: "不感兴趣",
    stop: { clip: (name: string) => `不再显示${name}的片段`, stream: (name: string) => `不再显示${name}的直播` },
    stopLine: "对方的片段和直播不会显示在你的推荐里。",
    stopped: (name: string) => `你的推荐里不会再出现${name}的片段或直播。`,
    gone: "这条内容已经不在了。",
  },

  // Watch here. Nothing of Twitch's loads before the first press.
  viewer: {
    title: (name: string) => `${name}，正在直播`,
    on: (place: string) => `正在${place}上直播`,
    wasOn: (place: string) => `曾在${place}上直播`,
    back: "回到推荐",
    first: (place: string) => `由${place}播放，它可能会在你的设备上保存Cookie。`,
    loading: "正在加载直播",
    narrow: "请把手机横过来，在这里观看。",
    wont: "这场直播无法播放",
    wontLine: connection,
    over: (name: string) => `${name}的直播已结束`,
    overLine: (game: string) => `谢谢观看。点一下就能玩《${game}》。`,
    play: (game: string) => `玩《${game}》`,
  },

  // The rest of the card is `report`, in the shared words, without its last line. `child` hides the post until a person has looked, and the card doesn't say so.
  report: {
    clip: "举报这个粉丝片段",
    stream: "举报这场直播",
    aboutClip: (name: string, game: string) => `${name}的粉丝片段 · 《${game}》`,
    aboutStream: (name: string, place: string, game: string) => `${name}，正在${place}上直播 · 在玩《${game}》`,
    // The keys are the words of `CreatorReport.reason`.
    reasons: {
      clip: {
        other_game: "不是这款游戏",
        child: "可能伤害儿童",
        not_for_kids: "不适合儿童",
        hateful: "恶意攻击或仇恨内容",
        scam: "诈骗，或索要密码",
        copied: "这是别人的片段",
        other: "其他问题",
      },
      stream: {
        other_game: "不是这款游戏",
        child: "可能伤害儿童",
        not_for_kids: "不适合儿童",
        hateful: "恶意攻击或仇恨内容",
        scam: "诈骗，或索要密码",
        copied: "这是别人的直播",
        other: "其他问题",
      },
    },
    // Their first report was answered, and they say a second time that it could harm a child.
    told: "你已经告诉过我们这可能伤害儿童。我们正在查看。",
    secret: "我们绝不会告诉对方是你举报的。",
    there: (place: string) => `也在${place}上举报`,
    thereLine: (place: string) => `只有${place}能结束直播。`,
  },

  // On a game's page. `both`, `clips` and `streams` are as on the tile above.
  game: {
    title: { both: "粉丝片段和直播", clips: "粉丝片段", streams: "直播" },
    none: "还没有粉丝片段",
    first: "来发布第一个吧。",
    noStreams: "现在没有人在直播。",
    post: "发布粉丝片段",
    mine: {
      both: "你的游戏已开启粉丝片段和直播。",
      clips: "你的游戏已开启粉丝片段。",
      streams: "你的游戏已开启直播。",
    },
    mineOff: {
      both: "你的游戏已关闭粉丝片段和直播。",
      clips: "你的游戏已关闭粉丝片段。",
      streams: "你的游戏已关闭直播。",
    },
    change: "更改",
  },

  // On someone's page. `own` is what they read on their own.
  profile: {
    clips: "粉丝片段",
    streams: "直播",
    noClips: "还没有粉丝片段",
    noClipsLine: "粉丝片段会显示在这里。",
    live: (place: string) => `正在${place}上直播`,
    playing: (game: string) => `正在玩《${game}》`,
    notLive: "现在没有直播",
    opens: (place: string) => `打开${place}`,
    own: {
      row: "创作者工作室",
      rowLine: "你的粉丝片段",
      none: "还没有关联直播",
      noneLine: "关联Twitch或Kick，在这里展示直播。",
      link: "关联Twitch或Kick",
      change: "关联或取消关联",
      line: "Ruken游戏的直播在进行时会显示在推荐里。",
    },
    mute: "在你的推荐里隐藏对方的粉丝片段和直播。",
    muted: "对方的粉丝片段和直播不会显示在你的推荐里。",
  },

  // The card on a game's page in Studio. One switch does both, and while only one is open its words speak of nothing else.
  maker: {
    title: "在推荐里",
    music: "如果你的游戏音乐不能分享，请关闭这一项。",
    up: (n: number) => (n === 0 ? "还没有。" : `已有${n}个片段。`),
    away: (game: string) => `《${game}》从Ruken下架期间会隐藏。`,
    off: "关闭",
    stay: "保持开启",
    failed: `没有保存成功。${connection}`,
    both: {
      title: "粉丝片段和直播",
      on: (game: string) => `用户可以发布《${game}》的片段，也可以直播它。我们的AI会先检查每个片段。`,
      isOff: "已关闭。粉丝片段已隐藏，直播不会显示。开启后会重新显示。",
      ask: "关闭粉丝片段和直播？",
      hidden: (n: number) => `已关闭。${n}个片段已隐藏，直播不会显示。开启后会重新显示。`,
      line: (game: string) =>
        `谁都不能发布《${game}》的新片段，已有的片段会隐藏，它的直播也不再显示。你可以随时重新开启，它们会重新显示。`,
    },
    clips: {
      title: "粉丝片段",
      on: (game: string) => `用户可以发布《${game}》的片段。我们的AI会先检查每个片段。`,
      isOff: "已关闭。粉丝片段已隐藏。开启后会重新显示。",
      ask: "关闭粉丝片段？",
      line: (game: string) => `谁都不能发布《${game}》的新片段，已有的片段会隐藏。你可以随时重新开启，它们会重新显示。`,
    },
    streams: {
      title: "直播",
      on: (game: string) => `用户可以在Twitch或Kick上直播《${game}》，直播会显示在Ruken上。`,
      isOff: "已关闭。直播不会显示。开启后会重新显示。",
      ask: "关闭直播？",
      line: (game: string) => `《${game}》的直播将不再显示在Ruken上。你可以随时重新开启，它们会重新显示。`,
    },
    // To every maker with a game, before anybody can post.
    told: {
      title: "你的游戏将有粉丝片段",
      line: "用户将可以发布你的游戏的短片段。每款游戏都已开启，你可以在工作室的游戏页面上关闭。",
    },
  },

  // A row in the inbox. The keys are the words of `CreatorNotice.kind`. The reason under one that was sent back or taken down is `why`, and under one that failed it is `broke`.
  // `streams_stopped` never says why. There is no row for a clip that is hidden, or shows again: its page says so, in `clip.hidden`.
  notice: {
    shown: "你的粉丝片段已在推荐里。",
    sent_back: "你的粉丝片段没能进入推荐。",
    failed: "你的粉丝片段不能使用。",
    taken_down: "你的粉丝片段已被撤下。",
    streams_stopped: "你的直播目前不会显示在Ruken上。",
    streams_on: "你的直播又会显示在Ruken上了。",
    of: (game: string) => `你的《${game}》片段`,
  },
} satisfies CreatorsWords;
