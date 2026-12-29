import type { InboxWordsShape } from "./shape.ts";

const decision = (thing: string) => ({
  taken_down: `你举报的${thing}已被撤下。谢谢你。`,
  left_up: `你举报的${thing}会保留。它没有违反我们的规则。谢谢你告诉我们。`,
});

/** One country's help line. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `你不必独自承受。你现在就可以和受过培训的人谈谈，${how}。如果你现在有危险，请拨打${danger}。`,
  call: `拨打${call}`, callTo: call.replaceAll(" ", ""),
  text: text && `发短信到${text}`, textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "zh-Hans",
  title: "收件箱", alerts: "提醒", everything: "全部", answers: "回复", games: "游戏",
  new: "新消息", earlier: "更早", more: "显示更多", loading: "正在加载", retry: "重试",
  shown: (n: number) => `显示了${n}条通知`,
  empty: "这里还没有内容", emptyHint: "有人回复你，或你关注的游戏有新消息时，会显示在这里。",
  noAnswers: "还没有回复", noGames: "还没有游戏消息",
  failed: "你的收件箱没有加载出来", check: "请检查Wi-Fi或移动数据，然后重试。",
  signedOut: "你的收件箱", signInHint: "登录后可以查看给你的回复，以及你关注的游戏的消息。",
  signIn: "登录", makeAccount: "注册账号",
  parentAgreed: "你的家长同意了", learns: "你的推荐现在会了解你喜欢哪些游戏。",
  parentDeclined: "你的家长没有同意", same: "你看到的游戏仍然和大家一样。你可以在你页面的“你的推荐”里再次询问。",
  talkReply: (name: string) => `${name}在讨论里回复了你`,
  talk: (game: string, title: string) => `《${game}》 · “${title}”`,
  helpAnswer: (maker: string) => `${maker}回答了你的问题`,
  reviewAnswer: (maker: string) => `${maker}回复了你的评价`,
  review: (game: string, n: number) => `《${game}》 · 你的${n}星评价`,
  playtest: (game: string) => `你可以测试《${game}》了`,
  accepted: (maker: string) => `${maker}同意了。`,
  invited: (maker: string) => `${maker}邀请了你。`,
  out: (game: string) => `《${game}》现在上线了`, wished: "它在你的愿望单里。",
  likedReview: (name: string, n: number) => n === 1 ? `${name}赞了你的评价` : `${n}人赞了你的评价`,
  likedTalk: (name: string, n: number) => n === 1 ? `${name}赞了你的讨论` : `${n}人赞了你的讨论`,
  likedAnswer: (name: string, n: number) => n === 1 ? `${name}赞了你的回复` : `${n}人赞了你的回复`,
  update: (game: string) => `《${game}》有新动态`,
  follower: (name: string) => `${name}关注了你`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name}发给你一个讨论`,
  report: "我们查看了你的举报",
  outcomes: {
    game: decision("游戏"), review: decision("评价"), talk: decision("讨论"),
    answer: decision("回复"), reply: decision("回复"), help_answer: decision("回复"),
  },
  // What a person at Ruken sends someone who may want to hurt themselves. Staff read it before they send it.
  care: {
    title: "Ruken的工作人员给你的消息",
    lines: [
      "你好。我们看到了你写的话，谢谢你愿意说出来。没有人会因为你告诉我们这些而惩罚你。",
    ],
    /** Who to call, by country. Each number was read on its own site on 2026-12-27. */
    help: {
      US: help("免费，白天晚上都可以：拨打988，或发短信到988", "911", "988", "988"),
      AU: help("白天晚上都可以：拨打Lifeline的电话13 11 14，或发短信到0477 13 11 14", "000", "13 11 14", "0477 13 11 14"),
      NZ: help("免费，白天晚上都可以：拨打1737，或发短信到1737", "111", "1737", "1737"),
      JP: help("免费：拨打0120-279-338，在福岛请拨打0120-279-226。日语服务白天晚上都有。如需中文服务，请在上午10点到晚上10点之间拨打并按2", "119", "0120-279-338"),
    },
    canada: "如果你年纪还小，也可以拨打Kids Help Phone的电话1-800-668-6868，或发送短信CONNECT到686868。",
    more: [
      "如果可以，请告诉家长或你信任的其他成年人。",
      "这条消息来自在Ruken工作的人。我们在这里看不到你的回复，所以请给上面的任一号码打电话或发短信。",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly: "这条消息来自在Ruken工作的人。我们在这里看不到你的回复，所以请拨打上面的号码。",
  },
  refund: (price: string) => `${price}正在退回`, refundLine: "会按你原来的付款方式退回。",
  // What Ruken decided about them. The keys are the database's ModerationNoticeKind. `whys` is for what isn't on
  // their page: the profile words say why a page, a picture or a link went.
  told: {
    page_report_left_up: "我们查看了你举报的页面", page_report_taken_down: "我们查看了你举报的页面",
    page_taken_down: "Ruken撤下了你的页面", page_back: "你的页面已重新公开",
    picture_refused: "你的新图片不能使用", picture_back: "你的新图片已显示",
    link_refused: "你有一个链接不能使用", link_back: "你的链接已显示",
    post_hidden: "我们隐藏了你的一条内容，等待人工查看", post_back: "它已重新显示",
    message_taken_down: "我们撤下了你写的一条内容",
    strike: "你收到了一次警告", hold: "你的账号已暂停使用", hold_lifted: "你的账号已恢复使用",
    appeal_changed: "我们重新审核后，更改了决定", appeal_kept: "我们重新审核了",
  },
  toldBanner: { picture_refused: "你的新横幅不能使用", picture_back: "你的新横幅已显示" },
  toldOther: "Ruken有消息给你",
  toldMore: {
    page_report_left_up: "它没有违反我们的规则。谢谢你告诉我们。",
    page_report_taken_down: "它已被撤下。谢谢你。", appeal_kept: "决定不变。",
    picture_refused: "你可以换一张。",
  },
  // A picture's file goes when it is refused, so a changed call can't put it up by itself.
  pickAgain: "那张图片可以使用。请重新选择它。",
  why: (reason: string) => `原因：${reason}`,
  whys: {
    sexual: "性内容。", hateful: "恶意攻击他人或散布仇恨。", copied: "抄袭他人。",
    scam: "诈骗或不良链接。", spam: "垃圾信息。", harassment: "针对、骚扰他人。",
    child_safety: "我们不允许的内容。", fraud: "欺诈。", threats: "威胁。", not_for_kids: "不适合儿童。",
    private_info: "他人的私人信息。", other: "我们不允许的内容。",
  },
  pings: {
    title: "哪些消息提醒你", hint: "所有消息都会显示在收件箱里。请选择哪些会点亮铃铛。",
    answers: "给你的回复", answersHint: "对你的评价、讨论和问题的回复",
    playtests: "测试邀请", playtestsHint: "制作者让你参加时",
    wishlist: "愿望单里的游戏上线", updates: "你关注的游戏的动态", updatesHint: "新版本和新消息",
    likes: "赞和新关注者", failed: "没有保存成功。请重试。",
  },
} satisfies InboxWordsShape;
