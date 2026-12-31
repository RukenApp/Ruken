import { defineParams } from "@sveltejs/kit/params";
import { match as article } from "./article.ts";
import { match as topic } from "./topic.ts";
import { match } from "./at.ts";
import { match as bare } from "./bare.ts";
import { match as awardstep } from "./awardstep.ts";
import { match as editionstep } from "./editionstep.ts";
import { match as contact } from "./contact.ts";
import { match as extrastep } from "./extrastep.ts";
import { match as id } from "./id.ts";
import { match as language } from "./language.ts";
import { match as piece } from "./piece.ts";
import { match as place } from "./place.ts";
import { match as post } from "./post.ts";
import { match as limit } from "./limit.ts";
import { match as month } from "./month.ts";
import { match as question } from "./question.ts";
import { match as story } from "./story.ts";
import { match as stray } from "./stray.ts";

export const params = defineParams({
  language: value => (language(value) ? value : undefined),
  article: value => (article(value) ? value : undefined),
  topic: value => (topic(value) ? value : undefined),
  at: value => (match(value) ? value : undefined),
  bare: value => (bare(value) ? value : undefined),
  awardstep: value => (awardstep(value) ? value : undefined),
  editionstep: value => (editionstep(value) ? value : undefined),
  contact: value => (contact(value) ? value : undefined),
  extrastep: value => (extrastep(value) ? value : undefined),
  id: value => (id(value) ? value : undefined),
  piece: value => (piece(value) ? value : undefined),
  place: value => (place(value) ? value : undefined),
  post: value => (post(value) ? value : undefined),
  limit: value => (limit(value) ? value : undefined),
  month: value => (month(value) ? value : undefined),
  question: value => (question(value) ? value : undefined),
  story: value => (story(value) ? value : undefined),
  stray: value => (stray(value) ? value : undefined),
});
