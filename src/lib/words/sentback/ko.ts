import type { SentBackWords } from "./shape.ts";

// `name` is the game's.
export const words = {
  game: {
    name: {
      rude: "이 이름은 Ruken에 표시할 수 없어요. 무례한 표현이에요. 다른 이름을 골라 주세요.",
      not_this_game: "다른 게임의 이름이에요. 나만의 이름을 골라 주세요.",
    },
    one_line: {
      rude: "이 한 줄 소개는 Ruken에 표시할 수 없어요. 무례한 표현이에요. 다시 써 주세요.",
      not_this_game: (name: string) =>
        `이 한 줄 소개는 이 게임에 대한 내용이 아니에요. ${name} 게임을 한 줄로 소개해 주세요.`,
    },
    files: {
      wont_start: "검토할 때 게임이 시작되지 않았어요. GitHub에서 고친 다음 다시 보내 주세요.",
      breaks: "검토하며 플레이하는 동안 게임이 멈췄어요. GitHub에서 고친 다음 다시 보내 주세요.",
      past_limit:
        "게임에 든 것이 Ruken이 받을 수 있는 양을 넘었어요. GitHub에서 파일을 몇 개 뺀 다음 다시 보내 주세요.",
      pornography: "Ruken은 음란물을 받지 않아요.",
      gambling: "Ruken에서는 도박이 허용되지 않아요.",
      ads: "Ruken의 게임에는 광고가 있으면 안 돼요. GitHub에서 광고를 뺀 다음 다시 보내 주세요.",
      not_good_enough: (name: string) =>
        `${name}: 작동은 하지만 아직 Ruken에 올리기에는 부족해요. 먼저 이것을 바꿔 주세요:`,
      someone_elses: (name: string) =>
        `${name}에 다른 사람의 작품이 쓰였어요. 빼거나 허락을 받은 다음 다시 보내 주세요. 저희가 본 것:`,
    },
    plays_on: {
      needs_keyboard: (name: string) =>
        `${name} 게임은 키보드가 필요해요. 터치 조작을 추가하거나, 조작 방법에서 터치를 빼 주세요.`,
    },
    upright_video: {
      sideways: "영상이 옆으로 누워 있어요. 똑바로 돌려 주세요.",
      not_this_game: (name: string) => `다른 게임이 나와요. ${name} 영상을 추가해 주세요.`,
      too_dark: "너무 어두워서 보이지 않아요. 더 밝게 다시 녹화해 주세요.",
    },
    age_rating: {
      wrong_age: (name: string) => `${name} 게임은 나이가 더 많은 플레이어에게 맞는 것 같아요. 다시 골라 주세요.`,
    },
    other_websites: {
      not_listed: "목록에 없는 웹사이트를 게임이 쓰고 있어요. 추가해 주세요.",
    },
    about: {
      rude: "이 글은 Ruken에 표시할 수 없어요. 무례한 표현이에요. 다시 써 주세요.",
      not_this_game: (name: string) => `쓴 글이 이 게임에 대한 내용이 아니에요. ${name} 게임을 소개해 주세요.`,
      ads: (name: string) => `${name} 소개 글에서 링크와 광고를 빼 주세요.`,
    },
    kind: {
      wrong_kind: (name: string) => `${name} 게임은 고른 종류와 달라 보여요. 가장 잘 맞는 것을 골라 주세요.`,
      wrong_tags: (name: string) => `고른 것 중 일부가 ${name} 게임과 맞지 않아요. 맞는 것만 골라 주세요.`,
    },
    facts: {
      languages: (name: string) =>
        `고른 언어 중 일부를 ${name} 게임에서 찾지 못했어요. 실제로 있는 언어만 골라 주세요.`,
      players: (name: string) => `${name} 게임은 알려 준 방식대로 플레이되지 않아요. 실제 방식을 골라 주세요.`,
      flashing_lights: (name: string) => `${name} 게임에는 번쩍이는 빛이 있어요. 플레이어가 알 수 있게 표시해 주세요.`,
      wrong_facts: (name: string) => `고른 것 중에 ${name} 게임과 맞지 않는 것이 있어요. 맞는 것만 골라 주세요.`,
    },
    pictures: {
      not_this_game: (name: string) => `사진에 ${name} 플레이 화면이 나와야 해요. 게임 화면 사진을 추가해 주세요.`,
      not_allowed: "사진에 Ruken에서 허용하지 않는 내용이 있어요. 그 사진을 빼고 다른 사진을 추가해 주세요.",
    },
    release: {
      wrong_day: (name: string) => `${name} 출시일을 골라 주세요.`,
    },
    updates: {
      not_this_game: (name: string) => `${name}의 새로운 점을 써 주세요.`,
    },
    page_look: {
      not_allowed: "이 배너는 Ruken에 표시할 수 없어요. 다른 배너를 골라 주세요.",
    },
  },
  listing: {
    extra: {
      rude: "이 내용은 Ruken에 표시할 수 없어요. 무례한 표현이에요. 바꿔 주세요.",
      not_this_game: (name: string) => `${name}에 대한 내용이 아니에요. 게임에서 무엇인지 알려 주세요.`,
      stays_locked: "해 봤는데 계속 잠겨 있었어요. 게임을 고친 다음 다시 보내 주세요.",
      never_locked: "플레이어가 사지 않아도 쓸 수 있어요. 게임에서 잠근 다음 다시 보내 주세요.",
      not_as_said: "플레이어가 받는 것이 설명과 달라요. 설명이나 게임을 바꿔 주세요.",
      wrong_picture: "사진에 플레이어가 받는 것이 나오지 않아요. 다른 사진을 골라 주세요.",
    },
    achievement: {
      never_comes: "조건을 달성했는데 게임이 알려 주지 않았어요. 게임의 코드를 확인한 다음 다시 보내 주세요.",
      cant_be_earned: "이 업적을 달성할 수 없었어요. 플레이어가 달성할 수 있는지 확인한 다음 다시 보내 주세요.",
      not_how: "설명에 달성 방법이 없어요. 플레이어가 무엇을 해야 하는지 알려 주세요.",
    },
    language: {
      says_other: "일부 내용이 영어와 달라요. 한 줄씩 다시 읽고 고쳐 주세요.",
      hard_to_read: "일부 내용이 읽기 어려워요. 그 언어를 쓰는 사람과 함께 읽어 본 다음 다시 보내 주세요.",
      other_language: "일부가 다른 언어로 되어 있어요. 모든 줄을 추가한 언어로 써 주세요.",
    },
    edition: {
      wont_play: "이 버전을 플레이할 수 없었어요. 파일을 고친 다음 다시 보내 주세요.",
      other_game: (name: string) =>
        `${name} 게임이 아니에요. 버전은 같은 게임을 다르게 만든 것이에요. 다른 게임은 따로 추가해 주세요.`,
      wrong_age: "이 버전에는 알려 주지 않은 내용이 있어요. 포함된 내용에 다시 답해 주세요.",
    },
  },
} satisfies SentBackWords;
