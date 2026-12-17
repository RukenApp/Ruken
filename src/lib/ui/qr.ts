// QR Model 2, version 6-L. Byte mode, two equal blocks, mask 0.
// 134 bytes covers an app origin and a game slug. Never silently truncate a URL.
function multiply(a: number, b: number) {
  let value = 0;
  for (; b; b >>= 1) {
    if (b & 1) value ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
  }
  return value;
}

function parity(data: number[]) {
  const generator = [1];
  let root = 1;
  for (let degree = 0; degree < 18; degree++) {
    generator.push(0);
    for (let j = degree + 1; j > 0; j--) generator[j] = generator[j]! ^ multiply(generator[j - 1]!, root);
    root = multiply(root, 2);
  }
  const work = data.concat(Array<number>(18).fill(0));
  for (let i = 0; i < data.length; i++) {
    const factor = work[i]!;
    generator.forEach((term, j) => (work[i + j] = work[i + j]! ^ multiply(term, factor)));
  }
  return work.slice(data.length);
}

export function qrPath(link: string) {
  const bytes = new TextEncoder().encode(link);
  if (bytes.length > 134) return null;
  const data = [64 | (bytes.length >> 4)];
  let carry = bytes.length & 15;
  for (const byte of bytes) {
    data.push((carry << 4) | (byte >> 4));
    carry = byte & 15;
  }
  data.push(carry << 4);
  for (let pad = 0; data.length < 136; pad++) data.push(pad % 2 ? 17 : 236);
  const left = data.slice(0, 68),
    right = data.slice(68);
  const weave = (a: number[], b: number[]) => a.flatMap((byte, i) => [byte, b[i]!]);
  const stream = weave(left, right).concat(weave(parity(left), parity(right)));
  const n = 41;
  const cells = new Map<number, boolean>();
  function set(x: number, y: number, on: boolean) {
    if (x >= 0 && x < n && y >= 0 && y < n) cells.set(y * n + x, on);
  }
  for (let i = 0; i < n; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  function square(cx: number, cy: number, r: number) {
    for (let x = -r; x <= r; x++)
      for (let y = -r; y <= r; y++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        set(cx + x, cy + y, r === 4 ? d !== 4 && d !== 2 : d !== 1);
      }
  }
  square(3, 3, 4);
  square(n - 4, 3, 4);
  square(3, n - 4, 4);
  square(34, 34, 2);
  const bit = (i: number) => !!(0x77c4 & (1 << i));
  for (let i = 0; i < 15; i++) {
    if (i < 8) set(8, i < 6 ? i : i + 1, bit(i));
    else set(i === 8 ? 7 : 14 - i, 8, bit(i));
    if (i < 8) set(n - 1 - i, 8, bit(i));
    else set(8, n - 15 + i, bit(i));
  }
  set(8, n - 8, true);
  let pos = 0,
    up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let row = 0; row < n; row++) {
      const y = up ? n - 1 - row : row;
      for (const x of [col, col - 1]) {
        if (cells.has(y * n + x)) continue;
        const on = !!((stream[pos >> 3] ?? 0) & (128 >> (pos % 8)));
        set(x, y, on !== ((x + y) % 2 === 0));
        pos++;
      }
    }
    up = !up;
  }
  return [...cells].map(([i, on]) => (on ? `M${i % n} ${Math.floor(i / n)}h1v1h-1z` : "")).join("");
}
