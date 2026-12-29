// The pages and server replies that need more than Money and statements.
import { words as money, connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember } from "../money/zh-Hans.ts";
import type { MoneyPageWords } from "./shape.ts";

const starts = "新份额从所有人同意后的下个月开始。";
const feesFirst = "会先扣除税款和付款手续费。";

export const words = {
  ...money,
  shares: {
    ...money.shares,
    edit: {
      title: "更改份额", line: (studio: string) => `${studio}的收入怎样分配。${starts}`,
      now: (percent: string) => `现在${percent}`, share: (name: string) => `${name}的份额，按百分比`,
      add: "添加一个人", address: "对方的Ruken地址", addGo: "添加", remove: (name: string) => `移除${name}`,
      right: "合计100%", over: (total: number, off: number) => `合计${total}%。请减少${off}%。`, under: (total: number, more: number) => `合计${total}%。请再增加${more}%。`,
      instead: "你已经询问过了。如果再次询问，新的询问会取代它，其他所有人都要重新答复。",
      go: "询问所有人", sending: "正在询问", failed: didntSend,
    },
    waiting: {
      title: "正在等待所有人", yes: "同意", none: "等待中", no: "没有同意",
      refused: (name: string) => `${name}没有同意，所以旧的份额保持不变。请和${name}谈谈，然后再次询问。`, back: "撤回", again: "再次询问",
      // Until the person who said no can be asked again.
      wait: (names: string, day: string) => `${names}没有同意，所以旧的份额保持不变。你可以在${day}再次询问。`,
      againLine: "如果你再次询问，其他所有人都要重新答复。",
    },
    wrong: {
      whole: "请使用1到100的整数。", nobody: "你不能添加这个人。请检查地址。", oneOf: "其中有一个人不能添加。请检查地址。", sum: "所有份额加起来必须是100%。", twice: "对方已经在列表里了。",
      full: (most: number) => `最多${most}人可以分享一个工作室的收入。`, same: "现在的份额就是这样。请先更改其中一个。",
      open: "你上次的询问有了变化。请先查看。", many: "你这一小时更改份额的次数太多了。请稍等一会儿再试。",
      wait: (names: string, day: string) => `${names}没有同意。你可以在${day}再次询问。`,
      today: (names: string) => `你今天已经询问过${names}。你可以明天再次询问。`,
      fresh: (most: number) => `每天最多可以询问${most}位新的人。请移除一个人，或明天再询问。`,
      leaving: "有一位分享收入的人正在关闭账号，所以份额暂时不能更改。请两周后再试。",
      pool: "你正在就创作者分成池询问所有人。请等他们答复，或先撤回那次询问。",
      over: "这次询问已结束，所以你的答复不能更改了。", changed: "有人刚刚更改了答复。请先查看，再重新询问。",
    },
  },
  // One ask, as each person in it reads it. Some have never made a game. `today` shows while nobody can be paid.
  answer: {
    title: (name: string) => `${name}想更改份额`, line: (studio: string) => `这会改变谁能分得${studio}的收入。新份额从所有人同意后的下个月开始。在那之前，什么都不会改变。`,
    what: (studio: string) => `${studio}在Ruken上制作游戏。份额就是你在这些游戏收入中的那一部分。`,
    // The names of the list, and how a row is read out. Once the new shares count, or newer ones do, the first of the two isn't "now".
    list: "现在和之后的份额", listPast: "之前和之后的份额",
    from: (before: string, after: string) => `${before} → ${after}`, same: (percent: string) => `${percent}，不变`,
    fromSaid: (before: string, after: string) => `现在${before}，之后${after}`, fromSaidPast: (before: string, after: string) => `之前${before}，之后${after}`,
    today: nobodyPays, lose: "你将不再有份额。",
    // Nobody can say yes to it, or ask again, until that person keeps their account after all.
    ...money.answer,
    yes: "可以，我同意", no: "不同意，保持原样", sending: "正在发送", failed: didntSend,
    saidYes: (names: string) => `你同意了。正在等待${names}。`, saidNo: (name: string) => `你没有同意。旧的份额保持不变，${name}会看到你的答复。`,
    change: "更改我的答复", agreed: (day: string) => `所有人都同意了。这些份额从${day}开始。`,
    replaced: "更新的份额已取代这些份额。",
    // For everyone in it, whoever took it back. It also ends when someone in it closes their account, and then their share can change.
    gone: "这次询问已结束。它没有改变任何内容。",
  },
  add: {
    title: "把钱付到哪里？", done: "你的收款方式", bank: "银行账户", wallet: "USDC钱包",
    bankLine: "由Coinflow负责付款并保存你的银行资料。我们只保存账号的最后4位数字和你银行所在的国家。", form: "Coinflow的银行账户表单",
    // The bank's numbers are typed on Coinflow's own page, which opens inside ours.
    formLine: "请在Coinflow的表单里输入你的银行资料。它也会在那里核实你的身份。", open: "打开Coinflow的表单", opening: "正在打开", close: "关闭表单", noPad: "这个表单不能用手柄操作。请使用触屏、鼠标或键盘。", down: `Coinflow的表单没有加载出来。${connection}`,
    checking: "Coinflow正在核实", unfinished: "Coinflow的表单还没有填完，所以没有保存银行账户。准备好后请重新打开。",
    // The form was finished, and then Coinflow couldn't be asked which bank it was.
    notSaved: "我们联系不上Coinflow，所以你的银行账户还没有保存。请重试。",
    // The form gave a bank that a pay couldn't get to. Only the press uses it again.
    refused: "上次那家银行拒绝了付款。请添加另一个账户，或再试一次。", tryAgain: "再试这个银行账户",
    walletRefused: "上次付款没有到达这个钱包。请添加另一个，或再试一次。", tryWallet: "再试这个钱包",
    // The form gave a bank from before, and they chose another way after it.
    older: (end: string) => `你以前用过尾号${end}的银行账户。要我们再次付到那里吗？`, useIt: "使用这个账户",
    ...money.add,
    walletLine: "我们保存这个地址，以便付款给你。负责付款日的Ruken工作人员只能看到它的末尾。",
    usdc: "USDC是数字货币。1 USDC的设计价值是1美元。",
    twice: "请核对两遍。付到错误地址的钱无法收回。", network: (network: string) => `它必须是${network}上的USDC钱包。`,
    address: "你的USDC钱包地址", walletWrong: "钱包地址好像不对。请检查后重试。",
    yours: isItYours, yes: "是我的", no: "不是，去更改",
    saved: "已保存", bankFrom: (day: string, end: string) => `从${day}起，我们付款到尾号${end}的银行账户。`, walletFrom: (day: string, end: string) => `从${day}起，我们付款到尾号${end}的钱包。`,
    bankTax: (end: string) => `收到税务表格后，你的份额会付到尾号${end}的银行账户。`, walletTax: (end: string) => `收到税务表格后，你的份额会付到尾号${end}的钱包。`,
    told: "我们也在你的工作室收件箱里通知了你。", finish: "完成", later: "以后再说",
  },
  // Before a way to be paid is saved.
  sure: {
    title: "是你本人吗？", line: "这会更改你的收款方式，所以我们要先核实。", formLine: "这个表单决定钱付给谁，所以我们要先核实。", yoursLine: "你确认后，我们就能付款到这个钱包，所以要先核实是你本人。", password: "你的密码", code: (end: string) => `我们发到尾号${end}手机的6位数字`,
    // A phone number that may have a new owner gets no code. It goes to the email they pay with, or nowhere.
    emailCode: "我们发到你邮箱的6位数字", sent: "我们已发送验证码。", sentAgain: "我们发送了新的验证码。请使用最新的。", unsent: "我们现在无法给你发送短信验证码。请使用密码。",
    empty: "请先输入你的密码。", emptyCode: "请先输入全部6位数字。", checking: "正在验证", failed: `验证没有成功。${connection}`,
    wrongPassword: "这不是你的密码。请重试。", wrongCode: "数字不对。请重试。", text: "改用短信验证码", texting: "正在发送短信", usePassword: "改用密码",
    noText: "我们无法给你发送短信。请重试，或使用密码。", many: "尝试次数太多。请稍等一会儿再试。", old: "已经过了一段时间，所以我们要重新核实。", go: "继续",
  },
  tax: {
    title: "税务表格", line: "法律规定，我们付款给你之前需要这份表格。", short: taxFirst, where: "你在哪里纳税？", us: "美国", other: "其他地方",
    open: "打开表格", form: "税务表格", safe: "Ruken绝不会看到你的税号。", said: "你说的纳税地点",
    // The form came back, and nobody has said yet that it is done. Also when the company couldn't be asked.
    notDone: "我们还没有收到表格已完成的消息。如果你已经提交，请过一会儿再回来。如果没有，请重新打开。", down: `表格没有加载出来。${connection}`,
    ...money.tax, doneLine: "如果有任何变化，请在这里更改。", change: "更改", keep: "保持不变",
    // A form that was opened to change a done one, and then closed or sent. Nobody tells Ruken which.
    kept: "如果你没有提交新表格，旧表格仍然有效。",
    goesOn: "核查更改后的表格期间，我们会照常付款给你。",
  },
  // On the join page, from one maker's link.
  join: {
    from: (maker: string) => `你正在通过${maker}的链接加入。`,
    line: (maker: string) => `你支付会员费后，12个月内，你加入制作者分成池的钱有一半归${maker}。你不需要多付任何钱。`,
  },
  // Open to anyone. It never holds an amount.
  split: {
    title: (studio: string) => `${studio}的收入怎样分配`, address: (handle: string) => `ruken.io/@${handle}/money`,
    line: (address: string) => `任何人都可以在${address}看到这个页面。每个有游戏上线并且自己的页面已公开的工作室都有。它只显示份额，绝不显示金额。`,
    pool: (part: string) => `首先，${part}进入创作者分成池，付给用粉丝片段和直播带来玩家的创作者。剩下的这样分配：`,
    // While the maker is under 18.
    lineFriends: (studio: string, address: string) => `目前只有${studio}的好友可以在${address}看到这个页面。每个有游戏上线并且自己的页面已公开的工作室都有。它只显示份额，绝不显示金额。`,
    today: `${nobodyPays}这是正式上线后的做法。`,
    extra: "你购买附加内容时", fees: feesFirst, ruken: "Ruken",
    play: "会员玩游戏时", playLine: "扣除税款和付款手续费后，每份会员费的一半进入制作者分成池。每位会员的那部分按玩每款游戏的时长，分给对方玩过的游戏。",
    fan: "为Ruken带来新人的工作室，12个月内可以得到那位会员加入分成池的钱的一半。",
    inside: (studio: string) => `${studio}内部`, member: teamMember,
  },
  inbox: {
    pool: (name: string) => `${name}想更改创作者分成池`,
    earned: (month: string) => `你${month}的创作者收入`,
    final: (month: string) => `你${month}的对账单已最终确定`, made: (studio: string, amount: string) => `${studio} · ${amount}`,
    paid: (amount: string) => `我们已向你付款${amount}`, paidBank: (end: string) => `付到你尾号${end}的银行账户。银行可能需要一段时间才会显示。`, paidWallet: (end: string) => `付到你尾号${end}的USDC钱包`,
    bankNo: "你的银行拒绝了付款", walletNo: "付款没有到达你的钱包", noLine: (amount: string) => `你的${amount}在我们这里很安全。请解决问题，之后它会在下一个可以付款给你的付款日发出。`, noNext: "请解决问题，这样你才能收到下一笔付款。", fix: "去解决",
    changed: "你的收款方式已更改", changedBank: (end: string) => `现在是尾号${end}的银行账户。不是你本人操作？请立即更改密码，然后检查你的钱会付到哪里。`, changedWallet: (end: string) => `现在是尾号${end}的钱包。不是你本人操作？请立即更改密码，然后检查你的钱会付到哪里。`,
    confirm: isItYours, confirmLine: "在你确认之前，我们不会往那里付任何钱。", tax: "你的税务表格需要修改", taxLine: "修改正确之前，我们不能付款给你。",
    held: (amount: string) => `${amount}正在等我们核查`, heldPaid: (amount: string) => `我们查看过了。${amount}已回到应付给你的金额里`, heldFake: (amount: string) => `我们查看过了。${amount}已回到制作者分成池`,
    shares: (name: string) => `${name}想更改份额`, sharesLine: "需要所有人同意", look: "查看",
    agreed: "所有人都同意了新份额", agreedLine: (studio: string, day: string) => `${studio} · ${day}起`,
    answer: "Ruken回答了你关于收入的问题", about: (month: string, line: string) => `${month}对账单 · ${line}`,
  },
  /** A computer someone lets use their Ruken: on the page where they say yes, and what an older one is told. */
  computer: {
    reads: "它也能看到你的收入。",
    again: "这台电脑还不能看到你的收入。请输入npx @ruken/cli sign-in，然后按“是”，它就能看到了。",
  },
  /** On the delete card, for someone who is owed money or has earned some that isn't final. Never while nobody can be paid.
   *  `money` and `cant` promise no pay: for an account on hold, held money, a debt, and a check that failed. */
  leaving: {
    owed: (amount: string) => `我们应付给你${amount}。我们会先付款，然后删除你的账号。`, earned: "你有收入我们还没有付款。我们会先付款，然后删除你的账号。",
    after: (day: string) => `在${day}之前，你可以改变主意。在那之后，你的存档、评价和你买过的所有东西都会永久消失。`, noWay: "请先添加收款方式，否则我们不能付款给你。", add: "添加收款方式",
    ifNo: "如果之后你的银行拒绝付款，我们就不能付款给你。", ifWalletNo: "如果你的钱包地址有误，我们就不能付款给你。",
    taxFirst: "请先填写税务表格，否则我们不能付款给你。", tax: "打开税务表格",
    yoursFirst: "请先确认钱包是你的，否则我们不能付款给你。", yours: "查看你的钱包",
    checkFirst: "Coinflow必须先核实你的身份，否则我们不能付款给你。", check: "打开Coinflow的表单",
    // Once they have asked, only an account they keep can do any of the four.
    keepFirst: "要这样做，请先保留你的账号。",
    checking: "Coinflow正在核实你的身份。如果通过，我们会先付款给你，然后删除你的账号。",
    // The account goes then, paid or not: nothing keeps it longer.
    wait: (days: number) => `付款给你最多可能还需要${days}天。在那之后，即使我们没能付款给你，你的账号也会被删除。`,
    // For someone who is promised no pay, whose account still stays a while: for the people who share, for money we look at, or for a last pay that is on its way.
    late: (days: number) => `删除你的账号最多可能还需要${days}天。`,
    money: "这里有我们还没有付给你的钱。",
    cant: "我们现在不能付款给你。如果你删除账号，可能会拿不到这笔钱。",
    young: "在你年满18岁之前，我们不能付款给你。如果你删除账号，以后我们也不能付款给你。",
    sharers: "分享你工作室收入的人，到时也不再能从中获得收入。",
  },
  // The page that stands in for Coinflow's form where the money is pretend. Real makers never see it.
  testForm: {
    title: "测试表单", line: "在使用虚拟的钱期间，它代替Coinflow。请不要输入真实的银行账户。",
    end: "虚构银行账户的最后4位数字", story: "付款会怎样", stories: { fine: "顺利到账", refused: "银行拒绝", "back-late": "之后被退回" },
    check: "身份核实", checks: { passed: "已通过", waiting: "仍在核实", failed: "未通过" },
    save: "保存银行账户", only: "只提交身份核实", leave: "离开表单", wrong: "请输入4位数字。",
    taxLine: "在使用虚拟的钱期间，它代替税务表格。请不要输入真实的税号。", tax: "表格会怎样", taxes: { done: "已完成", fix: "需要修改" }, send: "提交表格",
  },
} satisfies MoneyPageWords;
