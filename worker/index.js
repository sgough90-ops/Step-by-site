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
    if (/^\/draw\/[a-z0-9-]+\/?$/.test(url.pathname)) {
      const app = await env.ASSETS.fetch(new Request(new URL('/draw/', url), request));
      return new Response(app.body, { status: 200, headers: app.headers });
    }
    return env.ASSETS.fetch(request);
  }
};
