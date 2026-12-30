interface Measurement {
  width: number;
  height: number;
  durationMs: number;
  hasAudio: boolean;
}
interface Element {
  id: number;
  start: number;
  end: number;
}

function* boxes(view: DataView, start: number, end: number): Generator<Element> {
  for (let at = start; at + 8 <= end;) {
    const size = view.getUint32(at);
    const header = size === 1 ? 16 : 8;
    const length = size === 1 ? Number(view.getBigUint64(at + 8)) : size || end - at;
    if (length < header || at + length > end) throw new RangeError();
    yield { id: view.getUint32(at + 4), start: at + header, end: at + length };
    at += length;
  }
}

function movie(view: DataView): Measurement {
  let width = 0,
    height = 0,
    scale = 0,
    duration = 0,
    fragment = 0,
    hasAudio = false;
  for (const box of boxes(view, 0, view.byteLength)) {
    if (box.id !== 0x6d6f6f76) continue; // moov
    for (const { id, start, end } of boxes(view, box.start, box.end)) {
      if (id === 0x6d766864) {
        // mvhd
        const v = view.getUint8(start);
        const at = start + (v ? 20 : 12);
        if (v > 1 || at + (v ? 12 : 8) > end) throw new RangeError();
        scale = view.getUint32(at);
        duration = v ? Number(view.getBigUint64(at + 4)) : view.getUint32(at + 4);
        if (duration === (v ? Number(0xffffffffffffffffn) : 0xffffffff)) duration = 0;
      }
      if (id === 0x6d766578) {
        // mvex
        for (const part of boxes(view, start, end)) {
          if (part.id !== 0x6d656864) continue; // mehd
          const v = view.getUint8(part.start);
          if (v > 1 || part.start + (v ? 12 : 8) > part.end) throw new RangeError();
          fragment = v ? Number(view.getBigUint64(part.start + 4)) : view.getUint32(part.start + 4);
        }
      }
      if (id === 0x7472616b) {
        // trak
        for (const track of boxes(view, start, end)) {
          if (track.id !== 0x746b6864) continue; // tkhd
          const at = track.start + (view.getUint8(track.start) ? 88 : 76);
          if (at + 8 > track.end) throw new RangeError();
          const w = view.getUint32(at) >>> 16,
            h = view.getUint32(at + 4) >>> 16;
          if (w && h) {
            width = w;
            height = h;
          } else if (view.getUint16(at - 40)) hasAudio = true;
        }
      }
    }
  }
  return { width, height, durationMs: ((duration || fragment) * 1000) / scale, hasAudio };
}

function* elements(view: DataView, start: number, end: number): Generator<Element> {
  let at = start;
  function vint(size: boolean) {
    if (at >= end) throw new RangeError();
    const first = view.getUint8(at++);
    const length = Math.clz32(first) - 23;
    if (length > (size ? 8 : 4)) throw new RangeError();
    let n = size ? first & (255 >> length) : first;
    let unknown = size && n === 255 >> length;
    for (let i = 1; i < length; i++) {
      if (at >= end) throw new RangeError();
      const byte = view.getUint8(at++);
      unknown &&= byte === 255;
      n = n * 256 + byte;
    }
    return unknown ? end - at : n;
  }
  while (at < end) {
    const id = vint(false),
      length = vint(true);
    if (length < 0 || at + length > end) throw new RangeError();
    yield { id, start: at, end: at + length };
    at += length;
  }
}

function webm(view: DataView): Measurement {
  let width = 0,
    height = 0,
    scale = 1_000_000,
    duration = 0,
    hasAudio = false;
  function integer(start: number, end: number) {
    if (end - start > 8) throw new RangeError();
    let n = 0;
    for (let i = start; i < end; i++) n = n * 256 + view.getUint8(i);
    return n;
  }
  for (const segment of elements(view, 0, view.byteLength)) {
    if (segment.id !== 0x18538067) continue;
    for (const section of elements(view, segment.start, segment.end)) {
      if (section.id === 0x1549a966) {
        // Info
        for (const { id, start, end } of elements(view, section.start, section.end)) {
          if (id === 0x2ad7b1) scale = integer(start, end);
          if (id === 0x4489) {
            if (end - start === 4) duration = view.getFloat32(start);
            if (end - start === 8) duration = view.getFloat64(start);
          }
        }
      }
      if (section.id !== 0x1654ae6b) continue; // Tracks
      for (const entry of elements(view, section.start, section.end)) {
        if (entry.id !== 0xae) continue;
        for (const track of elements(view, entry.start, entry.end)) {
          if (track.id === 0xe1) hasAudio = true;
          if (track.id !== 0xe0) continue;
          for (const { id, start, end } of elements(view, track.start, track.end)) {
            if (id === 0xb0) width = integer(start, end);
            if (id === 0xba) height = integer(start, end);
          }
        }
      }
    }
  }
  return { width, height, durationMs: (duration * scale) / 1_000_000, hasAudio };
}

export function clipLength(bytes: Uint8Array): Measurement | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    const measurement =
      view.getUint32(0) === 0x1a45dfa3 ? webm(view) : view.getUint32(4) === 0x66747970 ? movie(view) : null;
    if (
      !measurement ||
      !Number.isFinite(measurement.durationMs) ||
      measurement.durationMs <= 0 ||
      ![measurement.width, measurement.height].every(n => n > 0 && n <= 0x7fffffff)
    )
      return null;
    return measurement;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
