/**
 * What answers one of the AI ports. A vendor costs money, so it says the most that one ask can cost, in micros. That much is set
 * aside before it is asked.
 */
export type Service<Ask> = { readonly name: "off" | "fake" } | { readonly name: "vendor"; most(ask: Ask): number };

/** The most one ask can cost. Only a vendor costs anything. */
export const mostOf = <Ask>(service: Service<Ask>, ask: Ask): number =>
  service.name === "vendor" ? service.most(ask) : 0;
