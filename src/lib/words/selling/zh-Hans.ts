import type { Counted } from "../counts.ts";
import type { SellingWords } from "./shape.ts";

// Every word a maker reads about extras, achievements and the Ruken kit, and the words of the check on them.
// Prices, days and percents come in already written for the person's language.
const connection = "请检查Wi-Fi或移动数据，然后重试。";
const change = "更改";
const checked = "更改要经过审核，玩家才会看到。";
const send = "提交审核";
const asked = "审核后，我们会在工作室收件箱里通知你。";
const letters = (used: number, most: number) => `${used}/${most}字。`;
const step = (now: number, all: number) => `第${now}个问题，共${all}个`;

export const words = {
  copy: "复制", change, connection, back: "返回", next: "下一步", later: "以后再完成", send, letters, step,
  failed: "操作没有成功。请重试。", missing: "找不到这项内容。", wait: "请等一分钟再试。",
  state: {
    draft: "未完成", waiting: "等待审核", sent_back: "已退回", live: "已上线", retired: "已停用",
    in_store: "在商店里", over: "赛季已结束", off: "已从商店下架",
  },
  goOn: (question: number) => `从第${question}个问题继续`,
  store: {
    title: "商店", add: "添加附加内容",
    line: (game: string) => `玩家可以为《${game}》购买的东西。你可以随时把某一份从商店下架；买过的人都会保留它。`,
    empty: "商店里还没有东西", emptyLine: "出售更多关卡、新模式或赛季通行证。玩家买一次就能一直保留。",
    tile: (selling: number, waiting: number) => `商店里有${selling}份${waiting ? ` · ${waiting}份等待审核` : ""}`,
    noRefunds: "玩家购买附加内容后不能退款，所以每一份放进商店前我们都会审核。",
    notOpen: "购买功能开放后，玩家就会看到你的商店。", ruken: "我们正在查看举报，你的商店暂时关闭。",
    gameOff: "你的游戏已从Ruken下架，所以商店也关闭了。请先重新上架游戏。",
    failed: "你的商店没有加载出来", sold: (count => `已售${count}份`) as Counted, yours: (amount: string) => `扣除手续费后你得${amount}`, fresh: "新", unnamed: "还没有名字", full: "一款游戏最多有20份附加内容。",
    until: (day: string) => `直到${day}`,
  },
  kinds: {
    keep: { name: "永久内容", line: "关卡、模式、帽子。买一次，永久拥有。" },
    pass: { name: "赛季通行证", line: "到你选的那天为止，你添加的所有内容。买一次，不会自动续费。" },
  },
  extra: {
    kind: "你要卖什么？", untilWhen: "到哪一天为止？", otherDay: "其他日期",
    passLine: (day: string) => `在${day}之前（含当天）你添加的所有内容都包含在通行证里。那天之后，买过的人会全部保留。`,
    name: "它叫什么？", nameHint: "玩家会在你的商店里看到这个名字。", code: "它的代码：",
    says: "玩家会得到什么？", picture: "添加图片", newPicture: "更换图片", noPicture: "移除图片", none: "没有图片",
    price: (name: string) => `${name}卖多少钱？`, youGet: (cut: string) => `你大约得到${cut}`,
    cut: (cut: string, price: string) =>
      `每卖出一份${price}的，你大约得到${cut}。会先扣除银行卡手续费和税款，然后你得70%。以后可以更改价格。`,
    last: "检查一遍，然后提交", lastLine: "玩家购买附加内容后不能退款，所以放进商店前会有真人检查它能不能用。",
    rows: { kind: "类型", name: "名字", says: "玩家会得到什么", picture: "图片", price: "价格", lastDay: "最后一天" },
    waiting: (name: string) => `${name}正在等待审核`, asked, toStore: "返回商店", checked, sentBack: "我们退回的原因", change: "你的更改",
    off: "从商店下架", offAsk: (name: string) => `把${name}从商店下架？`, offYes: "下架", offNo: "保留",
    offLine: (count: number) => `之后谁都不能再购买。${count === 0 ? "" : `买过的${count}人会保留它。`}你可以随时重新放回商店。`,
    offDone: (name: string) => `${name}已从商店下架。`, on: "重新放进商店",
    remove: "删除这份附加内容", removeAsk: "删除这份附加内容？", removeChange: "删除这次更改", removeChangeAsk: "删除这次更改？",
  },
  wrong: {
    kind: "请选择你要卖什么。", lastDay: "请选择从今天起一年以内的日期。", name: "请起一个1到40个字的名字。",
    code: "代码只能有小写字母、数字和连字符，最多40个。", codeUsed: "你的游戏已经在用这个代码。请换一个名字或代码。",
    noCode: "这个名字里没有A到Z的字母，也没有数字，无法生成代码。请自己写一个代码，例如frog-island。",
    codeSent: "提交审核后代码就不能更改了，因为你的游戏可能会用到它。",
    says: "请说明玩家会得到什么，最多300个字。", price: (prices: string) => `请选择以下价格之一：${prices}。`,
    noChange: "没有可删除的更改。要把这份附加内容从商店下架，请使用take-off。",
    onlyRetire: "没有可删除的更改。已经上线过的成就不能删除，只能停用。",
    notOut: "还没有人能达成它，所以请直接删除。", retired: "它已停用，所以不能更改。",
    how: "请说明怎样达成，最多80个字。", secret: "在玩家达成之前要隐藏它吗？请选择是或否。",
    unfinished: "请先回答所有问题。", nothingToSend: "没有可提交的更改。请先更改。", notSent: "请先把你的游戏提交审核。",
    changed: "你在这里时，内容有了变化。请重新加载页面。",
  },
  achievements: {
    title: "成就", add: "添加成就", starting: "新成就", line: "玩家达成成就时，你的游戏会告诉Ruken。请把成就代码复制到你的游戏里。",
    empty: "还没有成就", emptyLine: "给玩家一个目标，例如“收集100枚金币”。玩家做到时，你的游戏会告诉Ruken。",
    closed: "你还不能把成就提交审核。你制作的内容已保存。",
    gameOff: "你的游戏已从Ruken下架，所以没人能审核。请先重新上架游戏。",
    tile: (live: number, waiting: number) => `${live}个已上线${waiting ? ` · ${waiting}个等待审核` : ""}`,
    full: "一款游戏最多有100个成就。已停用的不计算在内。", failed: "你的成就没有加载出来", have: "达成", fresh: "新", secret: (name: string) => `隐藏成就：${name}`,
    secretLine: "玩家达成后才会显示", kept: "已达成的玩家会保留它", how: "你的游戏怎样告诉Ruken",
    name: "它叫什么？", code: "它的代码：", codeLine: "玩家达成时，你的游戏会发送这个代码。",
    earn: (name: string) => `玩家怎样达成“${name}”？`, earnHint: "玩家会在名字下方看到。",
    hide: (name: string) => `在玩家达成之前隐藏“${name}”？`, hideYes: "是，隐藏它",
    hideYesLine: "玩家达成之前，看到的是“隐藏成就”。", hideNo: "不，显示它", hideNoLine: "玩家会看到它的名字和达成方式。",
    share: (percent: string) => `${percent}的玩家已达成。`, rows: { name: "名字", how: "达成方式", secret: "隐藏", code: "代码" },
    isSecret: "是，玩家达成后才会显示", isShown: "否，玩家可以看到", checked, asked, waiting: (name: string) => `${name}正在等待审核`,
    retire: "停用这个成就", retireAsk: (name: string) => `停用${name}？`,
    retireLine: "已达成的玩家会保留它。其他人不能再达成。你无法恢复它。", retireChange: "你对它的更改也会被删除。", retireYes: "停用", retireNo: "保留",
    toRoom: "返回成就", remove: "删除这个成就", removeAsk: "删除这个成就？", removeChange: "删除这次更改", removeChangeAsk: "删除这次更改？",
  },
  kit: {
    title: "Ruken工具包", line: "供你的游戏使用的小组件。添加一行代码，然后使用你需要的部分。", guide: "指南",
    guideTo: (piece: string) => `指南：${piece}`, tile: "成就、购买卡片", tileClosed: "购买卡片、暂停和声音",
    failed: "你设置的内容没有加载出来", first: "请把它放在你的游戏脚本之前。", setUp: (count: number) => `已设置${count}个。`,
    achievements: "玩家达成时，你的游戏会发送一行代码。", card: "购买卡片", cardLine: "在游戏里打开你的商店。",
    events: "数据里的事件", eventsLine: "告诉我们关卡何时开始和结束，看看玩家在哪里停下来。",
    lines: {
      earn: "把它放在玩家达成成就的地方。", buy: "把它放在游戏里的购买按钮上。付款前，Ruken会先询问玩家。",
      owns: "玩家拥有后，它为true。在Ruken答复之前，它是false，所以每次需要知道时都要询问。", event: "把它放在事情发生的地方。", stat: "以整数形式发送分数或时间。",
      onpause: "paused为true时，请暂停你的游戏。", onmute: "muted为true时，请关闭声音。你的游戏有了这行代码后，Ruken会显示“声音”按钮。",
    },
    example: (code: string) => `${code}是例子。请换成你自己的代码。`,
    awardCodes: "查找每个成就的代码", extraCodes: "查找每份附加内容的代码", pauses: "暂停和声音",
    pause: "如果Ruken暂停时你的游戏不停下来，它会在菜单后面继续运行。",
    add: "添加", stat: "最佳分数或时间", event: "发生的事件", name: "它是什么？",
    lower: "越低越好", higher: "越高越好", stop: "停止", stopped: "已停止",
    full: "一款游戏最多有20个统计项和事件，包括你已停止的。", closed: "你还不能添加统计项和事件。",
    yours: "你的统计项和事件", better: "哪种更好？", toOne: (does: string, name: string) => `${does}：${name}`, stopAsk: (name: string) => `停止${name}？`,
    stopLine: "不会再为它保存新内容。它的数据会留在“数据”里，你可以重新开始。", keep: "继续", again: "重新开始",
  },
  numbers: {
    most: "达成最多", rarest: "最稀有", stats: "最佳分数和时间", events: "你的游戏里发生的事",
    people: (shown: string) => `${shown}人`, times: (shown: string) => `${shown}次`, middle: (value: string) => `中位数是${value}`,
    none: "还没有内容", earned: "你的收入", fees: "来自附加内容，已扣除手续费",
  },
  // The check by a person at Ruken, and one game's store turned off.
  check: {
    extra: "附加内容", achievement: "成就", language: "语言", edition: "版本", locked: "已锁定", unlocked: "已解锁", now: "目前在商店里", waiting: "等待中",
    play: "先在附加内容锁定时玩，再在解锁后玩。", earn: "请在游戏里达成它。游戏发送代码时会显示提示。",
    editionPlay: "请从头玩这个版本。留意回答里没有提到的内容。",
    editionRows: { says: "玩家看到的文字", age: "年龄", files: "它的文件", content: "制作者说明的内容", scan: "我们的扫描结果" },
    editionPlays: { live: "它的文件就是玩家现在玩的。只有文字或回答有更改。", waiting: "玩家还没有这些文件。" },
    editionBytes: (size: string) => `共${size}`, newFiles: "它的文件",
    letInVersion: { new: (name: string) => `让${name}通过？玩家可以马上选择它。`, change: (name: string) => `让${name}的更改通过？玩家会马上看到。` },
    plays: { live: "这是玩家现在玩的版本。", waiting: "这是等待审核的版本。游戏还没有上线。" },
    // True of one that players can't see yet, too: its game may not be out, or its maker took it out of the store.
    letIn: { new: (name: string) => `让${name}通过？你的同意会立即生效。`, change: (name: string) => `让${name}的更改通过？你的同意会立即生效。` },
    noKit: "这款游戏没有使用Ruken工具包。", why: "为什么退回？", note: "告诉制作者更多", accepted: "已通过。",
    returned: "已退回。我们已通知制作者。", reason: "请选择原因。", old: "制作者更改了它。请查看新的内容。",
    noGame: "这款游戏还没有可玩的版本，所以它暂时不能通过。请退回，或等待游戏文件。",
    closed: "Ruken还不接受成就。它可以先等着，你也可以退回。",
    over: "这个赛季已经结束。请退回，让制作者重新选择最后一天。",
  },
  off: {
    title: "商店", go: "关闭它的商店", ask: (game: string) => `关闭《${game}》的商店？`,
    line: (game: string, maker: string) => `在重新开启之前，谁都不能开始购买《${game}》的附加内容。已经开始的付款仍然可以完成。` +
      `玩家会保留买过的东西，游戏也不会下架。` +
      `${maker}会看到：“我们正在查看举报，你的商店暂时关闭。”`,
    why: "为什么？", by: (who: string, when: string) => `商店已关闭 · 由${who}操作 · ${when}。玩家会保留买过的东西。`, on: "开启它的商店",
  },
} satisfies SellingWords;
