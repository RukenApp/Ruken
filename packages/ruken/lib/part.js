import { open } from "node:fs/promises";

/**
 * A piece of a file, so one of hundreds of megabytes is never held whole.
 *
 * @param {string} file @param {number} offset @param {number} length
 */
export async function readPart(file, offset, length) {
  const opened = await open(file);
  try {
    const { buffer, bytesRead } = await opened.read(new Uint8Array(length), 0, length, offset);
    return buffer.subarray(0, bytesRead);
  } finally {
    await opened.close();
  }
}
