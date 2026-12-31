import type { ChangelogWordsShape } from "./shape.ts";

export const words = {
  title: "更新日志",
  intro: "Ruken的新变化，最新的在最前面。",
  kinds: { new: "新功能", changed: "变更", fixed: "修复" },
  ways: { contact: "联系我们", studio: "阅读制作者指南" },
  changes: {
    gamepads: {
      title: "提前知道游戏是否需要手柄",
      line: "在你按“开始玩”之前，游戏页面就会说明。连接手柄后，游戏会自动开始。",
    },
    loading: { title: "大型游戏有时间慢慢加载", line: "大型游戏还在加载时，现在会告诉你，Ruken也会等它。" },
    typing: { title: "搜索能容忍打错字", line: "打错一两个字母，也能搜到游戏。" },
    contact: { title: "新增联系页面", line: "在这里提问，或告诉我们你遇到的问题。不需要账号。" },
    adults: {
      title: "Ruken目前仅限18岁及以上",
      line: "你必须年满18岁才能创建账号。如果你未满18岁但已有账号，它会被锁定，直到你满18岁。里面的内容都不会被删除。",
    },
    command: {
      title: "在终端里使用Ruken",
      line: "通过输入命令来搜索、收藏游戏，并管理你自己的游戏。从 npx @ruken/cli 开始。",
    },
    iphone: { title: "iPhone上的片段不再消失", line: "离开推荐时，画面不再变黑。回来后，片段会从原来的地方继续。" },
    japan: { title: "日本现已开放注册", line: "你需要一个邮箱，并且年满18岁。" },
    beta: {
      title: "内测现已开放",
      line: "用邀请加入，或加入候补名单，轮到你时我们会发邮件通知你。任何人都可以随便看看。",
    },
    animations: { title: "页面会动，按钮有回应", line: "小小的动画告诉你正要去哪里。你可以在“设置”里关闭。" },
    languages: {
      title: "Ruken支持八种语言",
      line: "你可以用英语、西班牙语、巴西葡萄牙语、日语、韩语、简体中文、法语或俄语阅读Ruken。",
    },
    editions: { title: "有多个版本的游戏", line: "制作者可以为一款游戏提供多个版本。按“开始玩”时，你选一个就行。" },
    teams: { title: "组队做游戏", line: "创建一个工作室，邀请别人加入，并选择每个人可以做什么。" },
    zip: { title: "用.zip提交你的游戏", line: "游戏文件除了来自GitHub，也可以来自你的电脑。你还可以回到以前的版本。" },
    trylink: {
      title: "用链接试玩你的游戏",
      line: "提交之前，先拿到一个链接，在任何手机或电脑上都能打开你的游戏。链接7天内有效。",
    },
    numbers: { title: "给制作者更多数据", line: "看看玩家是从哪里来的，以及每个片段的表现。" },
    oceania: { title: "澳大利亚和新西兰现已开放注册", line: "你需要一个邮箱，并且年满18岁。" },
    email: { title: "用邮箱加入", line: "加入Ruken不再需要手机号。" },
    faster: { title: "页面更快了", line: "Ruken现在运行在离数据库很近的地方，所以页面打开得更快。" },
    page: {
      title: "你自己的页面",
      line: "Ruken上的每个人都有自己的页面，上面有名字和一句介绍。你可以随时撤下自己的页面。",
    },
    open: {
      title: "Ruken开放了",
      line: "在浏览器里玩轻快有趣的游戏，每款上线前都有真人玩过。第一款是《Floor Fifty》。",
    },
    studio: { title: "从工作室提交你的游戏", line: "一步一步添加你的游戏，先试玩，再提交审核。" },
  },
} satisfies ChangelogWordsShape;
