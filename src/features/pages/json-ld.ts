/** Facts in schema.org's words. A fact can hold more facts. */
export interface Facts {
  [name: string]: string | Facts | Facts[];
}

const url = "https://ruken.io/";
/** What Home says Ruken is. */
export const homeFacts: Facts = {
  "@graph": [
    { "@type": "Organization", name: "Ruken", url, logo: url + "icon.png" },
    { "@type": "WebSite", name: "Ruken", url },
  ],
};

/** One block of facts for search engines. A name can hold `</script>`, so each character that could end the block, or
 *  break its line, is written as its number. */
export function jsonLd(facts: Facts): string {
  const text = JSON.stringify({ "@context": "https://schema.org", ...facts }).replace(
    /[<>&\u2028\u2029]/g,
    at => "\\u" + at.charCodeAt(0).toString(16).padStart(4, "0"),
  );
  return `<script type="application/ld+json">${text}</script>`;
}
