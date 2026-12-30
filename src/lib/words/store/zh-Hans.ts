import type { StoreWords } from "./shape.ts";

// Every word a player reads about extras, and about their own membership in Settings.
// Prices, days and percents come in already written for the person's language.
const retry = "重试";
const connection = "请检查Wi-Fi或移动数据，然后重试。";
const failed = `操作没有成功。${connection}`;
const unsure = `我们无法确定操作是否成功。${connection}`;
const back = "返回商店";
const keeps = "你买过的所有东西仍然归你。";

export const words = {
  title: "商店",
  pass: "赛季通行证",
  extra: "附加内容",
  tile: {
    from: (maker: string) => `${maker}的附加内容`,
    all: (count: number) => `全部${count}份附加内容`,
    none: "还没有附加内容",
    noneLine: (maker: string) => `${maker}还没有添加。`,
  },
  buy: (price: string) => `购买 · ${price}`,
  buyPass: (name: string, price: string) => `购买${name} · ${price}`,
  owned: "你已拥有",
  until: (day: string) => `直到${day}`,
  over: "这个赛季已结束。买过的人会保留所有关卡。",
  page: {
    more: "更多附加内容",
    once: "只付一次。不会自动续费，买了就归你。",
    noRefunds: "附加内容不能退款，购买前请看清楚。",
    failed: "商店没有加载出来",
    failedLine: connection,
    retry,
  },
  paused: "暂时不能购买。",
  // What the buy card says besides its own words.
  card: {
    opened: (game: string) => `由《${game}》打开。`,
    noRefund: "这笔购买不能退款。",
    back,
    unsure: "我们无法确定付款是否成功。请再检查一次来完成：你不会重复付款。",
    check: "再检查一次",
    checking: "正在检查",
    askHelp: "这笔付款出了问题。请到“帮助”里询问。",
    changed: "你打开后，这份附加内容有了变化。付款前请看清楚。",
    gone: "商店里已经没有它了。",
    older: "你开始付款后，这份附加内容有了变化。你仍按开始付款时的价格付。",
    test: "这是测试。没有人会付款。",
    signIn: (name: string) => `这样${name}就会保存在你的账号里。登录后会直接回到购买页面。`,
    // Over a game, joining first.
    join: (game: string) => `你需要先加入Ruken才能购买。加入时会关闭《${game}》。`,
    stay: "留在游戏里",
    // Until real payments are in, a test card and a test wallet stand where Coinflow's own form will be.
    testCard: "选择测试卡",
    works: "可以付款的卡",
    turnedDown: "会被拒绝的卡",
    walletYes: "同意",
    walletNo: "拒绝",
  },
  // The paused card in a game.
  playing: {
    extras: "附加内容",
    failed: "附加内容没有加载出来",
    failedLine: connection,
    retry,
    keep: "继续玩",
    whole: "整个商店",
    back: "返回附加内容",
  },
  // The small note over a game.
  note: {
    bought: (name: string) => `你已买到${name}`,
    achievement: "成就",
    have: (percent: string) => `${percent}的玩家已达成`,
    few: "达成的玩家不到10人",
    fresh: "新",
    freshLine: "新游戏，还没有数据",
    test: "只是测试。不会保留任何内容。",
  },
  own: {
    count: (extras: number) => `${extras}份附加内容`,
    none: "还没有",
    bought: (day: string) => `${day}购买`,
    play: "开始玩",
    gone: (game: string) => `《${game}》，已不在Ruken上`,
    everywhere: "在你登录的每部手机、每台平板和电脑上都归你所有。",
    older: "你拥有的有些东西，要等你年龄大一些才能用。",
  },
  membership: {
    title: "会员",
    member: "你是会员",
    cancelled: "已取消",
    not: "还不是会员",
    // Beside Membership in Settings, only while it is true.
    now: "目前免费",
    free: "正式上线前免费",
    freeLine: "正式上线后每月US$9.99。除非你同意，否则不会扣费。",
    paid: (price: string) => `每月${price}`,
    next: (day: string) => `下次付款：${day}`,
    until: (day: string) => `你的会员有效期到${day}`,
    untilLine: `不会再扣费。${keeps}`,
    none: "加入Ruken就能玩",
    join: "加入Ruken",
    again: "重新加入",
    cancel: {
      go: "取消会员",
      ask: "取消你的会员？",
      keep: "保留我的会员",
      sending: "正在取消",
      failed,
      unsure,
      paid: (day: string) => `你的会员会保留到${day}，不会再扣费。`,
      paidLine: `${keeps}随时可以重新加入。`,
      free: `你的会员会立即结束。${keeps}随时可以重新加入。`,
    },
    refund: {
      go: "申请退款",
      ask: (price: string) => `退回本月的${price}？`,
      line: "钱会按你原来的付款方式退回，你的会员会立即结束。附加内容和赛季通行证仍然归你，但不能退款。",
      // Two payments for the same days, and only one goes back.
      lineStays: "钱会按你原来的付款方式退回。这些天还有另一笔付款，所以你仍然是会员。附加内容和赛季通行证不能退款。",
      yes: (price: string) => `退回我的${price}`,
      sending: "正在提交",
      failed,
      unsure,
      back: "返回",
      started: "退款已经开始，但还没有完成。",
      // The provider said no. Trying again starts a new one.
      refused: "你的钱没能退回，所以什么都没有改变。请稍后再试，或到“帮助”里询问。",
      title: "退款",
      done: (price: string) => `${price}正在退回`,
      doneLine: `你的会员已结束。${keeps}`,
      stays: "这些天还有另一笔付款，所以你仍然是会员。",
      only: "只有会员费可以退款。附加内容和赛季通行证不能退款。",
    },
  },
} satisfies StoreWords;
