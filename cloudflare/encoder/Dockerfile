# The encoder's image: Node to run server.ts (Node 24 strips its types), and ffmpeg. Cloudflare's Containers run linux/amd64.
FROM --platform=linux/amd64 node:24-alpine
RUN apk add --no-cache ffmpeg tar
WORKDIR /encoder
COPY ladder.ts server.ts ./
# A clip is somebody's file, so what reads it isn't root.
USER node
EXPOSE 8080
CMD ["node", "server.ts"]
