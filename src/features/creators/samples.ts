/**
 * The repository's own three clips, by size and SHA-256: `tests/support/maker-clip.mp4`, then `tall.mp4` and `wide.mp4` in `src/stories/clips/`.
 * A preview's address and its sign-ins are public, so outside production nothing else is taken: section 2 of the Slice 10a spec.
 */
const SAMPLES: ReadonlyMap<number, string> = new Map([
  [80_777, "ecef66e7f13de7d7ebc3933dfd7f1e21e12c703c16a132b98c3cf3e71f4cdb14"],
  [70_890, "8d1aec1a91ca72498caa2990f3c8870f7c27425e7c007d469afd572cb0066bcd"],
  [73_208, "150bc0ae0e5f75bfd0a85726832f178e37107978578ac9266af66026b2a74298"],
]);

/** Whether a file of this size can be one, so any other is refused before a byte of it is read. */
export const isSampleSize = (bytes: number) => SAMPLES.has(bytes);
export const isSample = ({ bytes, sha256 }: { bytes: number; sha256: string }) => SAMPLES.get(bytes) === sha256;
