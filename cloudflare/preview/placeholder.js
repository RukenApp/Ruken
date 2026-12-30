// Answers what the catalogue in ./site does not have (or everything, before there is code): says which pull request
// and commit this preview is.
export default {
  fetch(request, env) {
    const html = `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ruken preview</title><body style="font:20px system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#101018;color:#fff">
<main style="text-align:center"><h1>Ruken</h1><p>Nothing to show yet. The app arrives in slice 1.</p>
<p data-state="ready" style="opacity:.7">${env.PREVIEW_LABEL ?? ""}</p></main></body></html>`;
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  },
};
