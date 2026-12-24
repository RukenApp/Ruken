// The versions a clip is streamed at, and the ffmpeg command that makes them. No imports, so the encoder's own server
// (server.ts, run by Node in the Container) and the tests read the same rules.

interface Version {
  name: string;
  short: number;
  videoKbps: number;
  audioKbps: number;
  mono: boolean;
}

/**
 * Every version a clip can have: its short side in pixels, its video rate and its sound. The lightest, 240, is made
 * for every clip, so a slow line always has something to play; the rest only where the original is at least that big.
 */
export const VERSIONS: readonly Version[] = [
  { name: "240", short: 240, videoKbps: 250, audioKbps: 48, mono: true },
  { name: "360", short: 360, videoKbps: 600, audioKbps: 96, mono: false },
  { name: "480", short: 480, videoKbps: 1000, audioKbps: 96, mono: false },
  { name: "720", short: 720, videoKbps: 2500, audioKbps: 128, mono: false },
  { name: "1080", short: 1080, videoKbps: 4500, audioKbps: 128, mono: false },
];

/** The versions an original of this size gets: 240 always, and each bigger one its short side reaches. */
export function versionsFor(width: number, height: number): Version[] {
  const short = Math.min(width, height);
  return VERSIONS.filter((version) => version.short === 240 || version.short <= short);
}

// ffmpeg autorotates before filtering. Choose the axis from the displayed picture and round the other side to even.
function scale(short: number): string {
  return `scale=w='if(gt(iw,ih),-2,${short})':h='if(gt(iw,ih),${short},-2)'`;
}

/** The long side of a still our AI looks at, and the most seconds of a clip it gets. A clip may be a minute long. */
const STILL = 432;
export const LOOK_SECONDS = 61;

/**
 * What our AI looks at in a clip: the first picture of each second, and the sound, small and in one channel. Nothing of when, where or
 * with what it was made stays in them.
 */
export function lookArgs({ input, outDir, hasAudio }: { input: string; outDir: string; hasAudio: boolean }): string[] {
  const size = `scale=w='if(gt(iw,ih),min(iw,${STILL}),-2)':h='if(gt(iw,ih),-2,min(ih,${STILL}))'`;
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", input];
  args.push("-map", "0:v:0", "-vf", `setpts=PTS-STARTPTS,select='gte(t,selected_n)',${size}`, "-fps_mode", "vfr");
  args.push("-frames:v", String(LOOK_SECONDS), "-q:v", "5", "-map_metadata", "-1", `${outDir}/%03d.jpg`);
  if (hasAudio) {
    args.push("-map", "0:a:0", "-t", String(LOOK_SECONDS), "-c:a", "aac", "-b:a", "32k", "-ac", "1", "-ar", "16000");
    args.push("-map_metadata", "-1", "-map_chapters", "-1", `${outDir}/sound.m4a`);
  }
  return args;
}

/**
 * How long a fan clip may be. The browser and the file can say anything, so the encoder measures: first the file, and then the smallest size it made
 * of it, as a file can hold more than it says. Each size is cut at a length that is over the most, so what was cut is seen to be too long.
 */
export const FAN_CLIP = { leastMs: 15_000, mostMs: 60_500, cutSeconds: 61 } as const;
/** Why a fan clip is refused at once. Making it again would end the same. */
export const REFUSALS = ["too_short", "too_long", "too_slow", "unreadable"] as const;
export type Refusal = (typeof REFUSALS)[number];

export function ffmpegArgs(clip: {
  input: string;
  outDir: string;
  width: number;
  height: number;
  hasAudio: boolean;
  /** The most seconds of each size. A maker's clip has none, as its length was read when it came. */
  cutSeconds?: number;
}): string[] {
  const { input, outDir, width, height, hasAudio, cutSeconds } = clip;
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", input];
  for (const version of versionsFor(width, height)) {
    const rate = version.videoKbps;
    args.push("-map", "0:v:0", "-vf", `setpts=PTS-STARTPTS,${scale(version.short)}`);
    args.push("-c:v", "libx264", "-preset", "veryfast", "-profile:v", "main", "-pix_fmt", "yuv420p");
    args.push("-bf", "0", "-sc_threshold", "0", "-g", "600", "-force_key_frames", "expr:gte(t,2*n_forced)");
    args.push("-b:v", `${rate}k`, "-maxrate", `${Math.round(rate * 1.1)}k`, "-bufsize", `${rate * 2}k`);
    if (hasAudio) {
      args.push("-map", "0:a:0", "-af", "asetpts=PTS-STARTPTS", "-c:a", "aac", "-b:a", `${version.audioKbps}k`);
      if (version.mono) args.push("-ac", "1");
    }
    if (cutSeconds) args.push("-t", String(cutSeconds));
    args.push("-map_metadata", "-1", "-map_chapters", "-1", "-movflags", "+faststart", `${outDir}/${version.name}.mp4`);
  }
  const poster = Math.max(2, 2 * Math.floor(Math.min(width, height, 720) / 2));
  args.push("-map", "0:v:0", "-vf", scale(poster), "-frames:v", "1", "-map_metadata", "-1", `${outDir}/poster.jpg`);
  return args;
}
