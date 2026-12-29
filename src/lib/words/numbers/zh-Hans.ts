import type { Counted } from "../counts.ts";
import type { NumbersWords } from "./shape.ts";

/** Numbers in Studio: its cards, and the same rows as a spreadsheet. */
export const words = {
  locale: "zh-Hans",
  emptyLine: (game: string) => `有人玩《${game}》后，你会看到有多少人玩过，以及他们有没有再来。`,
  onLast: { "7d": (change: string) => `较上周${change}`, "28d": (change: string) => `较之前28天${change}`, "12m": (change: string) => `较前一年${change}` },
  ofPlayers: (percent: string) => `占玩家的${percent}`,
  best: ((day, people) => `${day}是你最好的一天：${people}人。`) as (day: string, people: string, n: number) => string,
  everyDay: "查看每一天",
  people: (shown => `${shown}人`) as Counted,
  since: (day: string) => `我们从${day}开始统计这些数据。`,
  none: "还没有可显示的内容。",
  feed: {
    title: "从推荐到开始玩", lede: "每一步发生的次数。",
    shown: "看到片段", watched: "观看3秒", played: "点了“开始玩”", stayed: "玩了5分钟",
    ofWatched: (percent: string) => `占观看者的${percent}`, ofPlayed: (percent: string) => `占点击者的${percent}`,
  },
  clips: {
    title: "你的片段", lede: "哪个片段最能让人点“开始玩”。", best: "最佳",
    upright: (n: number) => `竖屏片段${n}`, wide: (n: number) => `横屏片段${n}`,
    shown: (times => `展示了${times}次`) as Counted, shownFew: "展示不到10次",
    tapped: (percent: string) => `${percent}点了“开始玩”`, tappedFew: "点“开始玩”的不到10人",
  },
  alike: (game: string, percent: string) => `和《${game}》类似的游戏：约${percent}的人第二天会再来。`,
  sources: { title: "他们从哪里来", feed: "推荐", maker_page: "你的页面", friend: "好友发送", search: "搜索", other: "其他地方" },
  devices: { title: "他们用什么玩", phone: "手机", computer: "电脑", tablet: "平板" },
  places: { title: "他们住在哪里", other: "其他地方" },
  money: {
    title: "收入", pool: "会员游玩时长", poolLine: "你在会员分成池中的份额",
    rule: "附加内容的收入已扣除手续费，按售出当天计算。会员游玩收入会在当月对账单最终确定后计入。这里没有扣除你付给创作者的钱。",
  },
  reviews: {
    title: "评价", score: "当前评分", fresh: "新评价", all: "全部评价", few: "有3条评价后才会显示评分。",
    moved: { up: (was: string) => `比之前的${was}高`, down: (was: string) => `比之前的${was}低`, same: "和之前一样" },
  },
  share: (game: string) => `分享《${game}》`,
  exact: "销售和评价是逐一统计的。",
  privacy: "我们绝不显示玩家是谁。玩家人数取最接近的10的倍数，不到10人的群体不显示数字。Ruken CLI里的数据与此相同。",
  sheet: {
    get: "获取电子表格", short: "表格", making: "正在制作", ready: "你的电子表格准备好了。", failed: "电子表格没有制作成功。", before: "之前的评分",
    name: (game: string, period: string) => `ruken-${game}-数据-${period}.csv`,
    columns: { part: "部分", what: "项目", number: "数值", unit: "单位" },
    since: "统计开始日期", alike: "类似游戏的第二天数据", all: "合计", people: "人", percent: "百分比", minutes: "分钟", times: "次", dollars: "美元",
    percentPlayed: "点“开始玩”的百分比", middle: "中位数", sold: "份", stars: "星", reviews: "条评价",
  },
} satisfies NumbersWords;
