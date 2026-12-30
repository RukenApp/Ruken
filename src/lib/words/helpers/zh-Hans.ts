import { agoIn } from "../relative-time.ts";
import type { HelperWords } from "./shape.ts";

// The words about keys that let an AI helper, a script or GitHub act for a maker.
export const words = {
  locale: "zh-Hans",
  ago: agoIn("zh-Hans", "刚刚"),
  page: {
    title: "AI助手和密钥",
    line: "你在这里能做的事，你的AI助手也能做：添加游戏、回答问题、提交游戏、查看数据。",
    back: "你的工作室",
    set: {
      signIn: "npx @ruken/cli sign-in",
      mcp: "npx @ruken/cli mcp",
      copy: "复制",
      title: "设置你的AI助手",
      one: "1. 在AI助手所在的电脑上输入一次。你在Ruken上按“是”，并选择它能做什么：",
      two: "2. 把这个粘贴到AI助手添加工具的地方：",
      three: "3. 说出你想做的事，例如“提交Moss Runner的最新版本，并发布有哪些新内容。”",
    },
    keys: "密钥",
    keysLine: (maker: string) =>
      `密钥可以让助手或脚本代表${maker}操作，但不能超出你在那里的权限。只有你能查看或移除你的密钥，历史记录会注明每次更改是用哪个密钥做的。`,
    own: "你自己的游戏",
    none: "还没有密钥。",
    make: "创建密钥",
    remove: "移除",
    removeOf: (name: string) => `移除密钥${name}`,
    copy: "复制密钥",
    made: "密钥已创建。请现在复制：我们只显示一次。",
    fresh: "新",
    used: (ago: string) => `${ago}用过`,
    unused: (ago: string) => `${ago}创建，还没用过`,
    stopped: "90天没有使用，已失效",
    script: "团队很大？同样的命令也能用在你自己的脚本里。请把密钥放进RUKEN_KEY。",
    computers: "你允许做所有操作的电脑，可以在“设置”里查看。",
    see: "你的电脑",
  },
  /** What a key can do. The three are the roles of a team. */
  role: { owner: "所有者", edit: "可以编辑", numbers: "可以查看数据" },
  roleLine: {
    owner: "那里的一切，包括价格、提交游戏和团队。",
    edit: "游戏页面、片段、动态、成就和讨论。在工作室里，任何内容提交审核前都要先请所有者批准。",
    numbers: "只能查看数据和评价。不能更改任何内容。",
  },
  editOwn: "游戏页面、片段、动态、成就和讨论。它更改的内容由你自己提交审核。",
  ownerOwn: "那里的一切，包括价格和提交游戏。",
  make: {
    title: "创建密钥",
    name: "它用来做什么？",
    example: "例如：构建用的电脑",
    can: "它能做什么",
    go: "创建密钥",
    busy: "正在创建",
  },
  remove: {
    ask: (name: string) => `移除${name}？`,
    line: "使用这个密钥的程序会立即失效。你可以随时创建新密钥。",
    yes: "移除",
    keep: "保留",
    busy: "正在移除",
    done: "密钥已移除",
  },
  github: {
    title: "从GitHub提交新版本",
    on: "已上线的游戏在GitHub上有新文件时，我们会在大约一小时内提交审核。如果这款游戏还有其他内容等你处理，就不会提交任何内容。",
    agree: "目前不会提交任何内容，因为我们的制作者协议有变化。请自己提交一次游戏，并同意新协议。",
    off: "已关闭。GitHub上的新文件会等你从“版本”里提交。",
    by: (name: string) => `由${name}开启。`,
    only: "只有所有者可以更改。",
  },
  /** The page that lets a computer in, where someone picks what it may do. */
  let: {
    can: "它能做什么",
    all: "你能做的一切",
    allLine:
      "和你一样，可以操作你自己的游戏和你加入的每个工作室，也可以像你一样当玩家。它能查看你的收件箱和游戏库，并以你的名义发帖。",
    for: (maker: string) => `其他选项只适用于${maker}。你可以随时在“AI助手和密钥”里移除它。`,
    done: "你可以关闭此页面，回到终端。",
    see: "查看你的密钥",
  },
  wrong: {
    name: "请说明密钥的用途。",
    long: "最多60个字。",
    many: "尝试次数太多。请过一会儿再试。",
    full: "你已经有20个密钥。请先移除一个。",
    gone: "你不能再在这里创建这种密钥了。",
    signedOut: "你已退出登录。请重新登录，然后再试一次。",
    failed: "没有保存成功。请检查Wi-Fi或移动数据，然后重试。",
  },
  cli: {
    no: "这个密钥不能这样做。它只适用于一个制作者和一种权限。请查看 ruken.io/make/studio/keys",
    none: "还没有密钥。",
    role: "请选择它能做什么：--role edit或--role numbers。只有在网站上才能创建可以做所有操作的密钥。",
    noKey: "你没有这个名称的密钥。查看密钥：ruken keys",
    two: "有多个密钥使用这个名称。请在 ruken.io/make/studio/keys 移除。",
  },
} satisfies HelperWords;
