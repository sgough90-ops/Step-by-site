// 5 Dec 2026: every screen of Step by Draw has its own address (step-by.com/draw/kangaroo, /draw/animals-capital-letters ...).
// Files in public/ are served first as before; this only runs when no file matches. An address like /draw/<name>
// gets the app page (draw/index.html), and the app opens that screen (draw/sb-routes.js). Anything else is a normal 404.
//
// 11 Dec 2026: ordering prints through Peecho.
// - POST /api/print-file: the parent's finished PDF (book, poster or print), sent only when they press Order after the
//   tick box. Kept in Workers KV (PRINT_FILES) under a long random name for 30 days, then deleted automatically.
//   KV holds at most 25 MB per value, so a big book is kept in 20 MB pieces.
// - GET /print-file/<id>.pdf: that PDF, for Peecho to fetch and print once the parent has paid at Peecho's checkout.
// - GET /api/peecho-button.js: Peecho's print button script for this account. The button key is a Cloudflare secret
//   (PEECHO_BUTTON_KEY), pasted in by Stuart, so it is not written in the code.
const DAY = 86400, KEEP = 30 * DAY, PIECE = 20 * 1024 * 1024, MAXPDF = 95 * 1024 * 1024;
const ID = /^\/print-file\/([a-f0-9]{32})\.pdf$/;
// 14 Dec 2026: the iPhone app (App Store) runs from capacitor://localhost, so it may send print PDFs here too.
const APP_ORIGIN = 'capacitor://localhost';
const OK_ORIGIN = /^(https:\/\/(www\.)?step-by\.com|capacitor:\/\/localhost)$/;
const cors = o => (o === APP_ORIGIN ? { 'Access-Control-Allow-Origin': o, 'Vary': 'Origin' } : {});

async function savePdf(request, env) {
  if (!env.PRINT_FILES) return new Response('Not set up', { status: 503 });
  const origin = request.headers.get('Origin') || '';
  if (origin && !OK_ORIGIN.test(origin)) return new Response('Not allowed', { status: 403 });
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAXPDF) return new Response('Too big', { status: 413 });
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 1000 || buf.byteLength > MAXPDF) return new Response('Bad size', { status: 400 });
  const head = new TextDecoder().decode(new Uint8Array(buf, 0, 5));
  if (head !== '%PDF-') return new Response('Not a PDF', { status: 400 });
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const n = Math.ceil(buf.byteLength / PIECE);
  for (let i = 0; i < n; i++) {
    await env.PRINT_FILES.put(id + ':' + i, buf.slice(i * PIECE, (i + 1) * PIECE), { expirationTtl: KEEP });
  }
  await env.PRINT_FILES.put(id, JSON.stringify({ n, size: buf.byteLength }), { expirationTtl: KEEP });
  const url = new URL('/print-file/' + id + '.pdf', 'https://step-by.com').toString();
  return Response.json({ src: url }, { headers: { 'Cache-Control': 'no-store', ...cors(origin) } });
}

async function getPdf(id, env) {
  if (!env.PRINT_FILES) return new Response('Not found', { status: 404 });
  const meta = await env.PRINT_FILES.get(id, 'json');
  if (!meta) return new Response('Not found', { status: 404 });
  const parts = [];
  for (let i = 0; i < meta.n; i++) {
    const p = await env.PRINT_FILES.get(id + ':' + i, 'arrayBuffer');
    if (!p) return new Response('Not found', { status: 404 });
    parts.push(p);
  }
  return new Response(new Blob(parts), { headers: {
    'Content-Type': 'application/pdf', 'Content-Length': String(meta.size),
    'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
}

// 27 Dec 2026: step-by.com/draw/<name> is the app page with that drawing's own title, description and words already in it,
// so Google can read them (public/words/<name>.json, made by tools/seo-pages/words.py; draw/sb-words.js shows them behind
// a small arrow). If anything is missing, the plain app page is sent, as before.
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
async function drawPage(slug, url, request, env) {
  const h = new Headers(request.headers);
  h.delete('If-None-Match'); h.delete('If-Modified-Since'); h.delete('Range');
  const [app, wr] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/draw/', url), { method: request.method, headers: h })),
    env.ASSETS.fetch(new Request(new URL('/words/' + slug + '.json', url)))]);
  let w = null;
  if (wr.ok) { try { w = await wr.json(); } catch (e) { w = null; } }
  const headers = new Headers(app.headers);
  if (!app.ok || !app.body || !w) return new Response(app.body, { status: 200, headers });
  // one tag for the app page and the words together, so browsers can keep their copy until either changes
  const tag = (headers.get('ETag') || '').replace(/^W\//, '').replace(/"/g, '');
  headers.delete('Content-Length');
  if (tag) {
    const mine = tag + '-' + w.v;
    headers.set('ETag', 'W/"' + mine + '"');
    if ((request.headers.get('If-None-Match') || '').includes(mine)) {
      app.body.cancel();
      return new Response(null, { status: 304, headers });
    }
  }
  const page = 'https://step-by.com/draw/' + slug;
  const head = '<title>' + esc(w.t) + '</title><meta name="description" content="' + esc(w.d) + '"><link rel="canonical" href="' + page + '">' +
    '<meta property="og:title" content="' + esc(w.t) + '"><meta property="og:description" content="' + esc(w.d) + '"><meta property="og:url" content="' + page + '">' +
    (w.p ? '<meta property="og:image" content="https://step-by.com' + esc(w.p) + '">' : '');
  const words = w.h ? '<div id="sbwords" data-slug="' + slug + '" style="position:fixed;inset:0;visibility:hidden;overflow:hidden">' + w.h + '</div>' : '';
  // only the first few KB are looked at; the rest of the page streams straight through
  const enc = new TextEncoder(), H = enc.encode('<head>'), B = enc.encode('<body>');
  const find = (buf, pat) => { outer: for (let i = 0; i + pat.length <= buf.length; i++) { for (let j = 0; j < pat.length; j++) if (buf[i + j] !== pat[j]) continue outer; return i + pat.length; } return -1; };
  let held = new Uint8Array(0), done = false;
  const ts = new TransformStream({
    transform(chunk, c) {
      if (done) return c.enqueue(chunk);
      const n = new Uint8Array(held.length + chunk.length); n.set(held); n.set(chunk, held.length); held = n;
      const top = held.subarray(0, 65536), i = find(top, H), j = i < 0 ? -1 : find(top, B);
      if (j < 0) { if (held.length > 65536) { done = true; c.enqueue(held); } return; }
      done = true;
      c.enqueue(held.slice(0, i)); c.enqueue(enc.encode(head));
      // the home page's own title sits between <!--home--> marks near the top of the app page: not wanted here
      c.enqueue(enc.encode(new TextDecoder().decode(held.slice(i, j)).replace(/<!--home-->[\s\S]*?<!--\/home-->/, ''))); c.enqueue(enc.encode(words)); c.enqueue(held.slice(j));
    },
    flush(c) { if (!done && held.length) c.enqueue(held); }
  });
  return new Response(app.body.pipeThrough(ts), { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // 14 Dec 2026: short-lived test notes from the iPhone app (sound states and errors only, nothing personal),
    // kept a day, so Claude can see what goes wrong on the phone without a Mac.
    if (url.pathname === '/api/app-log' && env.PRINT_FILES) {
      if (request.method === 'POST') {
        return new Response('Off', { status: 410 });   // test notes switched off for the App Store version (14 Dec 2026)
        if ((request.headers.get('Origin') || '') !== APP_ORIGIN) return new Response('No', { status: 403 });
        const t = (await request.text()).slice(0, 4000);
        await env.PRINT_FILES.put('applog:' + Date.now() + ':' + Math.random().toString(36).slice(2, 6), t, { expirationTtl: 86400 });
        return new Response('ok', { headers: cors(APP_ORIGIN) });
      }
      const l = await env.PRINT_FILES.list({ prefix: 'applog:' });
      const out = [];
      for (const k of l.keys.slice(-60)) out.push(k.name.split(':')[1] + ' ' + (await env.PRINT_FILES.get(k.name)));
      return new Response(out.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/api/print-file') {
      if (request.method === 'OPTIONS') {
        const o = request.headers.get('Origin') || '';
        if (o !== APP_ORIGIN) return new Response(null, { status: 204 });
        return new Response(null, { status: 204, headers: { ...cors(o),
          'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
      }
      if (request.method !== 'POST') return new Response('Use POST', { status: 405 });
      return savePdf(request, env);
    }
    const m = url.pathname.match(ID);
    if (m && (request.method === 'GET' || request.method === 'HEAD')) return getPdf(m[1], env);
    if (url.pathname === '/api/peecho-button.js') {
      const key = String(env.PEECHO_BUTTON_KEY || '').trim();
      if (!/^[A-Za-z0-9_-]+$/.test(key)) return new Response('/* Peecho not set up yet */', { status: 503, headers: { 'Content-Type': 'text/javascript' } });
      return Response.redirect('https://d3aln0nj58oevo.cloudfront.net/button/script/' + key + '.js', 302);
    }
    const d = url.pathname.match(/^\/draw\/([a-z0-9-]+)\/?$/);
    if (d) return drawPage(d[1], url, request, env);
    return env.ASSETS.fetch(request);
  }
};
