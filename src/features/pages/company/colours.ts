/** The colours the Press kit shows, by their names in src/lib/ui/tokens.css. */
export const shown = ["felt", "felt-raised", "pay", "pay-light", "sage", "chalk"] as const;

export type ColourCodes = Readonly<Record<(typeof shown)[number], string>>;

/** Each colour's code, read from the tokens file's own text so the two can't differ. */
export function colourCodes(tokens: string): ColourCodes {
  return Object.fromEntries(
    shown.map(name => {
      const code = new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(tokens)?.[1];
      if (!code) throw new Error(`tokens.css has no --${name}`);
      return [name, code];
    }),
  ) as ColourCodes;
}
