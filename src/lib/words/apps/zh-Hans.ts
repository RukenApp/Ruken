import type { AppsWordsShape } from "./shape.ts";

// Get the apps, while the apps come from Ruken alone and no store. The names of buttons are the device's own, in its own language.
export const words = {
  title: "获取应用 - Ruken",
  description: "把 Ruken 装到电脑或 Android 手机上，或者放到 iPhone 的主屏幕上。",
  headline: "获取应用",
  intro: "Ruken 有自己的窗口，周围没有浏览器。游戏和账号都一样。",
  download: "下载",
  size: (megabytes: number, version: string) => `版本 ${version}，${megabytes} MB`,
  after: "接下来怎么做",
  other: "用于其他设备",
  inApp: { title: "你已经在应用里了。", line: "要装到其他设备上，请在浏览器中打开 ruken.io。" },
  notYet: "这个还没准备好。Ruken 可以在浏览器里用，功能一样不少。",
  play: "看推荐",
  why: "为什么设备会警告我？",
  whyLine:
    "Mac 和 Windows 会检查一种需要付费的证书，我们还没有购买。凡是不从商店来的应用，Android 都会警告。请只在 ruken.io 这里下载 Ruken 的应用。",
  update: "怎么更新到新版本？",
  updateLine: "应用显示的就是 ruken.io 上的内容，所以大多数改动会自动出现。应用本身有变化时，请在这里重新下载。",
  systems: {
    mac: {
      name: "Mac",
      own: "适用于这台 Mac 的 Ruken",
      about: "适用于所有 Mac",
      steps: [
        { title: "打开文件", detail: "把 Ruken 拖到“应用程序”，再从那里打开。" },
        { title: "Mac 提示无法验证 Ruken", detail: "点“完成”。不要移到废纸篓。" },
        {
          title: "打开“系统设置”里的“隐私与安全性”",
          detail: "往下找到“安全性”，点“仍要打开”。按钮会在你尝试打开后保留大约 1 小时。",
        },
        {
          title: "Mac 会再问一次",
          detail: "选择打开，如果要求输入密码，就输入这台 Mac 的密码。之后 Ruken 就能像其他应用一样打开。",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "适用于这台电脑的 Ruken",
      about: "适用于 Windows 10 和 11",
      steps: [
        { title: "打开文件", detail: "Windows 可能会提示已保护你的电脑。点“更多信息”，再点“仍要运行”。" },
        { title: "按步骤操作", detail: "完成后，Ruken 会出现在“开始”菜单里。" },
        {
          title: "没有“仍要运行”？",
          detail: "说明智能应用控制已开启，它会拦住像我们这样的新应用。请让它开着，在浏览器里使用 Ruken。",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "适用于 Linux 的 Ruken",
      about: "适用于 Ubuntu 24.04、Debian 13 及更高版本，Intel 或 AMD 电脑",
      steps: [
        { title: "打开文件", detail: "电脑自带的应用商店会打开它。点“安装”。" },
        { title: "打开 Ruken", detail: "它和你的其他应用在一起。" },
      ],
    },
    android: {
      name: "Android",
      own: "适用于这部手机的 Ruken",
      about: "适用于 Android 8 及更高版本",
      steps: [
        { title: "打开文件", detail: "手机可能会问你要不要保留它。选择保留。" },
        { title: "手机会问是否允许浏览器安装应用", detail: "打开允许开关，然后返回。" },
        { title: "点“安装”", detail: "Ruken 和你的其他应用在一起。" },
        { title: "手机拦截了安装？", detail: "有些 Galaxy 手机会这样。请保持这项保护开启，在浏览器里使用 Ruken。" },
      ],
    },
    iphone: {
      name: "iPhone 和 iPad",
      own: "适用于 iPhone 和 iPad 的 Ruken",
      about: "现在还没有可以下载的应用，但 Ruken 可以像应用一样放在主屏幕上。",
      steps: [
        { title: "在 Safari 中打开 ruken.io", detail: "点“共享”。如果没看到，先点 … 按钮。" },
        { title: "点“添加到主屏幕”", detail: "它在列表靠下的位置。然后点“添加”。" },
        { title: "从主屏幕打开 Ruken", detail: "你可能需要在那里重新登录。" },
      ],
    },
  },
} satisfies AppsWordsShape;
