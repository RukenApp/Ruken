import type { AppsWordsShape } from "./shape.ts";

// Get the apps, while the apps come from Ruken alone and no store. The names of buttons are the device's own, in its own language.
export const words = {
  title: "앱 받기 - Ruken",
  description: "Ruken을 컴퓨터나 Android 휴대폰에 설치하거나 iPhone 홈 화면에 추가해 보세요.",
  headline: "앱 받기",
  intro: "브라우저 없이 Ruken만 있는 창이에요. 게임도 계정도 똑같아요.",
  download: "다운로드",
  size: (megabytes: number, version: string) => `버전 ${version}, ${megabytes}MB`,
  after: "다음에 할 일",
  other: "다른 기기용",
  inApp: { title: "이미 앱을 쓰고 있어요.", line: "다른 기기에 받으려면 브라우저에서 ruken.io를 여세요." },
  notYet: "이 앱은 아직 준비 중이에요. Ruken은 브라우저에서 빠짐없이 쓸 수 있어요.",
  play: "피드 보기",
  why: "왜 경고가 나오나요?",
  whyLine:
    "Mac과 Windows는 돈을 내고 사는 인증서를 확인하는데, 저희는 아직 사지 않았어요. Android는 스토어에서 받지 않은 모든 앱에 경고를 보여줘요. Ruken 앱은 꼭 여기 ruken.io에서만 받으세요.",
  update: "새 버전은 어떻게 받나요?",
  updateLine:
    "앱은 ruken.io에 있는 내용을 보여주기 때문에 대부분의 변경은 저절로 반영돼요. 앱 자체가 바뀌면 여기서 다시 다운로드하세요.",
  systems: {
    mac: {
      name: "Mac",
      own: "이 Mac용 Ruken",
      about: "모든 Mac용",
      steps: [
        { title: "파일 열기", detail: "Ruken을 응용 프로그램으로 끌어다 놓고 거기서 여세요." },
        { title: "Mac에서 Ruken을 확인할 수 없다고 나와요", detail: "완료를 누르세요. 휴지통으로 옮기지 마세요." },
        {
          title: "시스템 설정에서 개인정보 보호 및 보안 열기",
          detail: "보안까지 내려가서 그래도 열기를 누르세요. 버튼은 앱을 열려고 한 뒤 약 1시간 동안 보여요.",
        },
        {
          title: "Mac이 한 번 더 물어봐요",
          detail: "열겠다고 하고, 물어보면 Mac 암호를 입력하세요. 그다음부터 Ruken은 다른 앱처럼 열려요.",
        },
      ],
    },
    windows: {
      name: "Windows",
      own: "이 PC용 Ruken",
      about: "Windows 10과 11용",
      steps: [
        {
          title: "파일 열기",
          detail: "Windows의 PC 보호라는 창이 나올 수 있어요. 추가 정보를 누르고 실행을 누르세요.",
        },
        { title: "안내대로 진행하기", detail: "끝나면 시작 메뉴에 Ruken이 있어요." },
        {
          title: "실행 버튼이 없나요?",
          detail:
            "스마트 앱 컨트롤이 켜져 있어서 저희 앱 같은 새 앱을 막는 거예요. 끄지 말고 브라우저에서 Ruken을 쓰세요.",
        },
      ],
    },
    linux: {
      name: "Linux",
      own: "Linux용 Ruken",
      about: "Ubuntu 24.04, Debian 13 이상, Intel 또는 AMD 컴퓨터용",
      steps: [
        { title: "파일 열기", detail: "컴퓨터의 앱 스토어에서 열려요. 설치를 누르세요." },
        { title: "Ruken 열기", detail: "다른 앱과 같은 곳에 있어요." },
      ],
    },
    android: {
      name: "Android",
      own: "이 휴대폰용 Ruken",
      about: "Android 8 이상",
      steps: [
        { title: "파일 열기", detail: "파일을 보관할지 물어볼 수 있어요. 그렇다고 하세요." },
        { title: "브라우저가 앱을 설치해도 되는지 물어봐요", detail: "허용을 켜고 뒤로 가세요." },
        { title: "설치 누르기", detail: "Ruken은 다른 앱과 같은 곳에 있어요." },
        {
          title: "휴대폰이 차단했나요?",
          detail: "일부 Galaxy 휴대폰은 차단해요. 그 보호 기능은 켜 두고 Ruken을 브라우저에서 이용하세요.",
        },
      ],
    },
    iphone: {
      name: "iPhone과 iPad",
      own: "iPhone과 iPad용 Ruken",
      about: "다운로드할 앱은 아직 없지만, Ruken을 앱처럼 홈 화면에 둘 수 있어요.",
      steps: [
        { title: "Safari에서 ruken.io 열기", detail: "공유를 누르세요. 보이지 않으면 먼저 … 버튼을 누르세요." },
        { title: "홈 화면에 추가 누르기", detail: "목록 아래쪽에 있어요. 그다음 추가를 누르세요." },
        { title: "홈 화면에서 Ruken 열기", detail: "다시 로그인해야 할 수도 있어요." },
      ],
    },
  },
} satisfies AppsWordsShape;
