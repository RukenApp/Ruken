import type { PublicWordsShape } from "./shape.ts";

// The frame round every public page, and Home.
export const words = {
  skip: "跳到页面内容",
  menu: {
    name: "主菜单",
    open: "菜单",
    close: "关闭菜单",
    explore: "探索",
    home: "首页",
    choose: "我们如何挑选",
    makers: "面向制作者",
    more: "更多",
    help: "帮助",
    makerHelp: "制作者帮助",
    ruken: "Ruken",
    about: "关于",
    news: "新闻",
    press: "媒体资料",
    apps: "获取应用",
    smallPrint: "条款与说明",
    rules: "Ruken守则",
    terms: "服务条款",
    privacy: "隐私政策",
    cookies: "Cookie",
    agreement: "制作者协议",
  },
  join: {
    title: "注册免费账号",
    line: "收藏游戏以后再玩，关注你喜欢的制作者。",
    button: "免费加入",
    signIn: "登录",
  },
  back: "回到推荐",
  closing: "Ruken，2026。短信只会由Ruken发送。我们绝不会向你索要验证码。",

  // Home. Every line here is held to the spec's list of what is true today (2026-12-22-public-pages-design.md, part 7).
  home: {
    title: "Ruken - 每天都能玩的游戏机",
    description: "在浏览器里玩轻快有趣的游戏，每款上线前都有真人玩过。",
    headline: "轻快有趣的游戏。",
    anywhere: "在哪里都能玩。",
    played: "每款游戏上线前都有真人玩过。",
    none: "拒绝粗制滥造。没有广告。无需下载。",
    choose: "我们如何挑选",
    watch: "去看推荐",
    today: "今日精选",
    pick: "我们的选择",
    by: (maker: string) => `制作者：${maker}`,
    playsWith: (what: string) => `操作方式：${what}`,
    play: "开始玩",
    terms: "登录后即可玩。正式上线前免费，之后每月US$9.99。",
    clip: (game: string) => `《${game}》的游戏片段`,
    playClip: "播放片段",
    whyTitle: "我们为什么选它",
    whyBy: "Ruken工作人员",
    // One text for each game's short name, in the owner's own words. With none, Home leaves the note out.
    why: {} as Readonly<Record<string, string>>,
    good: "我们宁愿给你看一款好游戏，也不给你看一百款差游戏。",
    // Which of the two shows is `aiLooksFirst` in src/features/pages/check.ts.
    check: {
      person: "每款通过的游戏都有真人玩过。没有这一步，任何游戏都不会上线。",
      ai: "我们的AI先看一遍，只拒绝明显不行的，例如无法启动或带有广告的游戏。其他的都由真人来玩。",
    },
    send: "提交你的游戏",
    soon: {
      title: "Ruken即将推出",
      mark: "即将推出",
      line: "我们正在制作八款自己的游戏。上线后永久免费，无需登录。",
    },
    own: {
      "dust-bunny": "一台小吸尘器，30秒，一间灰尘满满的屋子。",
      "night-market": "搭配小吃，赶在客人走掉之前招待完整条长队。",
      "who-lives-where": "阅读线索，让每个人住进对的家。每天一题。",
      "rooftop-golf": "在城市屋顶之间推杆。每天一个新球洞。",
      "one-more-lap": "按住漂移，松开回正，刷新你的最快圈速。",
      "still-water": "抛竿，等鱼上钩，用怪鱼填满一本图鉴。",
      lamplighter: "只管一直走。你的提灯会对抗黑暗。",
      "soup-of-the-day": "把卡牌打进汤锅，赢得挑剔客人的心。",
    },
    cost: {
      title: "价格",
      parts: [
        { when: "正式上线前", price: "免费", line: "有免费账号，就能玩所有游戏。" },
        {
          when: "正式上线后",
          price: "每月US$9.99",
          line: "可以玩其他制作者的所有游戏。除非你添加付款方式，否则不会扣费。",
        },
        {
          when: "始终",
          price: "免费，无需登录",
          line: "Ruken自己制作的游戏，上线后就能玩。永远不需要账号，也不需要会员。",
        },
      ],
    },
    apps: { title: "获取应用", line: "Ruken 可以在浏览器里用。你喜欢的话，也有应用。" },
    promises: {
      label: "我们的承诺",
      list: [
        { title: "拒绝粗制滥造", line: "每款游戏上线前都有真人玩过。" },
        { title: "没有广告", line: "玩之前没有，玩的时候也没有。" },
        { title: "无需下载", line: "在手机、平板或电脑上玩。" },
        { title: "有手柄吗？", line: "每款游戏都支持手柄。" },
      ],
    },
  },
} satisfies PublicWordsShape;
