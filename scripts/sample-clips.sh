#!/usr/bin/env bash
# Makes the catalogue's two sample clips (spec 2026-12-12: stories use small sample MP4s made here, never a maker's
# clip): an upright and a wide test pattern, 3 seconds, with a quiet tone so Sound has something to turn on.
set -euo pipefail
cd "$(dirname "$0")/../src/stories/clips"
make() { ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=$1:rate=24:duration=3" -f lavfi -i "sine=frequency=$2:duration=3" \
  -c:v libx264 -preset veryslow -crf 36 -pix_fmt yuv420p -c:a aac -b:a 24k -movflags +faststart -shortest "$3"; }
[[ -f tall.mp4 ]] || make 360x640 330 tall.mp4
[[ -f wide.mp4 ]] || make 640x360 440 wide.mp4
# Stories play only clips whose width divides by 16 (tests/story-clips.test.ts), and the ladder's small wide one is 426.
[[ -f small.mp4 ]] || make 432x240 440 small.mp4
# What the studio journeys upload as a maker's clip: really 16 seconds, inside the 15 to 60 the site takes, with its
# header in milliseconds, where tests/support/studio.ts writes a length.
maker=../../../tests/support/maker-clip.mp4
[[ -f $maker ]] || ffmpeg -loglevel error -f lavfi -i "testsrc=size=360x640:rate=12:duration=16" -f lavfi -i "sine=frequency=330:duration=16" \
  -c:v libx264 -preset veryslow -crf 40 -pix_fmt yuv420p -c:a aac -b:a 24k -movflags +faststart -movie_timescale 1000 -shortest "$maker"

# Keep existing Slice 1 originals byte-for-byte. Encode them with the container's own ladder rules.
node --input-type=module <<'JS'
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { ffmpegArgs, versionsFor } from "../../../cloudflare/encoder/ladder.ts";

for (const name of ["tall", "wide"]) {
  const input = name + ".mp4";
  const outDir = "ladder/" + name;
  mkdirSync(outDir, { recursive: true });
  const { streams, format } = JSON.parse(execFileSync("ffprobe", [
    "-v", "error", "-show_streams", "-show_format", "-of", "json", input
  ]));
  const { width, height } = streams.find(stream => stream.codec_type === "video");
  const hasAudio = streams.some(stream => stream.codec_type === "audio");
  const durationMs = Math.round(Number(format.duration) * 1000);
  const sizes = versionsFor(width, height).map(version => version.short);
  const facts = { width, height, durationMs, hasAudio, sizes };
  execFileSync("ffmpeg", ffmpegArgs({ input, outDir, ...facts }));
  writeFileSync(outDir + "/facts.json", JSON.stringify(facts) + "\n");
}
JS
ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=64x64" -frames:v 1 ladder/maker-photo.jpg
