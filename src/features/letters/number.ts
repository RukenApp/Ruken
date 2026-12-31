/** The number someone is given for their message: the end of its id, as people read it out. */
export const numberOf = (id: string) => `${id.slice(-8, -4)}-${id.slice(-4)}`.toUpperCase();
