import type { PickingWords } from "./shape.ts";

export const words: PickingWords = {
  file: {
    pick: "Elige un archivo o suéltalo aquí",
    drop: "Suéltalo aquí",
    going: (percent: number) => `Subiendo, ${percent}%`,
    stop: "Detener",
    up: "Ya se subió",
    failed: "No se subió.",
    another: "Elegir otro",
    why: {
      tooLong: "Ese video es demasiado largo. Elige uno de menos de un minuto.",
      tooShort: "Ese video es demasiado corto. Elige uno de más de 5 segundos.",
      tooBig: "Ese archivo es demasiado grande. Elige uno más pequeño.",
      cantOpen: "No podemos abrir ese archivo. Elige otro.",
      noIndex: "Ese .zip no tiene un index.html en la carpeta principal. Agrégalo y vuelve a elegirlo.",
    },
  },
  crop: {
    smaller: "Más pequeña",
    bigger: "Más grande",
    label: "Tu imagen",
    move: "Presiónala y muévela con las flechas. Presiónala otra vez cuando se vea bien.",
  },
  price: {
    youGet: (amount: string) => `Recibes alrededor de ${amount}`,
    countries: "Ver el precio en cada país",
  },
};
