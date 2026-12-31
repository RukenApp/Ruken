// About, News and the Press kit. Each sentence is true today: section 7 of the public pages spec says what each waits for.
import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "每款游戏上线前都有真人玩过。";
const ages = `Ruken只供${ADULT_AGE}岁及以上的人使用。`;
const floorFifty = "《Floor Fifty》：黄昏时分，赛手们在城市上空的平台间向上弹跳";

export const words = {
  /** Who looks at a game, said two ways as in ../makerpages. check.ts picks. */
  looks: {
    person: "每款通过的游戏都有真人玩过。没有这一步，任何游戏都不会上线。",
    ai: "我们的AI先看一遍，只拒绝明显不行的，例如无法启动或带有广告的游戏。其他的都由真人来玩。",
  },
  see: "查看游戏",
  join: "免费加入",
  choose: "我们如何挑选",
  floorFifty,
  about: {
    title: "关于 - Ruken",
    description: "在Ruken，你可以找到轻快有趣的游戏，直接在浏览器里玩。",
    headline: "Ruken是什么？",
    intro: `在Ruken，你可以找到轻快有趣的游戏，直接在浏览器里玩。${plays}`,
    anyone: "不是游戏迷也没关系。",
    ages,
    short: "短小好玩的游戏，适合坐公交、窝沙发或休息时玩。先看几秒，喜欢再玩。玩五分钟或一小时都行，随时可以停。",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "我们为什么挑剔",
    getsIn: "只有好游戏才会上线。能通过，本身就是一种认可。",
    who: "游戏是谁做的",
    makers: "是制作者做的。游戏始终归他们所有。Ruken也在制作八款自己的游戏。上线后永久免费，无需登录。",
    forMakers: "面向制作者",
    never: "我们绝不做的事",
    // Help says these four in the same words.
    nevers: [
      "Ruken没有广告。",
      "我们不出售你的数据。",
      "谁都不能付钱让游戏在推荐里排得更靠前。",
      "我们显示的每个数字，例如游玩次数和赞，都来自真实的人。",
    ],
    open: "公开开发。",
    code: "Ruken的大部分代码都在GitHub上，谁都可以看。决定你的推荐内容和防止作弊的部分不公开。",
    seeCode: "在GitHub上查看代码",
    github: "https://github.com/RukenApp/Ruken",
    close: "自己来看看吧。",
  },
  news: {
    title: "新闻 - Ruken",
    headline: "新闻",
    intro: "Ruken的新鲜事。",
    postTitle: (name: string) => `${name} - Ruken`,
    /** `main` is what each post's blue button says, and `more` its last link. posts.ts says where both go. */
    posts: {
      friends: {
        title: "你自己的页面，还有好友",
        line: "你和对方互相关注，就是好友。",
        main: "创建你的页面",
        text: [
          "Ruken上的每个人现在都有自己的页面，上面有你的名字、一张图片和一句介绍。你可以随时撤下自己的页面。",
          "你和对方互相关注，就是好友。好友之间可以互相发送游戏，也能看到你正在玩什么。你可以在“设置”里关闭这一项。",
          "你可以屏蔽或拉黑任何人。我们绝不会告诉对方。",
        ],
      },
      open: {
        title: "Ruken开放了",
        line: "在浏览器里玩轻快有趣的游戏，每款上线前都有真人玩过。",
        main: "查看游戏",
        more: "我们如何挑选",
        text: [
          "Ruken已在ruken.io开放。在这里，你可以找到轻快有趣的游戏，用手机、平板或电脑直接在浏览器里玩。",
          `${plays}没有广告，也无需下载。`,
          "第一款游戏是《Floor Fifty》。弹得更高，一起竞速。",
          "正式上线前免费加入，我们不会要你的银行卡。",
        ],
      },
      studio: {
        title: "从工作室提交你的游戏",
        line: "一步一步添加你的游戏，先试玩，再提交审核。",
        main: "提交你的游戏",
        more: "阅读制作者指南",
        text: [
          "制作者现在可以从工作室提交游戏。它一次只问一件事：游戏的名字、GitHub上的文件、玩游戏的片段，以及里面有什么内容。",
          "你可以先试玩自己的游戏，然后按“提交审核”。没有真人玩过，任何内容都不会上线。如果有需要修改的地方，反馈里会说明。",
        ],
      },
    },
  },
  press: {
    title: "媒体资料 - Ruken",
    headline: "媒体资料",
    intro: "我们的名字、颜色和截图，拿来就能用。",
    short: "一段话介绍Ruken",
    copy: "复制这段文字",
    paragraph: `Ruken是一个玩轻快有趣的游戏的网站。你找到一款游戏，就能用手机、平板或电脑直接在浏览器里玩。${plays}${ages}没有广告。Ruken在正式上线前免费。Ruken也在制作八款自己的游戏。上线后永久免费，无需登录。`,
    know: "基本信息",
    facts: {
      name: { label: "名字", text: "Ruken" },
      where: { label: "网址", text: "ruken.io" },
      since: "开放于",
      first: { label: "第一款游戏", text: "《Floor Fifty》" },
      age: { label: "年龄", text: `${ADULT_AGE}岁及以上` },
      getsIn: "游戏怎样通过",
      price: { label: "价格", text: "正式上线前免费" },
    },
    logo: "标志",
    logos: {
      white: { get: "白色标志", alt: "白色的Ruken" },
      green: { get: "绿色标志", alt: "绿色的Ruken" },
      icon: { get: "图标", alt: "Ruken图标" },
    },
    colours: "颜色",
    /** By their names in src/lib/ui/tokens.css, which has their codes. */
    named: {
      felt: "深石板绿",
      "felt-raised": "暗绿",
      pay: "蓝色",
      "pay-light": "淡国王蓝",
      sage: "灰蓝绿",
      chalk: "白色",
    },
    screens: "截图",
    taken: (day: string) => `${day}截自ruken.io`,
    shots: {
      "home-computer": { line: "电脑上的首页", alt: "电脑上的首页，我们的选择是《Floor Fifty》" },
      "feed-computer": { line: "电脑上的推荐", alt: "电脑上的推荐，显示《Floor Fifty》" },
      "game-computer": { line: "电脑上的游戏页面", alt: "电脑上的《Floor Fifty》页面" },
      "maker-computer": { line: "电脑上的制作者页面", alt: "电脑上的《Floor Fifty》制作者页面" },
      "home-phone": { line: "手机上的首页", alt: "手机上的首页，我们的选择是《Floor Fifty》" },
      "feed-phone": { line: "手机上的推荐", alt: "手机上的推荐，显示《Floor Fifty》" },
      "game-phone": { line: "手机上的游戏页面", alt: "手机上的《Floor Fifty》页面" },
      "maker-phone": { line: "手机上的制作者页面", alt: "手机上的《Floor Fifty》制作者页面" },
    },
  },
  licenses: {
    title: "许可证 - Ruken",
    description: "Ruken 用到的他人制作的代码、字体和图标，以及它们的许可证。",
    headline: "离不开大家的作品",
    intro: "Ruken 用到了许多人分享的代码、字体和图标。感谢每一位作者。这里列出它们的名称和许可证。",
    site: { title: "网站", text: "你打开 Ruken 时浏览器下载的内容。", way: "查看网站的清单" },
    computer: { title: "电脑应用", text: "Windows、Mac 和 Linux 版 Ruken 里包含的内容。", way: "查看电脑应用的清单" },
    phone: { title: "Android 应用", text: "Android 手机版 Ruken 里包含的内容。", way: "查看 Android 应用的清单" },
    code: {
      title: "Ruken 自己的代码",
      text: "大部分都在 GitHub 上，谁都可以看。那里的许可证写明了你可以怎么使用。",
      way: "在 GitHub 上查看代码",
    },
    names: {
      title: "名称和标志",
      text: "Ruken 上出现的其他公司的名称和标志归它们所有。出现在这里并不代表它们与我们合作。",
    },
  },
} satisfies CompanyWordsShape;
