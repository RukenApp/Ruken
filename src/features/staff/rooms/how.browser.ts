export { default as How } from "../How.svelte";

/** The most letters one page holds, in one press. */
export const HOW_LONGEST = 2000;

/** One page of How we do it. */
export interface HowPage {
  slug: string;
  title: string;
  /** One step on each line. */
  body: string;
  /** When it was last changed, which a press sends back. Null for a page as it was first written. */
  changed: { at: string; by: string | null } | null;
  /** What Ruken AI would change it to. Only for those who may change a page. */
  suggestion: { id: string; body: string } | null;
}
export interface HowView {
  pages: HowPage[];
  /** The page to open first. */
  open: string;
  mayChange: boolean;
  /** Only the owner says yes or no to a suggestion. */
  mayDecide: boolean;
}

export const howAddress = (slug: string) => "/staff/how/" + slug;
export const stepsOf = (body: string) =>
  body
    .split("\n")
    .map(step => step.trim())
    .filter(Boolean);
