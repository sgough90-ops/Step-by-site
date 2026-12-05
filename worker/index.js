// 5 Dec 2026: every screen of Step by Draw has its own address (step-by.com/draw/kangaroo, /draw/animals-capital-letters ...).
// Files in public/ are served first as before; this only runs when no file matches. An address like /draw/<name>
// gets the app page (draw/index.html), and the app opens that screen (draw/sb-routes.js). Anything else is a normal 404.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/^\/draw\/[a-z0-9-]+\/?$/.test(url.pathname)) {
      const app = await env.ASSETS.fetch(new Request(new URL('/draw/', url), request));
      return new Response(app.body, { status: 200, headers: app.headers });
    }
    return env.ASSETS.fetch(request);
  }
};
