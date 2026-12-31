import type { SentBackWords } from "./shape.ts";

// What a maker reads about something that was sent back, by the first part or kind each reason is for and its code. `name` is the game's.
export const words = {
  game: {
    name: {
      rude: "这个名字很粗俗，不能在Ruken上显示。请换一个。",
      not_this_game: "这个名字属于另一款游戏。请起一个自己的名字。",
    },
    one_line: {
      rude: "这句介绍很粗俗，不能在Ruken上显示。请重新写一句。",
      not_this_game: (name: string) => `这句介绍说的不是你的游戏。请说明《${name}》是什么样的游戏。`,
    },
    files: {
      wont_start: "你的游戏在我们这里无法启动。请在GitHub上修改，然后重新提交。",
      breaks: "我们玩的时候，你的游戏停止了运行。请在GitHub上修改，然后重新提交。",
      past_limit: "你的游戏内容太多，超出了Ruken的限制。请在GitHub上删掉一些文件，然后重新提交。",
      pornography: "Ruken不接受色情内容。",
      gambling: "Ruken不允许赌博。",
      ads: "Ruken上的游戏不能有广告。请在GitHub上去掉广告，然后重新提交。",
      not_good_enough: (name: string) => `《${name}》可以运行，但对Ruken来说还不够好。请先改这一点：`,
      someone_elses: (name: string) =>
        `《${name}》使用了别人的作品。请先移除，或获得许可，然后重新提交。我们看到的是：`,
    },
    plays_on: {
      needs_keyboard: (name: string) => `《${name}》需要键盘。请添加触屏操作，或从操作方式里去掉触屏。`,
    },
    upright_video: {
      sideways: "画面是横过来的。请转正。",
      not_this_game: (name: string) => `它展示的是另一款游戏。请添加《${name}》的视频。`,
      too_dark: "太暗了，看不清。请调亮后重新录制。",
    },
    age_rating: {
      wrong_age: (name: string) => `我们认为《${name}》适合年龄更大的玩家。请重新选择。`,
    },
    other_websites: {
      not_listed: "你的游戏使用了一个不在列表里的网站。请把它加上。",
    },
    about: {
      rude: "这段文字很粗俗，不能在Ruken上显示。请重新写。",
      not_this_game: (name: string) => `你写的不是你的游戏。请说明《${name}》是什么样的游戏。`,
      ads: (name: string) => `请去掉《${name}》介绍里的链接和广告。`,
    },
    kind: {
      wrong_kind: (name: string) => `在我们看来，《${name}》不像是这种类型的游戏。请选择最合适的类型。`,
      wrong_tags: (name: string) => `你选的有些内容不适合《${name}》。请只选适合的。`,
    },
    facts: {
      languages: (name: string) => `你选的语言里，有些我们在《${name}》里没有找到。请只选游戏里有的语言。`,
      players: (name: string) => `《${name}》的玩法和你说的不一样。请按实际玩法选择。`,
      flashing_lights: (name: string) => `《${name}》有闪光。请注明，好让玩家知道。`,
      wrong_facts: (name: string) => `你选的有些内容不符合《${name}》的实际情况。请只选符合的。`,
    },
    pictures: {
      not_this_game: (name: string) => `你的图片要展示玩《${name}》时的画面。请添加游戏本身的图片。`,
      not_allowed: "你的图片里有Ruken不允许的内容。请移除后换一张。",
    },
    release: {
      wrong_day: (name: string) => `请选择《${name}》的上线日期。`,
    },
    updates: {
      not_this_game: (name: string) => `请写《${name}》有什么新内容。`,
    },
    page_look: {
      not_allowed: "这张横幅不能在Ruken上显示。请换一张。",
    },
  },
  listing: {
    extra: {
      rude: "这个内容很粗俗，不能在Ruken上显示。请修改。",
      not_this_game: (name: string) => `这和《${name}》无关。请说明它在你的游戏里是什么。`,
      stays_locked: "我们试过了，它一直没有解锁。请修改你的游戏，然后重新提交。",
      never_locked: "玩家不购买也能使用它。请在你的游戏里把它锁住，然后重新提交。",
      not_as_said: "玩家得到的和你写的不一样。请修改文字或你的游戏。",
      wrong_picture: "图片展示的不是玩家得到的内容。请换一张。",
    },
    achievement: {
      never_comes: "我们做到了，但你的游戏没有告诉我们。请检查游戏里的代码，然后重新提交。",
      cant_be_earned: "我们没能达成它。请确保玩家可以达成，然后重新提交。",
      not_how: "你写的文字没有说明怎样达成它。请说明玩家需要做什么。",
    },
    language: {
      says_other: "有些内容和你的英语原文意思不同。请逐行重读并修改。",
      hard_to_read: "有些内容不容易读懂。请让会这种语言的人和你一起读一遍，然后重新提交。",
      other_language: "有些内容用的是另一种语言。请每一行都用你添加的语言来写。",
    },
    edition: {
      wont_play: "我们无法玩这个版本。请修改它的文件，然后重新提交。",
      other_game: (name: string) => `这不是《${name}》。版本是指同一款游戏的另一种做法。如果是另一款游戏，请单独添加。`,
      wrong_age: "这个版本里有你没有告诉我们的内容。请重新回答里面有什么内容。",
    },
  },
} satisfies SentBackWords;
