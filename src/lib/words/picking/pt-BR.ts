import type { PickingWords } from "./shape.ts";

export const words: PickingWords = {
  file: {
    pick: "Escolha um arquivo ou solte aqui",
    drop: "Solte aqui",
    going: (percent: number) => `Enviando, ${percent}%`,
    stop: "Parar",
    up: "Enviado",
    failed: "Não foi enviado.",
    another: "Escolher outro",
    why: {
      tooLong: "Esse vídeo é longo demais. Escolha um com menos de um minuto.",
      tooShort: "Esse vídeo é curto demais. Escolha um com mais de 5 segundos.",
      tooBig: "Esse arquivo é grande demais. Escolha um menor.",
      cantOpen: "Não conseguimos abrir esse arquivo. Escolha outro.",
      noIndex: "Esse .zip não tem um index.html na pasta principal. Coloque um e escolha o arquivo de novo.",
    },
  },
  crop: {
    smaller: "Diminuir",
    bigger: "Aumentar",
    label: "Sua imagem",
    move: "Aperte e mova com as setas. Aperte de novo quando estiver do jeito certo.",
  },
  price: {
    youGet: (amount: string) => `Você recebe cerca de ${amount}`,
    countries: "Ver o preço em cada país",
  },
};
