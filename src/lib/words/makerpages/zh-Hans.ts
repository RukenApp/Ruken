import type { MakerPagesWordsShape } from "./shape.ts";

// How we choose, For makers and How makers are paid. Each sentence is true today: section 7 of the public
// pages spec says what each waits for. Every `person` and `ai` pair is one thing said two ways, and check.ts picks.
const obvious = "只拒绝明显不行的，例如无法启动或带有广告的游戏。";
const restPlayed = "其他的都由真人来玩";
const asks = "好玩吗？能正常运行吗？和页面上看到的是同一款游戏吗？";

const sent = { title: "制作者提交游戏", detail: "附上玩游戏的片段，并回答游戏里有什么内容。" };
const decided = [
  { title: "上线，或者退回", detail: "如果退回，制作者会收到说明原因的反馈。" },
  { title: "每次更改也要审核", detail: "制作者等待期间，玩家继续玩旧版本。" },
] as const;

const extrasToday = "附加内容还没有开放。";
const paysToday = "现在还没有人付费：Ruken在正式上线前免费。";
const feesFirst = "会先扣除税款和付款手续费。";
const ownGames = "Ruken自己的游戏不从制作者分成池里拿钱。";

export const words = {
  looks: {
    person: "每款通过的游戏都有真人玩过。没有这一步，任何游戏都不会上线。",
    ai: `我们的AI先看一遍，${obvious}${restPlayed}。`,
  },
  /** Stands in for a game's name in the notes makers get, where names stand in 《》. */
  yourGame: "你的游戏",
  choose: {
    title: "我们如何挑选 - Ruken",
    description: "游戏怎样登上Ruken，以及为什么有些会被退回。",
    headline: "没有真人玩过，就不能通过。",
    intro: "Ruken很挑剔。不是每款游戏都能通过。能通过，本身就是一种认可。",
    see: "查看游戏",
    send: "提交你的游戏",
    path: "一款游戏会经历什么",
    steps: {
      person: [sent, { title: "真人来玩", detail: `没有这一步，任何游戏都不能通过。${asks}` }, ...decided],
      ai: [
        sent,
        { title: "我们的AI先看一遍", detail: `它${obvious}` },
        { title: restPlayed, detail: asks },
        ...decided,
      ],
    },
    getsIn: "什么样的游戏能通过",
    reasons: [
      "它很好玩。我们还想再来一局。",
      "它能启动，也能一直运行。",
      "它是一款游戏，而且和页面上看到的是同一款。",
      "它支持手柄。",
      "它的名字、文字和图片都是原创的。",
      "它标注的年龄是对的。",
      "它没有色情内容、赌博或广告。",
    ],
    sentBack: "什么样的游戏会被退回",
    notes: "以下是制作者收到的反馈，一字不改。",
    notYet: "还不够好的时候",
    example: "第一分钟里什么都没发生，所以请从第一次跳跃开始。",
    exampleNote: "带下划线的部分是例子，由玩过这款游戏的人来写。",
    again: "退回不是终点",
    fix: "反馈里会说明要改什么。改好后重新提交。",
    tools: "怎么做出来的不重要",
    anyTools:
      "制作者可以用任何喜欢的工具，AI也可以。我们评判的是游戏，不是制作方式。谁都不能付钱让游戏在推荐里排得更靠前。",
    close: "看看哪些游戏通过了。",
  },
  makers: {
    title: "面向制作者 - Ruken",
    description: "把你的游戏放到Ruken上。每款游戏上线前都有真人玩过。",
    headline: "你的游戏，与好游戏为伴。",
    intro: "Ruken很挑剔。每款游戏上线前都有真人玩过，所以你的游戏会和好游戏放在一起。",
    send: "提交你的游戏",
    guide: "阅读制作者指南",
    decides: "由真人决定哪些游戏通过。",
    note: "如果有需要修改的地方，你会收到说明具体问题的反馈。",
    noteTitle: "制作者收到的反馈",
    choose: "我们如何挑选",
    tools: "用AI做的？欢迎。粗制滥造？这里不收。",
    anyTools: "用什么工具都行。我们评判的是游戏，不是制作方式。只要能在浏览器里运行，你就可以提交。",
    engines: ["Three.js", "PixiJS", "Godot", "Unity", "Unreal", "GameMaker", "Bevy"],
    yours: "游戏始终是你的。",
    keep: "不要求独家。你也可以把它继续放在itch.io或其他任何地方。你可以随时把它从Ruken下架。",
    find: "玩家会找到它。",
    feed: "新游戏会排在靠前的位置，让大家看到。好游戏会因为有人玩而上升。谁都不能付钱让游戏在推荐里排得更靠前。",
    computer: "电脑上的Ruken推荐：《Floor Fifty》的片段铺满屏幕，上面有游戏名字和“开始玩”按钮",
    phone: "手机上的Ruken推荐：《Floor Fifty》的竖屏片段，上面有游戏名字和“开始玩”按钮",
    pictures: "电脑和手机上的推荐。你的片段铺满屏幕，“开始玩”就在旁边。不登录也能看。",
    paid: "两种收入方式。",
    ways: [`每卖出一份附加内容，你得70%。${extrasToday}`, `每份会员费的一半归制作者，按大家玩的时长分配。${paysToday}`],
    fees: `${feesFirst}${ownGames}`,
    /** The owner's own line (2026-12-12), only where makers have links that bring them fans. */
    fan: "带来一位粉丝，对方最初的12个月里，无论玩什么，会员费中归制作者的部分有一半给你。",
    seePaid: "了解制作者怎么获得收入",
    how: "怎样提交游戏",
    join: { title: "加入Ruken", detail: "用你的手机号码或邮箱。免费。" },
    add: {
      title: "添加你的游戏",
      detail: "打开工作室，添加你的游戏文件：可以用电脑上的.zip，也可以用GitHub上的项目。再添加玩游戏的片段。",
    },
    try: { title: "先试玩，再提交", detail: "先自己在Ruken上玩一玩。然后按“提交审核”。" },
    /** The sentence from `looks` comes before this one. */
    wait: { title: "等待结果", detail: "工作室会显示下一次公布决定的日期。" },
    out: { title: "玩家找到它", detail: "你的片段会进入推荐，你的游戏也有专属链接可以分享。" },
    close: "做了游戏？",
  },
  /** The amounts beside each example are worked out in features/pages/makerpages/money.ts. */
  paid: {
    title: "制作者怎么获得收入 - Ruken",
    description: "制作者在Ruken上怎么获得收入、什么时候收到，附有例子。",
    headline: "制作者的收入，公开透明。",
    intro: `${paysToday}正式上线后，每卖出一份附加内容，你得70%；每份会员费的一半归制作者，按大家玩的时长分配。${feesFirst}`,
    extra: {
      title: "有人购买附加内容时",
      line: "扣除税款和付款手续费后，剩下的你得70%。",
      today: extrasToday,
      example: "例子：扣除税款和付款手续费后剩下US$10",
      parts: ["你，制作者", "Ruken"],
    },
    membership: {
      title: "有人支付会员费时",
      line: "一半进入制作者分成池。另一半用于Ruken的运营。",
      today: "会员从正式上线时开始。",
      example: "例子：会员费扣除税款和付款手续费后为US$10",
      parts: ["制作者分成池", "Ruken"],
    },
    member: {
      title: "一位会员的钱去了哪里",
      line: "分给对方当月玩过的游戏，按每款游戏玩的时长分配。",
      example: "例子：分成池里有US$5来自一位玩了10小时的会员",
      games: ["游戏A", "游戏B", "游戏C"],
      played: (game: string, hours: number) => `${game}，玩了${hours}小时`,
      own: ownGames,
    },
    when: {
      title: "什么时候付款给你",
      line: "正式上线后，每月一次。",
      days: [
        { day: "当月结束", detail: "我们会算出你的游戏的收入。" },
        { day: "10日", detail: "你的对账单最终确定。" },
        { day: "15日", detail: "应付给你的金额达到US$25后，会付款给你。" },
      ],
    },
    asked: "常见问题",
    questions: [
      { ask: "分成池里现在有钱吗？", answer: `没有。${paysToday}这是正式上线后的做法。` },
      { ask: "Ruken自己的游戏会分走一份吗？", answer: `不会。${ownGames}全部由其他制作者分配。` },
      { ask: "玩家可以退掉附加内容吗？", answer: "不可以。附加内容不能退款，所以它们必须和你描述的一致。" },
      { ask: "我可以付钱让更多人看到吗？", answer: "不可以。谁都不能付钱让游戏在推荐里排得更靠前。" },
    ],
    close: "全都写得清清楚楚。",
    closeLine: "制作者的收入怎么算，都写得清清楚楚，谁都能看。没有秘密公式。",
    agreement: "阅读制作者协议",
  },
} satisfies MakerPagesWordsShape;
