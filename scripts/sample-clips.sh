#!/usr/bin/env bash
# Makes the catalogue's two sample clips (spec 2026-12-12: stories use small sample MP4s made here, never a maker's
# clip): an upright and a wide test pattern, 3 seconds, with a quiet tone so Sound has something to turn on.
set -euo pipefail
cd "$(dirname "$0")/../src/stories/clips"
make() { ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=$1:rate=24:duration=3" -f lavfi -i "sine=frequency=$2:duration=3" \
  -c:v libx264 -preset veryslow -crf 36 -pix_fmt yuv420p -c:a aac -b:a 24k -movflags +faststart -shortest "$3"; }
make 360x640 330 tall.mp4
make 640x360 440 wide.mp4
