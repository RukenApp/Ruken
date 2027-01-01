/** Facts in schema.org's words. A fact can hold more facts. */
export interface Facts {
  [name: string]: string | number | readonly string[] | Facts | Facts[];
}

/** One block of facts for search engines. A name can hold `</script>`, so each character that could end the block, or
 *  break its line, is written as its number. */
export function jsonLd(facts: Facts): string {
  const text = JSON.stringify({ "@context": "https://schema.org", ...facts }).replace(
    /[<>&\u2028\u2029]/g,
    at => "\\u" + at.charCodeAt(0).toString(16).padStart(4, "0"),
  );
  return `<script type="application/ld+json">${text}</script>`;
}
