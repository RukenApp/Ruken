/** A language by its code, such as fr or pt-BR. Whether a game's page can be in it is for whoever reads it. */
export const match = (value: string) => /^[a-z]{2}(?:-[A-Z][A-Za-z]{1,3})?$/.test(value);
