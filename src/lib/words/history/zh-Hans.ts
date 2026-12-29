import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

// The words of a studio's own rooms and of a game's history: who changed what, what it was before, and undoing it.
// The code puts who and what they did side by side: "Leo" + "更改了《Moss Runner》的简介".
export const words = {
  locale: "zh-Hans", ago: agoIn("zh-Hans", "刚刚"),
  /** The studio's own page, with its rooms beside Your games. */
  rooms: {
    back: "你的游戏", studio: (people: number, games: number) => `你的工作室 · ${people === 1 ? "只有你" : `${people}人`} · ${games}款游戏`,
    tile: "你的工作室", tileLine: "团队、助手和历史记录", tileOwn: "AI助手、密钥和历史记录", team: "团队", start: "只有你 · 创建有团队的工作室",
    asked: (names: string, n: number) => n ? `${names} · ${n}个邀请待答复` : names,
    helpers: "AI助手和密钥", keys: (n: number) => n === 0 ? "还没有密钥" : `${n}个密钥`, github: "从GitHub提交版本", history: "历史记录", historyLine: "更改了什么，由谁更改",
  },
  page: {
    title: "历史记录", lede: "所有人对你的游戏所做的更改，最新的在前。大多数可以由所有者撤销。", ledeOwn: "你的游戏的更改，最新的在前。大多数可以撤销。",
    kept: "每次更改会保留一年。语言和供玩家选择的版本还不在这里。", empty: "还没有更改", emptyLine: "你或你的团队所做的更改会显示在这里。", emptyOwn: "你所做的更改会显示在这里。",
    see: "查看", undo: "撤销", undone: "已撤销", more: "显示更多", moreFailed: "没有加载出来。请检查Wi-Fi或移动数据，然后重试。",
    seeOf: (title: string) => `查看：${title}`, undoOf: (title: string) => `撤销：${title}`,
  },
  /** `who` is a name or "You", and `what` is what they did. */
  who: { you: "你", left: "已离开团队的人", yours: "你的AI助手", of: (name: string) => `${name}的AI助手`, using: (key: string) => `使用“${key}”`, github: "GitHub" },
  parts: {
    name: "名字", one_line: "一句话介绍", about: "简介", kind: "游戏类型", facts: "游戏须知", other_websites: "网站", files: "游戏文件", age_rating: "年龄分级",
    release: "上线日期", page_look: "页面颜色", banner: "横幅", clips: "片段", pictures: "图片",
  },
  did: {
    part: (game: string, part: string) => `更改了《${game}》的${part}`, noBanner: (game: string) => `移除了《${game}》页面的横幅`,
    news: { added: (title: string) => `发布了动态“${title}”`, changed: (title: string) => `修改了动态“${title}”`, gone: (title: string) => `删除了动态“${title}”` },
    extra: {
      added: (name: string) => `在商店里添加了${name || "一份附加内容"}`, changed: (name: string) => `更改了${name || "一份附加内容"}`, price: (name: string) => `更改了${name || "一份附加内容"}的价格`,
      gone: (name: string) => `删除了${name || "一份附加内容"}`, off: (name: string) => `把${name}从商店下架`, on: (name: string) => `把${name}重新放进商店`,
    },
    award: { added: (name: string) => `添加了成就“${name}”`, changed: (name: string) => `更改了成就“${name}”`, gone: (name: string) => `删除了成就“${name}”`, off: (name: string) => `停用了成就“${name}”` },
    sent: (version: string | null, game: string) => version ? `提交了《${game}》的${version}版` : `把《${game}》提交审核`,
    used: (version: string, back: boolean) => `${back ? "回到" : "前进到"}了${version}版`,
    state: { draft: (game: string) => `添加了《${game}》`, taken_off: (game: string) => `从Ruken下架了《${game}》`, live: (game: string) => `在Ruken重新上架了《${game}》`, thrown_away: (game: string) => `删除了《${game}》` },
    joined: "加入了团队", undid: (whose: string, what: string) => `撤销了${whose}${what}`, yourOwn: "你的", their: (name: string) => `${name}的`, nobodys: "这项",
    /** What was undone, in few words. It comes after `yourOwn`, `their` or `nobodys`. */
    change: { extra: (name: string) => `${name || "附加内容"}更改`, price: (name: string) => `${name || "附加内容"}价格更改`, award: (name: string) => `“${name}”更改`, news: (title: string) => `“${title}”更改`, part: (part: string) => `${part}更改` },
  },
  line: {
    ok: (who: string) => `${who}同意了`, checked: "Ruken已审核", waits: "玩家还看不到", role: (role: string) => role, team: "可在“团队”里更改",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: { before: "更改前", after: "更改后", empty: "还没有内容", gone: "已删除", done: "完成", game: "游戏", inStore: "在商店里", outOfStore: "不在商店里", title: (change: string) => change, name: "名字", words: "文字内容", price: "价格", lastDay: "最后一天", how: "达成方式", secret: "隐藏", yes: "是", no: "否", update: "动态", colours: "颜色和标题字体", own: "Ruken自己的颜色" },
  undo: {
    ask: (change: string) => `撤销${change}？`, now: "玩家会马上看到之前的内容。恢复原样不需要审核。你的团队会在历史记录里看到。",
    nowOwn: "玩家会马上看到之前的内容。恢复原样不需要审核。",
    unsent: "玩家从未看到这次更改，所以对他们来说没有变化。", check: "之前的内容会留在这款游戏上，等你提交审核。在那之前，玩家看到的不变。",
    yes: "撤销", keep: "保留", busy: "正在撤销", failed: "没有撤销成功。请检查Wi-Fi或移动数据，然后重试。",
    done: "已恢复原样。", waits: "已恢复原样。请在这款游戏自己的页面上提交审核。",
  },
  wrong: {
    newer: "这项内容之后又有更改，所以不能在这里撤销。请先撤销最新的更改，或直接在游戏上更改。",
    sendYourself: "这个密钥可以更改你的游戏，但不能提交审核。请在工作室里查看新内容，并从那里提交。", many: "请等一分钟再试。", closed: "找不到。",
  },
  cli: { row: (id: number | null, title: string, line: string, undo: boolean) => `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · 可以撤销" : ""}`, none: "还没有更改。", undone: "已恢复原样。如果玩家已经看到那次更改，请把游戏提交审核。" },
} satisfies HistoryWords;
