import { byTopic, isOpen } from "../../../../../features/pages/help/articles.ts";
import { helpWords } from "../../help-words.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent, params }) => {
  const { languages, pays, hides } = await parent(),
    w = await helpWords(languages);
  const answers = byTopic[params.topic].filter(id => isOpen(id, pays, what => hides.includes(what))).slice(0, 5);
  return {
    topic: params.topic,
    title: w.topics[params.topic],
    description: answers.map(id => w.answers[id].title).join(" · ") || w.title,
  };
};
