import type { ChangelogWordsShape } from "./shape.ts";

export const words = {
  title: "更新日志",
  intro: "Ruken的新变化，最新的在最前面。",
  newsletter: "Ruken在Substack上的新闻通讯",
  kinds: { new: "新功能", changed: "变更", fixed: "修复" },
  ways: { contact: "联系我们", studio: "阅读制作者指南", rules: "阅读Ruken守则" },
  changes: {
    wishlist: { title: "在游戏上线前加入愿望单", line: "在还没上线的游戏上按“加入愿望单”，上线时我们会通知你。" },
    early: {
      title: "比别人更早玩到",
      line: "有些制作者会让人提前测试游戏。在游戏页面申请，如果选中你，我们会通知你。",
    },
    release: { title: "选择游戏的上线日期", line: "制作者可以选择上线日期。游戏通过审核后，会在那天自动上线。" },
    useas: {
      title: "以工作室的身份使用Ruken",
      line: "以工作室的身份关注、点赞和收藏，并查看它的收件箱。所有者和可以编辑的人可以这样做。",
    },
    gamepads: {
      title: "提前知道游戏是否需要手柄",
      line: "在你按“开始玩”之前，游戏页面就会说明。连接手柄后，游戏会自动开始。",
    },
    loading: { title: "大型游戏有时间慢慢加载", line: "大型游戏还在加载时，现在会告诉你，Ruken也会等它。" },
    typing: { title: "搜索能容忍打错字", line: "打错一两个字母，也能搜到游戏。" },
    search: { title: "还没输入，搜索里就有游戏", line: "继续玩你玩过的游戏，看看新游戏，或选一种游戏类型。" },
    followed: { title: "你关注的制作者有新游戏时，会收到邮件", line: "你可以在“设置”里关闭这类邮件。" },
    preview: { title: "保存前先看看你的页面", line: "在你挑选颜色时，它会显示页面的样子。制作者还能看到横幅。" },
    taps: { title: "点两下片段即可点赞", line: "在手机或平板上，快速点两下就行。" },
    signins: {
      title: "有新登录时，会收到邮件",
      line: "如果有人在另一种设备或另一个国家登录你的账号，我们会发邮件告诉你。你可以从邮件里设置新密码。",
    },
    rules: { title: "Ruken守则", line: "看看在Ruken可以做什么，以及违反守则会怎样。" },
    terms: { title: "新的服务条款和隐私政策", line: "两者都能用八种语言阅读。" },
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
