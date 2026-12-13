// One part of a page to read (src/features/pages/LongRead.svelte).
export interface Part {
  /** The part's address on the page, which its chip jumps to. */
  id: string;
  title: string;
  text?: string;
}
