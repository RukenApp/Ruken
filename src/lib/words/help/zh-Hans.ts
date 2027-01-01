import { words as maker } from "../maker/zh-Hans.ts";
import { words as joining } from "../joining/zh-Hans.ts";
import type { HelpWordsShape } from "./shape.ts";

const clips = [maker.studio.play, maker.media.clipsFull, maker.media.types, maker.media.videoSize, maker.media.rules];
const code = "Ruken绝不会向你索要验证码。不要把它告诉任何人。";
const signIn = { label: "登录", href: "/sign-in" };
const studio = { label: "打开工作室", href: "/make" };
const settings = { label: "打开设置", href: "/settings" };
const first = "人们在Ruken上发现网页游戏，打开就玩。下面教你怎样把自己的游戏放上来。";
const record = "一边用手机或电脑录屏，一边玩你的游戏。";

export const words = {
  locale: "zh-Hans",
  privacy: "了解我们保存你的哪些信息",
  title: "需要什么帮助？",
  search: "搜索帮助",
  often: "大家常问",
  none: "没有找到相关内容",
  reset: "返回主题",
  more: "更多相关内容",
  topics: { "signing-in": "登录", playing: "玩游戏", buying: "购买和会员", making: "制作游戏", safety: "安全使用" },
  pay: "了解制作者怎么获得收入",
  home: "前往帮助",
  missing: "我们找不到这个答案",
  moved: "它可能换了位置。请搜索帮助，或选择一个主题。",
  /** Only where the help chat is open. */
  ask: {
    title: "还没解决？",
    line: "问问Ruken。我们的助手会先回答，如果你需要，会有工作人员接手。",
    button: "问问Ruken",
  },
  changed: (day: string) => `最后更新：${day}`,
  answers: {
    acode: {
      title: "我没有收到验证码",
      lines: ["检查邮箱是否正确。", "如果我们发的是邮件，请看看垃圾邮件文件夹。", "点“重新发送”。"],
      note: code,
      action: signIn,
    },
    aforgot: {
      title: "我忘记了密码",
      lines: ["在登录页面，点“忘记密码？”。", "输入你的邮箱，我们会给你发送验证码。", "输入验证码，然后设置新密码。"],
      note: code,
      action: signIn,
    },
    atries: {
      title: "提示尝试次数太多",
      lines: ["请稍等一会儿再试。", "发送验证码之前，先检查邮箱是否正确。"],
      note: "这样可以防止有人猜你的密码，保护你的账号安全。",
      action: signIn,
    },
    anewnum: {
      title: "我换了手机号码",
      lines: [
        "使用一台你仍处于登录状态的手机或电脑。",
        "打开“设置”，然后打开“手机号码”。",
        "输入你的密码，再输入新号码和我们发到新号码的验证码。",
      ],
      note: "我们也会给你的旧号码发短信，告知号码已更改。",
      action: settings,
    },
    anemail: {
      title: "用邮箱登录",
      lines: [
        "打开“设置”，然后打开“邮箱”。",
        "输入你的密码，再输入邮箱和我们发到邮箱的验证码。",
        "从那时起，用邮箱登录。",
      ],
      note: "当初是用手机号码加入的？先在登录页面点“我是用手机号码加入的”，然后添加你的邮箱。",
      action: settings,
    },
    "account-paused": {
      title: "我的账号被暂停了",
      lines: [
        "你暂时不能使用你的账号。打开Ruken，可以看到原因和结束日期。",
        "到了那一天，账号会自动恢复。你不需要做任何事。",
        "你制作的内容会留在原处。",
        "觉得我们判断错了？点“请我们重新审核”。",
      ],
    },
    "get-into-ruken": {
      title: "怎样加入Ruken？",
      lines: [
        "Ruken正在进行非公开测试，所以需要邀请才能创建账号。",
        "点“加入候补名单”，留下联系方式。轮到你时，我们会给你发送邀请。",
        "收到邀请了？打开链接，在那里注册。",
        "等待的时候，你可以看推荐里的片段。",
      ],
      action: { href: "/sign-up", label: "加入候补名单" },
    },
    "report-something": {
      title: "怎样举报？",
      lines: [
        "举报游戏：打开它的页面，点“举报这款游戏”。正在玩的时候，打开菜单，点“报告问题”。",
        "举报页面：打开它，点“更多”，再点“举报这个页面”。",
        "选择哪里有问题，然后点“提交举报”。",
        "我们绝不会告诉任何人是谁举报的。",
        "没有账号？也可以点下面的按钮给我们留言。",
      ],
      note: "如果有人正处于危险之中，请先拨打当地的紧急电话。",
      action: { href: "/contact", label: "联系 Ruken" },
    },
    "block-someone": {
      title: "怎样拉黑或屏蔽别人？",
      lines: [
        "打开对方的页面，点“更多”。",
        "点“拉黑”。如果只是想少看到对方，点“屏蔽”。对方不会收到通知。",
        "想撤销的话，打开设置，再点“用户”。",
      ],
    },
    "got-a-warning": {
      title: "我收到了警告",
      lines: [
        "警告表示你发布的内容违反了Ruken守则。我们的通知会说明是什么以及为什么。",
        "目前没有任何暂停。下一次，账号会暂停7天，再下一次暂停30天。之后，账号可能会被永久关闭。",
        "每一次在一年后不再计算。",
        "觉得我们判断错了？在通知里点“请我们重新审核”。可以申请一次。",
      ],
      action: { href: "/rules", label: "阅读Ruken守则" },
    },
    "delete-my-account": {
      title: "怎样删除我的账号？",
      lines: [
        "打开设置，点“删除我的账号”。",
        "你有14天时间可以改变主意。想保留账号，就在这之前重新登录。",
        "之后，你的账号会永久消失，我们无法恢复。",
      ],
      action: settings,
    },
    astart: {
      title: "游戏无法启动",
      lines: ["检查Wi-Fi或移动数据。", "点“重试”。", "如果还是无法启动，点“告诉制作者”。"],
      action: { href: "/feed", label: "去看推荐" },
    },
    "not-out-yet": {
      title: "还没上线的游戏怎么玩？",
      lines: [
        "游戏页面会写明上线时间。点“加入愿望单”，上线时我们会通知你。",
        "有些制作者会让玩家提前试玩。如果看到“申请测试”，就点一下。如果选中你，我们会通知你，你可以抢先玩。",
        "你加入愿望单或申请测试的游戏，都在“我”的“游戏库”里。",
      ],
    },
    apad: {
      title: "怎样使用手柄？",
      lines: [
        "把手柄连接到手机、平板或电脑。",
        "按任意键。会有一个圈显示你将选中的内容。",
        "按那个小小的手柄按钮，查看每个键的作用。",
      ],
    },
    "what-does-ruken-cost": {
      title: "Ruken要多少钱？",
      lines: [joining.beta, joining.price],
      action: { href: "/join", label: joining.title },
    },
    mblack: {
      title: "我的游戏黑屏",
      lines: [
        "打开工作室，再打开你的游戏。在“先试一试”下面点“玩一玩”。",
        "检查index.html是否在你所选文件夹的最上层。",
        "检查index.html里的文件名。如果名称像/game.js这样以斜杠开头，请去掉斜杠。",
      ],
      action: studio,
    },
    msent: {
      title: "我的游戏为什么被退回？",
      lines: ["打开工作室，再打开你的游戏。说明里写了要修改什么。", "修改标红的内容。", "回到你的游戏，点“重新提交”。"],
      action: studio,
    },
    "why-we-check-games": {
      title: maker.rooms.whyCheck,
      lines: [
        "每款游戏上线之前，都有真人玩过。我们希望玩家玩到的，就是在游戏页面上看到的那款游戏。",
        "我们会检查它能否启动、是不是一款游戏、是否与页面相符，以及有没有服务条款禁止的内容。",
        `如果是新游戏，可以在工作室查看下一个公布结果的日子。${maker.checks.decisions}`,
        "在工作室打开你的游戏，就能看到结果。如果通过，它就可以上线。如果退回，我们会说明原因，你可以修改后重新提交。",
      ],
      action: studio,
    },
    // Only where somebody can be paid (src/features/pages/help/articles.ts).
    mpaid: {
      title: "我什么时候能收到钱？",
      lines: [
        "每月一次，从15日开始，支付上个月的收入。如果那天银行不营业，我们会从银行恢复营业的那天开始付款。",
        "请在10日之前，在工作室的“收入”里添加银行账户或USDC钱包。第一次还需要核实身份并填写税务表格。",
        "应付给你的钱达到US$25时，我们就付款。在那之前，你的钱会一直保留并累积。",
        "对账单会逐行列出钱从哪里来。",
      ],
      note: "我们暂时不能向未满18岁的人付款。他们的钱很安全。",
      action: { label: "打开收入", href: "/studio/money" },
    },
    "how-the-feed-works": {
      title: "推荐是怎样运作的",
      lines: ["Ruken就是这样挑选你看到的游戏的。"],
    },
    "get-your-game-on-ruken": { title: "把你的游戏放到Ruken上", lines: [first], action: studio },
    "try-it-early": {
      title: "让大家提前试玩我的游戏",
      lines: [
        "在“什么时候可以玩？”里选择“在我选的日期”。我们会先审核你的游戏，到了那天它会自动上线。",
        "在那之前，打开工作室，进入你的游戏，再打开“测试者”。把链接发给别人，或允许玩家申请。",
        "有人申请时，在那里答复。你同意的人，我们会通知他们。",
        "游戏一上线，测试就结束。",
      ],
      action: studio,
    },
    github: {
      title: "把你的游戏放到GitHub上",
      lines: ["GitHub是一个免费网站，可以存放你的游戏文件。Ruken会从那里复制你的游戏。"],
      action: { href: "https://github.com/new", label: "在GitHub上创建仓库" },
    },
    "ruken-kit": {
      title: "让Ruken暂停你的游戏、关掉声音",
      lines: [
        "Ruken工具包是一小段脚本。它会告诉你的游戏什么时候停下、什么时候关掉声音。",
        "把下面第一行放进index.html，放在游戏自己的脚本之前。",
        "把其他几行放进游戏，并补上让游戏停下和关掉声音的代码。",
        "打开工作室，再打开你的游戏。在“先试一试”下面点“玩一玩”。按下暂停，游戏应该会停下。",
      ],
      note: "就算工具包没能加载，游戏也照样能运行。",
      action: studio,
    },
    terminal: {
      title: "从终端发送你的游戏",
      lines: [
        "从nodejs.org安装Node 22或更新的版本。它是免费的。",
        "运行下面第一行。浏览器会打开，在那里按一次“是”。",
        "把第二行换成你的游戏名称再运行。它会告诉你游戏在Ruken上的地址。",
        "把第三行换成这个地址和你自己的.zip文件再运行。index.html要放在.zip的最上层。",
        "运行npx @ruken/cli help all，看看在终端里还能做什么。",
      ],
      note: "你可以随时在ruken.io/me/computers取消某台电脑的权限。",
      action: studio,
    },
    "record-screen": { title: "录制屏幕", lines: [record, ...clips] },
    // What each engine needs was read in its makers' own pages in December 2026.
    "web-game": {
      title: "把网页游戏放到Ruken上",
      lines: [
        "游戏是用Three.js、PixiJS、Phaser或你自己的代码做的？请运行项目的构建命令。很多项目用的是npm run build。",
        "打开构建生成的文件夹，它通常叫dist。检查index.html是否在它的最上层。",
        '查看index.html。文件名不能以斜杠开头。如果使用Vite，请在vite.config.js里写上base: "./"，然后重新构建。',
      ],
      action: studio,
    },
    godot: {
      title: "把Godot游戏放到Ruken上",
      lines: [
        "在Godot 4里打开Project，然后打开Export。按Add，选择Web。如果Godot提示需要导出模板，就让它下载。",
        "让Thread Support和Extensions Support保持关闭。",
        "按Export Project。新建一个空文件夹，把游戏以index.html为名保存在里面。之后不要给这些文件改名。",
      ],
      action: studio,
    },
    unity: {
      title: "把Unity游戏放到Ruken上",
      lines: [
        "在Unity 6里打开File，然后打开Build Profiles。选择Web，按Switch Platform。在旧版本里，它们叫Build Settings和WebGL。",
        "没有Web这一项？打开Unity Hub，给你的Unity版本添加Web Build Support。",
        "按Build，选择一个新的空文件夹。Unity会在里面放入index.html、Build和TemplateData。请把它们放在一起。",
      ],
      action: studio,
    },
    gamemaker: {
      title: "把GameMaker游戏放到Ruken上",
      lines: [
        "在GameMaker里，按右上角的目标平台按钮，选择HTML5。名叫GX的那个不一样，在这里不能用。",
        "打开Build，然后选择Create Executable。保存为.zip。",
        "打开这个压缩包，把里面的所有内容取出来，放进一个新的空文件夹。检查index.html是否在里面。",
      ],
      action: studio,
    },
    bevy: {
      title: "把Bevy游戏放到Ruken上",
      lines: [
        "Bevy游戏用Bevy CLI构建网页版，这是Bevy社区制作的工具。请先安装它。",
        "在游戏文件夹里打开终端，运行下面的命令。",
        "你的游戏在target/bevy_web里，位于以游戏名命名的文件夹中。检查index.html是否在它的最上层。",
      ],
      action: studio,
    },
    unreal: {
      title: "把Unreal游戏放到Ruken上",
      lines: [
        "你需要在Windows上使用Unreal Engine 5.9或更新的版本。它的网页版还很新。请先按照Epic的指南完成设置，链接在下面。",
        "只用蓝图做的？请先添加一个C++类，位置在Tools里的New C++ Class。没有它，Unreal无法打包网页版。",
        "打开Platforms，然后打开Package Project。在Package For下面选择Wasm。在Build Configuration下面选择Shipping。",
        "在同一个菜单里，按Package Project，选择一个空文件夹。里面名叫Wasm的文件夹就是你的游戏。",
        "把这个Wasm文件夹做成.zip。不要放入名叫Wasm-Debug的那个。",
      ],
      note: "有一款用Unreal 4打包成HTML5的老游戏？如果它能从index.html打开，并且没有超过50 MB的文件，可能也能用。",
      action: studio,
    },
  },
  /** The guides for each engine share their ending, and each says what tends to go wrong with it. */
  engines: {
    title: "用游戏引擎做的？",
    then: "然后放到Ruken上",
    ship: [
      "把那个文件夹里的所有内容做成一个.zip，index.html要在最上层。",
      "在工作室里，当它询问游戏文件在哪里时，选择“在我的电脑上”。然后选择那个.zip。你的游戏在GitHub上？那就选择“在GitHub上”，再选择你的项目和含有index.html的文件夹。",
      "在“先试一试”下面按“玩一玩”。",
    ],
    /** Unreal's files are too big for GitHub. */
    zip: [
      "在工作室里，当它询问游戏文件在哪里时，选择“在我的电脑上”。然后选择那个.zip。",
      "在“先试一试”下面按“玩一玩”。请在电脑上使用Chrome或Edge。",
    ],
    zipSize: "对于Unreal游戏，Ruken接受的单个文件最大200 MB。整个游戏最大500 MB，最多1,500个文件。",
    size: "Ruken接受的单个文件最大50 MB。整个游戏最大500 MB，最多1,500个文件。",
    fixes: "如果无法启动",
    fix: {
      "web-game": [
        "黑屏往往说明游戏找不到某个文件。像/game.js这样的名称应该写成game.js。",
        "请提交构建生成的文件夹，而不是存放源代码的那个。",
      ],
      godot: [
        "检查Thread Support和Extensions Support是否已关闭，然后重新导出。Ruken无法运行需要它们的游戏。",
        "在Project Settings里，使用Compatibility渲染器。只有它能在网页上运行。",
        "在Godot 4里，用C#编写的游戏还不能制作网页版。",
      ],
      unity: [
        "在Player Settings里，关闭native C/C++ multithreading，然后重新构建。Ruken无法运行需要它的游戏。",
        "检查Build文件夹是否和index.html一起提交了。",
      ],
      gamemaker: [
        "检查index.html是否在.zip的最上层，而不是在另一个文件夹里。",
        "不要使用show_message。它的对话框在Ruken上打不开。",
      ],
      bevy: [
        "检查构建时是否用了--bundle。它会把index.html和你的assets文件夹放在一起。",
        "有文件超过50 MB？关闭游戏没有用到的Bevy功能，然后重新构建。",
      ],
      unreal: [
        "只有Chrome和Edge能运行它，在电脑上效果最好。如果玩家使用Safari或Firefox，Ruken会告诉他们该用哪个浏览器。",
        "启动后进入了错误的关卡？在Project Settings里打开Maps & Modes，设置Game Default Map。",
      ],
    },
    install: { label: "安装Bevy CLI", href: "https://thebevyflock.github.io/bevy_cli/cli/install.html" },
    epic: {
      label: "阅读Epic的指南",
      href: "https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project-for-webassembly",
    },
    command: "bevy build --release web --bundle",
  },
  feed: [
    {
      title: "现在是怎样运作的",
      lines: [
        "所有人看到的推荐都一样。",
        "每款新游戏都有公平的起点。新游戏会排在靠前的位置，让大家看到。好游戏因为有人玩而上升。",
        "只有真正在玩才算数。游戏在你的屏幕上，而且你正在操作。留在隐藏标签页里的游戏不会增加任何分量。",
        "制作者玩自己的游戏，不会增加任何分量。Ruken的工作人员玩也一样。",
        "不相上下的游戏，每天会互换位置。",
        "看完所有游戏后，推荐会从头再来一轮。Ruken只有一款游戏时，看完它就结束。",
        "推荐里没有面向成年人的游戏。",
        "写给制作者。你可以为一款游戏添加多个片段。如果有人看了你的片段却没有点“开始玩”，我们会告诉你。在工作室的“数据”里，可以看到哪个片段吸引最多人开始玩。",
        "我们不公开的内容。我们不公开具体数值，这样就没有人能在推荐上作弊。",
      ],
    },
    {
      title: "我们绝不会做的事",
      lines: [
        "谁都不能付钱让游戏在推荐里排得更靠前。多付钱也没有任何作用。",
        "Ruken没有广告。",
        "我们不出售你的数据。",
        "我们显示的每个数字，例如游玩次数和赞，都来自真实的人。",
      ],
    },
  ],
  helper: "让AI助手来做",
  copy: "复制提示词",
  read: "阅读提示词",
  copied: "已复制。请粘贴到你的AI助手里。",
  manual: "如果无法复制，请打开“阅读提示词”，然后自己选中文字并复制。",
  intro: "你在用AI编程助手吗？复制这段话，粘贴给它。它会准备好你的游戏，方便你提交，然后告诉你在Ruken上还要做什么。",
  prompt: [
    "请帮我把我的游戏放到Ruken（ruken.io）上。Ruken是一个让人们发现并玩网页游戏的网站。它接收.zip文件或GitHub上的游戏，并在手机和电脑的网页浏览器里运行。",
    "请把我的游戏准备好，方便提交。不要改变游戏的玩法。删除任何内容或公开发布之前，请先问我。",
    "让游戏能在网页浏览器里运行，并从名为index.html的文件启动。如果它是用游戏引擎做的，请导出网页版（HTML5或WebGL）。",
    "让它在手机上（触屏，屏幕高大于宽）和电脑上（鼠标和键盘，屏幕宽大于高）都能用。无论窗口多大，它都应该适应窗口。",
    "把index.html放在游戏文件夹的最上层。使用game.js这样的相对路径。只使用真实的文件，不要使用链接或Git LFS。告诉我游戏会使用哪些网站，包括脚本、字体或其他内容。",
    "把游戏做成一个.zip，index.html要放在最上层。如果游戏已经在GitHub上，就改为告诉我仓库的名称、分支，以及含有index.html的文件夹。",
    `帮我录制游戏的片段。${clips.join("")}${maker.questions.pictures}`,
    "完成后，告诉我怎样在浏览器里做完剩下的步骤：在ruken.io登录，在ruken.io/make打开工作室，按“添加游戏”，回答问题，试玩游戏，阅读制作者协议，然后按“提交审核”。",
  ].join("\n\n"),
  need: "你需要准备",
  needs: [
    "你的游戏，能在网页浏览器里运行，并从名为index.html的文件启动。",
    "你的游戏，做成.zip文件，或放在GitHub上。",
    "一个玩游戏的片段。竖屏片段用于手机，横屏片段用于电脑。",
    maker.questions.pictures,
    ...clips,
  ],
  steps: "分步说明",
  guide: [
    {
      title: "1. 加入Ruken",
      lines: ["用邮箱加入Ruken。我们会发送验证码，确认是你本人。已经加入了？请登录。"],
    },
    {
      title: "2. 添加你的游戏",
      lines: [
        "打开工作室。给你的工作室起个名字，然后按“添加游戏”。",
        "给游戏起个名字，再写一句话介绍它。然后添加游戏文件。文件在电脑上？选择一个最上层有index.html的.zip。文件在GitHub上？连接GitHub，选择你的项目，并告诉Ruken，index.html在哪个分支和文件夹里。",
        "添加片段和图片，向玩家介绍你的游戏，并选择类型。说明怎么玩、使用哪些网站，以及游戏里有什么内容。任何游戏都不能有色情、赌博或广告内容。",
        "选择什么时候可以玩。想让大家提前试玩，就在你的游戏里打开“测试者”，把链接发给他们。",
      ],
    },
    {
      title: "3. 检查一遍，然后提交",
      lines: [
        "在“先试一试”下面按“玩一玩”。检查你的回答。第一次提交时，请阅读制作者协议，然后按“我同意”。最后按“提交审核”。",
      ],
    },
    {
      title: "4. 等待真人审核",
      lines: [
        "每款游戏都由真人审核。你的游戏在工作室里的页面会写明什么时候有结果。如果我们退回，上面会写明要修改什么。修改后重新提交即可。",
      ],
    },
    {
      title: "5. 玩家发现它",
      lines: ["上线后，你的游戏会有自己的链接，例如ruken.io/g/your-game。按“在Ruken上查看”就能拿到它。"],
    },
  ],
  // Step 4 once Ruken's AI looks at a game first (src/features/pages/check.ts).
  aiFirst: {
    title: "4. 等待结果",
    lines: [
      "我们的AI先看一遍，只拒绝明显不行的，例如无法启动或带有广告的游戏。其他的都由真人来玩。你的游戏在工作室里的页面会写明什么时候有结果。如果我们退回，上面会写明要修改什么。修改后重新提交即可。",
    ],
  },
  later: "以后再更改",
  change:
    "要更改任何内容，请在工作室打开你的游戏。更改由真人审核，等待期间，玩家继续玩旧版本。你可以随时把游戏从Ruken下架。",
  fixes: "如果Ruken无法启动你的游戏",
  fix: [maker.gameFiles.noFolder, maker.gameFiles.noIndex, "把链接和用Git LFS存放的文件换成真正的文件。"],
  github: [
    "在GitHub上注册一个免费账号。",
    "新建一个仓库（repository）。GitHub用这个词称呼存放一款游戏的地方。用你的游戏名给它命名。",
    "上传你的游戏文件，也就是含有index.html的文件夹里的所有内容。GitHub一次最多接受100个文件。如果更多，请分几次上传。",
    "保存。GitHub把这一步叫作“Commit changes”。",
    "回到Ruken，选择“连接GitHub”。",
  ],
  folder: "整理游戏文件夹",
  setup: [
    "Ruken从名为index.html的文件启动你的游戏。",
    "先在自己的电脑上打开index.html。如果游戏能在浏览器里运行，就准备好了。",
    "如果游戏是用游戏制作工具做的，请先导出网页版。工具可能把它叫作“Web”或“HTML5”。",
    "如果index.html在另一个文件夹里，请告诉Ruken是哪一个。在“哪个文件夹？”下面写上文件夹的名称，例如web/build。",
  ],
  recording: [
    {
      title: "在手机或平板上",
      devices: [
        {
          title: "iPhone或iPad",
          lines: [
            "打开“设置”，然后打开“控制中心”。添加“屏幕录制”。",
            "从屏幕右上角向下轻扫。如果手机有主屏幕按钮，则从底部向上轻扫。",
            "按圆形的录制按钮。等待倒数三秒。",
            "打开你的游戏，开始玩。",
            "再次向下轻扫，按录制按钮停止。视频在“照片”里。",
          ],
        },
        {
          title: "Android手机",
          lines: [
            "从屏幕顶部向下滑动。如果需要，再向下滑动一次。",
            "选择“屏幕录制”。有些手机叫“录屏”或“屏幕录像”。",
            "按“开始”。",
            "打开你的游戏，开始玩。",
            "向下滑动，按“停止”。视频在“照片”或“图库”里。",
          ],
        },
      ],
    },
    {
      title: "在电脑上",
      devices: [
        {
          title: "Windows电脑",
          lines: [
            "在浏览器里打开你的游戏。",
            "同时按Windows键和字母G。Game Bar会打开。",
            "录竖屏视频时，先把浏览器窗口调成高大于宽，像手机屏幕那样。录横屏视频时，把它调成宽大于高。",
            "选择“捕获”，然后按圆形的录制按钮。",
            "玩你的游戏，然后按停止按钮。视频在“视频”文件夹的“捕获”里。",
          ],
        },
        {
          title: "Mac",
          lines: [
            "在浏览器里打开你的游戏。",
            "同时按Shift、Command和5。",
            "录横屏视频时，选择“录制整个屏幕”，然后选择“录制”。",
            "录竖屏视频时，改选“录制所选部分”。拖动选框，直到它高大于宽，像手机屏幕那样，然后选择“录制”。",
            "玩你的游戏，然后按屏幕顶部的停止按钮。",
            "视频在你的桌面上。Ruken接受这种文件。",
          ],
        },
      ],
    },
    {
      title: "文件太大？",
      devices: [
        {
          title: "手机或平板",
          lines: [
            "在“照片”里打开你的视频。",
            "选择“编辑”。",
            "把底部长条的两端向中间拖，只留下你想要的部分。",
            "选择“完成”。这样就保存好了。",
          ],
        },
        {
          title: "QuickTime Player",
          lines: [
            "用QuickTime Player打开你的视频。每台Mac都自带它。",
            "选择“编辑”，然后选择“修剪”。",
            "把两端的黄色边向中间拖，然后选择“修剪”。",
            "选择“文件”，然后选择“存储”。",
          ],
        },
      ],
    },
  ],
} satisfies HelpWordsShape;
