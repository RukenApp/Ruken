export function count(id: string, played = false) {
  void fetch("/api/creators/watched", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(played ? { played: id } : { posts: [id] }),
  }).catch(() => {});
}
