import { PREFIX } from "./prefix.js";

export const media = {
  clips: `${PREFIX} clips [add|remove] <game> upright|wide [file|position]`,
  pictures: `${PREFIX} pictures [add|remove] <game> [file|position]`,
  post: `${PREFIX} post [change|delete] <game> [id] ["title" "body"] [--picture <key|none>] [--tell-followers [on|off]]`,
  /** @param {number} position */
  added: position => `Added at position ${position}.`,
  removed: "Removed.",
  empty: "Nothing here yet.",
  unreadable: "Check the file and try again.",
  picture: "Choose a JPEG, PNG or WebP picture up to 5 MB.",
  clip: "Choose an MP4, MOV or WebM video up to 30 MB.",
  /** @param {string} id */
  saved: id => `Saved post ${id}.`,
  /** @param {{position:number, bytes:number, state?:string, held:boolean, key?:string}} row */
  row: row =>
    `${row.position}. ${row.bytes} bytes${row.state ? " · " + row.state : ""}${row.held ? " · waiting for review" : ""}${row.key ? " · " + row.key : ""}`,
};
