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

export function ffmpegArgs(clip: {
  input: string;
  outDir: string;
  width: number;
  height: number;
  hasAudio: boolean;
}): string[] {
  const { input, outDir, width, height, hasAudio } = clip;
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
    args.push("-map_metadata", "-1", "-map_chapters", "-1", "-movflags", "+faststart", `${outDir}/${version.name}.mp4`);
  }
  const poster = Math.max(2, 2 * Math.floor(Math.min(width, height, 720) / 2));
  args.push("-map", "0:v:0", "-vf", scale(poster), "-frames:v", "1", "-map_metadata", "-1", `${outDir}/poster.jpg`);
  return args;
}
