// Whether a wallet's address was typed right. One with both small and capital letters carries a checksum in them (EIP-55), so most
// slips show before any money goes to it. The hash it needs is Keccak-256. Node and Workers only have SHA3-256, which pads differently.

/** How many bytes one turn of the hash takes in, for 256 bits out. */
const BLOCK = 136;
const turned = (lane: bigint, by: number) =>
  BigInt.asUintN(64, (lane << BigInt(by % 64)) | (lane >> BigInt(64 - (by % 64))));

/** The 24 rounds of Keccak-f[1600] (FIPS 202, section 3), on 25 numbers of 64 bits. The one at column x and row y is at x + 5y. */
function mix(state: BigUint64Array) {
  const FIVE = [0, 1, 2, 3, 4] as const;
  let constant = 1;
  for (let round = 0; round < 24; round++) {
    const columns = FIVE.map(x => state[x]! ^ state[x + 5]! ^ state[x + 10]! ^ state[x + 15]! ^ state[x + 20]!);
    for (let at = 0; at < 25; at++) state[at] = state[at]! ^ columns[(at + 4) % 5]! ^ turned(columns[(at + 1) % 5]!, 1);

    // Each lane turns, and moves to the next place on one path through all but the first.
    let x = 1,
      y = 0,
      moving = state[1]!;
    for (let step = 0; step < 24; step++) {
      [x, y] = [y, (2 * x + 3 * y) % 5];
      const next = state[x + 5 * y]!;
      state[x + 5 * y] = turned(moving, ((step + 1) * (step + 2)) / 2);
      moving = next;
    }

    for (let row = 0; row < 25; row += 5) {
      const old = FIVE.map(x => state[row + x]!);
      for (const x of FIVE) state[row + x] = old[x]! ^ (BigInt.asUintN(64, ~old[(x + 1) % 5]!) & old[(x + 2) % 5]!);
    }

    for (let bit = 0; bit < 7; bit++) {
      constant = ((constant << 1) ^ ((constant >> 7) * 0x71)) % 256;
      if (constant & 2) state[0] = state[0]! ^ (1n << BigInt((1 << bit) - 1));
    }
  }
}

/** The Keccak-256 of a text, in hex. */
export function keccak256(text: string): string {
  const said = new TextEncoder().encode(text),
    padded = new Uint8Array((Math.floor(said.length / BLOCK) + 1) * BLOCK);
  padded.set(said);
  // The two marks of the padding meet in one byte when the text ends just before the block does.
  padded[said.length] = 0x01;
  padded[padded.length - 1] = padded[padded.length - 1]! | 0x80;
  const read = new DataView(padded.buffer),
    state = new BigUint64Array(25);
  for (let block = 0; block < padded.length; block += BLOCK) {
    for (let at = 0; at < BLOCK / 8; at++) state[at] = state[at]! ^ read.getBigUint64(block + at * 8, true);
    mix(state);
  }
  const out = new DataView(new ArrayBuffer(32));
  for (let at = 0; at < 4; at++) out.setBigUint64(at * 8, state[at]!, true);
  return Array.from(new Uint8Array(out.buffer), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** The address with its checksum: a letter is a capital where the hash of the small ones has 8 or more. */
function checksummed(address: string) {
  const plain = address.slice(2).toLowerCase(),
    hash = keccak256(plain);
  return "0x" + Array.from(plain, (one, at) => (Number.parseInt(hash[at]!, 16) > 7 ? one.toUpperCase() : one)).join("");
}

/**
 * Whether this can be a wallet's address on a network like the one Ruken names. The one made of zeros is nobody's. One written all in small
 * letters, or all in capitals, has no checksum to go by.
 */
export function isWallet(address: string): boolean {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address) || /^0x0{40}$/.test(address)) return false;
  const letters = address.slice(2);
  return letters === letters.toLowerCase() || letters === letters.toUpperCase() || address === checksummed(address);
}
