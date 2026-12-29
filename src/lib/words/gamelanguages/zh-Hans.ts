import type { LanguagesWords } from "./shape.ts";

// The words of the page where makers add languages for their own game, and of the check on one by a person at Ruken.
// A language is always named as it calls itself: Français.
export const words = {
  locale: "zh-Hans",
  title: "语言",
  lede: "你添加语言后，玩家会看到用他们的语言写的页面。",
  add: "添加语言",
  english: { name: "英语", line: "你写的文字 · 页面和商店", pill: "原文" },
  foot: { ai: "AI翻译要经过你检查才会显示。每次更改都和其他更改一样要审核。", own: "我们审核后，玩家才会看到新语言。每次更改都和其他更改一样要审核。" },
  tile: (on: number, all: number) => all === 1 ? "让你的页面有更多语言" : `页面已有${on}/${all}种语言`,
  failed: "你的语言没有加载出来", connection: "请检查Wi-Fi或移动数据，然后重试。",
  gameOff: "你的游戏已从Ruken下架，所以没人能审核。请先重新上架。",
  state: { draft: "未完成", waiting: "等待审核", sent_back: "已退回", live: "已在页面上" },
  row: {
    done: "全部完成 · 你已检查", translating: "我们的AI正在翻译你的页面…", look: "检查一遍", write: "去写",
    ai: (n: number) => `由AI翻译 · ${n}行等你检查`, blank: (n: number) => `${n}行等你来写`,
    aiFailed: (n: number) => `我们的AI没有完成 · ${n}行等你来写`, fresh: (n: number) => `有${n}行新文字还没有这种语言`,
    seen: "你已全部检查", send: "你已全部检查 · 请提交审核", back: "看看原因，然后重新提交",
  },
  card: {
    find: "查找语言", none: "没有这个名字的语言。换一个试试。",
    line: { ai: "我们的AI会翻译你的页面。你检查后，玩家才会看到。", own: "每一行由你来写。我们审核后，玩家才会看到。" },
    yes: (name: string) => `添加${name}`, pick: "添加语言", busy: "正在添加",
  },
  look: {
    title: { ai: (name: string) => `检查${name}`, own: (name: string) => `写${name}` },
    ai: (done: number, all: number) => `这些是我们的AI写的。读着不对的地方请改正。已检查${done}/${all}。`,
    own: (done: number, all: number) => `用你的玩家平时说话的方式来写每一行。已完成${done}/${all}。`,
    live: (all: number) => `已在你的页面上。全部${all}行你都检查过了。`,
    liveNew: (n: number) => `已在你的页面上。有${n}行新文字还没有这种语言，所以玩家看到的是英语。`,
    waiting: "等待审核。审核后，我们会在工作室收件箱里通知你。",
    right: "没问题", change: "修改", write: "去写", wrote: "由你撰写", nothing: "还没有内容", save: "保存", cancel: "取消", saving: "正在保存",
    says: (name: string, line: string) => `${name}：${line}`,
    left: (n: number) => `还有${n}行要检查`, leftOwn: (n: number) => `还有${n}行要写`, send: "提交审核", sending: "正在提交",
    sent: (name: string) => `已提交。我们审核后，玩家就会看到${name}。`, asked: "正在等待所有者批准。你仍然可以更改。",
    again: "让我们的AI翻译其余部分", aiFailed: "我们的AI没有完成。请写完缺少的行，或让它再试一次。", why: "我们退回的原因",
  },
  off: {
    ask: (name: string) => `从你的页面移除${name}？`, button: (name: string) => `从你的页面移除${name}`,
    line: (name: string) => `使用${name}的玩家会看到英语页面。你写的内容会保留在这里，随时可以重新添加。`,
    yes: "移除", keep: "保留", busy: "正在移除", done: (name: string) => `已从你的页面移除${name}`,
  },
  remove: { button: "删除这种语言", change: "删除你的更改", line: "你写的内容无法恢复。", keep: "保留" },
  wrong: {
    missing: "你的游戏还没有这种语言。", pick: "请从列表中选择语言。", twice: (name: string) => `你的游戏已经有${name}了。`,
    nothing: "你的游戏还没有可翻译的文字。请先写上游戏介绍。", words: "请只用普通文字。", empty: "请先写这一行。",
    long: (most: number) => `请控制在${most}字以内。`, changed: "你在这里时，内容有了变化。请重新加载页面。", nothingToSend: "没有可提交的更改。请先更改。",
    left: (n: number) => `还有${n}行要检查。`, notSent: "请先把你的游戏提交审核。", often: "我们的AI今天为这款游戏翻译了很多内容。请自己写这些行，或明天再试。",
    noAi: "我们的AI还不能翻译。请自己写这些行。", notOn: "你的页面上没有这种语言。", onlyTakeOff: "没有可删除的更改。请改为从你的页面移除这种语言。",
    failed: "操作没有成功。请重试。", gameOff: "你的游戏已从Ruken下架。请先重新上架。",
  },
  // The check by a person at Ruken.
  check: {
    english: "英语", now: "玩家现在看到的",
    ask: (name: string) => `请把每一行和旁边的英语对照着读。${name}说的是同样的意思吗，有没有粗俗的内容？`, count: (n: number) => `${n}行待审核`,
  },
} satisfies LanguagesWords;
