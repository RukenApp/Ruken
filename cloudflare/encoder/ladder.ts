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

/**
 * The ffmpeg arguments that turn `input` into an HLS stream in `outDir`: `main.m3u8`, and a folder per version with
 * `index.m3u8`, an init piece and fMP4 pieces. The first piece is 2 s, so a clip starts on a small fetch, and the rest
 * 4 s. A key frame is forced at 0, 2, 6, 10 s and so on, so every version cuts at the same moments.
 */
export function ffmpegArgs(clip: {
  input: string;
  outDir: string;
  width: number;
  height: number;
  hasAudio: boolean;
}): string[] {
  const { input, outDir, width, height, hasAudio } = clip;
  const versions = versionsFor(width, height);
  const scales = versions
    .map((version, index) => {
      // The short side is the version's size; the long side follows the original's shape, kept even for H.264. The side
      // is read inside the filter, from the picture as it plays: a phone stores an upright clip on its side with a turn,
      // which ffmpeg applies before the filter, so the stored width and height would get it the wrong way round.
      const short = String(version.short);
      const size = `w='if(gt(iw,ih),-2,${short})':h='if(gt(iw,ih),${short},-2)'`;
      return `[v${String(index)}]scale=${size}[out${String(index)}]`;
    })
    .join(";");
  const split = `[0:v]split=${String(versions.length)}${versions.map((_, index) => `[v${String(index)}]`).join("")}`;
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", input];
  args.push("-filter_complex", `${split};${scales}`);
  versions.forEach((_, index) => args.push("-map", `[out${String(index)}]`));
  if (hasAudio) versions.forEach(() => args.push("-map", "0:a:0"));
  args.push("-c:v", "libx264", "-preset", "veryfast", "-profile:v", "main", "-pix_fmt", "yuv420p");
  args.push("-sc_threshold", "0", "-g", "600");
  args.push("-force_key_frames", "expr:gte(t,if(eq(n_forced,0),0,4*n_forced-2))");
  versions.forEach((version, index) => {
    const at = String(index);
    args.push(`-b:v:${at}`, `${String(version.videoKbps)}k`);
    args.push(`-maxrate:v:${at}`, `${String(Math.round(version.videoKbps * 1.1))}k`);
    args.push(`-bufsize:v:${at}`, `${String(version.videoKbps * 2)}k`);
  });
  if (hasAudio) {
    args.push("-c:a", "aac");
    versions.forEach((version, index) => {
      args.push(`-b:a:${String(index)}`, `${String(version.audioKbps)}k`);
      if (version.mono) args.push(`-ac:a:${String(index)}`, "1");
    });
  }
  const streamMap = versions
    .map(
      (version, index) => `v:${String(index)}${hasAudio ? `,a:${String(index)}` : ""},name:${version.name}`,
    )
    .join(" ");
  args.push("-var_stream_map", streamMap, "-master_pl_name", "main.m3u8");
  args.push("-f", "hls", "-hls_segment_type", "fmp4", "-hls_init_time", "2", "-hls_time", "4");
  args.push("-hls_playlist_type", "vod", "-hls_fmp4_init_filename", "init.mp4");
  args.push("-hls_segment_filename", `${outDir}/%v/%d.m4s`, `${outDir}/%v/index.m3u8`);
  return args;
}
