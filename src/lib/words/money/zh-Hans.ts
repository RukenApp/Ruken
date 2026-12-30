import { countsIn } from "../counts.ts";
import type { MoneyWords } from "./shape.ts";

// Money and statements. Copy for the other pages is in ../moneypages so these first loads stay small.
// Amounts, days, months, percents and names come in already written for the person's language.
const counted = countsIn("zh-Hans");
const connection = "请检查Wi-Fi或移动数据，然后重试。";
const didntSend = `没有发送成功。${connection}`;
const didntSave = `没有保存成功。${connection}`;
const retry = "重试";
const oldStay = "在所有人同意之前，旧的份额保持不变。";
const teamMember = "一位团队成员";
// Only while payouts are on: in the free beta nothing shows up.
const showsHere = "会员购买你的附加内容或玩你的游戏时，收入会显示在这里。";
// The same words as How makers are paid, in ../makerpages. True while nobody pays.
const nobodyPays = "现在还没有人付费：Ruken在正式上线前免费。";
const isItYours = "这个钱包是你的吗？";
const taxFirst = "我们需要收到它，才能付款给你。";
// Once a payday is over and it still wasn't sent, on Money and in a statement. No day is in it: nobody can promise one.
const paydayLate = "付款日推迟了。你的钱是安全的，付款发出后我们会通知你。";
const fans = (n: number) => counted(n, { other: "#位粉丝" });

export const words = {
  locale: "zh-Hans",
  /** What every amount is in, as Intl calls it. The same in every language. */
  currency: "USD",
  title: "收入",
  back: "返回收入",
  studio: "返回工作室",
  studioName: "工作室",
  connection,
  retry,
  failed: "你的收入没有加载出来",
  loading: "正在加载",
  limited: "操作太频繁了。请稍等一会儿再试。",
  missing: "找不到这项内容。",
  page: {
    // "From" the 10th and the 15th: people at Ruken press the buttons, and no day is promised that depends on them.
    line: (least: string) =>
      `对账单从每月10日起最终确定。应付给你的金额达到${least}后，我们从15日起付款。只有你、有份额的人和Ruken需要查看的工作人员能看到这里。`,
    // For someone under 18, whom nobody pays yet, so it promises no payday.
    young: "对账单从每月10日起最终确定。只有你、有份额的人和Ruken需要查看的工作人员能看到这里。",
    // While nobody can pay or be paid. Nothing here speaks of a bank, a wallet or a tax form, because none can be added.
    off: (least: string) =>
      `${nobodyPays}正式上线后，对账单从每月10日起最终确定；应付给你的金额达到${least}后，我们从15日起付款。只有你、有份额的人和Ruken需要查看的工作人员能看到这里。`,
    // While payouts are off, `pay.off` says it instead.
    none: "还没有收入",
    noneLine: showsHere,
    noneBank: "现在就添加银行账户，提前准备好。",
    paused: "付款日已暂停。你的钱是安全的。",
    late: (month: string) => `${month}的对账单推迟了。你的钱是安全的，最终确定后我们会通知你。`,
    overdue: paydayLate,
    // One that isn't as it was written.
    missing: (n: number) => counted(n, { other: "你有#份对账单没有显示。它们出了问题，我们正在查看。" }),
    moved: (day: string) => `15日银行不营业，所以我们从${day}起付款。`,
    // The three tiles.
    coming: (day: string) => `${day}起付款`,
    paid: (day: string) => `已于${day}付款`,
    waiting: "等待中",
    sent: "已在路上",
    soFar: (month: string) => `${month}至今`,
    final: (day: string) => `${day}起最终确定`,
    poolLater: "制作者分成池的收入从10日起计入。",
    // Once a 10th has passed and its month still isn't final.
    poolLate: "制作者分成池的收入会在当月对账单最终确定后计入。",
    year: (studio: string) => `${studio}今年的收入`,
    upTo: (month: string) => `截至${month}`,
    open: (studio: string) => `任何人都可以看到${studio}的收入怎样分配，但绝不会看到金额。`,
    openGo: "查看那个页面",
    // While the maker is under 18.
    openFriends: (studio: string) => `目前只有${studio}的好友可以看到它的收入怎样分配，但绝不会看到金额。`,
  },
  /** One card on top, and only the person themselves and staff ever see it. The keys are what `payState()` answers. */
  pay: {
    // `page.off` stands above it and says that nobody pays yet.
    off: { title: "还没有收入", line: "正式上线后，会员购买你的附加内容或玩你的游戏时，你就有收入。" },
    suspended: { title: "你的钱会先留在这里", line: "你的账号暂停使用期间，我们不会付款。你的钱是安全的。" },
    "in-flight": {
      title: "我们正在向Coinflow询问你的上一笔收款。",
      line: "我们还不知道它是否成功。在确认之前，你其余的钱会先留在这里。",
    },
    owes: {
      title: "目前没有要付给你的钱",
      line: (amount: string) => `会从你接下来的收入里扣除${amount}。你不用给我们付任何钱。`,
    },
    nothing: { title: "还没有收入", line: showsHere },
    "under-18": { title: "你的钱是安全的。", line: "我们还不能付款给未满18岁的人。" },
    "no-way": {
      title: "你还没有添加银行账户",
      line: "添加之前，你的份额会先留在这里。银行账户或USDC钱包都可以。",
      go: "添加银行账户",
    },
    "bank-no": {
      bank: (day: string) => `你的银行拒绝了${day}的付款。`,
      bankLine: (amount: string) =>
        `你的${amount}在我们这里很安全。请检查你的银行账户。问题解决后，我们会在下一个可以付款给你的付款日发出。`,
      wallet: (day: string) => `${day}的付款没有到达你的钱包。`,
      walletLine: (amount: string) =>
        `你的${amount}在我们这里很安全。请检查你的钱包地址。问题解决后，我们会在下一个可以付款给你的付款日发出。`,
      go: "去解决",
    },
    confirm: {
      title: isItYours,
      line: "你更改了收款方式，所以我们先向你确认。在你确认之前，你的钱会先留在这里。",
      go: "查看",
      firstLine: "你添加了钱包，所以我们先向你确认。在你确认之前，你的钱会先留在这里。",
    },
    checking: { title: "Coinflow正在核实", line: "第一次付款前，Coinflow会核实你的身份。你的钱会先留在这里，很安全。" },
    "check-no": {
      title: "Coinflow无法核实你的身份",
      line: "请打开Coinflow的表单重试。你的钱会先留在这里，很安全。",
      go: retry,
      // Never checked yet.
      first: "还有一件事：Coinflow要核实你的身份",
      firstLine: "第一次付款前必须完成。你的钱会先留在这里，很安全。",
      firstGo: "打开表单",
      // The form was finished, and then Coinflow couldn't be asked what came of it.
      unasked: {
        title: "我们还联系不上Coinflow",
        line: "所以还不知道你的核实结果。你的钱会先留在这里，很安全。",
        go: retry,
      },
    },
    tax: {
      title: "还有一件事：税务表格",
      line: taxFirst,
      go: "去填写",
      fix: "你的税务表格需要修改",
      fixLine: "表格里有些内容不对。修改好之前，你的钱会先留在这里。",
      fixGo: "去修改",
    },
    // Nothing worked before the 10th, so this payday pays them nothing. `small` is the title for someone owed less than we pay out.
    "next-time": {
      title: (next: string) => `从${next}起付款给你`,
      small: (next: string) => `你的下一个付款日是${next}`,
      // While payday is paused or a statement is late, so no day is sure.
      unsure: "你的钱会先留在这里",
      line: (day: string) => `你添加银行账户或钱包时，已经赶不上${day}的付款。你的钱是安全的。`,
    },
    small: {
      title: (least: string) => `应付金额达到${least}后付款`,
      line: (amount: string) => `目前应付给你${amount}。在那之前会留在这里。`,
    },
    "pay-no": {
      title: "Coinflow两次拒绝了给你的付款",
      line: "你的钱在我们这里很安全。Ruken的工作人员会向Coinflow询问原因，我们会在下一个付款日重试。",
    },
    ready: { title: (day: string) => `${day}起付款`, line: "你什么都不用做。" },
  },
  /** All that others in a split are told about someone. Why, when it isn't a missing bank or wallet, is nobody else's to know. */
  others: { noWay: (name: string) => `等待${name}添加银行账户或钱包`, waits: (name: string) => `${name}的份额待发放` },
  // Money held while a person at Ruken looks. That person picks one of these reasons, and writes nothing to them: the keys are `HOLD_REASONS`.
  held: {
    title: (amount: string) => `${amount}正在等我们核查`,
    why: (reason: string) => `原因：${reason}`,
    reasons: {
      plays: "我们正在核查这个月的游玩记录。",
      studio: "我们正在核查这个工作室的一些情况。",
      check: "有些付款由我们人工核查。这是其中一笔。",
    },
    line: "如果没有问题，这笔钱会回到应付给你的金额里。如果游玩记录是假的，这笔钱会回到制作者分成池。",
    creator: "这是创作者收入。如果游玩记录是真的，钱会回到应付给你的金额里。",
    creatorFake: (amount: string) => `我们查看过了，游玩记录不是真的。你不会因此得到这${amount}。`,
    paid: (amount: string) => `我们查看过了，没有问题。${amount}已回到应付给你的金额里。`,
    fake: (amount: string) => `我们查看过了，游玩记录不是真的。${amount}已回到制作者分成池。`,
  },
  earned: {
    title: "你的收入",
    back: "返回你的收入",
    home: "返回创作者工作室",
    homeName: "创作者工作室",
    total: "你赚到的",
    line: "开启创作者分成池的制作者，会在你的粉丝片段和直播为他们带来玩家时付钱给你。",
    year: "今年已付款",
    payments: (n: number) => counted(n, { other: "#笔付款" }),
    all: "你在Ruken上做的一切",
    atLeast: (n: number) => counted(n, { other: "#位或更多玩家" }),
    from: (month: string) => `${month}的钱从哪里来`,
    clips: "粉丝片段",
    streams: "直播",
    brought: (players: string) => `带来了${players}`,
    "players-back": (players: string) => `${players}拿回了付款`,
    "players-again": (players: string) => `${players}的付款最终又到账了`,
    waits: (amount: string) => `${amount}待发放，因为新玩家还可以拿回付款。`,
    held: "待核查的钱",
    studio: "工作室",
  },
  statements: {
    title: "对账单",
    none: "还没有对账单",
    older: "更早的月份",
    open: "打开",
    openOne: (month: string) => `打开${month}的对账单`,
    openOf: (month: string, studio: string) => `打开${studio}在${month}的对账单`,
    final: (month: string) => `${month} · 已最终确定`,
    paid: (month: string, day: string) => `${month} · 已于${day}付款`,
    waits: (month: string) => `${month} · 你的份额待发放`,
    part: (month: string) => `${month} · 你的部分份额待发放`,
    fake: (month: string) => `${month} · 有钱回到了制作者分成池`,
  },
  statement: {
    /** The browser's title for one. */
    tab: (month: string, studio: string) => `${month} · ${studio}`,
    final: (day: string) => `已于${day}最终确定。`,
    coming: (day: string) => `${day}起付款。`,
    paid: (day: string) => `已于${day}付款。`,
    overdue: paydayLate,
    made: (studio: string) => `${studio}赚到的`,
    total: (studio: string) => `${studio}的收入`,
    shared: "分配",
    /** The keys are the first part of a line's key. */
    lines: {
      sales: (n: number) => `售出附加内容 · ${counted(n, { other: "#笔" })}`,
      fees: "税款和付款手续费",
      ruken: (percent: string) => `Ruken留${percent}`,
      pool: (hours: number) => `制作者分成池 · 来自会员玩的${counted(hours, { other: "#小时" })}`,
      fans: (n: number) => `带来粉丝 · ${fans(n)}`,
      "fan-back": "有粉丝拿回了付款",
      dispute: "被发卡机构收回",
      "dispute-back": "发卡机构又退还了",
      fix: (month: string) => `对${month}的更正`,
      creators: (part: string, made: string) => `创作者分成池 · 最多为你的游戏收入（${made}）的${part}`,
      "creators-back": "创作者分成池调整",
    },
    /** What a line says when it's opened. A fix says the reason staff wrote. */
    more: {
      fees: "每笔付款的收款成本，以及其中的税款。",
      ruken: "在扣除税款和付款手续费后计算。",
      pool: "每位会员的那部分按各自玩的时长，分给玩过的游戏。没有玩任何游戏的会员的钱，按所有人的时长分配。",
      fans: "你带来的每位粉丝加入制作者分成池的钱，一半归你。",
      creators: "每款游戏的那部分，分给为它带来玩家的创作者。",
      "creators-back": "对之前某个月创作者收入的更改。",
      "fan-back": "那笔付款中你的部分也会退回。",
      dispute: "付款人向银行要求退款，并且拿回了钱。你的部分也会退回。",
      "dispute-back": "银行更改了决定，所以你的部分重新归你。",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`,
    you: (name: string) => `你（${name}）`,
    left: "已离开的人",
    waits: "你的份额待发放",
    part: "你的部分份额待发放",
    toBank: (end: string) => `现金转到你尾号${end}的银行账户`,
    toWallet: (end: string) => `USDC转到你尾号${end}的钱包`,
    paidBank: (end: string) => `已付到你尾号${end}的银行账户`,
    paidWallet: (end: string) => `已付到你尾号${end}的钱包`,
    below: "这个月低于零，所以会从以后的收入里扣除。谁都不用给我们付钱。",
    failed: "这份对账单没有加载出来",
    save: "保存为文件",
    saving: "正在保存",
    saveFailed: didntSave,
    file: {
      name: (month: string) => `ruken-收入-${month}.csv`,
      columns: { line: "项目", game: "游戏", amount: "美元", why: "原因" },
    },
  },
  // A question about one line, or about held money.
  ask: {
    go: "提问",
    title: "询问这一项",
    held: "询问这笔钱",
    heldMoney: "待核查的钱",
    label: "你的问题",
    hint: "输入你的问题",
    about: (line: string) => `询问${line}`,
    yours: (question: string) => `你问了：${question}`,
    line: "Ruken的工作人员会在你的工作室收件箱里回复。",
    send: "发送",
    sending: "正在发送",
    failed: didntSend,
    sent: "已发送。工作人员会在你的工作室收件箱里回复。",
    asked: "已提问 · 等待回答",
    answered: (when: string) => `Ruken已回答 · ${when}`,
    empty: "请先输入你的问题。",
    long: (most: number) => `请控制在${most}字以内。`,
    many: (most: number) => `每天最多可以提${most}个问题。这个请明天再问。`,
    late: (days: number) => `对账单最终确定后的${days}天内可以提问。现在已经过了期限。`,
    /** In the terminal, where each line has a number. */ which: (last: number) => `请选择第1到第${last}项中的一项。`,
  },
  pool: {
    line: "这笔钱付给用粉丝片段和直播为你的游戏带来玩家的创作者。",
    part: (percent: string) => `你的游戏收入的${percent}`,
    change: "更改创作者分成池",
    how: "占你的游戏收入的多少",
    save: "保存",
    ask: "询问所有人",
    needs: "需要所有分享收入的人先同意。",
    sharesAsked: "你正在就份额询问所有人。请等他们答复，或先撤回那次询问。",
    today: "你今天询问的人里，有人还没有答复。请明天再试。",
    leaving: "有一位分享收入的人正在关闭账号。请两周后再试。",
    same: "下个月的方案已经是这样了。",
    players: (n: number) => counted(n, { other: "#位玩家" }),
    few: "不到10位玩家",
    paid: (amount: string, n: number) => `付给${counted(n, { other: "#位创作者" })}${amount}`,
    clips: (count: string) => `${count}来自粉丝片段`,
    streams: (count: string) => `${count}来自直播`,
    brought: "带来的玩家",
    payout: "已付给创作者",
    most: "带来玩家最多",
    who: "我们统计的是：在创作者的片段或直播上点“开始玩”时，第一次接触这款游戏的玩家。他们要在30天内，以付费会员的身份玩满15分钟。",
    howShared: "如果某个月片段或直播没有带来任何人，那部分会转给另一边。如果两边都没有，就留在你的工作室。",
    limited: (part: string) => `这个月你在其他地方有亏损，所以创作者最多得到你整月收入的${part}。`,
    game: "一款游戏",
    title: "创作者分成池",
    off: "已关闭",
    split: "怎样分配",
    half: "各一半",
    parts: (clips: string, streams: string) => `粉丝片段${clips} · 直播${streams}`,
    wants: (name: string) => `${name}想更改创作者分成池`,
    first: "它会最先扣除，然后大家才分得各自的份额。在所有人同意之前，什么都不会改变。",
    from: (day: string) => `${day}起`,
    now: "现在",
    wanted: "申请改为",
    starts: (day: string) => `如果所有人都在本月同意，从${day}开始。`,
    shares: (day: string) => `${day}起的份额`,
    before: (day: string, part: string) => `从${day}起，${part}会先进入创作者分成池。`,
    stops: (day: string) => `从${day}起关闭。创作者会保留在那之前赚到的钱。`,
    agreed: (day: string) => `所有人都同意了从${day}起的这项更改。`,
    waiting: (names: string) => `已询问 · 等待${names}`,
    no: (name: string) => `你没有同意。什么都不会改变，${name}会看到你的答复。`,
    refused: (names: string) => `${names}没有同意，所以什么都不会改变。`,
    again: (day: string) => `你可以在${day}再次询问。`,
    ended: "你上次的询问已结束。它没有改变任何内容。询问会在7天后、你撤回时，或其中有人不能再被询问时结束。",
  },
  shares: {
    title: "谁有份额",
    row: (name: string, now: string) => `${name} · 现在${now}`,
    fresh: (name: string) => `${name} · 新加入`,
    you: "你",
    agreed: "所有人都同意了这些份额。要更改，需要所有人再次同意。",
    soon: (day: string) => `所有人都同意了。这些份额从${day}开始。在那之前，旧的份额保持不变。`,
    // An ask that is open while agreed shares haven't started yet.
    both: (day: string) => `所有人已同意的份额从${day}开始，而这些还在等待所有人同意。`,
    alone: "目前只有你。",
    aloneGo: "分享收入",
    change: "更改份额",
    see: "查看询问",
    asked: (names: string) => `已询问 · 等待${names}`,
    oldStay,
    // An ask that waits for the reader. It's the first row on Money.
    wants: (name: string) => `${name}想更改份额`,
    wantsLine: "需要所有人同意",
    look: "查看",
    saidYes: "你同意了",
    saidNo: "你没有同意",
    // For whoever asked. It never says which of the two it was, or why someone can't be in it.
    ended: "你上次的询问已结束。它没有改变任何内容。询问会在你撤回时，或其中有人不能再被询问时结束。",
    // Who can see what on the public page. Only friends can, while the maker is under 18, and it isn't there without a game out and the maker's page up.
    // `now` and `later` start with one of `anyone` and `friends`, and take one of `each`, `named` and `share`.
    seen: {
      anyone: "任何人都",
      friends: (studio: string) => `目前只有${studio}的好友`,
      each: "每个人的份额",
      named: "你的名字和份额",
      share: "你的份额",
      now: (who: string, what: string, studio: string) =>
        `${who}可以在${studio}的收入页面上看到${what}，但绝不会看到金额。`,
      later: (who: string, what: string, studio: string) =>
        `有游戏上线并且自己的页面公开后，${studio}就会有收入页面。${who}可以在那里看到${what}，但绝不会看到金额。`,
      // For someone under 18 who is asked.
      member: `你在那里显示为“${teamMember}”，不会显示名字。`,
    },
  },
  // How you're paid. None of it shows while nobody can be paid.
  ways: {
    title: "你的收款方式",
    line: "请选择一种方式。10日之前所做的更改，适用于当月的付款日。",
    bank: (end: string) => `现金转到你尾号${end}的银行账户`,
    wallet: (end: string) => `USDC转到你尾号${end}的钱包`,
    here: "你的份额会付到这里。由Coinflow发出。",
    said: "你的银行拒绝了",
    change: "更改",
    cash: "现金",
    usdc: "USDC",
    toBank: (end: string) => `转到你尾号${end}的银行账户`,
    toWallet: (end: string) => `转到你尾号${end}的钱包`,
    noBank: "还没有银行账户",
    noWallet: "还没有钱包",
    noWalletTitle: "还没有USDC钱包",
    noWalletLine: "请先添加一个。",
    addBank: "添加银行账户",
    addWallet: "添加钱包",
    changeBank: "更改银行账户",
    changeWallet: "更改钱包",
    set: (day: string, way: string, next: string) => `${day}的付款方式已经确定：${way}。现在更改会从${next}开始生效。`,
    next: "你的下一笔收款",
    inBank: (amount: string) => `${amount}付到你的银行账户`,
    inUsdc: (amount: string) => `${amount}的USDC`,
    nothing: "还没有：添加银行账户或钱包后，才能发放你的份额",
    // How a payday that is already set is made, inside `set`.
    setBank: "现金转到你的银行账户",
    setWallet: "USDC转到你的钱包",
    walletSaid: "付款没有到达你的钱包",
    save: "保存",
    saving: "正在保存",
    failed: didntSave,
    saved: (day: string) => `已保存。我们从${day}起用这种方式付款给你。`,
  },
  // These three messages also appear on Money or a statement. The rest of each group lives in ../moneypages.
  add: { gone: "你已退出登录，所以什么都没有保存。请登录后重试。" },
  answer: { stuck: "这次询问中有人正在关闭账号，所以无法完成。" },
  tax: { done: "税务表格已完成" },
  fans: {
    title: "带来粉丝",
    go: "你的链接",
    line: (studio: string) =>
      `有人通过你的链接加入Ruken后，12个月内无论玩什么，其加入制作者分成池的钱有一半归${studio}。`,
    row: "分享你的链接。",
    beta: "现在加入的粉丝，从第一次付款开始计算。",
    link: "你的链接",
    share: "分享你的链接",
    shareName: "你的链接",
    message: (studio: string) => `通过${studio}的链接加入Ruken`,
    address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "还没有粉丝",
    noneLine: "把链接放在你的玩家会看到的地方：你的itch.io页面、视频和帖子。",
    noGame: "你有游戏上线并且自己的页面公开后，你的链接就能用了。",
    brought: "你带来的粉丝",
    count: fans,
    from: "通过你的链接加入",
    inMonth: (amount: string, month: string) => `${month}得到${amount}`,
    months: "每月明细",
    ends: "第一位粉丝的12个月结束",
    ended: (n: number) => `仍在计算 · ${counted(n, { other: "#位粉丝的12个月已结束" })}`,
    rule: "这笔钱来自制作者分成池，绝不向粉丝收取。已经是会员的人不计算在内。",
    who: "你会看到有多少人加入，但绝不会看到是谁。",
  },
  // One line each, on pages that have words of their own.
  home: {
    title: "收入",
    none: "还没有收入",
    soFar: (month: string, amount: string) => `${month}至今：${amount}`,
    asked: "份额更改在等你答复",
  },
} satisfies MoneyWords;

export { connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember };
