import { fine as es } from "./fine-lines/es.ts";
import { fine as fr } from "./fine-lines/fr.ts";
import { fine as ja } from "./fine-lines/ja.ts";
import { fine as ko } from "./fine-lines/ko.ts";
import { fine as ptBR } from "./fine-lines/pt-BR.ts";
import { fine as ru } from "./fine-lines/ru.ts";
import { fine as zhHans } from "./fine-lines/zh-Hans.ts";

/**
 * What the translation test is wrong about (docs/superpowers/languages.md), a file for each language: by `folder:path` (`:path` for
 * the shared file), then by the part of the complaint to let past, with the reason. The rest of the line is still tested:
 * `{ "inbox:harm.help.US": { "number English doesn't, 24": "24時間 is how Japanese says day or night" } }`.
 */
export type Fine = Readonly<Record<string, Readonly<Record<string, string>>>>;
export const FINE: Record<string, Fine> = { es, fr, ja, ko, "pt-BR": ptBR, ru, "zh-Hans": zhHans };
