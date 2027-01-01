import type { PickingWords } from "./shape.ts";

export const words: PickingWords = {
  file: {
    pick: "选择文件，或拖放到这里",
    drop: "放到这里",
    going: (percent: number) => `正在上传，${percent}%`,
    stop: "停止",
    up: "已上传",
    failed: "没有上传成功。",
    another: "换一个文件",
    why: {
      tooLong: "视频太长了。请选择一分钟以内的视频。",
      tooShort: "视频太短了。请选择超过5秒的视频。",
      tooBig: "文件太大了。请选择小一点的文件。",
      cantOpen: "我们无法打开这个文件。请换一个。",
      noIndex: "这个.zip的最上层没有index.html。请添加后重新选择。",
    },
  },
  crop: {
    smaller: "缩小",
    bigger: "放大",
    label: "你的图片",
    move: "按一下图片，再用方向键移动。位置合适后再按一下。",
  },
  price: {
    youGet: (amount: string) => `你大约得到${amount}`,
    countries: "查看各国价格",
  },
};
