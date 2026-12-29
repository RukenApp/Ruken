/**
 * What the translation test is wrong about (docs/superpowers/languages.md): by language, then by `folder:path` (`:path` for
 * the shared file), then by the part of the complaint to let past, with the reason. The rest of the line is still tested:
 * `ja: { "inbox:harm.help.US": { "number English doesn't, 24": "24時間 is how Japanese says day or night" } }`.
 */
export const FINE: Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>> = {};
