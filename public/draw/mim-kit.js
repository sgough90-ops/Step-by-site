/* 6 Dec 2026: Make it move "kit" films.
   A kit film is put together on the device: one real-looking place photo, the child's own photographed drawing
   (cut out of its paper, moved as ONE piece, never redrawn), and the shared sound kit (vidIQ tunes, sound effects and
   wordless voices). Nothing leaves the device. 15 seconds, then the Step by Draw end page with watch-again and share.
   Films are in FILMS below; each one says where the drawing is at every moment (pose), where the camera is (cam),
   what the place does (bubbles, darkness, a current, an ink cloud) and which sounds play when.
   A drawing without a kit film keeps its earlier Make it move. */
(function () {
  "use strict";
  var W = 720, H = 1280, DUR = 15, END = 2.6, TAU = Math.PI * 2, BASE = "mim-kit/", VER = "10";
  function G(id) { return document.getElementById(id); }
  function clamp(x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return x < a ? a : x > b ? b : x; }
  function seg(t, a, b) { return b > a ? clamp((t - a) / (b - a)) : (t >= b ? 1 : 0); }
  function eio(u) { return 0.5 - 0.5 * Math.cos(Math.PI * clamp(u)); }
  function eout(u, p) { return 1 - Math.pow(1 - clamp(u), p == null ? 3 : p); }
  function ein(u, p) { return Math.pow(clamp(u), p == null ? 2 : p); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function backOut(u, s) { s = s == null ? 1.7 : s; u = clamp(u) - 1; return u * u * ((s + 1) * u + s) + 1; }
  function damped(u, f, d) { return Math.exp(-(d == null ? 5 : d) * u) * Math.cos(TAU * (f == null ? 3 : f) * u); }
  function sin(x) { return Math.sin(x); }
  /* keys: [time, value, ease] ; the ease is how it arrives at that key */
  function kf(t, K) {
    if (t <= K[0][0]) return K[0][1];
    for (var i = 1; i < K.length; i++) if (t <= K[i][0]) {
      var u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]), m = K[i][2] || "io";
      u = m === "l" ? u : m === "o" ? eout(u) : m === "i" ? ein(u) : m === "b" ? backOut(u) : m === "o2" ? eout(u, 2) : eio(u);
      return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * u;
    }
    return K[K.length - 1][1];
  }
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------------------------------------------------------------- the engine */
  var BUB = null;
  function bubbleSprite() {
    if (BUB) return BUB;
    var S = 256, c = document.createElement("canvas"); c.width = c.height = S; var g = c.getContext("2d"), r = S / 2;
    var a = g.createRadialGradient(r, r, r * 0.55, r, r, r);
    a.addColorStop(0, "rgba(255,255,255,0.05)"); a.addColorStop(0.82, "rgba(255,255,255,0.10)"); a.addColorStop(0.95, "rgba(255,255,255,0.62)"); a.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = a; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
    function shine(x, y, rx, ry, al) { g.save(); g.translate(x, y); g.scale(rx, ry); var q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, "rgba(255,255,255," + al + ")"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }
    shine(r * 0.60, r * 0.56, r * 0.30, r * 0.19, 0.95); shine(r * 0.40, r * 0.84, r * 0.09, r * 0.09, 0.55); shine(r * 1.36, r * 1.44, r * 0.18, r * 0.11, 0.22);
    BUB = c; return c;
  }
  function Film(def, bg, sprite) {
    var F = this; F.def = def; F.bg = bg; F.sp = sprite; F.BW = bg.naturalWidth || bg.width; F.BH = bg.naturalHeight || bg.height;
    F.sw = sprite.naturalWidth || sprite.width; F.sh = sprite.naturalHeight || sprite.height;
    /* the drawing is sized by its longer side, so a tall or a wide photo both sit well */
    var k = def.width / Math.max(F.sw, F.sh * (def.aspect || 0.82)); F.pw = F.sw * k; F.ph = F.sh * k;
    F.behind = []; F.front = []; F.post = []; F.puffs = []; F.shadowY = null; F.wobble = def.wobble == null ? 1 : def.wobble; F.rand = rng(def.seed || 7);
    F.u = function (a, b) { return a + (b - a) * F.rand(); };
    def.setup(F);
  }
  Film.prototype.camera = function (t) {
    var c = this.cam(t), z = Math.max(c[2], Math.max(W / this.BW, H / this.BH) * 1.001), zw = W / z, zh = H / z;
    return [clamp(c[0], zw / 2, this.BW - zw / 2), clamp(c[1], zh / 2, this.BH - zh / 2), z];
  };
  Film.prototype.fx = function (cam, x) { return (x - cam[0]) * cam[2] + W / 2; };
  Film.prototype.fy = function (cam, y) { return (y - cam[1]) * cam[2] + H / 2; };
  Film.prototype.background = function (g, t, cam) {
    var F = this, z = cam[2], x0 = cam[0] - W / 2 / z, y0 = cam[1] - H / 2 / z, sw = W / z;
    if (!F.wobble) { g.drawImage(F.bg, x0, y0, sw, H / z, 0, 0, W, H); return; }
    g.drawImage(F.bg, x0, y0, sw, H / z, 0, 0, W, H);
    /* water: the picture is drawn in thin strips that sway a little, more near the surface */
    var n = 16;
    for (var y = 0; y < H; y += n) {
      var Y = y0 + (y + n / 2) / z, amp = F.wobble * (0.55 + 2.3 * clamp((F.BH * 0.5 - Y) / (F.BH * 0.5)));
      var dx = amp * sin(Y / 27 + TAU * (5 / DUR) * t), sx = clamp(x0 + dx, 0, F.BW - sw);
      g.drawImage(F.bg, sx, y0 + y / z, sw, (n + 1) / z, 0, y, W, n + 1);
    }
  };
  Film.prototype.sprite = function (g, t, cam) {
    var F = this, p = F.pose(t), z = cam[2], k = (p.k == null ? 1 : p.k) * z;
    var al = p.alpha == null ? 1 : p.alpha; if (al <= 0.01) return;
    g.save(); g.globalAlpha = al; g.translate(F.fx(cam, p.x), F.fy(cam, p.y)); g.rotate((p.rot || 0) * Math.PI / 180);
    g.scale((p.sx == null ? 1 : p.sx) * k * (F.def.mirror ? -1 : 1), (p.sy == null ? 1 : p.sy) * k);
    g.shadowColor = "rgba(0,20,40,0.28)"; g.shadowBlur = 16; g.shadowOffsetX = 5; g.shadowOffsetY = 7;
    g.drawImage(F.sp, -F.pw / 2, -F.ph / 2, F.pw, F.ph); g.restore();
  };
  Film.prototype.shadow = function (g, t, cam) {
    var F = this; if (F.shadowY == null) return;
    var p = F.pose(t), z = cam[2], hgt = F.shadowY - p.y; if (hgt < 20) return;
    var near = clamp(1 - (hgt - F.ph * 0.5) / 520) * (p.alpha == null ? 1 : p.alpha); if (near <= 0.02) return;
    var x = F.fx(cam, p.x + 26 + hgt * 0.16), y = F.fy(cam, F.shadowY + 18 - near * 10), rx = (F.pw * 0.45 + (1 - near) * 70) * z, ry = (28 + (1 - near) * 16) * z;
    g.save(); g.translate(x, y); g.scale(rx, ry); var q = g.createRadialGradient(0, 0, 0, 0, 0, 1.3);
    q.addColorStop(0, "rgba(10,40,70," + (0.10 + 0.20 * near) + ")"); q.addColorStop(1, "rgba(10,40,70,0)"); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1.3, 0, TAU); g.fill(); g.restore();
  };
  Film.prototype.bubble = function (g, cam, x, y, rx, ry, alpha) {
    var z = cam[2]; rx *= z; ry = ry == null ? rx : ry * z; alpha = alpha == null ? 1 : alpha;
    if (rx < 0.6 || alpha <= 0.01) return; var fx = this.fx(cam, x), fy = this.fy(cam, y);
    if (fx + rx < 0 || fx - rx > W || fy + ry < 0 || fy - ry > H) return;
    g.save(); g.globalAlpha = alpha;
    if (rx < 3.2) { g.fillStyle = "rgba(255,255,255,0.75)"; g.beginPath(); g.arc(fx, fy, rx, 0, TAU); g.fill(); }
    else g.drawImage(bubbleSprite(), fx - rx, fy - ry, rx * 2, ry * 2);
    g.restore();
  };
  Film.prototype.ring = function (g, cam, x, y, r, width, alpha, squash) {
    if (alpha <= 0.01 || r < 1) return; var z = cam[2];
    g.save(); g.globalAlpha = clamp(alpha); g.strokeStyle = "#fff"; g.lineWidth = Math.max(1, width * z); g.shadowColor = "rgba(255,255,255,0.8)"; g.shadowBlur = 6;
    g.beginPath(); g.ellipse(this.fx(cam, x), this.fy(cam, y), r * z, Math.max(1, r * z * (squash == null ? 1 : squash)), 0, 0, TAU); g.stroke(); g.restore();
  };
  Film.prototype.glow = function (g, cam, x, y, r, alpha, rgb) {
    if (alpha <= 0.01) return; var fx = this.fx(cam, x), fy = this.fy(cam, y), rr = r * cam[2] * 1.9, c = rgb || [255, 255, 255];
    var q = g.createRadialGradient(fx, fy, 0, fx, fy, rr), s = "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",";
    q.addColorStop(0, s + clamp(alpha) + ")"); q.addColorStop(0.35, s + clamp(alpha) * 0.62 + ")"); q.addColorStop(0.7, s + clamp(alpha) * 0.14 + ")"); q.addColorStop(1, s + "0)");
    g.fillStyle = q; g.fillRect(fx - rr, fy - rr, rr * 2, rr * 2);
  };
  Film.prototype.darken = function (g, amount, rgb) {
    if (amount <= 0.005) return; var c = rgb || [8, 18, 60]; g.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + clamp(amount) + ")"; g.fillRect(0, 0, W, H);
  };
  /* a burst or trail of little bubbles, fixed when the film is set up so it plays the same every time */
  Film.prototype.puff = function (t0, x, y, n, speed, o) {
    o = o || {}; var F = this, L = o.life || [0.7, 1.5], R = o.r || [2.5, 8], S = o.spread || [0, 360], j = o.jitter == null ? 10 : o.jitter;
    for (var i = 0; i < n; i++) {
      var a = F.u(S[0], S[1]) * Math.PI / 180, sp = F.u(0.35, 1) * speed;
      F.puffs.push({ t0: t0, vx: Math.cos(a) * sp, vy: sin(a) * sp, x: x + F.u(-j, j), y: y + F.u(-j, j), life: F.u(L[0], L[1]), r: F.u(R[0], R[1]), up: F.u(0.6, 1.3) * (o.up == null ? 55 : o.up), ph: F.u(0, TAU), drag: o.drag || 2.6, rd: o.delay || 0, rgb: o.rgb || null });
    }
  };
  Film.prototype.drawPuffs = function (g, t, cam) {
    var F = this, P = F.puffs;
    for (var i = 0; i < P.length; i++) {
      var p = P[i], age = t - p.t0; if (age <= 0 || age >= p.life) continue;
      var e = (1 - Math.exp(-p.drag * age)) / p.drag, x = p.x + p.vx * e + 5 * sin(p.ph + 5.5 * age), y = p.y + p.vy * e - p.up * Math.pow(Math.max(0, age - p.rd), 1.15);
      if (F.surfY != null && y < F.surfY - 40) continue;
      var u = age / p.life, al = Math.min(1, age / 0.06) * (1 - u * u * u) * 0.95;
      if (p.rgb) { g.fillStyle = "rgba(" + p.rgb[0] + "," + p.rgb[1] + "," + p.rgb[2] + "," + al * 0.8 + ")"; g.beginPath(); g.arc(F.fx(cam, x), F.fy(cam, y), p.r * (0.7 + 0.6 * u) * cam[2], 0, TAU); g.fill(); }
      else F.bubble(g, cam, x, y, p.r * (0.75 + 0.35 * u), null, al);
    }
  };
  /* quiet bubbles rising from the sea bed all the time; the times wrap round */
  Film.prototype.ambient = function (list) {
    var F = this; F.behind.push(function (g, t, cam) {
      for (var i = 0; i < list.length; i++) for (var j = 0; j < 3; j++) {
        var a = list[i], age = (((t - a[2] - j * 0.34) % DUR) + DUR) % DUR; if (age > 6.5) continue;
        var yy = a[1] - 62 * Math.pow(age, 1.08) - j * 4; if (F.surfY != null && yy < F.surfY) continue;
        F.bubble(g, cam, a[0] + 9 * sin(1.9 * age + i + j), yy, a[3] * (0.8 + 0.07 * age) * (1 - 0.18 * j), null, Math.min(1, age / 0.3) * (1 - seg(age, 5.3, 6.5)) * 0.8);
      }
    });
  };
  Film.prototype.render = function (g, t) {
    var F = this, cam = F.camera(t), i;
    if (F.def.mirror) { g.save(); g.translate(W, 0); g.scale(-1, 1); }
    F.background(g, t, cam); F.shadow(g, t, cam);
    for (i = 0; i < F.behind.length; i++) F.behind[i](g, t, cam);
    F.sprite(g, t, cam);
    for (i = 0; i < F.front.length; i++) F.front[i](g, t, cam);
    F.drawPuffs(g, t, cam);
    for (i = 0; i < F.post.length; i++) F.post[i](g, t, cam);
    if (F.def.mirror) g.restore();
  };

  /* ---------------------------------------------------------------- the films */
  var FILMS = {};

  /* K is for King prawn: bubble trouble on the reef */
  FILMS.dx_kingprawn_k = {
    name: "king-prawn", bg: "reef", width: 330, seed: 7,
    music: [["tune_sea", 0, 7.11, 0.55], ["tune_sea", 10.11, 15, 0.55]], beds: [["bubbles", 0.07]],
    cues: [["pop", 2.11, 0.55], ["zip", 2.24, 0.35], ["eek", 2.22, 0.62, 1], ["pop", 4.61, 0.7], ["zip", 4.76, 0.45], ["eeeek", 4.70, 0.62, 1], ["hmm", 7.42, 0.6, 1], ["boing", 8.11, 0.45],
      ["flurry", 8.38, 0.4], ["whee", 8.62, 0.55, 1], ["pop", 9.61, 0.8], ["splash", 10.11, 0.55], ["heehee", 12.61, 0.55, 1]],
    setup: function (F) {
      var POP1 = 2.11, POP2 = 4.61, STOP = 7.11, HMM = 7.45, BOOP = 8.11, GULP = 8.45, SURF = 9.61, PLOP = 10.11, LAND = 12.35, GIG = 12.61, BY = 930, BR = 166, SY = 255;
      F.surfY = SY; F.shadowY = 1215;
      function dx(t) { return 400 + 40 * t; } function dxe(t) { return 400 - 40 * (DUR - t); }
      function bpos(t) {
        if (t < BOOP) return [596 + 7 * sin(TAU * 0.9 * t), lerp(F.BH + BR + 30, 902, eout(seg(t, 6.15, 7.55), 2.2)) + 7 * sin(TAU * 0.7 * t)];
        if (t < GULP) { var u = eio(seg(t, BOOP + 0.04, GULP)), b0 = bpos(BOOP - 1e-4); return [lerp(b0[0], 430, u), lerp(b0[1], 915, u)]; }
        var v = seg(t, GULP, SURF); return [430 + 46 * ein(v, 1.5) + 12 * sin(TAU * 1.2 * v), 915 - (915 - (SY + 62)) * ein(v, 2)];
      }
      function big(t) {
        if (t < 6.15 || t >= SURF) return null; var p = bpos(t), wob = 0.035 * sin(TAU * 1.3 * t);
        if (t >= BOOP && t < GULP + 0.5) wob += 0.11 * damped(seg(t, BOOP, GULP + 0.5), 3.2, 4);
        if (t >= GULP) wob += 0.05 * sin(TAU * 2.6 * t);
        var r = BR * (0.9 + 0.1 * seg(t, 6.15, 7.3)), st = 0.07 * seg(t, GULP, GULP + 0.5); return [p[0], p[1], r * (1 + wob - st), r * (1 - wob + st)];
      }
      F.pose = function (t) {
        var x, y, rot = 0, sx = 1, sy = 1, k = 1, bob = 1, u, z, sq, jump, b;
        if (t < POP1) { x = dx(t); y = BY; }
        else if (t < 3.3) {
          u = t - POP1; jump = sin(Math.PI * seg(u, 0, 0.16));
          x = dx(POP1) - 225 * eout(seg(u, 0.13, 0.48), 3) + 10 * damped(seg(u, 0.48, 1.1), 2.2, 4.5) * seg(u, 0.48, 0.5);
          y = BY - 26 * jump + 10 * sin(Math.PI * seg(u, 0.13, 0.6)); z = sin(Math.PI * seg(u, 0.13, 0.5)); sq = sin(Math.PI * seg(u, 0, 0.14));
          sx = 1 + 0.24 * z - 0.10 * sq; sy = 1 - 0.15 * z + 0.14 * sq; rot = -13 * z + 7 * damped(seg(u, 0.5, 1.15), 2.4, 4) * seg(u, 0.5, 0.52);
          x += 3.2 * sin(TAU * 13 * u) * seg(u, 0.75, 0.8) * (1 - seg(u, 1.05, 1.19)); bob = seg(u, 0.9, 1.19);
        } else if (t < POP2) {
          var xa = dx(POP1) - 225; x = kf(t, [[3.3, xa], [3.85, xa + 62], [4.05, xa + 62], [POP2, xa + 182]]); y = BY;
          rot = -3 * sin(Math.PI * seg(t, 3.3, 3.85)) - 3 * sin(Math.PI * seg(t, 4.05, POP2));
        } else if (t < 5.9) {
          var xs = dx(POP1) - 225 + 182; u = t - POP2; jump = sin(Math.PI * seg(u, 0, 0.2)); x = xs - (xs + 190) * eout(seg(u, 0.16, 0.62), 2.6);
          y = BY - 44 * jump + 6 * sin(Math.PI * seg(u, 0.16, 0.62)); z = sin(Math.PI * seg(u, 0.16, 0.6)); sq = sin(Math.PI * seg(u, 0, 0.17));
          sx = 1 + 0.34 * z - 0.14 * sq; sy = 1 - 0.2 * z + 0.2 * sq; rot = -17 * z; bob = 0;
        } else if (t < BOOP) {
          x = kf(t, [[5.9, -190], [6.45, 92, "o"], [6.9, 92], [STOP + 0.05, 232], [HMM, 232], [BOOP - 0.12, 248], [BOOP, 262, "i"]]);
          y = BY + kf(t, [[5.9, 14], [6.45, 0, "o"], [BOOP, -6]]);
          rot = kf(t, [[5.9, 0], [6.45, -5, "o"], [6.9, -5], [STOP, 0], [HMM, 0], [HMM + 0.3, -11], [BOOP - 0.15, -11], [BOOP, 4, "i"]]);
          bob = kf(t, [[5.9, 0], [6.6, 0.5], [HMM, 0.5], [HMM + 0.2, 0.25]]);
        } else if (t < GULP) {
          u = seg(t, BOOP, GULP); x = lerp(262, 430, eio(u)); y = lerp(BY - 6, 915, eio(u)); k = lerp(1, 0.8, eio(u)); rot = 4 + 10 * sin(TAU * 2 * u) * (1 - u);
          sq = sin(Math.PI * seg(u, 0, 0.35)); sx = 1 - 0.1 * sq; sy = 1 + 0.08 * sq; bob = 0;
        } else if (t < SURF) {
          b = bpos(t); u = seg(t, GULP, SURF); x = b[0] + 7 * sin(TAU * 4.5 * u); y = b[1] + 5 * Math.cos(TAU * 3.7 * u); k = 0.8; rot = -18 * sin(TAU * 1.5 * u) + 20 * u; bob = 0;
        } else if (t < PLOP - 0.1) {
          u = seg(t, SURF, SURF + 0.2); b = bpos(SURF); x = b[0] + 12 * u; y = b[1] - 700 * eout(u, 2);
          sx = 1 - 0.14 * sin(Math.PI * u); sy = 1 + 0.3 * sin(Math.PI * u); k = lerp(0.8, 1, u); rot = 20 + 50 * u; bob = 0;
        } else if (t < LAND) {
          var x1 = dxe(LAND);
          if (t < PLOP) { u = seg(t, PLOP - 0.1, PLOP); x = 486; y = lerp(-380, SY - 60, u); rot = 205; sx = 0.86; sy = 1.24; }
          else {
            u = seg(t, PLOP, LAND); x = lerp(486, x1, eio(u)) + 16 * sin(TAU * 1.5 * u) * (1 - u); y = lerp(SY - 60, BY, backOut(u, 0.75));
            rot = lerp(565, 360, eout(u, 2.4)) - 360; var st = 1 - seg(u, 0, 0.18); sx = 1 - 0.14 * st; sy = 1 + 0.24 * st;
          }
          bob = 0;
        } else {
          x = dxe(t); u = t - LAND; y = BY; rot = 5 * Math.exp(-4 * u) * sin(TAU * 1.4 * u);
          var gi = seg(t, GIG, GIG + 0.08) * (1 - seg(t, GIG + 0.95, GIG + 1.15));
          y += -7 * gi * Math.abs(sin(TAU * 2 * (t - GIG))); rot += 4.5 * gi * sin(TAU * 4 * (t - GIG));
          sx = 1 + 0.035 * gi * sin(TAU * 4 * (t - GIG)); sy = 1 - 0.035 * gi * sin(TAU * 4 * (t - GIG)); bob = seg(u, 0.5, 1.4) * (1 - 0.6 * gi);
        }
        y += 9 * bob * sin(TAU * 0.8 * t); rot += 2.6 * bob * sin(TAU * 0.4 * t + 0.9);
        return { x: x, y: y, rot: rot, sx: sx, sy: sy, k: k };
      };
      F.cam = function (t) {
        var cx = kf(t, [[0, 500], [POP1, 512, "l"], [2.9, 408], [POP2, 486], [5.5, 440, "o"], [6.3, 440], [STOP, 424], [BOOP, 424], [GULP, 440], [SURF, 492], [PLOP, 492], [LAND, 442], [DUR, 500]]);
        var cy = kf(t, [[0, 912], [GULP, 912], [SURF - 0.05, 606], [PLOP + 0.15, 606], [LAND - 0.1, 912], [DUR, 912]]);
        var z = kf(t, [[0, 1.06], [POP1, 1.11, "l"], [2.75, 1.07, "o"], [POP2, 1.12], [5.4, 1.05, "o"], [6.3, 1.05], [STOP, 1.0], [BOOP, 1.0], [GULP, 1.06], [PLOP, 1.06], [LAND, 1.08], [13.8, 1.06], [DUR, 1.06]]);
        [[POP1, 5], [POP2, 9], [SURF, 13], [PLOP, 7]].forEach(function (q) { var u = t - q[0]; if (u >= 0 && u < 0.45) { var e = Math.exp(-9 * u) * q[1]; cx += e * sin(TAU * 11 * u); cy += e * Math.cos(TAU * 9 * u); } });
        return [cx, cy, z];
      };
      function nose(p) { return [p.x + F.pw * 0.46, p.y - F.ph * 0.16]; }
      var n1 = nose(F.pose(POP1 - 1e-3)), n2 = nose(F.pose(POP2 - 1e-3));
      var POPS = [{ t: POP1, x: n1[0], y: n1[1], r: 17, t0: 0.75, fy: 1105, fx: n1[0] + 34 }, { t: POP2, x: n2[0] + 6, y: n2[1] + 4, r: 31, t0: 3.2, fy: 1125, fx: n2[0] + 52 }];
      POPS.forEach(function (q) { F.puff(q.t, q.x, q.y, Math.round(8 + q.r * 0.5), 150 + q.r * 5, { up: 40, life: [0.35, 0.8], r: [1.6, 2.2 + q.r * 0.14], drag: 4.5, jitter: q.r * 0.4 }); });
      [[POP1 + 0.13, POP1 + 0.5, 18], [POP2 + 0.16, POP2 + 0.6, 40]].forEach(function (q) {
        for (var i = 0; i < q[2]; i++) { var tt = lerp(q[0], q[1], (i + F.rand()) / q[2]), p = F.pose(tt); F.puff(tt, p.x + F.u(20, 150), p.y + F.u(-70, 80), 1, 30, { up: 70, life: [0.8, 1.9], r: [2.5, 9.5], drag: 3, jitter: 4 }); }
      });
      var bs = bpos(SURF);
      F.puff(SURF, bs[0], bs[1], 46, 520, { up: 85, life: [0.5, 1.5], r: [2.5, 12], drag: 3.4, jitter: 60 });
      F.puff(SURF, bs[0], SY - 10, 30, 300, { up: 60, life: [0.5, 1.2], r: [2, 9], spread: [20, 160], drag: 3, jitter: 70 });
      F.puff(PLOP, 486, SY - 20, 70, 430, { up: 120, life: [0.7, 1.9], r: [2.2, 11], spread: [55, 125], drag: 2.3, jitter: 46, delay: 0.25 });
      for (var i = 0; i < 34; i++) { var tt = PLOP + 0.05 + 1.25 * Math.pow(i / 34, 1.4), p = F.pose(tt); F.puff(tt, p.x + F.u(-80, 80), p.y + F.u(-70, 50), 1, 20, { up: 95, life: [0.8, 1.7], r: [2.2, 8], drag: 3, jitter: 6 }); }
      for (i = 0; i < 4; i++) { tt = GIG + 0.03 + i * 0.25; p = F.pose(tt); F.puff(tt, p.x + 118, p.y - 52, 3, 40, { up: 105, life: [0.7, 1.15], r: [3.5, 8.5], spread: [250, 330], drag: 3, jitter: 7 }); }
      F.ambient([[170, 1120, 0.4, 5], [236, 1175, 5.9, 4], [840, 1010, 2.6, 6], [905, 1180, 9.3, 4.5], [120, 1000, 11.2, 5.5], [800, 1100, 7.2, 3.6], [300, 1230, 13.1, 4.2]]);
      F.behind.push(function (g, t, cam) {
        POPS.forEach(function (q) {
          if (t >= q.t0 && t < q.t) { var u = seg(t, q.t0, q.t), wob = 0.07 * sin(TAU * 3.1 * t), r = q.r * (0.55 + 0.45 * u); F.bubble(g, cam, lerp(q.fx, q.x, u) + 9 * sin(TAU * 1.3 * (t - q.t0)) * (1 - u), lerp(q.fy, q.y, Math.pow(u, 0.9)), r * (1 + wob), r * (1 - wob), Math.min(1, (t - q.t0) / 0.2)); }
          var v = t - q.t; if (v >= 0 && v < 0.24) { F.ring(g, cam, q.x, q.y, q.r * (1 + 2.2 * eout(v / 0.24, 2)), 5 * (1 - v / 0.24) + 1.5, 0.7 * Math.pow(1 - v / 0.24, 1.3)); F.glow(g, cam, q.x, q.y, q.r * 1.5, 0.5 * Math.max(0, 1 - v / 0.12)); }
        });
        var b = big(t); if (b && t < BOOP + 0.18) F.bubble(g, cam, b[0], b[1], b[2], b[3], 1);
      });
      F.front.push(function (g, t, cam) {
        var b = big(t); if (b && t >= BOOP + 0.18) F.bubble(g, cam, b[0], b[1], b[2], b[3], 1);
      });
      F.post.push(function (g, t, cam) {
        var u = t - SURF;
        if (u >= 0 && u < 0.55) { if (u < 0.26) F.ring(g, cam, bs[0], bs[1], BR * (1 + 0.55 * eout(u / 0.26, 2)), 16, 0.5 * Math.pow(1 - u / 0.26, 1.5)); F.ring(g, cam, bs[0], SY - 25, 60 + 330 * eout(u / 0.55, 2), 5, 0.6 * (1 - u / 0.55), 0.22); F.glow(g, cam, bs[0], bs[1] - 40, 190, 0.6 * Math.max(0, 1 - u / 0.2)); }
        u = t - PLOP; if (u >= 0 && u < 0.6) { F.ring(g, cam, 486, SY - 28, 40 + 300 * eout(u / 0.6, 2), 5, 0.65 * (1 - u / 0.6), 0.2); F.glow(g, cam, 486, SY + 10, 120, 0.5 * Math.max(0, 1 - u / 0.22)); }
      });
    }
  };

  /* J is for Jellyfish: the sea goes dark and it finds it can glow */
  FILMS.dx_jellyfish_j = {
    name: "jellyfish", bg: "deepsea", width: 300, seed: 11,
    music: [["tune_floaty", 0, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["drip", 3.7, 0.3], ["sparkle", 5.4, 0.5], ["eek2", 5.48, 0.6, 1], ["hmm2", 6.55, 0.5, 1], ["sparkle", 7.2, 0.5], ["oooh", 7.35, 0.55, 1], ["whee2", 9.6, 0.45, 1], ["tadaa", 13.3, 0.55, 1]],
    setup: function (F) {
      var B = 0.603, DARK = 3.6, ON1 = 5.4, OFF = 6.3, ON2 = 7.2, DANCE = 8.4, DAY = 12.6;
      function dark(t) { return eio(seg(t, DARK, DARK + 1.2)) * (1 - eio(seg(t, DAY, DAY + 1))); }
      function glow(t) {
        if (t < ON1 || t >= DAY + 0.8) return 0; if (t < OFF) return 1; if (t < ON2) return 0;
        var g = 1 - seg(t, DAY, DAY + 0.8); if (t >= DANCE) g *= 0.72 + 0.28 * Math.abs(Math.cos(Math.PI * (t - DANCE) / B)); return g;
      }
      F.pose = function (t) {
        var x = 512 + 38 * sin(TAU * t / DUR), y = 640 + 16 * sin(TAU * 2 * t / DUR), rot = 4 * sin(TAU * t / DUR + 1), sx = 1, sy = 1, pulse = sin(TAU * 0.8 * t), u, k;
        sx += 0.03 * pulse; sy -= 0.03 * pulse; y -= 6 * pulse; u = t - ON1;
        if (u >= 0 && u < 0.9) { y -= 70 * sin(Math.PI * seg(u, 0, 0.35)) * (1 - seg(u, 0.35, 0.9)); var sq = sin(Math.PI * seg(u, 0, 0.3)); sx -= 0.12 * sq; sy += 0.16 * sq; rot += 8 * damped(seg(u, 0.2, 0.9), 2.5, 4); }
        if (t >= OFF && t < ON2) rot += -9 * sin(Math.PI * seg(t, OFF + 0.2, ON2));
        if (t >= DANCE && t < DAY) { k = seg(t, DANCE, DANCE + 0.5) * (1 - seg(t, DAY - 0.4, DAY)); var ph = (t - DANCE) / B; y -= k * 46 * Math.abs(sin(Math.PI * ph)); x += k * 70 * sin(Math.PI * ph / 2); rot += k * 13 * sin(Math.PI * ph / 2); var s = k * 0.08 * Math.cos(TAU * ph); sx += s; sy -= s; }
        u = t - (DAY + 0.9); if (u >= 0 && u < 1) { rot += 6 * sin(TAU * 3 * u) * (1 - u); y -= 10 * sin(Math.PI * u); }
        return { x: x, y: y, rot: rot, sx: sx, sy: sy };
      };
      F.cam = function (t) { return [512 + 10 * sin(TAU * t / DUR), 700 - 40 * eio(seg(t, DARK, ON2)) + 40 * eio(seg(t, DAY, DUR - 0.5)), kf(t, [[0, 1.02], [DARK, 1.06, "l"], [ON2, 1.2], [DANCE, 1.12], [DAY, 1.12], [DUR, 1.02]])]; };
      F.ambient([[180, 1250, 0.5, 5], [860, 1300, 6.2, 4.5], [300, 1350, 10.4, 4]]);
      F.behind.push(function (g, t, cam) {
        var d = dark(t), gl = glow(t); F.darken(g, 0.86 * d);
        if (gl > 0) { var p = F.pose(t); F.glow(g, cam, p.x, p.y - 10, 230, 0.55 * gl, [120, 235, 255]); F.glow(g, cam, p.x, p.y - 10, 120, 0.5 * gl, [255, 170, 230]); }
      });
      F.front.push(function (g, t, cam) { var d = dark(t), gl = glow(t); F.darken(g, 0.78 * d * (1 - gl)); if (gl > 0 && d > 0.3) { var p = F.pose(t); F.glow(g, cam, p.x, p.y - 30, 95, 0.16 * gl); } });
      for (var i = 0; i < 16; i++) { var tt = DANCE + 0.3 + i * B * 0.42; if (tt < DAY - 0.3) { var p = F.pose(tt); F.puff(tt, p.x + F.u(-90, 90), p.y + F.u(-40, 120), 2, 40, { up: 45, life: [0.8, 1.5], r: [2.5, 6], drag: 3, jitter: 8 }); } }
    }
  };

  /* 7 is a Shark: creeps up, looking scary, on one tiny bubble */
  FILMS.dx_shark_7 = {
    name: "shark", bg: "deepsea", width: 400, aspect: 1.2, seed: 5,
    music: [["tune_sneaky", 0, 6.08, 0.5], ["tune_sneaky", 10.904, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["pop", 7.286, 0.75], ["eeeek2", 7.346, 0.62, 1], ["zip", 7.586, 0.5], ["flurry", 7.636, 0.35], ["hmm2", 9.986, 0.5, 1], ["phew2", 11.404, 0.5, 1]],
    setup: function (F) {
      var B = 0.603, b = function (n) { return 0.05 + n * B; }, Y0 = 760, BX = 770, BY = 742, STOP = b(10), POP = b(12), BACK = b(18);
      var ST = [[b(0), 240], [b(2), 305], [b(4), 370], [b(6), 435], [b(8), 500]];
      F.pose = function (t) {
        var x = 240, y = Y0 + 7 * sin(TAU * 0.8 * t), rot = 0, sx = 1, sy = 1, flip = 1, u, i;
        if (t < STOP) { for (i = 1; i < ST.length; i++) { u = seg(t, ST[i][0], ST[i][0] + 0.5); x += (ST[i][1] - ST[i - 1][1]) * eio(u); rot += -5 * sin(Math.PI * u); } }
        else if (t < POP) { u = seg(t, STOP, POP - 0.15); x = 500 + 62 * eio(u); rot = -4 * u; y = Y0 + 7 * sin(TAU * 0.8 * t) * (1 - u) - 6 * u; }
        else if (t < POP + 1.2) {
          u = t - POP; x = 562 - 18 * eout(seg(u, 0, 0.12)); var hop = sin(Math.PI * seg(u, 0, 0.3)); y = Y0 - 6 - 70 * hop; var sq = sin(Math.PI * seg(u, 0, 0.2)); sx = 1 - 0.14 * sq; sy = 1 + 0.2 * sq; rot = -14 * hop;
          if (u > 0.3) { flip = -1; var v = seg(u, 0.3, 0.95); x = 544 - 900 * ein(v, 1.7); y = Y0 - 6 + 10 * sin(TAU * 3 * v); var z = sin(Math.PI * v); sx = 1 + 0.25 * z; sy = 1 - 0.15 * z; }
        } else if (t < BACK) { x = -330 + 375 * eout(seg(t, POP + 2.0, POP + 2.9), 3); y = Y0 - 6 + 8 * eio(seg(t, POP + 2.0, POP + 2.9)); rot = 6 * sin(Math.PI * seg(t, POP + 2.9, BACK)); }
        else { u = seg(t, BACK, DUR - 0.6); x = 45 + 195 * eio(u); y = Y0 + 7 * sin(TAU * 0.8 * t) * u + 2 * (1 - u); rot = 3 * sin(TAU * 1.2 * u) * (1 - u); }
        return { x: x, y: y, rot: rot * flip, sx: sx * flip, sy: sy };
      };
      F.cam = function (t) {
        var u = t - POP; return [kf(t, [[0, 520], [STOP, 600, "l"], [POP, 640], [POP + 0.9, 500, "o"], [BACK, 470], [DUR, 520]]) + (u >= 0 && u < 0.45 ? 8 * Math.exp(-9 * u) * sin(TAU * 11 * u) : 0), 780,
          kf(t, [[0, 1.0], [STOP, 1.12, "l"], [POP, 1.3], [POP + 0.7, 1.02, "o"], [BACK, 1.0], [DUR, 1.0]])];
      };
      F.ambient([[180, 1250, 0.5, 5], [900, 1300, 6.2, 4.5], [330, 1350, 10.4, 4]]);
      F.front.push(function (g, t, cam) {
        if (t < POP) F.bubble(g, cam, BX + 4 * sin(TAU * 0.5 * t), BY + 5 * sin(TAU * 0.4 * t), 13 * (1 + 0.06 * sin(TAU * 3 * t)));
        var u = t - POP; if (u >= 0 && u < 0.26) { F.ring(g, cam, BX, BY, 13 * (1 + 2.6 * eout(u / 0.26, 2)), 5 * (1 - u / 0.26) + 1.5, 0.75 * (1 - u / 0.26)); F.glow(g, cam, BX, BY, 22, 0.5 * Math.max(0, 1 - u / 0.12)); }
        if (t >= BACK + 1.5) { var v = seg(t, BACK + 1.5, DUR); F.bubble(g, cam, BX + 4 * sin(TAU * 0.5 * t), lerp(BY + 420, BY, eout(v, 2)) + 5 * sin(TAU * 0.4 * t), 13 * (1 + 0.06 * sin(TAU * 3 * t)), null, Math.min(1, v * 4)); }
      });
      F.puff(POP, BX, BY, 9, 150, { up: 40, life: [0.35, 0.8], r: [1.6, 3.6], drag: 4.5, jitter: 5 });
      for (var i = 0; i < 46; i++) { var tt = POP + 0.32 + 0.6 * F.rand(), p = F.pose(tt); F.puff(tt, p.x + F.u(-60, 200), p.y + F.u(-80, 80), 1, 30, { up: 70, life: [0.8, 2], r: [2.5, 10], drag: 3, jitter: 4 }); }
    }
  };

  /* u is for urchin: the current rolls it along the sand like a ball, and back */
  FILMS.dx_urchin_u = {
    name: "urchin", bg: "reef", width: 250, aspect: 1, seed: 3,
    music: [["tune_bouncy2", 0, 6.95, 0.5], ["tune_bouncy2", 7.6, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["gust", 2.0, 0.3], ["oooh", 2.3, 0.5, 1], ["gust", 3.9, 0.4], ["whee2", 4.9, 0.55, 1], ["bonk", 6.95, 0.7], ["uhoh2", 7.25, 0.55, 1], ["gust", 7.8, 0.4], ["aaah2", 8.6, 0.5, 1], ["bonk", 11.2, 0.7], ["phew2", 13.7, 0.5, 1]],
    setup: function (F) {
      var R = 96, GY = 1118, X0 = 430; F.shadowY = GY + R + 20;
      var FK = [[0, 0], [1.9, 0], [2.2, 0.5, "o"], [2.7, 0], [3.4, 0], [4.2, 1], [6.2, 1], [6.7, 0], [7.5, 0], [8.1, -1], [10.3, -1], [10.9, 0], [DUR, 0]];
      var XK = [[0, X0], [1.9, X0], [2.25, X0 + 70, "o"], [3.1, X0 + 12], [3.5, X0 + 12], [6.5, 930, "i"], [6.95, 958, "o"], [7.6, 950], [10.6, 120, "i"], [11.2, 84, "o"], [11.7, 90], [13.6, X0], [DUR, X0]];
      function xp(t) { return kf(t, XK); }
      F.pose = function (t) {
        var x = xp(t), rot = (x - X0) / R * 180 / Math.PI, y = GY, v = Math.abs(xp(t + 0.02) - xp(t - 0.02)) / 0.04, u;
        y -= Math.min(22, v * 0.03) * Math.abs(sin((x - X0) / R * 3));
        if (t < 1.9) { y += -5 * Math.abs(sin(TAU * t)); rot += 3 * sin(TAU * 0.5 * t) * seg(t, 0, 0.4) * (1 - seg(t, 1.5, 1.9)); }
        if (t >= 6.95 && t < 7.6) rot += 7 * damped(seg(t, 6.95, 7.6), 2.2, 3);
        if (t >= 13.6) { u = seg(t, 13.6, 14.8); rot += 10 * sin(TAU * 2 * u) * (1 - u); x += 8 * sin(TAU * 2 * u) * (1 - u); }
        return { x: x, y: y, rot: rot };
      };
      F.cam = function (t) { return [kf(t, [[0, 480], [3.5, 480], [6.6, 700], [7.6, 700], [10.8, 340], [11.7, 340], [13.8, 480], [DUR, 480]]), 940, kf(t, [[0, 1.1], [3.5, 1.16, "l"], [6.6, 1.08], [10.8, 1.08], [13.8, 1.1], [DUR, 1.1]])]; };
      var S = [], OFF = [0], i; for (i = 0; i < 46; i++) S.push([F.u(0, 1024), F.u(560, 1230), F.u(60, 170), F.u(0.5, 1)]);
      for (i = 1; i <= DUR * 50 + 2; i++) OFF.push(OFF[i - 1] + kf((i - 1) * 0.02, FK) * 0.02 * 620);
      F.front.push(function (g, t, cam) {           /* the current, as streaks of light in the water */
        var f = kf(t, FK); if (Math.abs(f) < 0.03) return; var off = OFF[Math.min(OFF.length - 1, Math.round(t * 50))];
        g.save(); g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineWidth = 2.2;
        for (var j = 0; j < S.length; j++) { var s = S[j], xx = (((s[0] + off * s[3]) % 1300) + 1300) % 1300 - 140, yy = F.fy(cam, s[1] + 6 * sin(xx / 70)); g.globalAlpha = 0.36 * s[3] * Math.abs(f); g.beginPath(); g.moveTo(F.fx(cam, xx), yy); g.lineTo(F.fx(cam, xx + s[2] * Math.abs(f)), yy); g.stroke(); }
        g.restore();
      });
      for (i = 0; i < 60; i++) { var tt = F.rand() < 0.5 ? F.u(4.0, 6.6) : F.u(7.9, 10.7), p = F.pose(tt); F.puff(tt, p.x, GY + R - 10, 1, 60, { up: 40, life: [0.5, 1.1], r: [2, 5], spread: [200, 340], drag: 3, jitter: 20 }); }
      F.puff(6.95, 1010, GY + 40, 14, 160, { up: 50, life: [0.4, 1], r: [2, 6], drag: 3.5, jitter: 20 }); F.puff(11.2, 40, GY + 40, 14, 160, { up: 50, life: [0.4, 1], r: [2, 6], drag: 3.5, jitter: 20 });
    }
  };

  /* o is for octopus: hides in an ink cloud, and the cloud drifts off without it */
  FILMS.dx_octopus_o = {
    name: "octopus", bg: "reef", width: 330, aspect: 1, seed: 9,
    music: [["tune_bouncy3", 0, 3.57, 0.5], ["tune_bouncy3", 10.07, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["whistle_down", 2.57, 0.18], ["eek2", 2.95, 0.6, 1], ["squelch", 3.57, 0.6], ["flurry", 3.62, 0.4], ["hmm2", 7.07, 0.5, 1], ["uhoh2", 7.62, 0.55, 1], ["zip", 8.17, 0.5], ["plop", 8.57, 0.5], ["sparkle", 10.27, 0.3], ["heehee2", 11.57, 0.55, 1]],
    setup: function (F) {
      var b = function (n) { return 0.07 + n * 0.5; }, X0 = 400, Y0 = 880, SH = b(5), INK = b(7), LOOK = b(14), OH = b(15), GO = b(16), IN = b(17), FADE = b(20), HEE = b(23), HOME = b(25);
      F.shadowY = 1215;
      function cx(t) { return X0 + Math.min(360, 62 * Math.max(0, t - 4.4)); }
      function ca(t) { return eout(seg(t, INK, INK + 0.5), 2) * (1 - eio(seg(t, FADE, FADE + 1.4))); }
      F.pose = function (t) {
        var x = X0, y = Y0 + 9 * sin(TAU * 0.8 * t), rot = 3 * sin(TAU * 0.4 * t), sx = 1, sy = 1, u = t - (SH + 0.35), k, z;
        if (u >= 0 && u < 0.7) { var h = sin(Math.PI * seg(u, 0, 0.3)); y -= 40 * h; sx -= 0.1 * h; sy += 0.14 * h; }
        if (t >= INK && t < LOOK) { k = seg(t, INK + 0.2, INK + 0.5); y = Y0 + (y - Y0) * (1 - k); rot *= (1 - k); x += 2.5 * sin(TAU * 12 * t) * k * seg(t, 5.6, 6.0); }
        else if (t >= LOOK && t < GO) { y = Y0; rot = 10 * eio(seg(t, LOOK, LOOK + 0.3)); if (t >= OH) y -= 18 * sin(Math.PI * seg(t, OH, OH + 0.3)); }
        else if (t >= GO && t < IN) { u = seg(t, GO, IN); x = lerp(X0, cx(IN), ein(u, 2)); y = Y0 + 12 * sin(Math.PI * u); z = sin(Math.PI * u); sx = 1 + 0.2 * z; sy = 1 - 0.13 * z; rot = 10 + 8 * z; }
        else if (t >= IN && t < HOME) { x = cx(t); y = Y0 + 9 * sin(TAU * 0.8 * t) * seg(t, FADE, FADE + 1); rot = 0; var gi = seg(t, HEE, HEE + 0.08) * (1 - seg(t, HEE + 0.9, HEE + 1)); y -= 8 * gi * Math.abs(sin(TAU * 2 * (t - HEE))); rot += 5 * gi * sin(TAU * 4 * (t - HEE)); }
        else if (t >= HOME) { u = seg(t, HOME, DUR - 0.3); x = lerp(cx(HOME), X0, eio(u)); y = Y0 + 9 * sin(TAU * 0.8 * t); rot = 3 * sin(TAU * 0.4 * t) * u - 6 * sin(Math.PI * u); }
        return { x: x, y: y, rot: rot, sx: sx, sy: sy };
      };
      F.cam = function (t) { return [kf(t, [[0, 440], [INK, 440], [LOOK, 500], [FADE, 620], [HOME, 620], [DUR, 440]]), 900, kf(t, [[0, 1.06], [INK, 1.12, "l"], [LOOK, 1.02], [HOME, 1.06], [DUR, 1.06]])]; };
      var BL = [], i; for (i = 0; i < 16; i++) BL.push([F.u(-150, 150), F.u(-120, 130), F.u(90, 150), F.u(0, TAU)]);
      F.front.push(function (g, t, cam) {
        var a = ca(t); if (a <= 0.01) return; var gr = eout(seg(t, INK, INK + 0.7), 2), c = cx(t);
        for (var j = 0; j < BL.length; j++) { var q = BL[j]; F.glow(g, cam, c + q[0] * gr + 10 * sin(q[3] + 0.9 * t), Y0 - 10 + q[1] * gr + 8 * Math.cos(q[3] + 0.7 * t), q[2] * (0.5 + 0.5 * gr) * (1 + 0.25 * seg(t, FADE, FADE + 1.4)) * 0.9, 0.97 * a, [44, 30, 78]); }
      });
      F.post.push(function (g, t) {                 /* something big passes overhead */
        var u = seg(t, SH, SH + 1.3); if (u <= 0 || u >= 1) return; var c = -300 + 1320 * u, q = g.createLinearGradient(c - 420, 0, c + 420, 0), al = 0.5 * Math.sqrt(sin(Math.PI * u));
        q.addColorStop(0, "rgba(0,10,30,0)"); q.addColorStop(0.5, "rgba(0,10,30," + al + ")"); q.addColorStop(1, "rgba(0,10,30,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H);
      });
      F.puff(INK, X0, Y0, 18, 200, { up: 50, life: [0.5, 1.2], r: [2, 7], drag: 3.5, jitter: 40 });
      for (i = 0; i < 18; i++) { var tt = GO + 0.05 + 0.45 * i / 18, p = F.pose(tt); F.puff(tt, p.x - F.u(40, 150), p.y + F.u(-60, 70), 1, 30, { up: 70, life: [0.7, 1.5], r: [2.5, 8], drag: 3, jitter: 4 }); }
    }
  };

  /* ---------------------------------------------------------------- shared story pieces (batch 2 on) */
  /* bubbles that rise to a spot and pop there: L = [{t0, t, x, y, r, fx, fy}] */
  function poppers(F, L, where) {
    L.forEach(function (q) { F.puff(q.t, q.x, q.y, Math.round(8 + q.r * 0.5), 150 + q.r * 5, { up: 40, life: [0.35, 0.8], r: [1.6, 2.2 + q.r * 0.14], drag: 4.5, jitter: q.r * 0.4 }); });
    (where || F.front).push(function (g, t, cam) {
      L.forEach(function (q) {
        if (t >= q.t0 && t < q.t) { var u = seg(t, q.t0, q.t), wob = 0.07 * sin(TAU * 3.1 * t), r = q.r * (0.55 + 0.45 * u); F.bubble(g, cam, lerp(q.fx == null ? q.x : q.fx, q.x, u) + 9 * sin(TAU * 1.3 * (t - q.t0)) * (1 - u), lerp(q.fy == null ? q.y + 330 : q.fy, q.y, Math.pow(u, 0.9)), r * (1 + wob), r * (1 - wob), Math.min(1, (t - q.t0) / 0.2)); }
        var v = t - q.t; if (v >= 0 && v < 0.24) { F.ring(g, cam, q.x, q.y, q.r * (1 + 2.2 * eout(v / 0.24, 2)), 5 * (1 - v / 0.24) + 1.5, 0.7 * Math.pow(1 - v / 0.24, 1.3)); F.glow(g, cam, q.x, q.y, q.r * 1.5, 0.5 * Math.max(0, 1 - v / 0.12)); }
      });
    });
  }
  /* a current, shown as streaks of light: FK = keys of how hard it pushes (+ right, - left) */
  function current(F, FK, ya, yb, n) {
    var S = [], OFF = [0], i; for (i = 0; i < (n || 46); i++) S.push([F.u(0, F.BW), F.u(ya, yb), F.u(60, 170), F.u(0.5, 1)]);
    for (i = 1; i <= DUR * 50 + 2; i++) OFF.push(OFF[i - 1] + kf((i - 1) * 0.02, FK) * 0.02 * 620);
    F.front.push(function (g, t, cam) {
      var f = kf(t, FK); if (Math.abs(f) < 0.03) return; var off = OFF[Math.min(OFF.length - 1, Math.round(t * 50))], w = F.BW + 280;
      g.save(); g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineWidth = 2.2;
      for (var j = 0; j < S.length; j++) { var s = S[j], xx = (((s[0] + off * s[3]) % w) + w) % w - 140, yy = F.fy(cam, s[1] + 6 * sin(xx / 70)); g.globalAlpha = 0.36 * s[3] * Math.abs(f); g.beginPath(); g.moveTo(F.fx(cam, xx), yy); g.lineTo(F.fx(cam, xx + s[2] * Math.abs(f)), yy); g.stroke(); }
      g.restore();
    });
  }
  /* a stream of bubbles from the sea bed between two times */
  function vent(F, x, y, ta, tb, n, o) { for (var i = 0; i < n; i++) F.puff(lerp(ta, tb, (i + F.rand()) / n), x, y, 1, 40, { up: (o && o.up) || 190, life: [0.9, 1.6], r: [3, 9], spread: [250, 290], drag: 3, jitter: (o && o.j) || 26 }); }

  /* y is for yeti crab: warm bubbles from below tickle it */
  FILMS.dx_yeticrab_y = {
    name: "yeti-crab", bg: "deepsea", width: 270, aspect: 1, seed: 21,
    music: [["tune_bouncy1", 0, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["flurry", 2.0, 0.4], ["heehee2", 2.3, 0.55, 1], ["flurry", 5.6, 0.4], ["haha", 5.9, 0.55, 1], ["flurry", 9.2, 0.5], ["whee2", 9.7, 0.55, 1], ["plop", 11.9, 0.4], ["phew2", 12.6, 0.5, 1]],
    setup: function (F) {
      var GY = 1270, X0 = 500; F.shadowY = GY + 110;
      var XK = [[0, X0], [2.2, X0], [3.6, X0 + 210, "o"], [5.8, X0 + 210], [7.2, X0 - 190, "o"], [9.3, X0 - 190], [11.9, X0, "io"], [DUR, X0]];
      function tick(t) { return (seg(t, 2.1, 2.3) * (1 - seg(t, 3.5, 3.9))) + (seg(t, 5.7, 5.9) * (1 - seg(t, 7.1, 7.5))); }
      F.pose = function (t) {
        var x = kf(t, XK), k = tick(t), y = GY - 4 * Math.abs(sin(TAU * 0.8 * t)), rot = 0, lift = sin(Math.PI * seg(t, 9.3, 11.9));
        x += 5 * sin(TAU * 9 * t) * k; y -= 12 * Math.abs(sin(TAU * 6 * t)) * k; rot = 7 * sin(TAU * 4.5 * t) * k;   /* scuttles sideways, giggling */
        y -= 360 * lift; rot += 14 * sin(TAU * 1.5 * t) * lift;                                                   /* the big burst lifts it right up */
        var u = t - 11.9; if (u >= 0 && u < 0.6) { var sq = sin(Math.PI * u / 0.6); return { x: x, y: y + 6 * sq, rot: rot, sx: 1 + 0.12 * sq, sy: 1 - 0.12 * sq }; }
        return { x: x, y: y, rot: rot };
      };
      F.cam = function (t) { return [kf(t, [[0, 512], [3.6, 600], [7.2, 430], [9.3, 440], [11.9, 512], [DUR, 512]]), 1130 - 150 * sin(Math.PI * seg(t, 9.3, 11.9)), kf(t, [[0, 1.12], [9.3, 1.16], [10.6, 1.0], [11.9, 1.12], [DUR, 1.12]])]; };
      vent(F, X0, GY + 90, 2.0, 3.3, 34); vent(F, X0 + 210, GY + 90, 5.6, 6.9, 34); vent(F, X0 - 190, GY + 90, 9.2, 10.9, 90, { up: 300, j: 60 });
      F.ambient([[180, 1290, 0.5, 5], [900, 1320, 6.2, 4.5]]);
    }
  };

  /* z is for zooplankton: looks huge, until the camera pulls back */
  FILMS.dx_zooplankton_z = {
    name: "zooplankton", bg: "deepsea", width: 380, aspect: 1, seed: 22,
    music: [["tune_sea", 0, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["whistle_down", 3.0, 0.3], ["oooh", 3.3, 0.5, 1], ["whistle_down", 6.0, 0.3], ["uhoh2", 6.4, 0.5, 1], ["whistle_down", 9.0, 0.3], ["heehee2", 10.4, 0.5, 1], ["whistle_up", 13.0, 0.3], ["tadaa", 13.6, 0.5, 1]],
    setup: function (F) {
      var B = 0.5;
      function far(t) { return kf(t, [[0, 0], [3.0, 0], [3.5, 1, "o"], [6.0, 1], [6.5, 2, "o"], [9.0, 2], [9.5, 3, "o"], [13.0, 3], [13.6, 0, "io"], [DUR, 0]]); }
      F.pose = function (t) {
        var f = far(t), k = Math.pow(0.42, f), ph = t * 32 / DUR;
        return { x: 512 + 40 * sin(Math.PI * ph / 2) * k, y: 720 - 30 * Math.abs(sin(Math.PI * ph)) * k, rot: 10 * sin(Math.PI * ph / 2), k: k, sx: 1 + 0.05 * Math.cos(TAU * ph), sy: 1 - 0.05 * Math.cos(TAU * ph) };
      };
      F.cam = function (t) { var f = far(t); return [512, 760, lerp(1.5, 0.85, f / 3)]; };
      F.ambient([[180, 1250, 0.5, 5], [860, 1300, 6.2, 4.5], [300, 1350, 10.4, 4], [700, 1200, 3.1, 5]]);
    }
  };

  /* X is for X-ray fish: swims hard against the current */
  FILMS.dx_xrayfish_x = {
    name: "x-ray-fish", bg: "river", width: 300, aspect: 1.2, seed: 23,
    music: [["tune_bouncy1", 0, 5.4, 0.5], ["tune_bouncy1", 6.6, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["gust", 5.3, 0.5], ["aaah2", 5.5, 0.55, 1], ["hmm2", 6.7, 0.5, 1], ["gust", 11.0, 0.4], ["brrr", 11.2, 0.5, 1], ["phew2", 12.5, 0.5, 1]],
    setup: function (F) {
      var Y0 = 1010, FK = [[0, -0.35], [5.2, -0.35], [5.5, -1.3, "o"], [6.3, -1.3], [6.8, -0.35], [10.9, -0.35], [11.2, -1.1, "o"], [12.0, -1.1], [12.5, -0.35], [DUR, -0.35]];
      var XK = [[0, 330], [5.4, 600, "l"], [6.3, 60, "o"], [6.9, 90], [11.1, 640, "l"], [12.1, 600], [12.6, 610], [DUR, 330]];
      F.pose = function (t) {
        var x = kf(t, XK), y = Y0 + 10 * sin(TAU * 0.8 * t), rot = 4 * sin(TAU * 2.4 * t), sx = 1, sy = 1, u = seg(t, 5.4, 6.3);
        x += 7 * sin(TAU * 2.4 * t);                                             /* wriggles as it swims */
        if (u > 0 && u < 1) { rot = -360 * eout(u, 2); y -= 60 * sin(Math.PI * u); }       /* whooshed back, head over tail */
        if (t >= 11.1 && t < 12.1) { x += 4 * sin(TAU * 13 * t); rot = -8; sx = 1.1; sy = 0.92; }   /* hangs on this time */
        return { x: x, y: y, rot: rot, sx: sx, sy: sy };
      };
      F.cam = function (t) { return [kf(t, [[0, 440], [5.4, 560, "l"], [6.4, 400, "o"], [11.1, 580, "l"], [DUR, 440]]), 1003, kf(t, [[0, 1.25], [5.4, 1.32, "l"], [6.4, 1.22, "o"], [11.1, 1.32, "l"], [DUR, 1.25]])]; };
      current(F, FK, 800, 1230, 50);
      for (var i = 0; i < 26; i++) { var tt = F.u(5.4, 6.2), p = F.pose(tt); F.puff(tt, p.x + F.u(-60, 120), p.y + F.u(-60, 60), 1, 30, { up: 60, life: [0.6, 1.3], r: [2.5, 8], drag: 3, jitter: 4 }); }
    }
  };

  /* 5 is a piranha: chomps little bubbles, then bites a big one */
  FILMS.dx_piranha_5 = {
    name: "piranha", bg: "river", mirror: true, width: 300, aspect: 1.1, seed: 24,
    music: [["tune_sea", 0, 7.11, 0.5], ["tune_sea", 10.11, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["pop", 1.61, 0.4], ["pop", 3.11, 0.4], ["pop", 4.61, 0.45], ["heehee2", 4.9, 0.5, 1], ["oooh", 7.2, 0.5, 1], ["pop", 8.61, 0.85], ["eeeek2", 8.67, 0.6, 1], ["zip", 8.8, 0.5], ["bonk", 9.5, 0.5], ["uhoh2", 10.5, 0.5, 1]],
    setup: function (F) {
      var Y0 = 1000, X0 = 330, T = [1.61, 3.11, 4.61], BIG = 8.61;
      F.pose = function (t) {
        var x = X0, y = Y0 + 9 * sin(TAU * 0.8 * t), rot = 0, sx = 1, sy = 1, i, u;
        for (i = 0; i < 3; i++) { u = t - (T[i] - 0.16); if (u >= 0 && u < 0.5) { var j = sin(Math.PI * seg(u, 0, 0.5)); x += 120 * j; sx = 1 + 0.16 * j; sy = 1 - 0.1 * j; rot = -6 * j; } }   /* snap! */
        if (t >= 6.2 && t < BIG) { u = seg(t, 6.2, BIG - 0.2); x = X0 + 150 * eio(u); rot = -10 * u; sx = 1 - 0.06 * u; if (t > BIG - 0.16) { x += 60 * seg(t, BIG - 0.16, BIG); } }
        else if (t >= BIG && t < 10.4) { u = seg(t, BIG, 9.5); x = X0 + 210 - 620 * eout(u, 2); rot = -720 * eout(u, 2); y = Y0 - 90 * sin(Math.PI * u); if (t > 9.5) { rot = 0; x = -80; } }
        else if (t >= 10.4) { u = seg(t, 10.4, 12.6); x = lerp(-80, X0, eio(u)); rot = 9 * sin(TAU * 1.5 * (t - 10.4)) * (1 - seg(t, 10.4, 13.6)); }   /* comes back, dizzy */
        return { x: x, y: y, rot: rot, sx: sx, sy: sy };
      };
      F.cam = function (t) { var u = t - BIG; return [kf(t, [[0, 470], [6.2, 470], [BIG, 560], [9.4, 420, "o"], [12.6, 470], [DUR, 470]]) + (u >= 0 && u < 0.45 ? 10 * Math.exp(-9 * u) * sin(TAU * 11 * u) : 0), 1003, kf(t, [[0, 1.25], [6.2, 1.25], [BIG, 1.42], [9.2, 1.22, "o"], [DUR, 1.25]])]; };
      var nx = X0 + F.pw * 0.5 + 100;
      poppers(F, [{ t0: 0.5, t: T[0], x: nx, y: Y0 - 6, r: 13 }, { t0: 2.0, t: T[1], x: nx + 6, y: Y0 + 4, r: 15 }, { t0: 3.5, t: T[2], x: nx - 4, y: Y0 - 2, r: 17 }, { t0: 5.6, t: BIG, x: X0 + 210 + F.pw * 0.5 + 62, y: Y0 - 4, r: 64, fy: 1500 }]);
      for (var i = 0; i < 30; i++) { var tt = F.u(BIG + 0.05, BIG + 0.8), p = F.pose(tt); F.puff(tt, p.x + F.u(-40, 140), p.y + F.u(-70, 70), 1, 30, { up: 70, life: [0.7, 1.6], r: [2.5, 9], drag: 3, jitter: 4 }); }
    }
  };

  /* S is for Seahorse: goes to look at the sand, and a bubble bowls it over */
  FILMS.dx_seahorse_s = {
    name: "seahorse", bg: "reef", width: 250, aspect: 0.62, seed: 25,
    music: [["tune_floaty", 0, 5.2, 0.5], ["tune_floaty", 8.2, 15, 0.5]], beds: [["bubbles", 0.07]],
    cues: [["hmm2", 3.6, 0.5, 1], ["pop", 5.5, 0.8], ["aaah2", 5.56, 0.55, 1], ["whistle_up", 5.7, 0.2], ["oooh", 8.4, 0.5, 1], ["pop", 11.0, 0.3], ["eek2", 11.05, 0.5, 1], ["heehee2", 12.4, 0.5, 1]],
    setup: function (F) {
      var X0 = 430, Y0 = 820, SX = 560, SY = 1080, POP = 5.5; F.shadowY = 1215;
      F.pose = function (t) {
        var x = X0, y = Y0 + 10 * sin(TAU * 0.8 * t), rot = 3 * sin(TAU * 0.4 * t), u, k = 1;
        if (t >= 1.6 && t < POP) { u = eio(seg(t, 1.6, 3.4)); x = lerp(X0, SX - 70, u); y = lerp(Y0, SY - 120, u) + 6 * sin(TAU * 0.8 * t); rot = 16 * eio(seg(t, 3.4, 4.2)); }           /* drifts down and peers at the sand */
        else if (t >= POP && t < 8.2) { u = seg(t, POP, 7.4); x = SX - 70 - 120 * eout(u, 2); y = SY - 120 - 430 * eout(u, 2) + 40 * seg(t, 7.4, 8.2); rot = 16 - 720 * eout(u, 2.2); }   /* bowled over, head over tail */
        else if (t >= 8.2 && t < 12.2) {
          u = eio(seg(t, 8.6, 10.6)); x = lerp(SX - 190, SX - 110, u); y = lerp(SY - 510, SY - 150, u) + 6 * sin(TAU * 0.8 * t); rot = 10 * seg(t, 10.2, 10.8);
          var v = t - 11.0; if (v >= 0 && v < 0.8) { var j = sin(Math.PI * seg(v, 0, 0.35)); y -= 60 * j * (1 - seg(v, 0.35, 0.8)); x -= 50 * eout(v / 0.8); rot = -8 * j; }
          else if (v >= 0.8) x -= 50;
        } else if (t >= 12.2) { u = eio(seg(t, 12.2, 14.6)); x = lerp(SX - 160, X0, u); y = lerp(SY - 150, Y0, u) + 10 * sin(TAU * 0.8 * t) * u; rot = 3 * sin(TAU * 0.4 * t) * u; }
        return { x: x, y: y, rot: rot, k: k };
      };
      F.cam = function (t) { var u = t - POP; return [kf(t, [[0, 470], [3.4, 520], [POP, 520], [7.4, 470, "o"], [DUR, 470]]) + (u >= 0 && u < 0.45 ? 9 * Math.exp(-9 * u) * sin(TAU * 11 * u) : 0), kf(t, [[0, 900], [3.4, 940], [POP, 940], [7.0, 760, "o"], [10.6, 940], [DUR, 900]]), kf(t, [[0, 1.08], [3.4, 1.22], [POP, 1.26], [7.0, 1.04, "o"], [10.6, 1.2], [DUR, 1.08]])]; };
      poppers(F, [{ t0: 4.3, t: POP, x: SX, y: SY - 40, r: 58, fy: SY + 70, fx: SX }, { t0: 10.4, t: 11.0, x: SX - 10, y: SY - 60, r: 11, fy: SY + 40, fx: SX - 10 }]);
      F.ambient([[170, 1120, 0.4, 5], [840, 1010, 2.6, 6], [905, 1180, 9.3, 4.5], [120, 1000, 11.2, 5.5]]);
    }
  };

  /* S is for Submarine: comes up for a look and a bubble pops on its nose */
  FILMS.dx_submarine_s = {
    name: "submarine", bg: "reef", mirror: true, width: 400, aspect: 1.3, seed: 26,
    music: [["tune_sneaky", 0, 6.08, 0.5], ["tune_sneaky", 9.1, 15, 0.5]], beds: [["bubbles", 0.07]],
    cues: [["toot", 0.9, 0.3], ["whistle_up", 3.0, 0.2], ["hmm2", 5.3, 0.5, 1], ["pop", 6.68, 0.8], ["eek2", 6.74, 0.6, 1], ["whistle_down", 6.95, 0.3], ["snow_whump", 7.75, 0.5], ["phew2", 9.6, 0.5, 1], ["toot", 12.4, 0.3]],
    setup: function (F) {
      var POP = 6.68, YT = 430, YB = 1010, YM = 800; F.surfY = 255; F.shadowY = 1215;
      F.pose = function (t) {
        var x = kf(t, [[0, 330], [3.0, 450, "l"], [POP, 520], [7.7, 500], [9.4, 500], [DUR, 330]]), y, rot = 0, sx = 1, sy = 1, u;
        if (t < 3.0) y = YM + 8 * sin(TAU * 0.8 * t);
        else if (t < POP) { u = eio(seg(t, 3.0, 5.2)); y = lerp(YM, YT, u) + 5 * sin(TAU * 0.8 * t); rot = -12 * sin(Math.PI * seg(t, 3.0, 5.2)); }
        else if (t < 7.7) { u = t - POP; var hop = sin(Math.PI * seg(u, 0, 0.22)); y = YT - 30 * hop; if (u > 0.22) { var v = ein(seg(u, 0.22, 1.02), 1.8); y = lerp(YT, YB, v); rot = 26 * sin(Math.PI * seg(u, 0.22, 1.02)); sy = 1 + 0.12 * sin(Math.PI * v); } }
        else if (t < 9.4) { u = t - 7.7; var sq = sin(Math.PI * seg(u, 0, 0.4)); y = YB + 8 * sq; sx = 1 + 0.1 * sq; sy = 1 - 0.1 * sq; rot = 3 * sin(TAU * 5 * u) * (1 - seg(u, 0, 1.2)); }
        else { u = eio(seg(t, 9.4, 13.4)); y = lerp(YB, YM, u) + 8 * sin(TAU * 0.8 * t) * u; rot = -6 * sin(Math.PI * seg(t, 9.4, 13.4)); }
        return { x: x, y: y, rot: rot, sx: sx, sy: sy };
      };
      F.cam = function (t) { var u = t - POP; return [kf(t, [[0, 440], [POP, 520], [DUR, 440]]) + (u >= 0 && u < 0.45 ? 9 * Math.exp(-9 * u) * sin(TAU * 11 * u) : 0), kf(t, [[0, 860], [3.0, 860], [5.2, 640], [POP + 0.2, 640], [7.7, 912, "i"], [DUR, 860]]), kf(t, [[0, 1.05], [5.2, 1.14], [POP, 1.2], [7.7, 1.06, "o"], [DUR, 1.05]])]; };
      poppers(F, [{ t0: 5.0, t: POP, x: 520 + F.pw * 0.5 + 16, y: YT - 4, r: 26, fy: YT + 420 }]);
      for (var i = 0; i < 30; i++) { var tt = F.u(POP + 0.25, 7.7), p = F.pose(tt); F.puff(tt, p.x + F.u(-150, 150), p.y - F.u(20, 90), 1, 30, { up: 90, life: [0.7, 1.5], r: [2.5, 9], drag: 3, jitter: 4 }); }
      F.puff(7.72, 500, 1150, 30, 260, { up: 40, life: [0.5, 1.2], r: [2, 7], spread: [190, 350], drag: 3.4, jitter: 60 });
      F.ambient([[170, 1120, 0.4, 5], [840, 1010, 2.6, 6], [905, 1180, 9.3, 4.5]]);
    }
  };

  /* N is for Nuclear submarine: dives into the dark, light on, and a bubble makes it jump */
  FILMS.dx_nuclearsub_n = {
    name: "nuclear-submarine", bg: "deepsea", width: 430, aspect: 1.4, seed: 27,
    music: [["tune_sea", 0, 7.11, 0.45], ["tune_sea", 10.11, 15, 0.45]], beds: [["bubbles", 0.06]],
    cues: [["whistle_down", 1.2, 0.2], ["shutter", 5.1, 0.5], ["oooh", 5.4, 0.5, 1], ["pop", 8.11, 0.7], ["eek2", 8.17, 0.6, 1], ["shutter", 8.9, 0.3], ["shutter", 9.2, 0.3], ["phew2", 10.3, 0.5, 1], ["whistle_up", 10.6, 0.2]],
    setup: function (F) {
      var POP = 8.11, YT = 520, YB = 1010;
      function dark(t) { return eio(seg(t, 1.4, 4.6)) * (1 - eio(seg(t, 10.4, 13.2))); }
      function lamp(t) { if (t < 5.1 || t > 12.6) return 0; if (t > 8.85 && t < 9.5) return (Math.floor((t - 8.85) / 0.11) % 2) ? 1 : 0.15; return 1 - seg(t, 11.8, 12.6); }
      F.pose = function (t) {
        var x = 470 + 30 * sin(TAU * t / DUR), u = eio(seg(t, 1.2, 4.8)), y = lerp(YT, YB, u) - (YB - YT) * eio(seg(t, 10.4, 14.2)) + 7 * sin(TAU * 0.8 * t), rot = 9 * sin(Math.PI * seg(t, 1.2, 4.8)) - 8 * sin(Math.PI * seg(t, 10.4, 14.2)), sx = 1, sy = 1, v = t - POP;
        if (v >= 0 && v < 0.8) { var hop = sin(Math.PI * seg(v, 0, 0.3)); y -= 70 * hop * (1 - seg(v, 0.3, 0.8)); x -= 60 * eout(seg(v, 0, 0.5)) * (1 - seg(v, 0.5, 0.8)); sx = 1 - 0.1 * hop; sy = 1 + 0.14 * hop; rot -= 10 * hop; }
        return { x: x, y: y, rot: rot, sx: sx, sy: sy };
      };
      F.cam = function (t) { var p = F.pose(t), u = t - POP; return [512 + (u >= 0 && u < 0.45 ? 9 * Math.exp(-9 * u) * sin(TAU * 11 * u) : 0), p.y + 20, kf(t, [[0, 1.0], [4.8, 1.1], [POP, 1.22], [9.0, 1.1, "o"], [DUR, 1.0]])]; };
      F.behind.push(function (g, t, cam) { F.darken(g, 0.84 * dark(t)); var l = lamp(t) * dark(t); if (l > 0.02) { var p = F.pose(t); F.glow(g, cam, p.x + F.pw * 0.5 + 150, p.y, 210, 0.5 * l, [255, 240, 170]); F.glow(g, cam, p.x + F.pw * 0.5 + 40, p.y, 90, 0.6 * l, [255, 250, 210]); } });
      F.front.push(function (g, t, cam) { var d = dark(t), l = lamp(t); F.darken(g, 0.5 * d * (1 - 0.6 * l)); });
      poppers(F, [{ t0: 6.3, t: POP, x: 470 + 28 + F.pw * 0.5 + 120, y: YB - 6, r: 24, fy: YB + 380 }]);
      F.ambient([[180, 1290, 0.5, 5], [900, 1320, 6.2, 4.5]]);
    }
  };

  /* G is for Goldfish: blows a bubble, swims into it and floats to the top inside it */
  FILMS.dx_goldfish_g = {
    name: "goldfish", bg: "river", mirror: true, width: 270, aspect: 1.1, seed: 28,
    music: [["tune_sunshine", 0, 15, 0.5]], beds: [["bubbles", 0.06]],
    cues: [["whistle_up", 1.6, 0.2], ["oooh", 4.0, 0.5, 1], ["boing", 5.0, 0.4], ["whee2", 6.0, 0.5, 1], ["pop", 8.4, 0.8], ["splash", 8.45, 0.4], ["uhoh2", 8.6, 0.5, 1], ["plop", 9.6, 0.4], ["heehee2", 11.2, 0.5, 1]],
    setup: function (F) {
      var X0 = 380, Y0 = 1040, BR = 150, IN = 5.0, POP = 8.4, SY = 800; F.surfY = 760;
      function bx(t) { return X0 + F.pw * 0.5 + 40 + 150 * seg(t, 1.6, 4.0) - (X0 + F.pw * 0.5 + 190 - 520) * eio(seg(t, IN, 5.6)); }
      function by(t) { return Y0 - (Y0 - SY - 70) * ein(seg(t, 5.6, POP), 1.6); }
      function br(t) { return BR * eout(seg(t, 1.6, 4.0), 2); }
      F.pose = function (t) {
        var x = X0, y = Y0 + 9 * sin(TAU * 0.8 * t), rot = 0, sx = 1, sy = 1, k = 1, u;
        if (t >= 1.6 && t < 4.0) { var puffing = 0.5 + 0.5 * sin(TAU * 2.5 * t); sx = 1 - 0.05 * puffing; sy = 1 + 0.05 * puffing; }      /* blowing */
        else if (t >= IN && t < 5.6) { u = eio(seg(t, IN, 5.6)); x = lerp(X0, 520, u); k = lerp(1, 0.82, u); }
        else if (t >= 5.6 && t < POP) { u = seg(t, 5.6, POP); x = 520 + 8 * sin(TAU * 3 * u); y = by(t) + 5 * Math.cos(TAU * 2.6 * u); k = 0.82; rot = -14 * sin(TAU * 1.2 * u); }
        else if (t >= POP && t < 9.6) { u = seg(t, POP, 9.6); x = 520; y = lerp(by(POP), Y0 - 60, ein(u, 2)) - 70 * sin(Math.PI * seg(u, 0, 0.4)); k = lerp(0.82, 1, u); rot = 200 * u; }
        else if (t >= 9.6) { u = eio(seg(t, 9.6, 13.4)); x = lerp(520, X0, u); y = lerp(Y0 - 60, Y0, u) + 9 * sin(TAU * 0.8 * t) * u; rot = 200 * (1 - eout(seg(t, 9.6, 10.6), 2)) * 0 + 8 * sin(TAU * 1.5 * (t - 9.6)) * (1 - seg(t, 9.6, 12)); }
        return { x: x, y: y, rot: rot, sx: sx, sy: sy, k: k };
      };
      F.cam = function (t) { var u = t - POP; return [470 + (u >= 0 && u < 0.45 ? 9 * Math.exp(-9 * u) * sin(TAU * 11 * u) : 0), kf(t, [[0, 1003], [5.6, 1003], [POP, 900], [9.8, 1003], [DUR, 1003]]), kf(t, [[0, 1.25], [4.0, 1.3], [POP, 1.2], [DUR, 1.25]])]; };
      function bub(g, t, cam) { if (t < 1.6 || t >= POP) return; var r = br(t), wob = 0.04 * sin(TAU * 1.3 * t) + (t >= IN ? 0.1 * damped(seg(t, IN, IN + 0.6), 3, 4) : 0); F.bubble(g, cam, bx(t), by(t), r * (1 + wob), r * (1 - wob), 1); }
      F.behind.push(function (g, t, cam) { if (t < IN + 0.25) bub(g, t, cam); });
      F.front.push(function (g, t, cam) { if (t >= IN + 0.25) bub(g, t, cam); });
      F.post.push(function (g, t, cam) { var u = t - POP; if (u >= 0 && u < 0.5) { F.ring(g, cam, 520, SY - 20, 50 + 300 * eout(u / 0.5, 2), 5, 0.6 * (1 - u / 0.5), 0.22); F.glow(g, cam, 520, by(POP), 150, 0.5 * Math.max(0, 1 - u / 0.2)); } });
      F.puff(POP, 520, by(POP), 40, 420, { up: 80, life: [0.5, 1.4], r: [2.5, 11], drag: 3.4, jitter: 50 });
    }
  };

  /* ---------------------------------------------------------------- story films written as data (batch 3 on)
     story(key, d): d.X d.H d.R d.S are keys [time, value, ease]; H is the height above the ground line d.gy (or d.Y for a
     plain y). d.mods are small moves added on top; d.fx is what the place does. See the lists just below. */
  function num(v, t) { return v == null ? null : (typeof v === "number" ? v : kf(t, v)); }
  var MOD = {
    hop: function (p, t, m) { var u = seg(t, m[1], m[1] + (m[3] || 0.45)); if (u > 0 && u < 1) { var h = sin(Math.PI * u); p.y -= m[2] * h; p.sx *= 1 - 0.06 * h; p.sy *= 1 + 0.09 * h; } },
    hops: function (p, t, m) { if (t >= m[1] && t < m[2]) { var e = seg(t, m[1], m[1] + 0.2) * (1 - seg(t, m[2] - 0.2, m[2])), h = Math.abs(sin(Math.PI * (t - m[1]) * m[4])); p.y -= m[3] * h * e; p.sy *= 1 + 0.05 * h * e; } },
    shake: function (p, t, m) { if (t >= m[1] && t < m[2]) { var e = seg(t, m[1], m[1] + 0.15) * (1 - seg(t, m[2] - 0.15, m[2])); p.x += m[3] * sin(TAU * (m[4] || 12) * t) * e; } },
    spin: function (p, t, m) { var u = seg(t, m[1], m[2]); if (u > 0 && u < 1) p.rot += 360 * m[3] * (m[4] === "l" ? u : eout(u, 2)); },
    wig: function (p, t, m) { if (t >= m[1] && t < m[2]) { var e = seg(t, m[1], m[1] + 0.2) * (1 - seg(t, m[2] - 0.2, m[2])); p.rot += m[3] * sin(TAU * (m[4] || 3) * (t - m[1])) * e; } },
    squash: function (p, t, m) { var u = seg(t, m[1], m[1] + (m[2] || 0.4)); if (u > 0 && u < 1) { var h = sin(Math.PI * u) * (m[3] || 0.15); p.sx *= 1 + h; p.sy *= 1 - h; p.y += p.ph * h * 0.5; } },
    stretch: function (p, t, m) { var u = seg(t, m[1], m[2]); if (u > 0 && u < 1) { var h = sin(Math.PI * u) * m[3]; p.sx *= 1 + h; p.sy *= 1 - h * 0.6; } },
    lean: function (p, t, m) { var u = seg(t, m[1], m[2]); if (u > 0 && u < 1) p.rot += m[3] * sin(Math.PI * u); },
    tilt: function (p, t, m) { p.rot += m[3] * eio(seg(t, m[1], m[1] + 0.35)) * (1 - eio(seg(t, m[2] - 0.35, m[2]))); },
    loop: function (p, t, m) { var u = seg(t, m[1], m[2]); if (u > 0 && u < 1) { var a = TAU * (m[4] || 1) * eio(u); p.x += m[3] * sin(a); p.y -= m[3] * (1 - Math.cos(a)); p.rot -= a * 180 / Math.PI; } },
    pulse: function (p, t, m) { if (t >= m[1] && t < m[2]) { var e = seg(t, m[1], m[1] + 0.2) * (1 - seg(t, m[2] - 0.2, m[2])), h = m[3] * sin(TAU * (m[4] || 2) * (t - m[1])) * e; p.sx *= 1 + h; p.sy *= 1 - h; } }
  };
  function story(key, d) {
    d.width = d.w; d.aspect = d.asp == null ? 1 : d.asp; d.wobble = d.water ? 1 : 0;
    d.music = d.music || [[d.tune || "tune_bouncy1", 0, DUR, 0.5]];
    if (typeof d.tune === "string" && d.stop) d.music = [[d.tune, 0, d.stop[0], 0.5], [d.tune, d.stop[1], DUR, 0.5]];
    /* sounds as one line: "pop 8.4 .8; oooh 4" (name, time, loudness) */
    if (typeof d.snd === "string") d.cues = d.snd.split(";").map(function (q) { q = q.trim().split(/\s+/); var v = VOICES.indexOf(q[0]) >= 0; return [q[0], +q[1], q[2] ? +q[2] : (v ? 0.5 : 0.4), v ? 1 : 0]; });
    d.setup = function (F) {
      var hasG = d.gy != null, mods = d.mods || [], bob = d.bob || (hasG ? [0, 0] : [8, 0.8]);
      if (hasG && d.shadow !== false) F.shadowY = d.gy - 6;
      F.pose = function (t) {
        var k = num(d.S, t); if (k == null) k = 1;
        var p = { x: num(d.X, t), y: 0, rot: num(d.R, t) || 0, sx: 1, sy: 1, k: k, ph: F.ph, alpha: d.A ? num(d.A, t) : 1 };
        p.y = hasG ? d.gy - F.ph * k / 2 - (num(d.H, t) || 0) : num(d.Y, t);
        if (d.rail) p.y = lerp(d.rail[1], d.rail[3], (p.x - d.rail[0]) / (d.rail[2] - d.rail[0])) + (d.rail[4] || 0);
        var bk = d.B ? num(d.B, t) : 1; p.y += bob[0] * bk * sin(TAU * bob[1] * t);
        if (d.roll) p.rot += (p.x - num(d.X, 0)) / d.roll * 180 / Math.PI;
        for (var i = 0; i < mods.length; i++) MOD[mods[i][0]](p, t, mods[i]);
        (d.flip || []).forEach(function (q) { if (t >= q[0] && t < q[1]) p.sx *= -1; });
        return p;
      };
      var c = d.cam || [];
      F.cam = function (t) {
        var p = d.follow ? F.pose(t) : null, cx = num(c[0], t), cy = num(c[1], t), z = num(c[2], t);
        if (cx == null) cx = F.BW / 2; if (cy == null) cy = hasG ? d.gy - 330 : F.BH / 2; if (z == null) z = 1.1;
        if (p) cx = lerp(cx, p.x, d.follow);
        (d.knock || []).forEach(function (q) { var u = t - q; if (u >= 0 && u < 0.45) { var e = Math.exp(-9 * u) * 9; cx += e * sin(TAU * 11 * u); cy += e * Math.cos(TAU * 9 * u); } });
        return [cx, cy, z];
      };
      if (d.rail) F.behind.push(function (g, t, cam) { g.save(); g.strokeStyle = "#3a3a3a"; g.lineWidth = 5 * cam[2]; g.beginPath(); g.moveTo(F.fx(cam, d.rail[0] - 400), F.fy(cam, lerp(d.rail[1], d.rail[3], -400 / (d.rail[2] - d.rail[0])))); g.lineTo(F.fx(cam, d.rail[2] + 400), F.fy(cam, lerp(d.rail[1], d.rail[3], 1 + 400 / (d.rail[2] - d.rail[0])))); g.stroke(); g.restore(); });
      (d.fx || []).forEach(function (f) { FX[f[0]](F, f, d); });
    };
    FILMS[key] = d;
  }
  var VOICES = "eek eeeek hmm aaah heehee whee uhoh phew eek2 eeeek2 hmm2 aaah2 heehee2 ohhh brrr oooh whee2 haha tadaa uhoh2 awww yaaay phew2".split(" ");
  function feet(F, t) { var p = F.pose(t); return [p.x, p.y + F.ph * (p.k == null ? 1 : p.k) / 2]; }
  var WHITE = [255, 255, 255], DUST = [214, 190, 150], WATER = [200, 232, 255], SNOW = [250, 252, 255], MUD = [120, 86, 58], LEAF = [120, 180, 70], GOLD = [255, 226, 120];
  var FX = {
    /* ["rain", t0, t1, amount] */
    rain: function (F, f) {
      var D = [], i; for (i = 0; i < 130; i++) D.push([F.rand(), F.rand(), F.u(0.7, 1.3)]);
      F.post.push(function (g, t) {
        var a = seg(t, f[1], f[1] + 0.6) * (1 - seg(t, f[2] - 0.6, f[2])) * (f[3] || 1); if (a <= 0.01) return;
        g.fillStyle = "rgba(40,60,90," + 0.22 * a + ")"; g.fillRect(0, 0, W, H);
        g.save(); g.strokeStyle = "rgba(225,240,255," + 0.6 * a + ")"; g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath();
        for (var j = 0; j < D.length; j++) { var q = D[j], y = ((q[1] + t * 1.5 * q[2]) % 1) * (H + 80) - 40, x = ((q[0] + t * 0.12) % 1) * (W + 60) - 30; g.moveTo(x, y); g.lineTo(x - 6, y + 34 * q[2]); }
        g.stroke(); g.restore();
      });
    },
    /* ["snow", t0, t1, amount] */
    snow: function (F, f) {
      var D = [], i; for (i = 0; i < 110; i++) D.push([F.rand(), F.rand(), F.u(0.5, 1.2), F.u(0, TAU)]);
      F.post.push(function (g, t) {
        var a = seg(t, f[1], f[1] + 0.8) * (1 - seg(t, f[2] - 0.8, f[2])) * (f[3] || 1); if (a <= 0.01) return;
        g.fillStyle = "rgba(255,255,255," + 0.85 * a + ")";
        for (var j = 0; j < D.length; j++) { var q = D[j], y = ((q[1] + t * 0.16 * q[2]) % 1) * (H + 20) - 10, x = ((q[0] + 0.03 * sin(q[3] + t * 1.3)) % 1) * W; g.beginPath(); g.arc(x, y, 2.2 + 3 * q[2], 0, TAU); g.fill(); }
      });
    },
    /* ["wind", keys of strength (+ right), y from, y to] : streaks of air */
    wind: function (F, f) { current(F, f[1], f[2] == null ? 200 : f[2], f[3] == null ? F.BH - 200 : f[3], 40); },
    /* ["dark", keys 0..1, rgb] : night or a cloud over the sun; the drawing dims a little too */
    dark: function (F, f) { F.front.push(function (g, t) { F.darken(g, kf(t, f[1]) * 0.72, f[2] || [10, 16, 50]); }); },
    /* ["glow", keys 0..1, radius, rgb, dx, dy] : a light that follows the drawing (drawn over the dark) */
    glow: function (F, f) { F.post.push(function (g, t, cam) { var a = kf(t, f[1]); if (a > 0.01) { var p = F.pose(t); F.glow(g, cam, p.x + (f[4] || 0), p.y + (f[5] || 0), f[2] || 200, 0.5 * a, f[3] || GOLD); } }); },
    /* ["light", keys, x, y, radius, rgb] : a light at a fixed spot (moon, lantern, sunbeam) */
    light: function (F, f) { F.post.push(function (g, t, cam) { var a = kf(t, f[1]); if (a > 0.01) F.glow(g, cam, f[2], f[3], f[4] || 160, 0.6 * a, f[5] || [255, 250, 220]); }); },
    /* ["spot", keys x, keys y, keys alpha, radius, rgb] : a moving patch of light or shade on the scene, behind the drawing */
    spot: function (F, f) { F.behind.push(function (g, t, cam) { var a = num(f[3], t); if (a > 0.01) F.glow(g, cam, num(f[1], t), num(f[2], t), f[4] || 150, a, f[5] || [255, 244, 190]); }); },
    /* ["flash", t] */
    flash: function (F, f) { F.post.push(function (g, t) { var u = t - f[1]; if (u >= 0 && u < 0.35) { g.fillStyle = "rgba(255,255,255," + 0.9 * (1 - u / 0.35) + ")"; g.fillRect(0, 0, W, H); } }); },
    /* ["fog", keys 0..1] */
    fog: function (F, f) { F.post.push(function (g, t) { var a = kf(t, f[1]); if (a > 0.01) { g.fillStyle = "rgba(236,240,244," + 0.9 * a + ")"; g.fillRect(0, 0, W, H); } }); },
    /* ["pop", t0, t, x, y, r] : a bubble rises to a spot and pops */
    pop: function (F, f) { poppers(F, [{ t0: f[1], t: f[2], x: f[3], y: f[4], r: f[5] || 16 }]); },
    /* ["dust", t, x, y, n, speed, rgb, up] : a puff of dust, snow, sand, spray; x null = at the drawing's feet */
    dust: function (F, f) { var q = f[2] == null ? feet(F, f[1]) : [f[2], f[3]]; F.puff(f[1], q[0], q[1] + (f[2] == null ? (f[3] || 0) : 0), f[4] || 16, f[5] || 180, { up: f[7] == null ? 30 : f[7], life: [0.4, 1.0], r: [4, 13], spread: [190, 350], drag: 3.2, jitter: 26, rgb: f[6] || DUST }); },
    /* ["trail", t0, t1, n, rgb, up] : bits kicked up behind the drawing as it moves */
    trail: function (F, f) { for (var i = 0; i < (f[3] || 30); i++) { var tt = lerp(f[1], f[2], (i + F.rand()) / (f[3] || 30)), q = feet(F, tt); F.puff(tt, q[0], q[1] - 6, 1, 70, { up: f[5] == null ? 25 : f[5], life: [0.4, 0.95], r: [4, 11], spread: [200, 340], drag: 3, jitter: 18, rgb: f[4] || DUST }); } },
    /* ["sparkle", t0, t1, n, rgb] : twinkles around the drawing */
    sparkle: function (F, f) { for (var i = 0; i < (f[3] || 20); i++) { var tt = lerp(f[1], f[2], (i + F.rand()) / (f[3] || 20)), p = F.pose(tt); F.puff(tt, p.x + F.u(-0.6, 0.6) * F.pw, p.y + F.u(-0.6, 0.6) * F.ph, 1, 30, { up: 40, life: [0.5, 1.0], r: [2.5, 6], drag: 3, jitter: 4, rgb: f[4] || GOLD }); } },
    /* ["fall", t0, t1, n, rgb, size] : leaves, petals, sugar or crumbs drifting down over the scene */
    fall: function (F, f) {
      var D = [], n = f[3] || 26, i; for (i = 0; i < n; i++) D.push([F.rand(), lerp(f[1], f[2], F.rand()), F.u(0.7, 1.3), F.u(0, TAU)]); var c = f[4] || LEAF, s = f[5] || 9;
      F.post.push(function (g, t) {
        g.fillStyle = "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
        for (var j = 0; j < D.length; j++) { var q = D[j], a = t - q[1]; if (a < 0 || a > 3.2) continue; var y = -20 + a * 430 * q[2], x = q[0] * W + 60 * sin(q[3] + a * 2.2); g.save(); g.translate(x, y); g.rotate(q[3] + a * 3); g.globalAlpha = 1 - seg(a, 2.6, 3.2); g.beginPath(); g.ellipse(0, 0, s * q[2], s * 0.55 * q[2], 0, 0, TAU); g.fill(); g.restore(); }
      });
    },
    /* ["ring", t, x, y, r, squash] : a splash ring; x null = at the drawing */
    ring: function (F, f) { F.post.push(function (g, t, cam) { var u = t - f[1]; if (u >= 0 && u < 0.55) { var q = f[2] == null ? feet(F, f[1]) : [f[2], f[3]]; F.ring(g, cam, q[0], q[1], 30 + (f[4] || 220) * eout(u / 0.55, 2), 5, 0.65 * (1 - u / 0.55), f[5] == null ? 0.22 : f[5]); } }); },
    /* ["shadow", t, dur] : the shadow of something big passing over */
    shadow: function (F, f) { F.post.push(function (g, t) { var u = seg(t, f[1], f[1] + (f[2] || 1.3)); if (u <= 0 || u >= 1) return; var x = -300 + 1320 * u, y = H * (0.5 + 0.16 * sin(Math.PI * u)); g.save(); g.translate(x, y); g.rotate(-0.25); g.scale(300, 120); var q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, "rgba(0,10,30,0.5)"); q.addColorStop(0.6, "rgba(0,10,30,0.32)"); q.addColorStop(1, "rgba(0,10,30,0)"); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }); },
    /* ["rainbow", t0, t1, x, y, r] */
    rainbow: function (F, f) {
      var C = ["#e8423c", "#f59a2e", "#f7e04a", "#57b85a", "#3f8fe0", "#7a55c9"];
      F.behind.push(function (g, t, cam) { var a = seg(t, f[1], f[1] + 1) * (1 - seg(t, f[2] - 1, f[2])); if (a <= 0.01) return; g.save(); g.globalAlpha = 0.55 * a; g.lineWidth = 16 * cam[2]; for (var i = 0; i < C.length; i++) { g.strokeStyle = C[i]; g.beginPath(); g.arc(F.fx(cam, f[3]), F.fy(cam, f[4]), (f[5] - i * 16) * cam[2], Math.PI, TAU); g.stroke(); } g.restore(); });
    },
    /* ["pile", t0, t1] : snow builds up on top of the drawing, then drops off at t1 */
    pile: function (F, f) {
      F.front.push(function (g, t, cam) { var u = seg(t, f[1], f[2]); if (u <= 0 || t >= f[2]) return; var p = F.pose(t), k = (p.k || 1), w = F.pw * k * (0.25 + 0.2 * u), h = F.ph * k * 0.3 * u; g.save(); g.fillStyle = "#fbfdff"; g.shadowColor = "rgba(60,90,130,0.35)"; g.shadowBlur = 8; g.beginPath(); g.ellipse(F.fx(cam, p.x), F.fy(cam, p.y - F.ph * k / 2 + 6), w * cam[2], Math.max(2, h * cam[2]), 0, Math.PI, TAU); g.fill(); g.restore(); });
      var p = F.pose(f[2]); F.puff(f[2], p.x, p.y - F.ph / 2, 26, 260, { up: -160, life: [0.5, 1.1], r: [5, 14], drag: 2.4, jitter: 50, rgb: SNOW });
    },
    /* ["puddle", x, t0, t1, width] : a puddle grows on the ground */
    puddle: function (F, f, d) { F.behind.push(function (g, t, cam) { var u = seg(t, f[2], f[3]); if (u <= 0) return; g.save(); g.globalAlpha = f[5] ? 0.85 : 0.6; g.fillStyle = f[5] || "#6f9fc4"; g.beginPath(); g.ellipse(F.fx(cam, f[1]), F.fy(cam, d.gy + 4), (f[4] || 170) * eout(u, 2) * cam[2], 16 * eout(u, 2) * cam[2], 0, 0, TAU); g.fill(); g.restore(); }); },
    /* ["beam", keys 0..1] : a cone of light under the drawing */
    beam: function (F, f, d) { F.behind.push(function (g, t, cam) { var a = kf(t, f[1]); if (a <= 0.01) return; var p = F.pose(t), x = F.fx(cam, p.x), y = F.fy(cam, p.y + F.ph * 0.3), yb = F.fy(cam, d.gy || p.y + 500), q = g.createLinearGradient(0, y, 0, yb); q.addColorStop(0, "rgba(190,255,200," + 0.7 * a + ")"); q.addColorStop(1, "rgba(190,255,200," + 0.1 * a + ")"); g.fillStyle = q; g.beginPath(); g.moveTo(x - 40 * cam[2], y); g.lineTo(x + 40 * cam[2], y); g.lineTo(x + 190 * cam[2], yb); g.lineTo(x - 190 * cam[2], yb); g.closePath(); g.fill(); }); },
    /* ["steam", t0, t1, dx, dy, n] : steam or smoke rising from the drawing */
    steam: function (F, f) { for (var i = 0; i < (f[5] || 24); i++) { var tt = lerp(f[1], f[2], (i + F.rand()) / (f[5] || 24)), p = F.pose(tt); F.puff(tt, p.x + (f[3] || 0), p.y + (f[4] == null ? -F.ph / 2 : f[4]), 1, 20, { up: 120, life: [0.8, 1.5], r: [7, 16], spread: [250, 290], drag: 3, jitter: 14, rgb: WHITE }); } },
    /* ["bubbles", list] : quiet bubbles from the bed (water films) */
    bubbles: function (F, f) { F.ambient(f[1]); },
    /* ["wave", keys of the front edge y, y of the sea edge] : a wave washes up the sand and back */
    wave: function (F, f) {
      F.behind.push(function (g, t, cam) {
        var yf = kf(t, f[1]), y0 = f[2]; if (yf <= y0 + 4) return; var a = F.fy(cam, y0), b = F.fy(cam, yf), i;
        g.save(); var q = g.createLinearGradient(0, a, 0, b); q.addColorStop(0, "rgba(120,200,220,0.75)"); q.addColorStop(1, "rgba(190,235,240,0.6)"); g.fillStyle = q;
        g.beginPath(); g.moveTo(0, a); g.lineTo(W, a); for (i = 12; i >= 0; i--) g.lineTo(W * i / 12, b + 9 * sin(i * 1.7 + t * 2.4)); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 9 * cam[2]; g.lineCap = "round"; g.beginPath(); for (i = 0; i <= 12; i++) { var yy = b + 9 * sin(i * 1.7 + t * 2.4); if (i) g.lineTo(W * i / 12, yy); else g.moveTo(0, yy); } g.stroke(); g.restore();
      });
    },
    /* ["flood", keys of the water level y, rgb] : water fills the place from that level down, behind the drawing */
    flood: function (F, f) { F.behind.push(function (g, t, cam) { var y = F.fy(cam, kf(t, f[1])); if (y >= H) return; var c = f[2] || [70, 130, 170]; g.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0.62)"; g.fillRect(0, y, W, H - y); g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(0, y - 3, W, 6); }); },
    /* ["drop", t, dx, dy] : one fat raindrop falls onto the drawing (or beside it) and bursts */
    drop: function (F, f) {
      var p = F.pose(f[1]), x = p.x + (f[2] || 0), y = p.y + (f[3] == null ? -F.ph * 0.3 : f[3]);
      F.post.push(function (g, t, cam) { var u = seg(t, f[1] - 0.7, f[1]); if (u <= 0 || u >= 1) return; var yy = lerp(y - 900, y, ein(u, 1.6)), X = F.fx(cam, x), Y = F.fy(cam, yy), r = 15 * cam[2]; g.save(); g.fillStyle = "rgba(120,190,255,0.92)"; g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 2; g.beginPath(); g.moveTo(X, Y - r * 2.4); g.quadraticCurveTo(X + r * 1.3, Y - r * 0.2, X, Y + r); g.quadraticCurveTo(X - r * 1.3, Y - r * 0.2, X, Y - r * 2.4); g.fill(); g.stroke(); g.restore(); });
      F.puff(f[1], x, y, 12, 260, { up: -40, life: [0.3, 0.7], r: [3, 8], drag: 3, jitter: 8, rgb: WATER });
    },
    /* ["vines", [x...], length] : hanging vines to swing on */
    vines: function (F, f) { F.behind.push(function (g, t, cam) { g.save(); g.strokeStyle = "#3f7d2a"; g.lineWidth = 9 * cam[2]; g.lineCap = "round"; f[1].forEach(function (x, i) { var sw = 14 * sin(t * 1.3 + i * 2); g.beginPath(); g.moveTo(F.fx(cam, x), F.fy(cam, -20)); g.quadraticCurveTo(F.fx(cam, x + sw), F.fy(cam, f[2] * 0.5), F.fx(cam, x + sw * 1.6), F.fy(cam, f[2])); g.stroke(); }); g.restore(); }); },
    /* ["blink", t0, t1, beats a second, radius, rgb] : the drawing glows on and off in time */
    blink: function (F, f) { F.post.push(function (g, t, cam) { if (t < f[1] || t > f[2]) return; var a = Math.pow(0.5 + 0.5 * sin(TAU * f[3] * (t - f[1]) - Math.PI / 2), 2) * seg(t, f[1], f[1] + 0.5); var p = F.pose(t); F.glow(g, cam, p.x, p.y, f[4] || 170, 0.75 * a, f[5] || [255, 240, 120]); }); },
    /* ["stools", [[x, y]...]] : toadstools to bounce on */
    stools: function (F, f) { F.behind.push(function (g, t, cam) { f[1].forEach(function (q) { var x = F.fx(cam, q[0]), y = F.fy(cam, q[1]), z = cam[2]; g.save(); g.fillStyle = "#f6efe0"; g.fillRect(x - 13 * z, y - 70 * z, 26 * z, 70 * z); g.fillStyle = "#d8362c"; g.beginPath(); g.ellipse(x, y - 68 * z, 62 * z, 36 * z, 0, Math.PI, TAU); g.fill(); g.fillStyle = "#fff"; [[-30, -80], [4, -92], [32, -78]].forEach(function (d2) { g.beginPath(); g.arc(x + d2[0] * z, y + d2[1] * z, 7 * z, 0, TAU); g.fill(); }); g.restore(); }); }); },
    /* ["cloud", keys x, y, keys alpha, rgb, size] : a cloud of dust (or a white cloud) drawn over the scene */
    cloud: function (F, f) { var B = [], i; for (i = 0; i < 11; i++) B.push([F.u(-1, 1), F.u(-0.4, 0.4), F.u(0.5, 1), F.u(0, TAU)]); F.post.push(function (g, t, cam) { var a = num(f[3], t); if (a <= 0.01) return; var c = f[4] || DUST, s = f[5] || 150, x = num(f[1], t), y = num(f[2], t); g.save(); g.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + 0.8 * a + ")"; for (var j = 0; j < B.length; j++) { var q = B[j]; g.beginPath(); g.arc(F.fx(cam, x + q[0] * s), F.fy(cam, y + q[1] * s + 8 * sin(t * 3 + q[3])), s * 0.5 * q[2] * cam[2], 0, TAU); g.fill(); } g.restore(); }); },
    /* ["tumble", t0, t1, y, x from, x to] : a tumbleweed bounces across */
    tumble: function (F, f) { F.front.push(function (g, t, cam) { var u = seg(t, f[1], f[2]); if (u <= 0 || u >= 1) return; var x = lerp(f[4], f[5], u), y = f[3] - 46 - 90 * Math.abs(sin(Math.PI * u * 5)), z = cam[2]; g.save(); g.translate(F.fx(cam, x), F.fy(cam, y)); g.rotate(u * 22); g.strokeStyle = "#8a6a3a"; g.lineWidth = 3.5 * z; for (var i = 0; i < 7; i++) { g.beginPath(); g.ellipse(0, 0, 46 * z, (14 + i * 5) * z, i * 0.9, 0, TAU); g.stroke(); } g.restore(); }); },
    /* ["stem", x, y top, y bottom, keys of bend] : a plant stem to climb */
    stem: function (F, f) { F.behind.push(function (g, t, cam) { var b = num(f[4] || 0, t); g.save(); g.strokeStyle = "#4f9a2e"; g.lineWidth = 12 * cam[2]; g.lineCap = "round"; g.beginPath(); g.moveTo(F.fx(cam, f[1]), F.fy(cam, f[3])); g.quadraticCurveTo(F.fx(cam, f[1]), F.fy(cam, (f[2] + f[3]) / 2), F.fx(cam, f[1] + b), F.fy(cam, f[2] + Math.abs(b) * 0.3)); g.stroke(); g.restore(); }); },
    /* ["steps", x, y top, width, height, how many] : stone steps going down to the right */
    steps: function (F, f) { F.behind.push(function (g, t, cam) { var z = cam[2]; for (var i = 0; i < f[5]; i++) { var x = F.fx(cam, f[1] + i * f[3]), y = F.fy(cam, f[2] + i * f[4]); g.fillStyle = i % 2 ? "#b9b2a4" : "#c9c2b4"; g.fillRect(x, y, f[3] * z + 1, (f[5] - i) * f[4] * z); g.fillStyle = "#e2dccf"; g.fillRect(x, y, f[3] * z + 1, 10 * z); } }); },
    /* ["mound", x, y, rx, ry, colour, behind] : a heap of soil, hay or snow; in front of the drawing unless behind is set */
    mound: function (F, f) { (f[6] ? F.behind : F.front).push(function (g, t, cam) { g.save(); g.fillStyle = f[5] || "#7a563a"; g.beginPath(); g.ellipse(F.fx(cam, f[1]), F.fy(cam, f[2]), f[3] * cam[2], f[4] * cam[2], 0, Math.PI, TAU); g.fill(); g.fillRect(F.fx(cam, f[1] - f[3]), F.fy(cam, f[2]) - 1, f[3] * 2 * cam[2], 60 * cam[2]); g.restore(); }); },
    /* ["crumb", t let go, keys x, keys y, r, colour] : a thing carried on top of the drawing, then it goes its own way */
    crumb: function (F, f) { F.front.push(function (g, t, cam) { var x, y, r = f[4] || 60; if (t < f[1]) { var p = F.pose(t); x = p.x; y = p.y - F.ph * (p.k || 1) / 2 - r * 0.7; } else { x = num(f[2], t); y = num(f[3], t); } g.save(); g.translate(F.fx(cam, x), F.fy(cam, y)); g.rotate(t < f[1] ? 0 : (t - f[1]) * 5); g.fillStyle = f[5] || "#e8c98a"; g.strokeStyle = "#a9824a"; g.lineWidth = 4; g.beginPath(); for (var i = 0; i < 9; i++) { var a = i / 9 * TAU, rr = r * cam[2] * (0.82 + 0.18 * sin(i * 2.3)); if (i) g.lineTo(Math.cos(a) * rr, sin(a) * rr); else g.moveTo(rr, 0); } g.closePath(); g.fill(); g.stroke(); g.restore(); }); },
    /* ["bee", t0, t1] : a little buzzing dot circles the drawing */
    bee: function (F, f) { F.front.push(function (g, t, cam) { if (t < f[1] || t > f[2]) return; var p = F.pose(t), a = (t - f[1]) * 5.2, e = seg(t, f[1], f[1] + 0.6) * (1 - seg(t, f[2] - 0.6, f[2])), R = F.pw * 0.75 + 300 * (1 - e), x = F.fx(cam, p.x + R * Math.cos(a)), y = F.fy(cam, p.y - 60 + R * 0.55 * sin(a * 1.3)); g.save(); g.fillStyle = "#f7c531"; g.strokeStyle = "#222"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 13, 9, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.ellipse(x - 3, y - 11 - 3 * sin(t * 60), 9, 5, 0, 0, TAU); g.fill(); g.restore(); }); },
    /* ["fence", x, ground y, height] */
    fence: function (F, f) { F.behind.push(function (g, t, cam) { var z = cam[2], x = F.fx(cam, f[1]), y = F.fy(cam, f[2]), h = f[3] * z; g.save(); g.fillStyle = "#9a6b3c"; g.fillRect(x - 60 * z, y - h, 12 * z, h); g.fillRect(x + 48 * z, y - h, 12 * z, h); g.fillRect(x - 70 * z, y - h * 0.92, 140 * z, 12 * z); g.fillRect(x - 70 * z, y - h * 0.5, 140 * z, 12 * z); g.restore(); }); },
    /* ["splat", t, rgb] : a wave of water (or mud) hits the camera and runs down */
    splat: function (F, f) { var B = [], i; for (i = 0; i < 16; i++) B.push([F.rand(), F.rand(), F.u(60, 170)]); F.post.push(function (g, t) { var u = t - f[1]; if (u < 0 || u > 3.4) return; var c = f[2] || [130, 190, 235], a = Math.min(1, u / 0.12) * (1 - seg(u, 1.6, 3.4)); g.save(); g.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + 0.34 * a + ")"; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + 0.75 * a + ")"; for (var j = 0; j < B.length; j++) { var q = B[j], y = q[1] * H + 150 * Math.max(0, u - 0.3) * (0.5 + q[0]); g.beginPath(); g.ellipse(q[0] * W, y, q[2] * 0.8, q[2] * (1 + 0.5 * Math.max(0, u - 0.3)), 0, 0, TAU); g.fill(); } g.restore(); }); },
    /* ["finish", x, y top, y bottom] : a chequered line across the track */
    finish: function (F, f) { F.behind.push(function (g, t, cam) { var z = cam[2], n = 12, h = (f[3] - f[2]) / n; for (var i = 0; i < n; i++) for (var j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? "#fff" : "#222"; g.fillRect(F.fx(cam, f[1] + (j - 1) * h), F.fy(cam, f[2] + i * h), h * z + 1, h * z + 1); } }); },
    /* ["tint", keys 0..1, rgb] : colours the place only, behind the drawing (ice, heat, dusk) */
    tint: function (F, f) { F.behind.push(function (g, t) { F.darken(g, num(f[1], t), f[2] || [235, 245, 255]); }); },
    /* ["hat", t0, t1, kind] : something sits on top of the drawing: "reeds", "leaf" or "snow" */
    hat: function (F, f) {
      F.front.push(function (g, t, cam) {
        if (t < f[1] || t >= (f[2] == null ? DUR : f[2])) return; var p = F.pose(t), k = (p.k || 1) * cam[2], a = backOut(seg(t, f[1], f[1] + 0.3));
        g.save(); g.translate(F.fx(cam, p.x), F.fy(cam, p.y)); g.rotate((p.rot || 0) * Math.PI / 180); g.translate(0, -F.ph * k * 0.5 * (p.sy || 1) + 8 * k); g.scale(k * a, k * a);
        if (f[3] === "leaf") { g.rotate(-0.25); g.fillStyle = "#6fb53c"; g.strokeStyle = "#3d7a22"; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -8, 62, 26, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-58, -8); g.lineTo(70, -8); g.stroke(); }
        else if (f[3] === "snow") { g.fillStyle = "#fbfdff"; g.shadowColor = "rgba(60,90,130,0.35)"; g.shadowBlur = 8; g.beginPath(); g.ellipse(0, 4, F.pw * 0.36, F.ph * 0.2, 0, Math.PI, TAU); g.fill(); }
        else { g.strokeStyle = "#4f9a2e"; g.lineWidth = 9; g.lineCap = "round"; for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 16, 14); g.quadraticCurveTo(i * 30, -50, i * 46 + 8 * sin(t * 3 + i), -86 - 10 * (i & 1)); g.stroke(); } }
        g.restore();
      });
    },
    /* ["vent", x, y, t0, t1, n] */
    vent: function (F, f) { vent(F, f[1], f[2], f[3], f[4], f[5] || 30); }
  };


  /* ---- batch 3: beach, harbour, pond, arctic ice */
  story("dx_quokka_q", { name: "quokka", bg: "beach", w: 300, gy: 1270, tune: "tune_sunshine", seed: 31, X: 512,
    S: [[0, 0.7], [3.0, 0.7], [3.4, 1.0, "b"], [6.0, 1.0], [6.4, 1.4, "b"], [9.0, 1.4], [9.4, 2.1, "b"], [12.0, 2.1], [13.4, 0.7]],
    mods: [["wig", 0.8, 2.8, 6, 1.2], ["wig", 4.0, 5.8, 7, 1.2], ["wig", 7.0, 8.8, 8, 1.2], ["wig", 9.8, 11.8, 5, 1.6]],
    fx: [["flash", 3.0], ["flash", 6.0], ["flash", 9.0]], snd: "shutter 3 .5; heehee 3.6; shutter 6 .5; oooh 6.6; shutter 9 .5; haha 9.7; tadaa 13.4 .3" });
  story("dx_inflatable_i", { name: "inflatable", bg: "beach", w: 300, gy: 1270, tune: "tune_sunshine", seed: 32, follow: 0.35,
    X: [[0, 250], [5.2, 270], [8.4, 700, "o2"], [9.6, 790, "o"], [15, 790]], H: [[0, 330], [3.0, 330], [5.2, 520], [8.4, 0, "i"], [15, 0]], B: [[0, 1.6], [8, 1.6], [8.4, 0]], bob: [8, 0.7],
    R: [[0, 0], [3, 0], [5.2, -14], [8.3, 16], [8.8, 0], [15, 0]], mods: [["squash", 8.4, 0.5, 0.2], ["wig", 10.5, 12.5, 5, 1.5]],
    fx: [["wave", [[0, 1010], [3, 1010], [8.4, 1235, "i"], [11.5, 1005], [15, 1005]], 1000], ["dust", 8.45, null, 0, 20, 220, [232, 210, 160]], ["trail", 8.4, 9.6, 16, [232, 210, 160]]],
    snd: "splash 3.1 .35; oooh 4; whee 6.2; skid 8.4 .3; splash 8.3 .3; phew 10.6; heehee 12.6" });
  story("dx_pirateship_p", { name: "pirate ship", bg: "beach", w: 400, gy: 1280, tune: "tune_bouncy1", seed: 33, X: [[0, 480], [15, 540]],
    H: [[0, 330], [2.6, 330], [4.6, 0, "io"], [9.6, 0], [10.2, 40], [12.2, 330], [15, 330]], B: [[0, 1.5], [4.2, 1.5], [4.6, 0], [9.8, 0], [10.4, 1.5], [15, 1.5]], bob: [8, 0.7],
    R: [[0, 0], [4.4, 0], [5.2, 13, "b"], [9.6, 13], [10.3, 0], [15, 0]], mods: [["shake", 6.4, 7.4, 7, 9], ["hops", 7.9, 9.1, 22, 2.5]],
    fx: [["wave", [[0, 1010], [2.6, 1010], [4.6, 1250], [6.4, 1005], [8.6, 1005], [10.0, 1260], [12.4, 1005], [15, 1005]], 1000], ["dust", 4.7, null, 0, 14, 160, [232, 210, 160]]],
    snd: "splash 2.8 .35; whee 3.4; bonk 4.7 .3; uhoh 5.6; hmm 7.6; splash 9.2 .4; yaaay 11.4" });
  story("dx_icecreamvan_i", { name: "ice cream van", bg: "beach", w: 380, gy: 1270, tune: "tune_sunshine", seed: 34, X: [[0, 300], [3, 500], [15, 500]],
    mods: [["hops", 0.2, 3, 10, 3], ["stretch", 4, 10.6, 0.26], ["hop", 11.2, 90], ["hop", 12.0, 60], ["wig", 12.6, 14.4, 4, 1.5]],
    fx: [["tint", [[0, 0], [3.5, 0], [7.5, 0.3], [9.4, 0.3], [10.6, 0]], [255, 150, 40]], ["light", [[0, 0], [3.5, 0], [7.5, 0.8], [9.4, 0.8], [10.4, 0]], 120, 120, 330, [255, 240, 170]],
      ["tint", [[0, 0], [9.2, 0], [10.6, 0.3], [15, 0.3]], [40, 70, 110]], ["shadow", 9.2, 1.6]],
    snd: "sparkle .8 .3; heehee 2.2; ohhh 5.2; drip 6.6 .5; drip 7.8 .5; uhoh2 8.2; breeze_loop 9.4 .2; phew 10.9; yaaay 12.2" });
  story("dx_vanillacone_v", { name: "vanilla cone", bg: "beach", w: 290, tune: "tune_sunshine", seed: 35, X: [[0, 512], [15, 512]], bob: [0, 1],
    Y: [[0, 880], [2.6, 880], [4.4, 1120, "o"], [5.8, 1120], [8.4, 890], [9.4, 890], [10.9, 1120, "o"], [15, 1120]], S: [[0, 0.72], [2.6, 0.72], [4.4, 1.0], [5.8, 1.0], [8.4, 0.74], [9.4, 0.74], [10.9, 1.0], [15, 1.0]],
    mods: [["hops", 2.6, 4.4, 40, 3.3], ["hops", 5.9, 8.4, 34, 3], ["hops", 9.4, 10.9, 40, 3.3], ["wig", 11.6, 13.6, 7, 1.6]], cam: [512, 880, 1.1],
    fx: [["wave", [[0, 1012], [2.4, 1012], [4.5, 1250], [5.6, 1250], [8.2, 1008], [9.2, 1008], [11.0, 1250], [14, 1020], [15, 1012]], 1000]],
    snd: "eek 2.7; splash 4.3 .3; phew 5; heehee 6.2; whee 7.2; eek2 9.5; splash 10.8 .3; haha 12" });
  story("dx_icedtea_i", { name: "iced tea", bg: "beach", w: 290, gy: 1290, tune: "tune_sunshine", seed: 36, follow: 0.4, X: [[0, 300], [6.4, 300], [11.5, 730, "io"], [15, 730]],
    R: [[0, 0], [6.4, 0], [7.2, -9], [10.8, -9], [11.7, 0, "b"], [15, 0]], mods: [["pulse", 1.4, 5.6, 0.03, 1.2], ["wig", 12.2, 14, 5, 1.5]],
    fx: [["tint", [[0, 0], [1, 0], [5, 0.28], [11, 0.28], [13.5, 0]], [255, 150, 40]], ["puddle", 300, 2, 6.4, 150], ["puddle", 520, 7.5, 11, 260], ["dust", 2.0, null, 0, 3, 40, WATER, -60], ["dust", 3.2, null, 0, 3, 40, WATER, -60], ["dust", 4.4, null, 0, 4, 40, WATER, -60], ["dust", 5.6, null, 0, 5, 40, WATER, -60]],
    snd: "drip 2 .5; drip 3.2 .5; hmm 3.8; drip 4.4 .5; drip 5.6 .5; uhoh 6.5; whistle_down 7 .2; whee 8.6; phew 12.2" });
  story("dx_pineapple_4", { name: "pineapple", bg: "beach", w: 310, gy: 1280, tune: "tune_sunshine", seed: 37, follow: 0.35,
    X: [[0, 760], [4.6, 740], [8.2, 330, "o2"], [15, 300]], H: [[0, 290], [2.8, 290], [4.6, 430], [8.2, 0, "i"], [15, 0]], B: [[0, 1.2], [8, 1.2], [8.2, 0]], bob: [7, 0.8],
    R: [[0, 0], [2.8, 0], [4.6, 12], [7.6, -16], [8.2, 0], [15, 0]], mods: [["spin", 8.3, 9.3, -1], ["hop", 8.3, 150, 1.0], ["hop", 9.4, 50], ["wig", 10.4, 12.4, 6, 1.5]],
    fx: [["wave", [[0, 1010], [2.8, 1010], [8.2, 1240, "i"], [11.5, 1005], [15, 1005]], 1000], ["dust", 9.3, null, 0, 16, 200, [232, 210, 160]]],
    snd: "splash 2.9 .35; oooh 3.8; whee2 5.6; boing 8.3 .4; tadaa 9.5 .35; yaaay 10.6" });
  story("dx_chips_1", { name: "chips", bg: "beach", w: 300, gy: 1270, tune: "tune_sneaky", seed: 38,
    X: [[0, 560], [5.6, 560], [6.1, 300, "o"], [8.6, 300], [9.7, 1250, "i"], [11.8, 1250], [13.2, 770, "o"], [15, 770]],
    mods: [["squash", 2.7, 1.2, 0.3], ["lean", 5.6, 6.2, -14], ["lean", 8.6, 9.7, 16], ["hops", 8.7, 9.7, 30, 4], ["wig", 13.4, 14.8, 4, 1.5]],
    fx: [["wind", [[0, 0.6], [15, 0.6]], 300, 900], ["shadow", 2.3, 1.3], ["shadow", 5.3, 1.2], ["shadow", 8.2, 1.2], ["trail", 8.7, 9.7, 14, [232, 210, 160]]],
    beds: [["breeze_loop", 0.12]], snd: "gust 2.3 .25; eek 2.8; gust 5.3 .25; eek2 5.7; gust 8.2 .3; eeeek 8.6; zip 8.9 .3; phew 13.3" });
  story("dx_vikingboat_v", { name: "viking boat", bg: "harbour", w: 330, tune: "tune_sneaky", seed: 39, Y: 900, cam: [512, 860, 1.15],
    X: [[0, 180], [2, 200], [6, 560, "l"], [8.4, 760], [9.4, 760], [13.4, 330], [15, 300]], flip: [[8.9, 15]],
    fx: [["fog", [[0, 0.9], [1.8, 0.9], [3.6, 0.1], [5.8, 0.1], [7.6, 0.96], [9.6, 0.96], [11.2, 0.08], [15, 0.08]]]],
    snd: "hmm 3.6; oooh 6.9; hmm2 8.6; uhoh 10.8; haha 12.6" });
  story("dx_yacht_y", { name: "yacht", bg: "harbour", w: 320, tune: "tune_sunshine", stop: [3.0, 8.3], seed: 40, Y: 890, follow: 0.3, cam: [512, 860, 1.15],
    X: [[0, 330], [8.5, 330], [10.4, 1400, "i"], [10.5, -360], [13.6, 420, "o"], [15, 430]], B: [[0, 0.5], [8.4, 0.5], [8.8, 1.5]],
    mods: [["tilt", 8.5, 10.4, 20], ["tilt", 10.5, 13.4, 8]], fx: [["wind", [[0, 0], [8.3, 0], [8.7, 1.6], [12, 1.2], [14.5, 0.2]], 250, 1050]],
    snd: "hmm 3.2; hmm2 6.2; gust 8.3 .55; whee 9; zoom_away 9.1 .3; phew 13.7" });
  story("dx_oiltanker_o", { name: "oil tanker", bg: "harbour", w: 900, tune: "tune_bouncy1", seed: 41, Y: 880, cam: [512, 850, 1.1], bob: [5, 0.5],
    X: [[0, -520], [0.6, -520], [14.2, 1560, "l"], [15, 1560]], fx: [["steam", 6.9, 7.9, 0, null, 14]],
    snd: "hmm 2.6; oooh 4.8; toot 7 .55; ohhh 9.6; phew 12.6; yaaay 13.8" });
  story("dx_xebec_x", { name: "xebec", bg: "harbour", w: 340, tune: "tune_floaty", seed: 42, Y: 890, cam: [512, 860, 1.15],
    X: [[0, -280], [5.2, 540, "o"], [6.5, 560], [8.7, -330, "i"], [10.2, -330], [12.6, 200, "o"], [15, 215]],
    mods: [["tilt", 6.5, 8.9, -18]], fx: [["wind", [[0, 0], [6.2, 0], [6.6, -1.7], [8.8, -1.5], [10.5, 0]], 250, 1050]],
    snd: "tadaa 5.2 .4; gust 6.3 .55; eeeek 6.9; whistle_down 7.2 .2; uhoh2 11; heehee 13.4" });
  story("dx_flamingo_f", { name: "flamingo", bg: "pond", w: 300, gy: 1010, shadow: false, tune: "tune_sunshine", seed: 43, X: 512, cam: [512, 760, 1.15], knock: [9.4],
    H: [[0, 0], [9.0, 0], [9.6, -220, "i"], [10.9, -220], [11.5, 0, "b"], [15, 0]], R: [[0, 0], [8.9, 0], [9.5, 84, "i"], [10.8, 84], [10.9, 0], [15, 0]], A: [[0, 1], [9.4, 1], [9.8, 0], [10.9, 0], [11.2, 1]],
    mods: [["wig", 2, 4, 4, 1], ["wig", 4.6, 7, 10, 1.2], ["wig", 7.2, 9, 20, 1.5], ["shake", 11.6, 12.6, 8, 9]],
    fx: [["ring", 9.5, 620, 1040, 260], ["dust", 9.5, 620, 1030, 26, 380, WATER, 120], ["ring", 11.2, 512, 1020, 160]],
    snd: "hmm 2.6; uhoh 5.2; eeeek 8.5; splash 9.45 .55; plop 11.1 .4; phew 12.4" });
  story("dx_newt_n", { name: "newt", bg: "pond", w: 230, mirror: true, tune: "tune_rainy", seed: 44, cam: [470, 1000, 1.25],
    X: [[0, 290], [9, 290], [9.7, 430, "i"], [11.4, 560], [15, 560]], Y: [[0, 1235], [9, 1235], [9.7, 1330, "i"], [11.4, 1040], [15, 1040]],
    B: [[0, 0.3], [3, 0.8], [8.8, 3.2], [9, 0], [11.6, 0], [12, 1]], bob: [9, 1.5], R: [[0, 0], [9, 0], [9.7, 70, "i"], [11.4, 0], [15, 0]], A: [[0, 1], [9.6, 1], [9.9, 0], [11.4, 0], [11.8, 1]],
    S: [[0, 1], [11.3, 1], [11.4, 0.7], [15, 0.7]], fx: [["rain", 1, 13, 1], ["ring", 9.75, 430, 1330, 200], ["dust", 9.75, 430, 1320, 18, 300, WATER, 100], ["ring", 11.6, 560, 1060, 130]],
    beds: [["rain_loop", 0.22, 1, 13]], snd: "drip 2 .5; drip 3.4 .5; hmm 4.2; drip 5.2 .5; uhoh 6.6; whee 9; plop 9.75 .55; heehee 12.4" });
  story("dx_swan_s", { name: "swan", bg: "pond", w: 300, tune: "tune_floaty", seed: 45, Y: 900, cam: [560, 800, 1.15], follow: 0.3,
    X: [[0, 160], [6.4, 960, "l"], [8.4, 990], [13.6, 330], [15, 300]], flip: [[8.0, 15]], mods: [["shake", 6.6, 8.0, 6, 8]],
    fx: [["hat", 8.0, null, "reeds"]], snd: "tadaa 2 .35; flurry 6.5 .35; hmm 7.2; haha 9.6; awww 12" });
  story("dx_duck_d", { name: "duck", bg: "pond", w: 280, tune: "tune_rainy", seed: 46, Y: 930, cam: [512, 820, 1.15], follow: 0.3,
    X: [[0, 300], [5, 700], [10, 350], [15, 560]], flip: [[5, 10]], mods: [["hops", 3, 5, 70, 1.5], ["hops", 5.8, 7.8, 90, 1.5], ["hops", 8.6, 12, 110, 1.47], ["wig", 12.4, 14.6, 8, 1.5]],
    fx: [["rain", 0.5, 15, 1], ["ring", 3.67, null, 0, 150], ["ring", 4.33, null, 0, 150], ["ring", 6.47, null, 0, 180], ["ring", 7.13, null, 0, 180], ["ring", 9.28, null, 0, 220], ["ring", 9.96, null, 0, 220], ["ring", 10.64, null, 0, 220], ["ring", 11.32, null, 0, 220],
      ["dust", 6.47, null, 0, 12, 240, WATER, 90], ["dust", 9.28, null, 0, 16, 300, WATER, 100], ["dust", 10.64, null, 0, 16, 300, WATER, 100]],
    beds: [["rain_loop", 0.22, 0.5, 15]], snd: "hmm 1.4; puddle_splash 3.6 .35; whee 4.2; puddle_splash 6.4 .4; heehee 7; puddle_splash 9.2 .45; yaaay 10.2; puddle_splash 10.6 .45; haha 12.6" });
  story("dx_swan_2", { name: "swan", bg: "pond", w: 300, mirror: true, tune: "tune_snowy", seed: 47, Y: 900, cam: [512, 800, 1.15], follow: 0.6, bob: [0, 1],
    X: [[0, 180], [2.6, 320, "l"], [3.2, 330], [5.2, 800, "i"], [6.6, 880, "o"], [9, 880], [12.6, 320], [15, 300]], flip: [[9, 12.7]],
    mods: [["spin", 5.0, 6.6, 1], ["lean", 3.2, 5.0, -14], ["wig", 9.2, 12.4, 12, 0.9], ["spin", 12.8, 13.8, 1], ["hop", 12.8, 60, 1]],
    fx: [["tint", 0.42, [240, 248, 255]], ["snow", 0, 15, 0.8], ["trail", 3.2, 6.6, 18, SNOW, 10], ["trail", 9.2, 12.6, 14, SNOW, 10]],
    snd: "hmm 2.4; eek 3.3; skid 3.4 .3; whee 5.2; oooh 8; whee2 10; tadaa 12.9 .4" });
  story("dx_narwhal_n", { name: "narwhal", bg: "arcticice", w: 290, tune: "tune_snowy", seed: 48, cam: [512, 980, 1.12], bob: [0, 1], knock: [1.6, 11.2],
    X: [[0, 520], [2.4, 520], [4.2, 260, "io"], [5, 260], [9, 740, "o2"], [9.6, 740], [11.2, 560, "i"], [15, 540]],
    Y: [[0, 1330], [1.5, 1330], [2.4, 960, "o"], [3.3, 800], [4.2, 905, "i"], [9.6, 905], [10.3, 800], [11.2, 1230, "i"], [12.6, 1230], [13.2, 1150, "b"], [15, 1150]],
    R: [[0, 0], [2.4, 0], [4.2, 62], [9.6, 62], [11.2, 150], [11.4, 0], [15, 0]], A: [[0, 0], [1.5, 0], [1.7, 1], [11.1, 1], [11.4, 0], [12.6, 0], [12.9, 1]], S: [[0, 1], [12.5, 1], [12.6, 0.75], [15, 0.75]],
    fx: [["snow", 0, 15, 0.6], ["ring", 1.6, 520, 1200, 300, 0.3], ["dust", 1.6, 520, 1180, 28, 420, WATER, 160], ["dust", 4.25, 260, 990, 14, 200, SNOW], ["trail", 5, 9, 22, SNOW, 12], ["ring", 11.2, 550, 1200, 300, 0.3], ["dust", 11.2, 550, 1180, 26, 400, WATER, 150]],
    snd: "splash 1.6 .5; whee 2.4; snow_whump 4.2 .4; skid 5 .25; whee2 6.4; uhoh 9.6; splash 11.2 .5; heehee 13.3" });
  story("dx_penguin_p", { name: "penguin", bg: "arcticice", w: 250, tune: "tune_snowy", seed: 49, cam: [512, 960, 1.12], bob: [0, 1], knock: [7.6],
    X: [[0, 120], [4.2, 400, "l"], [5, 470], [7.6, 560, "i"], [15, 520]], Y: [[0, 800], [4.2, 800], [5, 890], [7.6, 1220, "i"], [10.2, 1220], [10.9, 1120, "b"], [15, 1120]],
    R: [[0, 0], [4.2, 0], [4.9, 88, "o"], [7.9, 100], [8, 0], [15, 0]], A: [[0, 1], [7.5, 1], [7.8, 0], [10.2, 0], [10.5, 1]], S: [[0, 1], [10.1, 1], [10.2, 0.8], [15, 0.8]],
    mods: [["wig", 0.2, 4.2, 9, 1.9], ["shake", 11.2, 12.4, 8, 9]], fx: [["snow", 0, 15, 0.6], ["dust", 4.9, 450, 990, 12, 160, SNOW], ["trail", 5, 7.2, 12, SNOW, 12], ["ring", 7.6, 560, 1200, 300, 0.3], ["dust", 7.6, 560, 1180, 28, 420, WATER, 160], ["ring", 10.4, 520, 1200, 200, 0.3]],
    snd: "hmm 1.6; eek 4.2; snow_whump 4.9 .4; whee 5.6; splash 7.6 .55; plop 10.4 .4; brrr 11.2; heehee 13" });
  story("dx_jetcar_4", { name: "jet car", bg: "arcticice", w: 330, gy: 960, tune: "tune_snowy", seed: 50, follow: 0.4, cam: [512, 760, 1.15],
    X: [[0, -260], [1.5, -260], [3, 220, "o2"], [9.2, 690, "l"], [10, 710, "o"], [15, 710]], mods: [["spin", 3, 9.6, 6, "o"], ["wig", 10, 13, 9, 1.4]],
    fx: [["trail", 1.5, 3, 14, SNOW, 12], ["trail", 3, 9.4, 40, SNOW, 30]],
    snd: "rocket 1.4 .35; skid 3 .4; eeeek 3.4; whee 6; skid 6.6 .3; uhoh 10; phew 12.4" });

  /* ---- batch 4: river, canal, sea storm, sky, space, snow, mountains */
  story("dx_heron_h", { name: "heron", bg: "river", w: 320, tune: "tune_sneaky", seed: 51, X: 512, Y: 640, bob: [0, 1], cam: [512, 640, 1.2], flip: [[4.6, 11]],
    mods: [["hop", 11, 70], ["wig", 8.6, 10.4, 5, 2], ["wig", 12, 14, 4, 1.4]], fx: [["fog", [[0, 0.25], [3, 0.93], [6.2, 0.93], [8.2, 0.04], [15, 0.04]]]],
    snd: "hmm 1.4; hmm2 4.8; uhoh 8.7; boing 11 .35; heehee 11.6" });
  story("dx_kingfisher_k", { name: "kingfisher", bg: "river", w: 260, tune: "tune_bouncy1", seed: 52, bob: [0, 1], cam: [512, 640, 1.15], knock: [3.8],
    X: [[0, 340], [3, 340], [3.8, 470, "i"], [6.4, 690], [7.4, 690], [11, 690], [13, 340], [15, 340]], Y: [[0, 400], [3, 400], [3.8, 800, "i"], [6.4, 800], [7.2, 520, "o"], [11, 520], [13, 400], [15, 400]],
    R: [[0, 0], [2.6, -12], [3, 60], [3.8, 100], [6.4, 0], [15, 0]], A: [[0, 1], [3.75, 1], [3.9, 0], [6.4, 0], [6.6, 1]], flip: [[11, 13]],
    mods: [["wig", 0.6, 2.4, 6, 1.5], ["shake", 8, 9.6, 10, 10], ["wig", 13.4, 14.8, 5, 1.5]],
    fx: [["ring", 3.8, 470, 770, 260], ["dust", 3.8, 470, 760, 26, 380, WATER, 130], ["ring", 6.5, 690, 770, 200], ["dust", 6.5, 690, 760, 16, 260, WATER, 110], ["dust", 8.2, 690, 520, 14, 300, WATER, 20], ["dust", 8.9, 690, 520, 14, 300, WATER, 20]],
    snd: "hmm 1.6; whistle_down 3 .25; splash 3.8 .55; plop 6.5 .45; brrr 8; flurry 8.2 .3; tadaa 13.2 .35" });
  story("dx_boat_b", { name: "boat", bg: "river", w: 300, tune: "tune_sunshine", seed: 53, Y: 680, cam: [512, 640, 1.15], bob: [7, 0.7], B: [[0, 1], [7, 1], [8, 2.2], [13, 2.2], [14, 1]],
    X: [[0, 300], [7, 460, "l"], [9, 1380, "i"], [9.02, -340], [10.5, 1380, "l"], [10.52, -340], [13.4, 500, "o"], [15, 520]], mods: [["tilt", 7.4, 13, 9]],
    fx: [["wind", [[0, 0.15], [7, 0.15], [8, 2], [12.4, 2], [13.6, 0.15]], 700, 800], ["trail", 7.6, 13, 40, WATER, 30]],
    snd: "aaah 2; hmm 5.4; uhoh 7.3; eeeek 8.1; splash 9.1 .3; whee 10; splash 10.6 .3; phew 13.6" });
  story("dx_waterplane_w", { name: "water plane", bg: "river", w: 330, gy: 800, shadow: false, tune: "tune_floaty", seed: 54, cam: [512, 600, 1.15], follow: 0.3,
    X: [[0, -260], [8, 560, "l"], [11, 1400, "i"], [11.1, -330], [14, 430, "o"], [15, 450]], H: [[0, 0], [8, 0], [11, 480], [11.1, 430], [15, 400]], R: [[0, 0], [8, 0], [8.8, -14], [11, -14], [11.1, 0], [15, 0]],
    mods: [["hop", 3, 90, 0.9], ["hop", 4.5, 150, 1.0], ["hop", 6, 220, 1.3]], bob: [6, 0.8],
    fx: [["ring", 3.9, null, 0, 160], ["ring", 5.5, null, 0, 200], ["ring", 7.3, null, 0, 240], ["dust", 3.9, null, 0, 10, 220, WATER, 80], ["dust", 5.5, null, 0, 14, 260, WATER, 90], ["dust", 7.3, null, 0, 18, 300, WATER, 100], ["trail", 0.3, 8, 26, WATER, 20]],
    beds: [["engine_putter", 0.12, 0, 8]], snd: "boing 3 .3; splash 3.9 .3; boing 4.5 .3; splash 5.5 .35; boing 6 .35; splash 7.3 .4; whee 8.6; yaaay 12.4" });
  story("dx_jetboat_j", { name: "jet boat", bg: "river", w: 320, mirror: true, gy: 800, shadow: false, tune: "tune_race", seed: 55, cam: [512, 620, 1.15], follow: 0.35, knock: [7.6],
    X: [[0, -260], [1, -260], [7.6, 760, "l"], [15, 760]], H: [[0, 0], [7.6, 0], [7.9, -200], [9.4, -200], [10, 0, "b"], [15, 0]], A: [[0, 1], [7.65, 1], [7.85, 0], [9.4, 0], [9.6, 1]],
    mods: [["hops", 1, 7.6, 130, 0.76], ["shake", 10.4, 11.6, 8, 9]], bob: [6, 0.8], B: [[0, 0], [9.9, 0], [10.4, 1]],
    fx: [["ring", 2.32, null, 0, 150], ["ring", 3.63, null, 0, 150], ["ring", 4.95, null, 0, 150], ["ring", 6.26, null, 0, 150], ["ring", 7.6, 760, 790, 340], ["dust", 7.6, 760, 780, 44, 520, WATER, 170], ["ring", 9.6, 760, 790, 200]],
    snd: "zoom_away 1 .3; plop 2.3 .4; plop 3.6 .4; whee 4; plop 4.95 .4; plop 6.25 .4; splash 7.6 .6; plop 9.6 .4; phew 11.8" });
  story("dx_kayak_k", { name: "kayak", bg: "river", w: 300, tune: "tune_bouncy2", seed: 56, cam: [512, 640, 1.15], follow: 0.4, bob: [6, 0.8],
    X: [[0, 150], [5.5, 430, "l"], [8.6, 760, "i"], [15, 760]], Y: [[0, 680], [5.5, 680], [8.6, 760, "i"], [15, 750]], R: [[0, 0], [5.5, 0], [6, 14], [8.6, 14], [9, 0], [15, 0]],
    mods: [["wig", 0.4, 5.4, 5, 1], ["shake", 5.6, 8.6, 9, 8], ["spin", 8.8, 11.4, 2, "o"], ["wig", 11.6, 14, 9, 1.4]],
    fx: [["trail", 5.6, 8.6, 30, WATER, 60], ["wind", [[0, 0.2], [5.4, 0.2], [6, 1.8], [8.6, 1.8], [9.4, 0.2]], 700, 800], ["ring", 8.7, 760, 790, 260], ["dust", 8.7, 760, 780, 26, 380, WATER, 120]],
    snd: "aaah 2; uhoh 5.4; eeeek 6.2; splash 8.7 .5; whee 9.4; uhoh2 11.8; phew 13.4" });
  story("dx_zander_z", { name: "zander", bg: "river", w: 300, tune: "tune_bouncy3", seed: 57, bob: [8, 0.8], B: [[0, 1], [3.4, 1], [3.6, 0], [6.9, 0], [7.3, 1], [8.8, 1], [9, 0], [12, 0], [12.4, 1]],
    X: [[0, 200], [3.5, 330], [6.7, 600, "l"], [9, 640], [11.8, 400, "l"], [15, 330]], Y: [[0, 1010], [3.5, 1010], [5.1, 440, "o"], [6.7, 800, "i"], [7.4, 1010, "o"], [9, 1010], [10.5, 330, "o"], [11.8, 800, "i"], [12.6, 1010, "o"], [15, 1010]],
    mods: [["spin", 4.2, 6.2, 1, "l"], ["spin", 9.6, 11.6, -2, "l"]], flip: [[9, 15]], knock: [6.7, 11.8],
    cam: [512, [[0, 960], [3.6, 960], [5, 660], [7.4, 940], [9, 940], [10.4, 600], [12.4, 940], [15, 960]], 1.15],
    fx: [["ring", 3.95, 370, 770, 180], ["dust", 3.95, 370, 760, 16, 300, WATER, 110], ["ring", 6.7, 600, 770, 280], ["dust", 6.7, 600, 760, 28, 400, WATER, 130], ["ring", 9.5, 590, 770, 180], ["dust", 9.5, 590, 760, 16, 300, WATER, 110], ["ring", 11.8, 400, 770, 320], ["dust", 11.8, 400, 760, 36, 460, WATER, 150], ["bubbles", [[200, 1300, 0, 9], [760, 1320, 2.2, 8], [460, 1340, 4.1, 10]]]],
    snd: "hmm 1.6; whee 3.9; splash 3.95 .35; splash 6.7 .5; heehee 7.6; whee2 9.5; splash 9.5 .35; splash 11.8 .6; yaaay 12.8" });
  story("dx_narrowboat_n", { name: "narrowboat", bg: "canal", w: 360, tune: "tune_sunshine", seed: 58, cam: [620, [[0, 820], [7, 820], [10, 640], [11.6, 640], [13.8, 820]], 1.2], bob: [4, 0.5],
    X: [[0, 430], [6.8, 660, "l"], [15, 700]], Y: [[0, 900], [7, 900], [10, 600], [11.6, 600], [13.8, 900, "io"], [15, 900]],
    fx: [["flood", [[0, 1600], [6.9, 1600], [7, 960], [10, 660], [11.6, 660], [13.8, 960], [13.9, 1600]]]],
    beds: [["bubbles", 0.2, 7, 10.2]], snd: "hmm 2; hmm2 4.6; oooh 7.2; whee 8.6; tadaa 10.3 .4; uhoh 11.7; phew 14" });
  story("dx_ketch_k", { name: "ketch", bg: "harbour", w: 330, tune: "tune_rainy", seed: 59, X: [[0, 380], [15, 620]], Y: 890, cam: [512, 850, 1.15], follow: 0.4, bob: [26, 0.55], B: [[0, 0.3], [3, 1.4], [6, 2.4], [9, 3.2], [11, 0.4], [15, 0.3]],
    mods: [["wig", 2, 5.5, 10, 0.55], ["wig", 5.5, 10.4, 22, 0.55]],
    fx: [["tint", [[0, 0], [2.5, 0.55], [9.6, 0.6], [11.6, 0]], [20, 30, 50]], ["rain", 1.6, 10.6, 1.3], ["flash", 5.2], ["flash", 8.3], ["rainbow", 11.4, 16, 512, 700, 360], ["wind", [[0, 0.3], [3, 1.5], [9.6, 1.8], [11, 0.2]], 300, 1000]],
    beds: [["rain_loop", 0.3, 1.6, 10.8]], snd: "uhoh 2.6; gust 3 .4; eek 5.3; whee 6.6; gust 7.4 .4; eeeek 8.4; phew 11.4; yaaay 12.8" });
  story("dx_dove_d", { name: "dove", bg: "sky", w: 290, tune: "tune_floaty", seed: 60, bob: [14, 0.6],
    X: [[0, 300], [4, 600], [8, 420], [12, 600], [15, 540]], Y: [[0, 1230], [1, 1230], [8.2, 470, "io"], [15, 430]], flip: [[4, 8], [12, 15]],
    cam: [512, [[0, 1000], [1, 1000], [8.2, 540], [15, 520]], 1.12],
    fx: [["tint", [[0, 0.35], [2.5, 0.6], [6.8, 0.6], [8.2, 0]], [70, 80, 100]], ["fog", [[0, 0], [3.4, 0], [5, 0.75], [6.8, 0.75], [8.2, 0]]], ["light", [[0, 0], [7.6, 0], [8.6, 0.9], [15, 0.8]], 800, 200, 330, [255, 244, 190]], ["sparkle", 8.2, 9.6, 18], ["wind", [[0, 0.5], [15, 0.5]], 300, 1400]],
    beds: [["breeze_loop", 0.14]], snd: "hmm 3.4; oooh 5.6; tadaa 8.3 .4; aaah 10; heehee 13" });
  story("dx_x15_x", { name: "X-15", bg: "sky", w: 300, tune: "tune_race", stop: [5.6, 9.6], seed: 61, X: [[0, 512], [15, 512]], bob: [0, 1],
    Y: [[0, 1320], [1.5, 1320], [5.2, 330, "i"], [9.6, 300], [12.6, 1050, "i"], [13.6, 1000, "o"], [15, 1000]], cam: [512, [[0, 1040], [1.5, 1040], [5.2, 480], [9.6, 480], [12.6, 960], [15, 960]], 1.12],
    mods: [["shake", 0.5, 1.5, 5, 14], ["spin", 6, 9.4, -1, "l"], ["wig", 9.8, 12.4, 16, 1.6]],
    fx: [["tint", [[0, 0], [3.6, 0], [5.6, 0.86], [9.6, 0.86], [11.6, 0]], [5, 8, 30]], ["steam", 1.5, 5.2, 0, 150, 40], ["sparkle", 5.8, 9.4, 26, WHITE]],
    snd: "rocket 1.4 .55; whee 2.6; oooh 6.2; hmm 7.8; uhoh 9.6; whistle_down 9.8 .3; phew 13.6" });
  story("dx_zeppelin_z", { name: "zeppelin", bg: "sky", w: 420, tune: "tune_floaty", seed: 62, Y: 640, bob: [16, 0.4], cam: [512, 640, 1.12], follow: 0.4,
    X: [[0, 880], [7, 560, "l"], [9, 420], [15, 300]], mods: [["spin", 7.2, 9, -1], ["wig", 9.2, 12.6, 10, 1.1]],
    fx: [["wind", [[0, -0.3], [6.8, -0.3], [7.1, -2], [9.2, -1.6], [10.4, -0.3]], 250, 1100]],
    beds: [["breeze_loop", 0.12]], snd: "aaah 2.6; gust 6.9 .55; eeeek 7.3; whee 8.1; uhoh 9.6; phew 12.6" });
  story("dx_jumbojet_j", { name: "jumbo jet", bg: "sky", w: 420, tune: "tune_floaty", seed: 63, bob: [0, 1],
    X: [[0, 1250], [2, 820, "o"], [8.4, 480], [15, 420]], Y: [[0, 1300], [2, 1280], [8.4, 520, "io"], [15, 480]], R: [[0, 0], [2, 0], [3, 14], [7.6, 14], [8.6, 0], [15, 0]],
    cam: [512, [[0, 1040], [2, 1040], [8.4, 560], [15, 540]], 1.12], mods: [["shake", 4.6, 6.8, 5, 9], ["hop", 9.2, 40, 0.8]],
    fx: [["tint", [[0, 0.55], [6.6, 0.6], [8.2, 0]], [60, 70, 90]], ["rain", 0, 6.4, 1.2], ["fog", [[0, 0], [4.4, 0], [5.6, 0.8], [6.8, 0.8], [8.2, 0]]], ["light", [[0, 0], [7.8, 0], [8.8, 0.9], [15, 0.8]], 180, 220, 330, [255, 244, 190]], ["sparkle", 8.4, 9.8, 18]],
    beds: [["rain_loop", 0.26, 0, 6.6]], snd: "zoom_away 0.3 .3; hmm 2.6; uhoh 4.8; oooh 6; tadaa 8.5 .4; yaaay 9.6; aaah 12.4" });
  story("dx_aeroplane_a", { name: "aeroplane", bg: "sky", w: 330, tune: "tune_rainy", seed: 64, X: [[0, 512], [15, 512]], Y: [[0, 760], [15, 700]], bob: [12, 0.7], cam: [512, 700, 1.12], knock: [4.2, 6, 7.6],
    S: [[0, 0.8], [3, 1.0], [9.4, 1.0], [12, 1.1]], mods: [["shake", 3.4, 9, 10, 7], ["hop", 4.2, 90, 0.5], ["hop", 6.0, -90, 0.5], ["hop", 7.6, 110, 0.5], ["spin", 10.4, 11.4, 1], ["wig", 11.6, 14, 6, 1.4]],
    fx: [["tint", [[0, 0], [2.4, 0], [3.6, 0.72], [8.6, 0.72], [9.6, 0]], [25, 28, 45]], ["fog", [[0, 0], [2.6, 0], [3.6, 0.35], [8.6, 0.35], [9.4, 0]]], ["flash", 5.2], ["flash", 7.9], ["rain", 3.4, 9, 0.8], ["sparkle", 9.6, 11, 16]],
    beds: [["rain_loop", 0.2, 3.2, 9.2]], snd: "hmm 2.2; gust 3 .4; bonk 4.2 .4; eek 4.4; bonk 6 .4; eeeek 6.2; bonk 7.6 .4; uhoh 8; phew 9.7; yaaay 11" });
  story("dx_fighterjet_f", { name: "fighter jet", bg: "sky", w: 300, tune: "tune_race", seed: 65, Y: [[0, 900], [10, 900], [12, 980], [15, 940]], bob: [0, 1], cam: [512, 720, 1.1], follow: 0.5,
    X: [[0, -220], [2.4, 330, "o"], [10, 620, "l"], [15, 700]], mods: [["loop", 2.5, 4.5, 190, 1], ["loop", 5, 7.1, 230, 1], ["loop", 7.5, 9.9, 270, 1], ["wig", 10.2, 13.6, 18, 1.3]],
    fx: [["steam", 2.5, 9.9, 0, 0, 60]], snd: "zoom_away 0.4 .35; whee 3; whee2 5.6; oooh 8.2; uhoh 10.4; phew 13.2" });
  story("dx_rocket_small_r", { name: "rocket", bg: "space", w: 260, gy: 1190, tune: "tune_race", stop: [0.9, 3.5], seed: 66, knock: [3.55],
    X: [[0, 400], [3.6, 400], [9, 560], [15, 720]], H: [[0, 0], [3.6, 0], [8, 620, "i"], [15, 830, "o"]], R: [[0, 0], [7, 0], [15, 46]], B: [[0, 0], [7, 0], [8, 1]], bob: [12, 0.5],
    cam: [512, [[0, 860], [3.6, 860], [8.5, 480], [15, 420]], 1.12], mods: [["shake", 1, 1.4, 4, 14], ["shake", 2, 2.4, 6, 14], ["shake", 3, 3.6, 9, 14]],
    fx: [["dust", 3.6, 400, 1190, 44, 460, [200, 200, 205], 40], ["steam", 3.6, 8, 0, 150, 50], ["sparkle", 8.5, 14, 22, WHITE]],
    snd: "pop 1 .5; pop 2 .5; pop 3 .5; rocket 3.5 .6; whee 4.6; oooh 8.4; aaah 11.4" });
  story("dx_reindeer_r", { name: "reindeer", bg: "snow", w: 300, gy: 1180, tune: "tune_snowy", seed: 67, follow: 0.4,
    X: [[0, 1150], [3, 760, "l"], [8.4, 260, "o2"], [15, 250]], mods: [["hops", 0, 3, 46, 2.4], ["spin", 3, 8.4, -2, "o"], ["squash", 8.5, 0.5, 0.16], ["wig", 9.4, 12.4, 8, 1.3]],
    fx: [["snow", 0, 15, 0.8], ["trail", 3, 8.4, 30, SNOW, 14], ["dust", 8.5, null, 0, 18, 220, SNOW]],
    snd: "eek 3; skid 3.05 .4; whee 4.6; eeeek 6.4; snow_whump 8.5 .4; uhoh 9.6; phew 12.4" });
  story("dx_snowmobile_s", { name: "snowmobile", bg: "snow", w: 330, gy: 1180, tune: "tune_snowy", seed: 68, follow: 0.5, knock: [8.3],
    X: [[0, -260], [6.1, 480, "l"], [8.3, 800, "l"], [15, 800]], R: [[0, 0], [6.1, 0], [6.6, -22], [8.2, 24], [8.4, 0], [15, 0]],
    mods: [["hop", 1.5, 70, 0.6], ["hop", 3, 100, 0.7], ["hop", 4.5, 130, 0.8], ["hop", 6.1, 360, 2.2], ["shake", 10.6, 11.4, 9, 10]],
    fx: [["snow", 0, 15, 0.7], ["trail", 0.2, 6.1, 24, SNOW, 14], ["dust", 8.3, null, 0, 46, 420, SNOW, 60], ["hat", 8.4, 11, "snow"], ["dust", 11, null, -200, 22, 300, SNOW, -80]],
    snd: "zoom_away 0.3 .3; boing 1.5 .3; boing 3 .3; boing 4.5 .3; whee 6.3; snow_whump 8.3 .6; hmm 9.4; brrr 10.6; heehee 12.2" });
  story("dx_gingerbread_g", { name: "gingerbread", bg: "snow", w: 300, gy: 1180, tune: "tune_snowy", seed: 69, follow: 0.4,
    X: [[0, -180], [5, 520, "l"], [7.2, 760, "o"], [10.6, 760], [15, 560]], R: [[0, 0], [5, 0], [5.5, -88, "o"], [9.6, -88], [10.2, 0, "b"], [15, 0]],
    H: [[0, 0], [5.4, 0], [5.6, -70], [9.6, -70], [10.2, 0], [15, 0]], mods: [["hops", 0, 5, 40, 3.4], ["shake", 10.6, 11.4, 7, 10], ["hops", 11.6, 15, 12, 1.5]],
    fx: [["snow", 0, 15, 0.8], ["trail", 0.2, 5, 20, SNOW, 12], ["trail", 5.4, 7.2, 16, SNOW, 12], ["dust", 5.5, null, 0, 16, 200, SNOW]],
    snd: "whee 1.6; eek 5; skid 5.3 .35; snow_whump 5.6 .35; ohhh 7.6; hmm 9.6; phew 11.4" });
  story("dx_yak_y", { name: "yak", bg: "mountains", w: 380, gy: 1250, tune: "tune_snowy", seed: 70, X: 540, cam: [540, 900, 1.2], mods: [["pulse", 4.6, 6, 0.02, 6], ["shake", 9.9, 11, 12, 10], ["wig", 11.6, 13.6, 5, 1.4]],
    fx: [["tint", [[0, 0.1], [3, 0.3], [11, 0.3], [14, 0.1]], [225, 235, 250]], ["snow", 0, 15, 1.6], ["pile", 1.4, 10]],
    snd: "hmm 2.4; brrr 5; hmm2 8; flurry 9.9 .4; snow_whump 10.1 .4; phew 11.6; heehee 13.4" });
  story("dx_llama_l", { name: "llama", bg: "mountains", w: 300, gy: 1260, tune: "tune_bouncy1", seed: 71, cam: [540, 880, 1.15],
    X: [[0, 840], [3, 560], [4.2, 790, "i"], [6.6, 500], [7.8, 760, "i"], [11.4, 360], [15, 350]], H: [[0, 0], [3, 170], [4.2, 20, "i"], [6.6, 210], [7.8, 40, "i"], [11.4, 330], [15, 335]],
    S: [[0, 1], [3, 0.86], [4.2, 0.98], [6.6, 0.83], [7.8, 0.97], [11.4, 0.72], [15, 0.72]], R: [[0, 0], [3, 0], [3.4, 16], [4.2, 0], [6.6, 0], [7, 16], [7.8, 0], [15, 0]],
    mods: [["hops", 0, 3, 20, 2.6], ["hops", 4.4, 6.6, 20, 2.6], ["hops", 8, 11.4, 22, 2.6], ["hop", 11.8, 70], ["hop", 12.6, 50]],
    fx: [["trail", 3, 4.2, 12, DUST], ["trail", 6.6, 7.8, 12, DUST]], snd: "hmm 1.4; whistle_down 3.1 .25; uhoh 3.3; whistle_down 6.7 .25; eek 6.9; hmm2 8.6; yaaay 11.8; tadaa 12.6 .3" });
  story("dx_wolf_w", { name: "wolf", bg: "mountains", w: 320, gy: 1250, tune: "tune_sneaky", stop: [2.2, 6.6], seed: 72, cam: [520, 880, 1.15], knock: [4.8],
    X: [[0, 560], [5.2, 560], [6, 200, "i"], [10.6, 200], [12, 330], [15, 330]], S: [[0, 1], [5.2, 1], [6, 0.7], [15, 0.7]],
    mods: [["tilt", 2.3, 4.2, -16], ["stretch", 2.3, 4.2, -0.06], ["squash", 4.9, 0.4, 0.22], ["wig", 12.2, 14.4, 5, 1.2]],
    fx: [["dark", [[0, 0.62], [15, 0.62]]], ["light", [[0, 0.95], [15, 0.95]], 740, 440, 90, [255, 250, 225]], ["glow", [[0, 0.25], [15, 0.25]], 200, [200, 215, 255]]],
    beds: [["crickets_loop", 0.12]], snd: "aaah 2.5 .5; aaah2 4.8 .9; aaah 5.3 .6; eeeek 5.2; zip 5.3 .3; hmm 9; uhoh 12.2" });
  story("dx_balloon_h", { name: "hot air balloon", bg: "mountains", w: 300, tune: "tune_floaty", seed: 73, cam: [512, 560, 1.12], bob: [8, 0.5],
    X: [[0, 130], [15, 900, "l"]], Y: [[0, 300], [6.6, 610, "i"], [9.6, 250, "o"], [15, 330]], mods: [["shake", 5.4, 6.5, 6, 10]],
    fx: [["glow", [[0, 0], [6.3, 0], [6.6, 1], [8, 1], [8.6, 0]], 120, [255, 190, 80], 0, 40], ["steam", 6.5, 8.2, 0, 60, 16]],
    snd: "aaah 1.6; uhoh 4.4; eeeek 5.8; rocket 6.4 .4; whee 7.6; phew 9.6; heehee 12.2" });
  story("dx_offroader_o", { name: "off-roader", bg: "mountains", w: 340, gy: 1260, tune: "tune_bouncy2", seed: 74, cam: [540, 880, 1.15],
    X: [[0, 880], [11.2, 360, "l"], [15, 350]], H: [[0, 0], [11.2, 320, "l"], [15, 325]], S: [[0, 1], [11.2, 0.74], [15, 0.74]],
    mods: [["hops", 0, 3, 10, 3], ["tilt", 3, 4.6, 14], ["tilt", 6, 8.6, 30], ["shake", 6.6, 8.2, 5, 9], ["hop", 9, 60], ["hop", 11.6, 50], ["wig", 12.2, 14, 4, 1.5]],
    fx: [["trail", 0.2, 11, 30, DUST]], beds: [["engine_putter", 0.14, 0, 11.2]], snd: "hmm 1.6; uhoh 3.2; eeeek 6.4; ohhh 7.6; phew 9; yaaay 11.6; tadaa 12.4 .3" });
  story("dx_helicopter_h", { name: "helicopter", bg: "mountains", w: 320, tune: "tune_floaty", seed: 75, cam: [512, 520, 1.12], bob: [10, 0.9], B: [[0, 1], [10.6, 1], [11.2, 0]],
    X: [[0, 300], [4, 300], [5.2, 170, "o"], [7.4, 300], [11.2, 640], [15, 640]], Y: [[0, 330], [7.4, 330], [11.2, 500], [15, 500]], S: [[0, 1], [7.4, 1], [11.2, 0.5], [15, 0.5]],
    mods: [["tilt", 4, 7, -34], ["shake", 4.2, 6.4, 6, 9], ["squash", 11.2, 0.4, 0.14]],
    fx: [["wind", [[0, 0], [3.8, 0], [4.1, -1.9], [6.4, -1.5], [7.4, 0]], 150, 800], ["sparkle", 11.3, 12.6, 12]],
    snd: "hmm 2; gust 3.9 .55; eeeek 4.4; uhoh 6; phew 7.6; whee 9.4; tadaa 11.3 .4; yaaay 12.6" });
  story("dx_racingcar_2", { name: "racing car", bg: "mountains", w: 320, gy: 1270, tune: "tune_race", seed: 76, cam: [540, 880, 1.15],
    X: [[0, 320], [2.5, 720, "i"], [5, 330, "i"], [7.5, 710, "i"], [10, 360, "i"], [12, 540, "o"], [15, 550]], flip: [[2.5, 5], [7.5, 10]],
    H: [[0, 0], [2.5, 70], [5, 150], [7.5, 230], [10, 300], [12, 330], [15, 330]], S: [[0, 1], [10, 0.74], [15, 0.72]],
    mods: [["tilt", 2.1, 2.9, -18], ["tilt", 4.6, 5.4, 22], ["tilt", 7.1, 7.9, -26], ["tilt", 9.6, 10.4, 30], ["wig", 12.2, 14, 4, 1.5]],
    fx: [["dust", 2.5, null, 0, 14, 240, DUST], ["dust", 5, null, 0, 16, 260, DUST], ["dust", 7.5, null, 0, 18, 280, DUST], ["dust", 10, null, 0, 20, 300, DUST], ["trail", 0.2, 12, 30, DUST]],
    snd: "zoom_away 0.2 .3; skid 2.3 .35; whee 3.2; skid 4.8 .35; skid 7.3 .4; eek 7.6; skid 9.8 .4; phew 12.2; yaaay 13.2" });

  /* ---- batch 5: desert, savanna, jungle, forest, farm */
  var SAND = [226, 190, 120];
  story("dx_kangaroo_k", { name: "kangaroo", bg: "desert", w: 330, gy: 1270, tune: "tune_sunshine", seed: 80, X: [[0, 330], [5.2, 470], [15, 520]], knock: [7.75],
    mods: [["hop", 1, 130, 0.7], ["hop", 2.2, 260, 0.9], ["hop", 3.6, 460, 1.1], ["hop", 5.2, 1700, 2.55], ["squash", 7.75, 0.5, 0.22], ["hop", 10.4, 40], ["hop", 11, 40], ["wig", 11.8, 13.8, 5, 1.5]],
    fx: [["dust", 1.7, null, 0, 8, 160, SAND], ["dust", 3.1, null, 0, 10, 180, SAND], ["dust", 4.7, null, 0, 12, 200, SAND], ["dust", 7.75, null, 0, 44, 460, SAND, 60]],
    snd: "boing 1 .35; boing 2.2 .4; whee 3.7; boing 3.6 .45; boing 5.2 .5; whee2 5.5; whistle_down 6.7 .3; bonk 7.75 .5; ohhh 8.6; phew 10.6" });
  story("dx_armadillo_a", { name: "armadillo", bg: "desert", w: 280, gy: 1270, tune: "tune_bouncy1", seed: 81, roll: 62, follow: 0.4,
    X: [[0, 790], [0.8, 790], [4.4, 300], [5.2, 300], [9, 770], [9.8, 770], [13, 520], [15, 520]], H: [[0, 70], [0.8, 70], [2.6, 0], [4.4, 80], [5.2, 80], [7.1, 0], [9, 70], [9.8, 70], [13, 10], [15, 10]],
    fx: [["trail", 0.8, 4.4, 16, SAND], ["trail", 5.2, 9, 16, SAND], ["trail", 9.8, 13, 10, SAND]], snd: "whee 1.4; boing 4.4 .3; hmm 4.6; whee2 5.8; boing 9 .3; haha 9.4; phew 13.2" });
  story("dx_vulture_v", { name: "vulture", bg: "desert", w: 320, tune: "tune_floaty", seed: 82, bob: [8, 0.7],
    X: [[0, 320], [2.2, 700], [4.4, 320], [6.6, 690], [8.6, 400], [9.2, 512], [15, 512]], flip: [[2.2, 4.4], [6.6, 8.6]], Y: [[0, 1040], [9, 470], [15, 480]],
    R: [[0, 0], [9, 0], [9.6, 180, "o"], [12, 180], [12.8, 360, "b"], [15, 360]], cam: [512, [[0, 920], [9, 560], [15, 560]], 1.12],
    fx: [["wind", [[0, 0.3], [8.6, 0.3], [9, 2], [10, 1.6], [11.4, 0.3]], 200, 900]],
    beds: [["breeze_loop", 0.12]], snd: "aaah 2.4; whee 5.6; gust 8.9 .55; eeeek 9.3; uhoh 10.6; hmm 11.4; phew 13" });
  story("dx_iguana_i", { name: "iguana", bg: "desert", w: 330, gy: 1280, tune: "tune_sunshine", seed: 83,
    X: [[0, 320], [4.2, 320], [5.6, 540], [8.2, 540], [9.6, 730], [12.2, 730], [13.2, 430, "o"], [15, 430]], flip: [[12.2, 15]],
    mods: [["pulse", 0.6, 3.4, 0.03, 0.8], ["hops", 4.2, 5.6, 14, 3], ["hops", 8.2, 9.6, 14, 3], ["hops", 12.2, 13.2, 24, 4]],
    fx: [["spot", [[0, -360], [3.8, 320], [5.2, 320], [7.8, 540], [9.2, 540], [11.8, 730], [12.8, 730], [14.8, 430]], 1180, 0.5, 210, [10, 20, 50]]],
    snd: "aaah 1.4; hmm 4; hmm2 8; uhoh 11.9; eek 12.3; zip 12.3 .3; ohhh 14.4" });
  story("dx_meerkat_1", { name: "meerkat", bg: "desert", w: 300, gy: 1290, tune: "tune_sneaky", seed: 84,
    X: [[0, 330], [5.4, 330], [5.5, 690], [10.4, 690], [10.5, 500], [15, 500]], S: [[0, 0.01], [0.8, 0.01], [1.2, 1, "b"], [4.9, 1], [5.2, 0.01], [6.6, 0.01], [7, 1, "b"], [9.9, 1], [10.2, 0.01], [11.6, 0.01], [12, 1.25, "b"], [15, 1.25]],
    flip: [[2.2, 3.2], [7.8, 8.6], [12.8, 13.6]], fx: [["shadow", 4.4, 1.3], ["shadow", 9.4, 1.3], ["dust", 1, 330, 1290, 8, 140, SAND], ["dust", 6.8, 690, 1290, 8, 140, SAND], ["dust", 11.8, 500, 1290, 10, 160, SAND]],
    snd: "pop 1 .5; hmm 2.2; gust 4.4 .25; eek 4.9; pop 6.8 .5; hmm2 7.8; gust 9.4 .25; eek2 9.9; pop 11.8 .5; heehee 12.6" });
  story("dx_wagon_w", { name: "wagon", bg: "desert", w: 340, gy: 1280, tune: "tune_bouncy2", seed: 85, X: [[0, 230], [5.4, 430, "l"], [9.6, 430], [15, 640, "l"]],
    mods: [["hops", 0, 5.4, 12, 2.4], ["hops", 9.8, 15, 12, 2.4], ["tilt", 5.6, 8.4, 5]], flip: [[7.6, 9.4]],
    fx: [["wind", [[0, 0.8], [15, 0.8]], 300, 1200], ["tumble", 3.4, 7.4, 1290, -100, 1150], ["tumble", 10.6, 12.6, 1300, -100, 1150], ["trail", 0.2, 5.4, 12, SAND], ["trail", 9.8, 15, 12, SAND]],
    beds: [["breeze_loop", 0.14]], snd: "hmm 2; boing 4 .2; boing 4.8 .2; ohhh 5.6; hmm2 7.8; boing 11 .2; uhoh 11.2; haha 13" });
  story("dx_rocketcar_3", { name: "rocket car", bg: "desert", w: 420, gy: 1280, tune: "tune_race", stop: [3.5, 7.6], seed: 86, knock: [2.95],
    X: [[0, 720], [3, 720], [3.45, -500, "i"], [7.2, -500], [7.3, -250], [14, 430, "l"], [15, 430]], mods: [["shake", 1.4, 3, 5, 16], ["hops", 7.4, 14, 5, 1.2]],
    fx: [["dust", 3, 780, 1270, 44, 520, SAND, 40], ["cloud", [[0, 760], [15, 560]], 1200, [[0, 0], [3, 0], [3.3, 0.9], [5, 0.7], [7, 0]], SAND, 190], ["steam", 1.4, 3, 150, -10, 20]],
    beds: [["engine_putter", 0.14, 7.4, 14]], snd: "rocket 1.4 .35; rocket 2.9 .6; zoom_away 3 .5; hmm 5.4; stall 7.6 .4; uhoh 9; phew 14" });
  story("dx_elephant_e", { name: "elephant", bg: "savanna", w: 400, gy: 1270, tune: "tune_rainy", seed: 87, X: [[0, 480], [15, 520]], knock: [9.05, 10.95, 12.55],
    mods: [["stretch", 0.6, 6.6, 0.2], ["hop", 8.5, 170, 0.55], ["hop", 10.4, 200, 0.55], ["hop", 12, 230, 0.55], ["wig", 13, 14.6, 5, 1.5]],
    fx: [["tint", [[0, 0.3], [5, 0.34], [7, 0]], [255, 150, 40]], ["tint", [[0, 0], [5.6, 0], [7, 0.4], [15, 0.4]], [50, 65, 90]], ["rain", 6, 15, 1.2], ["puddle", 520, 6.4, 8.8, 300],
      ["dust", 9.05, null, 0, 44, 480, WATER, 150], ["ring", 9.05, null, 0, 320], ["dust", 10.95, null, 0, 40, 460, WATER, 150], ["ring", 10.95, null, 0, 320], ["dust", 12.55, null, 0, 50, 520, WATER, 160], ["ring", 12.55, null, 0, 360]],
    beds: [["rain_loop", 0.28, 6, 15]], snd: "ohhh 2; phew 4.4; drip 6 .5; oooh 6.8; puddle_splash 9.05 .5; whee 9.4; puddle_splash 10.95 .5; puddle_splash 12.55 .55; yaaay 13" });
  story("dx_zebra_z", { name: "zebra", bg: "savanna", w: 330, gy: 1270, tune: "tune_sneaky", seed: 88,
    X: [[0, 820], [2.6, 700, "l"], [2.7, 300], [6.5, 300], [6.6, 700], [10.4, 700], [10.5, 512], [15, 512]],
    S: [[0, 1], [2.5, 1], [2.8, 0.01], [4.3, 0.01], [4.7, 1, "b"], [6.3, 1], [6.6, 0.01], [8.2, 0.01], [8.6, 1, "b"], [10.2, 1], [10.5, 0.01], [12, 0.01], [12.4, 1.7, "b"], [15, 1.7]],
    mods: [["hops", 0, 2.6, 10, 2.5], ["wig", 4.9, 6.2, 5, 1.6], ["wig", 8.8, 10, 5, 1.6], ["wig", 12.8, 14.6, 4, 1.6]],
    fx: [["dust", 2.7, 700, 1250, 10, 150, [220, 190, 110]], ["dust", 4.4, 300, 1250, 10, 150, [220, 190, 110]], ["dust", 8.3, 700, 1250, 10, 150, [220, 190, 110]], ["dust", 12.1, 512, 1250, 14, 180, [220, 190, 110]]],
    snd: "hmm 1.2; flurry 2.6 .3; pop 4.4 .5; heehee 4.9; flurry 6.4 .3; pop 8.3 .5; hmm2 8.9; flurry 10.3 .3; pop 12.1 .55; haha 12.7" });
  story("dx_emu_e", { name: "emu", bg: "savanna", w: 330, gy: 1270, tune: "tune_race", seed: 89,
    X: [[0, 760], [1.5, 760], [2.5, 300, "i"], [8.6, 300], [9.6, 740, "i"], [15, 740]], flip: [[8.4, 15]], mods: [["shake", 0.5, 1.5, 4, 14], ["shake", 5.8, 7.2, 6, 10], ["shake", 12.6, 13.8, 6, 10], ["wig", 3, 5, 5, 1.2]],
    fx: [["cloud", [[0, 800], [2.4, 800], [5.8, 330, "l"], [8.6, 330], [9.5, 330], [12.6, 730, "l"], [15, 730]], 1180, [[0, 0], [1.6, 0], [2.4, 0.95], [7.4, 0.95], [8.4, 0.2], [9.5, 0.2], [9.8, 0.95], [13.6, 0.95], [15, 0.3]], [222, 196, 130], 170], ["trail", 1.5, 2.5, 14, [222, 196, 130]], ["trail", 8.6, 9.6, 14, [222, 196, 130]]],
    snd: "zoom_away 1.4 .4; whee 1.8; phew 3.2; hmm 4.6; uhoh 5.6; flurry 5.9 .3; zoom_away 8.5 .4; heehee 10.4; ohhh 12.6" });
  story("dx_giraffe_g", { name: "giraffe", bg: "savanna", w: 980, asp: 0.3, gy: 1330, tune: "tune_bouncy1", seed: 90, X: 512,
    cam: [512, [[0, 1180], [2, 1180], [9, 420], [11, 420], [13.4, 768], [15, 768]], [[0, 1.5], [2, 1.5], [9, 1.5], [11, 1.5], [13.4, 0.84], [15, 0.84]]],
    mods: [["wig", 9.4, 11, 2, 1.5]], fx: [["cloud", [[0, 512], [15, 560]], 360, [[0, 0.97], [9.4, 0.97], [10.6, 0.25], [15, 0.2]], WHITE, 170]],
    snd: "hmm 1.6; oooh 4; hmm2 6.4; ohhh 8.2; pop 9.6 .4; heehee 10.2; tadaa 13.4 .35; yaaay 14" });
  story("dx_tiger_t", { name: "tiger", bg: "jungle", w: 360, gy: 1300, tune: "tune_sneaky", stop: [5.1, 8.6], seed: 91, knock: [8.5],
    X: [[0, 230], [5, 470, "l"], [15, 500]], mods: [["stretch", 0.4, 5.4, 0.12], ["hops", 0.4, 5, 8, 1.66], ["hop", 6.0, 1750, 2.5], ["squash", 8.5, 0.5, 0.2], ["shake", 9.4, 10.6, 8, 10], ["tilt", 11, 13.6, -12]],
    fx: [["drop", 5.9, 0, -20], ["dust", 8.5, null, 0, 36, 400, [150, 120, 90], 50], ["fall", 8.5, 9.4, 20]],
    snd: "hmm 2; drip 5.9 .7; eeeek 6; boing 6 .5; whistle_down 7.6 .3; bonk 8.5 .5; uhoh 9.4; hmm2 11.4; heehee 13.2" });
  story("dx_parrot_p", { name: "parrot", bg: "jungle", w: 330, gy: 1300, tune: "tune_bouncy1", stop: [1.7, 6.2], seed: 92, X: 512, knock: [4.3],
    S: [[0, 1], [4.5, 1], [5, 0.7, "o"], [8.6, 0.7], [9, 1], [15, 1]], mods: [["tilt", 2, 3, -14], ["stretch", 2, 3, -0.08], ["squash", 4.4, 0.5, 0.22], ["shake", 5, 6.4, 6, 12], ["tilt", 9.4, 10, -8], ["hop", 12, 70], ["wig", 12.6, 14.4, 6, 1.6]],
    fx: [["fall", 4.3, 6, 40], ["flash", 4.3]], snd: "eek 2.1 .6; eek2 4.3 .9; eeeek 4.4 .8; eek 4.6 .8; haha 4.8 .7; eeeek2 5 .6; uhoh 6.6; eek 9.5 .2; eek2 11 .15; heehee 12" });
  story("dx_jaguar_j", { name: "jaguar", bg: "jungle", w: 340, gy: 1300, tune: "tune_sneaky", seed: 93, knock: [6.5],
    X: [[0, 240], [5, 400, "l"], [5.3, 400], [6.5, 690], [15, 690]], mods: [["stretch", 0.4, 5.3, 0.12], ["hop", 5.3, 300, 1.2], ["squash", 6.5, 0.5, 0.2], ["shake", 8.2, 9.6, 9, 10], ["wig", 11, 13.6, 4, 1.4]],
    fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 1], ["puddle", 690, 0.5, 4, 280], ["dust", 6.5, null, 0, 46, 480, WATER, 150], ["ring", 6.5, null, 0, 320], ["dust", 8.4, null, -100, 16, 320, WATER, 20], ["dust", 9, null, -100, 16, 320, WATER, 20]],
    beds: [["rain_loop", 0.26]], snd: "hmm 2.4; whee 5.4; puddle_splash 6.5 .6; ohhh 7.2; brrr 8.3; awww 11.2" });
  story("dx_monkey_m", { name: "monkey", bg: "jungle", w: 300, tune: "tune_bouncy3", stop: [6.3, 8.4], seed: 94, bob: [0, 1], cam: [512, 800, 1.1], knock: [7.75],
    X: [[0, 250], [6, 650, "l"], [6.5, 700, "o"], [15, 700]], Y: [[0, 640], [6.9, 640], [7.75, 1180, "i"], [15, 1180]],
    mods: [["hops", 0, 6, -130, 0.5], ["wig", 0, 6, 26, 0.5], ["shake", 6.5, 6.9, 5, 16], ["squash", 7.75, 0.5, 0.22], ["wig", 8.6, 11.6, 9, 1.3]], follow: 0.35,
    fx: [["vines", [250, 383, 517, 650], 520], ["dust", 7.75, 700, 1290, 30, 360, [150, 120, 90]], ["fall", 7.8, 8.8, 16]],
    snd: "whee 0.8; whee2 2.8; haha 4.6; hmm 6.5; eeeek 6.95; whistle_down 7 .3; bonk 7.75 .5; uhoh 9; heehee 12" });
  story("dx_toucan_t", { name: "toucan", bg: "jungle", w: 360, tune: "tune_rainy", seed: 95, X: [[0, 512], [10.2, 512], [10.5, 380, "o"], [12.4, 380], [13.4, 512], [15, 512]], Y: 760, bob: [0, 1], cam: [512, 760, 1.15],
    R: [[0, 0], [3, 0], [3.25, 30, "b"], [4.4, 30], [5.2, -16, "b"], [6, 0], [7, 0], [7.25, 46, "b"], [8.6, 46], [9.4, -22, "b"], [10, 0], [15, 0]],
    fx: [["rain", 0, 15, 0.45], ["drop", 3, 120, -60], ["drop", 7, 120, -60], ["drop", 10.9, 132, -60]],
    beds: [["rain_loop", 0.14]], snd: "drip 3 .7; ohhh 3.4; whistle_up 4.6 .2; drip 7 .7; uhoh 7.4; whistle_up 8.8 .2; zip 10.3 .3; drip 10.9 .6; heehee 11.4" });
  story("dx_ziplinecar_z", { name: "zip line car", bg: "jungle", w: 300, tune: "tune_bouncy2", seed: 96, rail: [0, 330, 1024, 860, 120], bob: [0, 1], cam: [512, 700, 1.1], follow: 0.5, knock: [5],
    X: [[0, 160], [1, 160], [5, 880, "i"], [6.6, 560, "o"], [8, 780], [9.4, 640], [10.6, 720], [15, 700]], mods: [["wig", 5, 11, 12, 0.9], ["tilt", 1, 5, 8]],
    snd: "hmm 0.6; whee 2; whee2 3.8; bonk 5 .5; boing 5.05 .4; uhoh 5.6; boing 8 .3; phew 11.4; haha 13" });
  story("dx_woodpecker_w", { name: "woodpecker", bg: "forest", w: 330, tune: "tune_sneaky", seed: 97, X: 800, Y: 470, bob: [0, 1], cam: [700, 600, 1.15],
    mods: [["shake", 1.1, 3.4, 9, 3.32], ["shake", 4.9, 8.6, 12, 3.32], ["shake", 11.6, 12.6, 8, 10]],
    fx: [["fall", 2, 4, 10], ["fall", 5, 11, 90, LEAF, 13], ["hat", 8.6, 11.8, "leaf"], ["cloud", [[0, 800], [15, 800]], 520, [[0, 0], [8.6, 0], [10.4, 0.95], [11.6, 0.95], [12, 0]], [110, 170, 60], 150], ["dust", 11.8, 800, 470, 26, 380, LEAF, 20]],
    snd: "bonk 1.26 .3; bonk 1.86 .3; bonk 2.46 .3; bonk 3.07 .3; hmm 3.8; bonk 5.08 .35; bonk 5.68 .35; bonk 6.28 .35; bonk 6.89 .35; bonk 7.49 .35; bonk 8.09 .35; flurry 8.4 .4; uhoh 9.4; flurry 11.7 .4; haha 12.4" });
  story("dx_vampirebat_v", { name: "vampire bat", bg: "forest", w: 330, tune: "tune_sneaky", seed: 98, bob: [10, 1.4], cam: [512, 700, 1.12],
    X: [[0, 250], [2, 740], [4, 300], [5.2, 560], [5.9, 260, "o"], [9, 260], [9.8, 380], [10.8, 260], [12.4, 260], [13.2, 420], [15, 420]], Y: [[0, 560], [1, 760], [2, 520], [3, 780], [4, 540], [5.2, 640], [5.9, 380, "o"], [15, 380]],
    S: [[0, 1], [5.2, 1], [5.9, 0.6], [12.4, 0.6], [13.2, 0.75], [15, 0.75]],
    fx: [["dark", [[0, 0.72], [4.8, 0.72], [5.4, 0.5], [15, 0.5]]], ["light", [[0, 0], [4.8, 0], [5.4, 1], [15, 1]], 700, 420, 100, [255, 250, 225]]],
    beds: [["crickets_loop", 0.12]], snd: "whee 1; heehee 3; eek 5.3; zip 5.3 .3; hmm 8.6; eek2 10; hmm2 12.4; heehee 13.6" });
  story("dx_owl_o", { name: "owl", bg: "forest", w: 330, tune: "tune_floaty", stop: [1.5, 5.6], seed: 99, X: 512, Y: 760, bob: [0, 1], cam: [512, 720, 1.15], knock: [4.1],
    mods: [["pulse", 2, 2.8, 0.06, 2.5], ["hop", 4.3, 240, 1.1], ["spin", 4.3, 5.4, 1], ["shake", 5.6, 6.6, 5, 12], ["pulse", 10.4, 11, 0.04, 2.5], ["wig", 12.6, 14.4, 5, 1.4]], flip: [[7, 8], [9, 9.8]],
    fx: [["dark", [[0, 0.66], [15, 0.66]]], ["glow", [[0, 0.3], [15, 0.3]], 210, [220, 225, 255]], ["fall", 4.2, 5.4, 18]],
    beds: [["crickets_loop", 0.1]], snd: "oooh 2 .5; oooh 4.1 .95; ohhh 4.3 .9; oooh 4.6 .9; eeeek 4.4; uhoh 6.6; hmm 8.6; oooh 10.4 .25; oooh 12 .15; phew 12.8" });
  story("dx_firefly_f", { name: "firefly", bg: "forest", w: 280, tune: "tune_floaty", seed: 100, bob: [8, 1.1], cam: [512, 720, 1.12],
    X: [[0, 300], [4, 700], [8, 330], [12, 680], [15, 520]], Y: [[0, 900], [3, 600], [6, 820], [9, 560], [12, 760], [15, 640]], flip: [[4, 8], [12, 15]],
    fx: [["dark", [[0, 0], [1, 0], [4.4, 0.78], [15, 0.78]]], ["blink", 4.6, 15, 1, 190], ["sparkle", 5, 15, 40]],
    beds: [["crickets_loop", 0.12, 3, 15]], snd: "hmm 1.6; oooh 4.7; sparkle 4.6 .3; heehee 7; sparkle 8.6 .25; aaah 10.4; sparkle 12.6 .25; yaaay 13.4" });
  story("dx_panda_8", { name: "panda", bg: "forest", w: 340, gy: 1250, tune: "tune_bouncy1", seed: 101, roll: 86, follow: 0.4, knock: [8],
    X: [[0, 280], [2, 290], [8, 740, "i"], [15, 740]], H: [[0, 380], [2, 380], [8, 0, "i"], [15, 0]], S: [[0, 0.66], [2, 0.66], [8, 1], [15, 1]],
    mods: [["squash", 8, 0.5, 0.2], ["wig", 8.8, 12, 10, 1.2]], fx: [["trail", 2, 8, 24, LEAF], ["dust", 8, null, 0, 24, 300, LEAF, 40]],
    snd: "hmm 1; uhoh 2.2; whee 3.6; eeeek 5.8; bonk 8 .45; ohhh 8.8; hmm2 11; heehee 13" });
  story("dx_nut_n", { name: "nut", bg: "forest", w: 240, gy: 1250, tune: "tune_bouncy2", seed: 102, knock: [2.7, 3.9, 5.1, 6.3],
    X: [[0, 700], [2, 700], [2.7, 640], [3.9, 560], [5.1, 640], [6.3, 560], [10, -260, "i"], [11.6, -260], [13, 300, "o"], [15, 300]],
    H: [[0, 880], [2, 880], [2.7, 640, "i"], [3.2, 700, "o"], [3.9, 400, "i"], [4.4, 470, "o"], [5.1, 160, "i"], [5.6, 240, "o"], [6.3, 0, "i"], [15, 0]],
    mods: [["shake", 1, 2, 5, 12], ["spin", 2, 6.3, 3, "l"], ["spin", 6.3, 10, -3, "l"], ["wig", 13.2, 14.6, 6, 1.5]],
    fx: [["fall", 2.7, 6.4, 22], ["trail", 6.4, 10, 14, LEAF]], snd: "hmm 1; whistle_down 2 .2; bonk 2.7 .45; eek 2.9; bonk 3.9 .45; bonk 5.1 .45; eek2 5.3; bonk 6.3 .5; whee 7; heehee 13.2" });
  story("dx_blueberries_b", { name: "blueberries", bg: "forest", w: 260, gy: 1250, tune: "tune_bouncy3", seed: 103, knock: [9.3],
    X: [[0, 160], [1.5, 160], [3, 320], [3.6, 320], [5.1, 490], [5.7, 490], [7.2, 660], [7.8, 660], [9.3, 800], [15, 790]],
    H: [[0, 0], [3, 100, "l"], [7.8, 100], [9.3, 0, "l"], [15, 0]], mods: [["hop", 1.5, 260, 1.5], ["hop", 3.6, 260, 1.5], ["hop", 5.7, 260, 1.5], ["hop", 7.8, 330, 1.5], ["squash", 9.3, 0.6, 0.26], ["wig", 10.4, 13, 8, 1.3]], follow: 0.45,
    fx: [["stools", [[320, 1255], [490, 1255], [660, 1255]]], ["dust", 9.3, null, 0, 26, 320, LEAF, 40]],
    snd: "boing 1.5 .35; boing 3 .4; whee 3.9; boing 5.1 .4; boing 7.2 .4; whee2 8; squelch 9.3 .5; uhoh 9.8; phew 12" });
  story("dx_mushrooms_m", { name: "mushrooms", bg: "forest", w: 330, gy: 1260, tune: "tune_sneaky", seed: 104,
    X: [[0, 330], [7.2, 330], [7.3, 700], [10.2, 700], [10.3, 512], [15, 512]], S: [[0, 0.01], [4.4, 0.01], [4.8, 1, "b"], [6.8, 1], [7.1, 0.01], [7.9, 0.01], [8.3, 1, "b"], [9.8, 1], [10.1, 0.01], [11, 0.01], [11.4, 1.5, "b"], [15, 1.5]],
    mods: [["wig", 5, 6.6, 5, 1.5], ["wig", 8.5, 9.7, 5, 1.5], ["wig", 11.8, 14, 4, 1.5]],
    fx: [["tint", [[0, 0.4], [3.4, 0.4], [4.6, 0]], [50, 65, 80]], ["rain", 0, 4.2, 1.1], ["light", [[0, 0], [4, 0], [5, 0.7], [15, 0.7]], 520, 330, 300, [255, 244, 190]], ["dust", 4.6, 330, 1250, 10, 160, LEAF], ["dust", 8.1, 700, 1250, 10, 160, LEAF], ["dust", 11.2, 512, 1250, 14, 180, LEAF]],
    beds: [["rain_loop", 0.26, 0, 4.4]], snd: "pop 4.6 .55; tadaa 5 .3; hmm 6.4; pop 8.1 .55; heehee 8.6; pop 11.2 .6; yaaay 11.8" });
  story("dx_quail_q", { name: "quail", bg: "farm", w: 280, gy: 1300, tune: "tune_sunshine", seed: 105,
    X: [[0, 800], [2.6, 560, "l"], [3.5, 770, "o"], [6.2, 500, "l"], [7.2, 750, "o"], [11.4, 290, "l"], [15, 280]],
    mods: [["hops", 0, 2.6, 14, 4], ["tilt", 2.6, 3.6, 22], ["hops", 3.7, 6.2, 14, 4], ["tilt", 6.2, 7.3, 26], ["hops", 7.5, 11.4, 16, 4.4], ["hop", 11.8, 70], ["wig", 12.4, 14.2, 5, 1.5]],
    fx: [["wind", [[0, 0.2], [2.4, 0.2], [2.7, 2], [3.5, 0.2], [6, 0.2], [6.3, 2.2], [7.2, 0.2], [15, 0.2]], 500, 1350], ["trail", 2.6, 3.5, 10, DUST], ["trail", 6.2, 7.2, 10, DUST]],
    snd: "gust 2.5 .5; eek 2.8; hmm 4; gust 6.1 .55; eeeek 6.4; hmm2 8; yaaay 11.8; tadaa 12.4 .3" });
  story("dx_rooster_r", { name: "rooster", bg: "farm", w: 330, gy: 1300, music: [["tune_sunshine", 3.4, 15, 0.5]], seed: 106, X: 440,
    mods: [["tilt", 2.6, 3.6, 12], ["stretch", 2.6, 3.6, -0.07], ["tilt", 5.6, 6.6, 14], ["stretch", 5.6, 6.6, -0.08], ["tilt", 8.6, 9.6, 16], ["stretch", 8.6, 9.6, -0.09], ["hop", 11, 80], ["wig", 11.8, 14, 5, 1.5]],
    fx: [["spot", 760, [[0, 1240], [3, 1240], [3.4, 900, "b"], [6, 900], [6.4, 620, "b"], [9, 620], [9.4, 330, "b"], [15, 330]], 0.95, 100, [255, 226, 110]], ["dark", [[0, 0.74], [3, 0.74], [3.4, 0.46], [6, 0.46], [6.4, 0.2], [9, 0.2], [9.4, 0], [15, 0]]], ["sparkle", 9.4, 10.6, 16]],
    beds: [["crickets_loop", 0.14, 0, 3.4]], snd: "hmm 1; aaah 2.6 .6; pop 3.4 .5; oooh 4.2; aaah2 5.6 .6; pop 6.4 .5; aaah 8.6 .7; pop 9.4 .55; tadaa 9.6 .35; yaaay 11" });
  story("dx_pig_6", { name: "pig", bg: "farm", w: 340, gy: 1300, tune: "tune_bouncy1", seed: 107, knock: [6.5],
    X: [[0, 250], [2, 430], [3.2, 430], [4.6, 230], [5.2, 230], [6.5, 690, "i"], [15, 690]], R: [[0, 0], [5.7, 0], [6.4, 80], [9.4, 80], [10, 0, "b"], [15, 0]], H: [[0, 0], [6.4, 0], [6.6, -80], [9.4, -80], [10, 0], [15, 0]],
    mods: [["hops", 0, 2, 10, 2.5], ["wig", 2.2, 3.2, 5, 2], ["hop", 5.7, 260, 0.8], ["shake", 10.4, 11.6, 9, 10], ["wig", 12, 14.2, 5, 1.5]],
    fx: [["tint", 0.25, [50, 65, 80]], ["rain", 0, 15, 0.9], ["puddle", 690, 0, 0.1, 330, "#7a563a"], ["dust", 6.5, 690, 1290, 56, 520, MUD, 150], ["ring", 6.5, 690, 1300, 340], ["dust", 10.6, 690, 1200, 20, 340, MUD, 20]],
    beds: [["rain_loop", 0.24]], snd: "hmm 1; oooh 2.4; heehee 4.6; whee 5.8; squelch 6.5 .6; puddle_splash 6.5 .4; aaah 7.6; flurry 10.5 .3; haha 12" });

  /* ---- batch 6: garden, park, field */
  var PINK = [248, 170, 200];
  story("dx_moth_m", { name: "moth", bg: "garden", w: 300, tune: "tune_floaty", stop: [7.1, 9], seed: 110, bob: [6, 2], cam: [512, 760, 1.12], knock: [7.2],
    X: [[0, 300], [1, 512], [2, 720], [3, 512], [4, 300], [5, 512], [6, 720], [6.8, 640], [7.2, 540, "i"], [8.4, 360, "o"], [13, 420], [15, 420]],
    Y: [[0, 720], [1, 540], [2, 720], [3, 900], [4, 720], [5, 540], [6, 720], [7.2, 720], [8.4, 620, "o"], [13, 1080], [15, 1080]], mods: [["spin", 7.2, 9.4, 2], ["wig", 9.6, 13.6, 14, 1]],
    fx: [["dark", [[0, 0.72], [15, 0.72]]], ["light", [[0, 0.95], [7.2, 0.95], [7.25, 0.3], [7.6, 0.95], [15, 0.95]], 512, 720, 95, [255, 214, 120]], ["sparkle", 7.2, 8, 14]],
    beds: [["crickets_loop", 0.12]], snd: "aaah 2; whee 4.6; bonk 7.2 .5; eek 7.3; uhoh 9.6; hmm 11.6; phew 13.4" });
  story("dx_insect_i", { name: "insect", bg: "garden", w: 300, gy: 1320, tune: "tune_rainy", seed: 111, knock: [10.5],
    X: [[0, 400], [2.2, 400], [2.5, 580, "o"], [4.2, 580], [4.5, 360, "o"], [6.2, 360], [6.5, 610, "o"], [8.2, 610], [8.5, 440, "o"], [15, 440]],
    mods: [["wig", 8.8, 10.2, 6, 1.6], ["squash", 10.5, 1.4, 0.34], ["shake", 12, 13, 8, 10]],
    fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 0.5], ["drop", 2.6, -180, 100], ["drop", 4.6, 220, 100], ["drop", 6.6, -250, 100], ["drop", 8.6, 170, 100], ["drop", 10.5, 0, -40]],
    beds: [["rain_loop", 0.16]], snd: "zip 2.3 .3; drip 2.6 .7; zip 4.3 .3; drip 4.6 .7; heehee 5; zip 6.3 .3; drip 6.6 .7; zip 8.3 .3; drip 8.6 .7; haha 9.2; puddle_splash 10.5 .5; uhoh 11; brrr 12" });
  story("dx_bug_b", { name: "bug", bg: "garden", w: 260, tune: "tune_sunshine", stop: [6.2, 7.4], seed: 112, bob: [0, 1], cam: [512, [[0, 1000], [6, 700], [8.6, 560], [13, 860]], 1.12], knock: [7.2],
    X: [[0, 512], [6, 512], [7.1, 640], [8.6, 320, "o"], [13, 340], [15, 340]], Y: [[0, 1230], [6, 560, "l"], [7.1, 650], [8.6, 260, "o"], [13, 1000], [15, 1000]], R: [[0, 0], [6, 0], [7.1, 40], [7.3, 0], [15, 0]],
    mods: [["wig", 0.3, 6, 6, 2], ["spin", 7.2, 8.6, -2], ["wig", 8.8, 13, 12, 1.2]],
    fx: [["stem", 512, 500, 1340, [[0, 0], [6, 0], [7.1, 150], [7.25, -60, "o"], [7.6, 20], [8, 0]]]],
    snd: "hmm 2; phew 5.8; uhoh 6.4; boing 7.2 .55; whee 7.5; whee2 9.6; yaaay 12" });
  story("dx_caterpillar_c", { name: "caterpillar", bg: "garden", w: 330, gy: 1320, tune: "tune_floaty", seed: 113, X: [[0, 280], [6, 440, "l"], [7.6, 440], [15, 660, "l"]],
    mods: [["pulse", 0, 6, 0.05, 1.5], ["squash", 6, 0.4, 0.14], ["pulse", 7.8, 15, 0.05, 1.5], ["hops", 8, 15, 14, 1.5], ["tilt", 11, 12.2, -10]],
    fx: [["wind", [[0, 0.4], [10.6, 0.4], [11, 1.8], [12, 0.4], [15, 0.4]], 500, 1300], ["fall", 0.5, 6, 16], ["fall", 10.8, 12, 14], ["hat", 6, null, "leaf"]],
    beds: [["breeze_loop", 0.12]], snd: "hmm 2; plop 6 .4; oooh 6.4; tadaa 7.6 .3; heehee 9; gust 10.9 .45; uhoh 11.2; phew 12.6" });
  story("dx_hummingbird_x", { name: "hummingbird", bg: "garden", w: 300, tune: "tune_bouncy3", seed: 114, Y: 980, bob: [8, 3], cam: [512, 900, 1.12],
    X: [[0, 290], [1.6, 290], [2, 730, "o"], [3.3, 730], [3.6, 290, "o"], [4.6, 290], [4.9, 730, "o"], [5.7, 730], [5.9, 290, "o"], [6.5, 290], [6.7, 730, "o"], [7.1, 730], [7.3, 290, "o"], [7.6, 290], [7.8, 730, "o"], [8, 730], [8.2, 290, "o"], [8.4, 290], [9, 512, "o"], [15, 512]],
    flip: [[3.3, 4.6], [5.7, 6.5], [7.1, 7.6], [8, 8.4]], mods: [["wig", 9, 13, 16, 1.1], ["hops", 9, 13, -30, 0.55]],
    snd: "zip 1.6 .3; zip 3.3 .3; zip 4.6 .3; whee 5; zip 5.7 .3; zip 6.5 .3; zip 7.1 .3; zip 7.6 .3; zip 8 .3; uhoh 9.2; ohhh 11; phew 13" });
  story("dx_bird_b", { name: "bird", bg: "garden", w: 290, tune: "tune_sunshine", seed: 115, X: [[0, 800], [15, 780]], bob: [0, 1], cam: [680, [[0, 800], [7.6, 800], [11, 560], [12.4, 560], [14, 800]], 1.15],
    Y: [[0, 800], [7.6, 800], [11, 430], [12.2, 430], [13.8, 800, "io"], [15, 800]], S: [[0, 1], [2, 1], [2.6, 1.15, "b"], [4, 1.15], [4.6, 1.3, "b"], [7, 1.3], [7.6, 1.45, "b"], [12.2, 1.45], [12.6, 1, "o"], [15, 1]],
    mods: [["pulse", 2.6, 4, 0.04, 4], ["pulse", 4.6, 7, 0.05, 4], ["pulse", 7.6, 11.6, 0.06, 4], ["shake", 12.2, 12.8, 6, 12]],
    fx: [["sparkle", 2.6, 4, 8, PINK], ["sparkle", 4.6, 7, 14, PINK], ["sparkle", 7.6, 11.6, 30, PINK]],
    snd: "aaah 2.6 .45; aaah2 4.6 .55; whistle_up 7.6 .25; aaah 7.7 .65; aaah2 9.4 .65; hmm 11.6; uhoh 12.2; whistle_down 12.6 .25; phew 14" });
  story("dx_ladybird_l", { name: "ladybird", bg: "garden", w: 260, tune: "tune_floaty", seed: 116, bob: [10, 0.9], cam: [512, [[0, 960], [5, 680], [11, 640], [13.6, 960]], 1.12],
    X: [[0, 300], [3, 700], [6, 320], [9, 720], [12, 480], [15, 480]], Y: [[0, 1150], [1, 1150], [2.6, 700], [5, 500], [8, 660], [11, 430], [13.6, 1150, "io"], [15, 1150]], B: [[0, 0], [1, 0], [2, 1], [13, 1], [13.6, 0]],
    mods: [["wig", 1, 13.4, 16, 0.7]], fx: [["wind", [[0, 0.3], [1, 1.5], [12, 1.5], [13.4, 0.3]], 300, 1300], ["hat", 0, null, "leaf"]],
    beds: [["breeze_loop", 0.16]], snd: "hmm 0.6; gust 1 .45; eek 1.4; whee 3.6; oooh 6.4; whee2 9.4; phew 13.8; heehee 14.4" });
  story("dx_raspberries_r", { name: "raspberries", bg: "garden", w: 250, gy: 1290, tune: "tune_bouncy1", seed: 117, follow: 0.4, knock: [9.2],
    X: [[0, 275], [1.5, 275], [2.7, 425], [3.3, 425], [4.5, 575], [5.1, 575], [6.3, 725], [6.9, 725], [9.2, 860, "l"], [15, 850]],
    H: [[0, 360], [1.5, 360], [2.7, 270, "i"], [3.3, 270], [4.5, 180, "i"], [5.1, 180], [6.3, 90, "i"], [6.9, 90], [9.2, 0, "i"], [15, 0]],
    mods: [["hop", 1.5, 150, 1.2], ["hop", 3.3, 150, 1.2], ["hop", 5.1, 150, 1.2], ["hop", 6.9, 420, 2.3], ["spin", 6.9, 9.2, 1], ["squash", 9.2, 0.6, 0.25], ["wig", 10.2, 13, 9, 1.3]],
    fx: [["steps", 200, 930, 150, 90, 4], ["dust", 9.2, null, 0, 20, 260, LEAF]],
    snd: "boing 1.5 .35; plop 2.7 .4; boing 3.3 .35; plop 4.5 .4; boing 5.1 .35; plop 6.3 .4; boing 6.9 .45; whee 7.2; squelch 9.2 .5; uhoh 9.8; heehee 12.4" });
  story("dx_jasminetea_j", { name: "jasmine tea", bg: "garden", w: 330, gy: 1320, tune: "tune_floaty", seed: 118,
    X: [[0, 512], [2.4, 512], [3.2, 380], [5, 380], [5.8, 640], [7.6, 640], [8.4, 440], [10.2, 440], [11, 600], [13, 512], [15, 512]],
    mods: [["tilt", 2.6, 4.2, -8], ["tilt", 5.2, 6.8, 8], ["tilt", 7.8, 9.4, -8], ["tilt", 10.4, 12, 8], ["hop", 13.2, 50]],
    fx: [["fall", 0.5, 13, 34, PINK, 10], ["steam", 0, 15, 0, null, 26], ["sparkle", 3.2, 3.8, 5, PINK], ["sparkle", 5.8, 6.4, 5, PINK], ["sparkle", 8.4, 9, 5, PINK], ["sparkle", 11, 11.6, 5, PINK]],
    beds: [["breeze_loop", 0.1]], snd: "aaah 1.4; plop 3.3 .35; plop 5.9 .35; heehee 6.4; plop 8.5 .35; plop 11.1 .35; yaaay 13.2" });
  story("dx_broadbeans_b", { name: "broad beans", bg: "garden", w: 300, gy: 1320, tune: "tune_bouncy2", seed: 119, follow: 0.35,
    X: [[0, 230], [2, 230], [2.7, 430, "o"], [5, 430], [5.8, 740, "o"], [8.4, 740], [9, 1400, "o"], [10.6, 1400], [10.7, -260], [14, 330, "l"], [15, 330]],
    mods: [["squash", 1.5, 0.5, 0.2], ["hop", 2, 120, 0.7], ["squash", 4.5, 0.5, 0.24], ["hop", 5, 190, 0.8], ["squash", 7.8, 0.6, 0.3], ["hop", 8.4, 300, 0.7], ["hops", 10.8, 14, 14, 2]],
    fx: [["dust", 2, 230, 1310, 8, 160, LEAF], ["dust", 5, 430, 1310, 12, 200, LEAF], ["dust", 8.4, 740, 1310, 20, 300, LEAF]],
    snd: "hmm 1; pop 2 .5; whee 2.2; pop 5 .55; whee2 5.2; oooh 7.6; pop 8.4 .65; zoom_away 8.5 .35; hmm2 11.4; phew 14" });
  story("dx_kale_k", { name: "kale", bg: "garden", w: 300, gy: 1320, tune: "tune_floaty", seed: 120, cam: [512, [[0, 990], [6, 990], [9, 660], [11.4, 660], [13.6, 990]], 1.12],
    X: [[0, 512], [6, 512], [7.5, 640], [9, 400], [10.4, 620], [11.6, 500], [13.6, 512], [15, 512]], H: [[0, 0], [6, 0], [9, 620, "io"], [11.4, 600], [13.6, 0, "io"], [15, 0]],
    mods: [["wig", 1, 3.4, 6, 2], ["wig", 3.4, 6, 14, 2.6], ["wig", 6, 11.4, 18, 1.1], ["squash", 13.6, 0.4, 0.14]],
    fx: [["wind", [[0, 0.3], [1, 0.8], [3.4, 1.6], [11, 1.8], [12, 0.3]], 300, 1300], ["fall", 3, 11, 20]],
    beds: [["breeze_loop", 0.16]], snd: "hmm 1.6; gust 3.3 .4; uhoh 4; gust 5.8 .5; whee 6.6; oooh 9.2; phew 13.8; heehee 14.4" });
  story("dx_rhubarb_r", { name: "rhubarb", bg: "garden", w: 300, gy: 1330, tune: "tune_rainy", seed: 121, X: 512, cam: [512, [[0, 1000], [9.6, 1000], [10.4, 700], [12.4, 700], [13.4, 1000]], 1.12],
    S: [[0, 0.5], [3, 0.5], [3.6, 0.9, "b"], [6, 0.9], [6.6, 1.5, "b"], [9.4, 1.5], [10.2, 3.4, "b"], [12.2, 3.4], [13.2, 1, "o"], [15, 1]], mods: [["pulse", 1, 3, 0.03, 2], ["wig", 13.4, 14.8, 4, 1.5]],
    fx: [["tint", [[0, 0.32], [12, 0.32], [13.6, 0]], [50, 65, 80]], ["rain", 0, 12.6, 1.1], ["dust", 3.1, 512, 1320, 8, 160, MUD], ["dust", 6.1, 512, 1320, 10, 180, MUD], ["dust", 9.6, 512, 1320, 14, 220, MUD]],
    beds: [["rain_loop", 0.26, 0, 12.8]], snd: "hmm 1.4; whistle_up 3 .25; oooh 3.6; whistle_up 6 .25; whee 6.6; whistle_up 9.5 .3; whee2 10.2; uhoh 12.2; phew 13.6" });
  story("dx_vegetables_v", { name: "vegetables", bg: "garden", w: 340, gy: 1330, tune: "tune_sunshine", stop: [4.4, 5.4], seed: 122, X: 512, knock: [5.4],
    H: [[0, -150], [1.4, -150], [1.9, -110, "o"], [2.3, -150], [3.2, -150], [3.8, -80, "o"], [4.3, -150], [5.2, -150], [5.6, 330, "o"], [6.3, 0, "i"], [15, 0]],
    mods: [["shake", 1.4, 2.3, 5, 12], ["shake", 3.2, 4.3, 8, 12], ["squash", 6.3, 0.5, 0.2], ["wig", 6.8, 12, 14, 1.2], ["wig", 12, 14.4, 5, 1.2]],
    fx: [["mound", 512, 1335, 250, 60], ["dust", 5.4, 512, 1300, 44, 460, MUD, 80]],
    snd: "hmm 1.4; hmm2 3.2; phew 4.4; pop 5.4 .75; whee 5.6; bonk 6.3 .35; uhoh 7.4; heehee 12" });
  story("dx_pear_p", { name: "pear", bg: "garden", w: 240, gy: 1320, tune: "tune_sunshine", seed: 123, knock: [6.9],
    X: [[0, 330], [6, 330], [6.9, 420], [8.6, 560], [15, 580]], H: [[0, 700], [6, 700], [6.9, 0, "i"], [15, 0]],
    mods: [["wig", 0.4, 6, 20, 0.6], ["shake", 0.4, 6, 40, 0.6], ["hop", 6.9, 260, 1.0], ["hop", 7.9, 110, 0.7], ["squash", 8.6, 0.4, 0.16], ["wig", 9.4, 12, 7, 1.3]],
    fx: [["wind", [[0, 0.5], [3, 1.3], [5.6, 1.9], [7, 0.4], [15, 0.4]], 200, 1200], ["fall", 2, 7, 18]],
    beds: [["breeze_loop", 0.14]], snd: "whee 2; gust 4.6 .45; uhoh 5.4; whistle_down 6 .3; bonk 6.9 .45; boing 7 .3; bonk 7.9 .3; ohhh 9; heehee 12" });
  story("dx_cherry_6", { name: "cherry", bg: "garden", w: 260, tune: "tune_floaty", seed: 124, bob: [0, 1], cam: [512, [[0, 760], [7, 760], [8.4, 980], [15, 980]], 1.12], knock: [8.4],
    X: [[0, 512], [7, 512], [8.4, 740], [15, 760]], Y: [[0, 600], [7, 600], [7.6, 480, "o"], [8.4, 1190, "i"], [15, 1190]],
    mods: [["wig", 0.4, 3, 24, 0.7], ["shake", 0.4, 3, 50, 0.7], ["loop", 3, 7, 140, 5], ["spin", 7, 8.4, 1.5], ["hop", 8.4, 170, 0.9], ["hop", 9.3, 70, 0.6], ["wig", 10.2, 13, 10, 1.2]],
    fx: [["dust", 8.4, 740, 1320, 14, 200, LEAF]], beds: [["breeze_loop", 0.1]], snd: "whee 1.4; whee2 4; eeeek 6; zip 7 .3; bonk 8.4 .4; boing 8.45 .3; uhoh 10.4; heehee 12.6" });
  story("dx_plum_5", { name: "plum", bg: "garden", w: 260, gy: 1320, tune: "tune_rainy", seed: 125, X: 512, knock: [5],
    H: [[0, 760], [4.2, 760], [5, -20, "i"], [15, -20]], B: [[0, 0], [5.2, 0], [5.6, 1], [15, 1]], bob: [8, 1.1],
    mods: [["wig", 2.05, 3, 12, 2.5], ["wig", 3.55, 4.2, 18, 2.5], ["squash", 5, 0.6, 0.26], ["wig", 6.4, 9, 8, 1.3]],
    fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 0.9], ["drop", 2, 0, -100], ["drop", 3.5, 0, -100], ["puddle", 512, 0, 3, 330], ["dust", 5, 512, 1300, 46, 480, WATER, 150], ["ring", 5, 512, 1320, 340], ["ring", 7, 512, 1320, 200], ["ring", 9, 512, 1320, 200]],
    beds: [["rain_loop", 0.24]], snd: "drip 2 .7; uhoh 2.3; drip 3.5 .7; eeeek 4.2; plop 5 .7; puddle_splash 5 .4; aaah 6.4; heehee 9.4" });
  story("dx_ant_a", { name: "ant", bg: "park", w: 250, gy: 1240, tune: "tune_sunshine", seed: 126, follow: 0.4,
    X: [[0, 260], [5, 480, "l"], [6.4, 480], [9.2, 1150, "i"], [10.6, 1150], [14, 660, "l"], [15, 660]], flip: [[10.6, 15]],
    mods: [["hops", 0, 5, 9, 2.6], ["squash", 0.1, 4.9, 0.05], ["hop", 5.6, 60], ["hops", 6.4, 9.2, 24, 4], ["hops", 10.8, 14, 8, 2]],
    fx: [["wind", [[0, 0.3], [4.8, 0.3], [5.1, 2], [8, 1.6], [9.6, 0.3]], 500, 1200], ["crumb", 5.1, [[5.1, 480], [8, 1300, "i"]], [[5.1, 1040], [5.8, 900, "o"], [6.6, 1150, "i"], [7.3, 1000, "o"], [8, 1150, "i"]], 80]],
    beds: [["breeze_loop", 0.12]], snd: "hmm 1.4; phew 3.6; gust 5 .5; eek 5.3; uhoh 5.9; whee 7; zoom_away 8.2 .3; ohhh 11.4; awww 13.4" });
  story("dx_poodle_9", { name: "poodle", bg: "park", w: 350, gy: 1250, tune: "tune_rainy", seed: 127, X: [[0, 420], [3, 520], [15, 540]],
    S: [[0, 1], [10.6, 1], [11.2, 1.18, "b"], [15, 1.18]], mods: [["hops", 0, 3, 16, 2], ["stretch", 3.6, 10.6, 0.24], ["shake", 10.8, 11.6, 8, 11], ["wig", 12, 14.4, 5, 1.5]],
    fx: [["tint", [[0, 0], [3, 0], [4.4, 0.4], [9.4, 0.4], [10.6, 0]], [50, 65, 80]], ["rain", 3.2, 10, 1.2], ["light", [[0, 0], [10, 0], [11, 0.85], [15, 0.8]], 760, 260, 330, [255, 244, 190]], ["sparkle", 11.2, 12.6, 18]],
    beds: [["rain_loop", 0.26, 3.2, 10.2]], snd: "tadaa 1 .3; heehee 2.2; uhoh 3.6; ohhh 6; awww 8.4; flurry 10.8 .35; pop 11.2 .5; yaaay 11.8" });
  story("dx_golfcart_g", { name: "golf cart", bg: "park", w: 340, gy: 1250, tune: "tune_sunshine", seed: 128, follow: 0.3,
    X: [[0, 250], [7.4, 400, "l"], [10, 1400, "i"], [10.1, -330], [12.6, 500, "o"], [15, 510]], mods: [["hops", 0, 7.4, 6, 1.2], ["tilt", 7.5, 10, -8], ["wig", 12.8, 14.4, 4, 1.5]],
    fx: [["cloud", [[0, -260], [7.4, 760, "l"], [15, 900]], 420, [[0, 0.95], [15, 0.95]], [215, 220, 230], 170], ["tint", [[0, 0], [5.6, 0], [7, 0.36], [13, 0.36], [14.6, 0.1]], [50, 65, 80]], ["rain", 6.6, 14, 1.1], ["trail", 7.5, 10, 16, WATER]],
    beds: [["engine_putter", 0.12, 0, 7.4], ["rain_loop", 0.24, 6.6, 14]], snd: "hmm 2.4; ohhh 5; drip 6.6 .6; eek 7.2; zoom_away 7.6 .35; whee 8.4; phew 12.8; haha 13.8" });
  story("dx_unicycle_u", { name: "unicycle", bg: "park", w: 300, gy: 1250, tune: "tune_bouncy2", seed: 129, X: [[0, 400], [3, 630], [6, 380], [9, 650], [12, 512], [15, 512]],
    mods: [["wig", 0, 3, 12, 0.9], ["wig", 3, 6, 20, 0.9], ["wig", 6, 9, 30, 0.9], ["wig", 9, 11.6, 42, 0.9], ["hop", 12, 90], ["wig", 12.6, 14.4, 4, 1.5]],
    snd: "hmm 1; uhoh 3.2; whee 5; eek 6.6; eeeek 9.4; phew 11.8; tadaa 12 .35; yaaay 12.8" });
  story("dx_hotdog_h", { name: "hot dog", bg: "park", w: 250, gy: 1260, tune: "tune_sneaky", seed: 130, X: [[0, 300], [2.8, 300], [3.3, 520, "o"], [6.2, 520], [6.7, 740, "o"], [9.6, 740], [10.2, 380, "o"], [15, 380]], flip: [[9.6, 10.2]],
    mods: [["hops", 2.8, 3.3, 30, 4], ["hops", 6.2, 6.7, 30, 4], ["hops", 9.6, 10.2, 40, 4], ["squash", 12, 1.2, 0.2], ["wig", 13.4, 14.8, 5, 1.5]],
    fx: [["spot", [[0, -300], [1.4, -300], [2.8, 300, "o"], [4, -300], [4.8, -300], [6.2, 520, "o"], [7.4, -300], [8.2, -300], [9.6, 740, "o"], [10.8, -300], [15, -300]], 1150, 0.5, 130, [10, 20, 40]]],
    snd: "hmm 1.2; eek 2.8; zip 2.9 .3; phew 4.2; eek2 6.2; zip 6.3 .3; hmm2 7.6; eeeek 9.6; zip 9.7 .3; phew 12; heehee 13.6" });
  story("dx_grapes_g", { name: "grapes", bg: "park", w: 280, tune: "tune_sunshine", seed: 131, X: 512, Y: 700, bob: [0, 1], cam: [512, 760, 1.12],
    mods: [["wig", 0.4, 4, 16, 0.6], ["shake", 0.4, 4, 40, 0.6], ["wig", 4, 8, 34, 0.6], ["shake", 4, 8, 90, 0.6], ["wig", 8, 11, 56, 0.6], ["shake", 8, 11, 150, 0.6], ["loop", 11, 12.6, 150, 1], ["wig", 12.8, 14.6, 10, 1.2]],
    fx: [["vines", [512], 560], ["wind", [[0, 0.5], [15, 0.5]], 300, 1100]],
    beds: [["breeze_loop", 0.1]], snd: "aaah 1.4; whee 4.6; whee2 7.4; oooh 9.4; eeeek 11.2; yaaay 12.8" });
  story("dx_watermelon_w", { name: "watermelon", bg: "park", w: 300, gy: 1320, tune: "tune_bouncy1", seed: 132, roll: 80, follow: 0.6, knock: [9.3],
    X: [[0, 220], [1.6, 230], [9.3, 900, "i"], [9.8, 860, "o"], [15, 860]], H: [[0, 60], [1.6, 60], [9.3, 0], [15, 0]], mods: [["shake", 0.6, 1.6, 4, 10], ["squash", 9.3, 0.5, 0.2], ["wig", 10, 13.4, 10, 1.2]],
    fx: [["trail", 4, 9.3, 20, LEAF], ["dust", 9.3, null, 0, 26, 320, LEAF]],
    snd: "hmm 0.8; uhoh 1.8; whee 4; eeeek 7; bonk 9.3 .5; ohhh 10; hmm2 12; heehee 13.6" });
  story("dx_icecream_i", { name: "ice cream", bg: "park", w: 280, gy: 1260, tune: "tune_rainy", seed: 133, X: 512,
    mods: [["stretch", 1, 9.4, 0.3], ["tilt", 3, 9.2, 8], ["hop", 10, 100], ["hop", 10.9, 60], ["wig", 11.6, 14.2, 6, 1.5]],
    fx: [["tint", [[0, 0.12], [3, 0.32], [8.4, 0.32], [9.6, 0]], [255, 150, 40]], ["light", [[0, 0.5], [3, 0.9], [8.2, 0.9], [9.4, 0]], 760, 240, 330, [255, 240, 170]], ["puddle", 512, 2.5, 8.5, 190, "#f3e3c0"],
      ["dust", 3, null, 0, 3, 40, [245, 230, 200], -60], ["dust", 4.6, null, 0, 4, 40, [245, 230, 200], -60], ["dust", 6.2, null, 0, 5, 40, [245, 230, 200], -60], ["cloud", [[0, -300], [7.6, -300], [10, 600, "o"], [15, 700]], 330, [[0, 0.95], [15, 0.95]], [235, 238, 245], 200], ["tint", [[0, 0], [8.4, 0], [9.8, 0.28], [15, 0.28]], [40, 70, 110]]],
    snd: "ohhh 1.6; drip 3 .5; awww 4; drip 4.6 .5; drip 6.2 .5; uhoh 7; breeze_loop 8.4 .2; oooh 9.4; phew 10.2; yaaay 11.4" });
  story("dx_lollipop_l", { name: "lollipop", bg: "park", w: 300, gy: 1250, tune: "tune_bouncy3", seed: 134, roll: 96, follow: 0.4, knock: [11.1],
    X: [[0, -200], [8.6, 620, "o2"], [15, 620]], R: [[0, 0], [8.6, 0], [10.4, 0], [11.1, 90, "i"], [15, 90]], H: [[0, 0], [10.4, 0], [11.1, -90, "i"], [15, -90]], mods: [["wig", 8.6, 10.4, 12, 1.2]],
    fx: [["trail", 0.4, 7, 16, LEAF], ["dust", 11.1, null, 0, 14, 200, LEAF]], snd: "whee 1; whee2 4; hmm 7.6; uhoh 9; whistle_down 10.4 .25; bonk 11.1 .4; ohhh 11.8; heehee 13.4" });
  story("dx_fizzydrink_f", { name: "fizzy drink", bg: "park", w: 250, gy: 1260, tune: "tune_race", stop: [1, 6], seed: 135, X: [[0, 512], [10, 512], [11, 440], [12, 560], [13, 512], [15, 512]], knock: [6, 13],
    H: [[0, 0], [6, 0], [7.4, 1700, "i"], [9.6, 1700], [13, 0, "l"], [15, 0]], cam: [512, [[0, 930], [6, 930], [7, 700], [10, 700], [13, 930]], 1.12],
    mods: [["shake", 1, 2.6, 7, 9], ["shake", 3.4, 5.9, 16, 11], ["pulse", 3.4, 5.9, 0.05, 6], ["wig", 9.6, 13, 14, 0.8], ["squash", 13, 0.5, 0.2]],
    fx: [["dust", 6, 512, 1250, 50, 520, WHITE, 60], ["steam", 6, 7.6, 0, 120, 40], ["sparkle", 6, 7.4, 20, WHITE]],
    snd: "fizz 1 .3; hmm 2.8; fizz 3.4 .5; uhoh 4.6; pop 6 .8; rocket 6 .5; whee 6.4; whistle_down 9.8 .3; aaah 10.6; bonk 13 .35; ohhh 13.6" });
  story("dx_applejuice_a", { name: "apple juice", bg: "park", w: 280, gy: 1260, tune: "tune_sneaky", seed: 136,
    X: [[0, 512], [5.4, 512], [5.8, 680, "o"], [7.8, 680], [8.2, 420, "o"], [10, 420], [10.8, 215, "i"], [13, 215], [14, 330], [15, 330]], S: [[0, 1], [10, 1], [10.8, 0.7], [15, 0.7]],
    mods: [["squash", 3, 1.2, 0.3], ["hop", 8.2, 120], ["hops", 10, 10.8, 30, 4], ["wig", 14, 15, 4, 1.5]],
    fx: [["bee", 1, 12.4]], beds: [["fizz", 0.07, 1, 12.4]], snd: "hmm 1.6; eek 3; eek2 5.4; zip 5.5 .3; eeeek 8.2; zip 10.1 .3; uhoh 10.2; hmm2 12.8; phew 14" });
  story("dx_unicorn_u", { name: "unicorn", bg: "field", w: 300, gy: 1270, tune: "tune_floaty", seed: 137, cam: [512, [[0, 940], [6, 940], [8, 800], [10, 940]], 1.1],
    X: [[0, 300], [4.6, 300], [6, 110], [10, 914, "l"], [12.4, 600], [15, 600]], H: [[0, 0], [6, 0], [7, 300, "o"], [8, 400], [9, 300], [10, 0, "i"], [15, 0]], R: [[0, 0], [6, -30], [8, 0, "l"], [10, 30, "l"], [10.4, 0], [15, 0]], flip: [[4.6, 6], [10.4, 12.4]],
    mods: [["hops", 6, 10, 26, 2], ["hop", 12.6, 80], ["wig", 13.2, 14.6, 5, 1.5]],
    fx: [["tint", [[0, 0.36], [3.4, 0.36], [4.6, 0]], [50, 65, 80]], ["rain", 0, 4, 1.1], ["rainbow", 4.4, 17, 512, 1270, 440], ["sparkle", 6, 10.4, 40], ["sparkle", 12.6, 14, 14]],
    beds: [["rain_loop", 0.24, 0, 4.2]], snd: "hmm 1.6; oooh 4.8; sparkle 4.6 .3; whee 6.6; whee2 8.4; tadaa 10.2 .35; yaaay 12.6" });
  story("dx_horse_h", { name: "horse", bg: "field", w: 340, gy: 1270, tune: "tune_race", seed: 138, follow: 0.45, knock: [11.3],
    X: [[0, 1080], [11.3, 250, "l"], [15, 250]], H: [[0, 0], [11.2, 0], [11.4, -50], [15, -50]],
    mods: [["hops", 0, 2.6, 20, 2.6], ["hop", 3.2, 230, 1.1], ["hops", 4.4, 6, 20, 2.6], ["hop", 6.3, 380, 1.4], ["hops", 7.8, 9.9, 20, 2.6], ["hop", 10, 300, 1.3], ["shake", 12, 13, 8, 10], ["wig", 13.2, 14.6, 5, 1.5]],
    fx: [["fence", 800, 1272, 150], ["fence", 560, 1272, 250], ["mound", 250, 1275, 190, 110, "#e8c75a"], ["dust", 11.3, 250, 1180, 50, 460, [236, 205, 100], 60], ["fall", 11.3, 12.4, 22, [236, 205, 100], 8]],
    snd: "whee 3.3; tadaa 4.3 .3; whee2 6.5; yaaay 7.7; whee 10.2; snow_whump 11.3 .55; uhoh 11.8; flurry 12 .3; heehee 13.4" });
  story("dx_butterfly_3", { name: "butterfly", bg: "field", w: 290, tune: "tune_sunshine", stop: [5, 6.6], seed: 139, bob: [8, 1.6], B: [[0, 1], [3.6, 1], [4, 0], [6.2, 0], [6.6, 1], [12.6, 1], [13, 0]], cam: [512, 900, 1.12], follow: 0.3,
    X: [[0, 800], [4, 500], [6.2, 500], [6.8, 1350, "o"], [9, 1350], [13, 620], [15, 620]], Y: [[0, 600], [4, 1060], [6.2, 1060], [6.8, 760, "o"], [9, 700], [13, 1080], [15, 1080]],
    mods: [["wig", 0, 4, 8, 1.6], ["stretch", 5.6, 6.2, -0.12], ["spin", 6.2, 7, -1.5], ["wig", 9, 13, 8, 1.6]],
    fx: [["dust", 4.8, 500, 1150, 30, 200, GOLD, 90], ["dust", 6.2, 500, 1100, 24, 420, GOLD, 20]],
    snd: "aaah 2; plop 4 .3; hmm 4.6; aaah2 5.5 .4; eeeek2 6.2 .7; zoom_away 6.25 .4; uhoh 9.4; phew 13.2" });
  story("dx_ufo_u", { name: "UFO", bg: "field", w: 320, tune: "tune_sneaky", seed: 140, bob: [10, 0.8], B: [[0, 1], [10.3, 1], [10.5, 0]], cam: [512, 800, 1.1],
    X: [[0, -250], [2.4, 512, "o"], [10.4, 512], [10.8, 1400, "i"], [12.4, 1400], [13.4, 930, "o"], [15, 930]], Y: [[0, 400], [2.4, 560, "o"], [10.4, 560], [10.8, 150, "i"], [12.4, 330], [15, 330]], S: [[0, 1], [10.4, 1], [10.8, 0.3], [15, 0.4]],
    mods: [["wig", 2.6, 10, 4, 0.5]], fx: [["dark", [[0, 0.68], [15, 0.68]]], ["glow", [[0, 0.35], [15, 0.35]], 200, [190, 255, 210]], ["beam", [[0, 0], [3, 0], [3.2, 1], [5.6, 1], [5.8, 0], [7, 0], [7.2, 1], [9.4, 1], [9.6, 0]], 0], ["sparkle", 10.4, 11.2, 18, [190, 255, 210]]],
    beds: [["crickets_loop", 0.12]], snd: "oooh 2.6; sparkle 3.2 .35; hmm 4.4; pop 5.8 .4; sparkle 7.2 .35; hmm2 8.4; pop 9.6 .4; zoom_away 10.4 .5; heehee 13.6" });
  story("dx_quadbike_q", { name: "quad bike", bg: "field", w: 340, gy: 1280, tune: "tune_race", stop: [3.2, 9.2], seed: 141, knock: [9.2],
    X: [[0, 1100], [3, 580, "o2"], [9.2, 580], [10.2, 300, "o"], [15, 290]], H: [[0, 0], [2.6, 0], [3, -34], [9.2, -34], [9.4, 0], [15, 0]],
    mods: [["shake", 3.6, 5.4, 5, 14], ["shake", 6.4, 9, 9, 16], ["hop", 9.2, 230, 0.9], ["wig", 10.6, 13, 5, 1.5]],
    fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 1], ["puddle", 580, 0, 0.1, 300, "#7a563a"], ["dust", 3, 580, 1270, 26, 360, MUD, 80], ["dust", 3.8, 660, 1260, 12, 400, MUD, 120], ["dust", 4.6, 660, 1260, 12, 400, MUD, 120], ["dust", 6.6, 660, 1260, 16, 460, MUD, 130], ["dust", 7.4, 660, 1260, 16, 460, MUD, 130], ["dust", 8.2, 660, 1260, 18, 480, MUD, 130], ["dust", 9.2, 580, 1260, 40, 500, MUD, 120]],
    beds: [["rain_loop", 0.22]], snd: "zoom_away 0.3 .35; squelch 3 .55; uhoh 3.6; skid 4 .25; hmm 5.6; skid 6.6 .3; skid 7.8 .3; pop 9.2 .7; whee 9.4; phew 10.8; yaaay 12" });
  story("dx_tank_t", { name: "tank", bg: "field", w: 360, gy: 1280, tune: "tune_bouncy1", seed: 142, follow: 0.4, knock: [3.4, 6, 9.7],
    X: [[0, 120], [11.6, 800, "l"], [15, 800]], mods: [["hop", 3, 70, 0.8], ["tilt", 2.8, 3.8, -10], ["hop", 5.6, 90, 0.8], ["tilt", 5.4, 6.4, -12], ["squash", 9.7, 0.5, 0.14], ["shake", 12, 13, 7, 10]],
    fx: [["tint", 0.28, [50, 65, 80]], ["rain", 0, 15, 0.9], ["mound", 330, 1282, 70, 46, "#7a6a4a", 1], ["mound", 490, 1282, 80, 56, "#7a6a4a", 1], ["puddle", 720, 0, 0.1, 360], ["dust", 9.7, 700, 1270, 56, 540, WATER, 160], ["ring", 9.7, 700, 1280, 380], ["dust", 10.6, 760, 1270, 20, 400, WATER, 120]],
    beds: [["rain_loop", 0.22], ["engine_putter", 0.12, 0, 11.6]], snd: "hmm 1.4; bonk 3.4 .4; heehee 4; bonk 6 .45; whee 6.4; oooh 8.6; puddle_splash 9.7 .65; haha 10.4; brrr 12" });
  story("dx_pumpkin_p", { name: "pumpkin", bg: "field", w: 330, gy: 1280, tune: "tune_sneaky", stop: [6.8, 9.4], seed: 143, X: 512, knock: [7],
    mods: [["pulse", 5, 6.8, 0.03, 1], ["hop", 7, 300, 0.9], ["shake", 7.9, 9, 9, 12], ["wig", 10.6, 12.6, 5, 1.3], ["hop", 13, 60]],
    fx: [["dark", [[0, 0], [1, 0], [4.4, 0.76], [15, 0.76]]], ["blink", 4.8, 7, 1, 230, [255, 160, 40]], ["glow", [[0, 0], [9.6, 0], [10.6, 0.9], [15, 0.9]], 230, [255, 160, 40]]],
    beds: [["crickets_loop", 0.12, 3, 15]], snd: "hmm 2; oooh 5; sparkle 4.8 .3; eeeek 7; boing 7 .4; uhoh 8.2; hmm2 9.8; heehee 11; tadaa 13 .3" });

  /* ---- batch 7: streets, roads, building site, race track, railway */
  story("dx_stork_4", { name: "stork", bg: "townstreet", w: 230, tune: "tune_floaty", seed: 150, bob: [5, 1.2], B: [[0, 1], [3.8, 1], [4.2, 0], [7.3, 0], [7.8, 1]], cam: [600, 512, 1.25], follow: 0.9,
    X: [[0, 480], [4, 1140, "o"], [9, 1140], [12, 760], [15, 620]], Y: [[0, 380], [4, 140, "o"], [7.3, 140], [9, -260, "o"], [10.6, 330], [15, 400]], flip: [[9.4, 15]],
    mods: [["wig", 4.4, 7, 4, 0.8], ["spin", 7.4, 8.6, 1]], fx: [["dust", 7.2, 1140, 300, 34, 200, [235, 235, 240], 300], ["dust", 7.6, 1140, 300, 30, 200, [235, 235, 240], 320], ["dust", 8, 1140, 300, 24, 200, [235, 235, 240], 320]],
    snd: "whee 1.6; phew 4.4; aaah 5.6; kettle 6.6 .25; eeeek 7.4; whistle_up 7.4 .3; uhoh 10; hmm 12.6" });
  story("dn_fireengine", { name: "fire engine", bg: "townstreet", w: 380, gy: 955, tune: "tune_race", seed: 151, cam: [600, 512, 1.25], follow: 0.9, knock: [5.8],
    X: [[0, 180], [1.2, 180], [5, 980, "i"], [5.8, 1130, "o"], [15, 1130]], mods: [["shake", 0.3, 1.2, 4, 14], ["tilt", 5, 6, 10], ["squash", 5.8, 0.4, 0.1], ["wig", 9, 11, 4, 1.3]],
    fx: [["light", [[0, 0.8], [1, 1], [1.5, 0.7], [2, 1], [2.5, 0.7], [3, 1], [3.5, 0.7], [4, 1], [4.5, 0.7], [5, 1], [5.5, 0.7], [6, 1], [6.5, 0.8], [7.6, 0.3], [8.6, 0]], 1420, 760, 110, [255, 140, 40]],
      ["tint", [[0, 0], [5.6, 0], [6.6, 0.4], [12, 0.4], [14, 0.15]], [50, 65, 80]], ["rain", 6, 13, 1.3], ["trail", 1.2, 5, 16, [210, 210, 210]], ["dust", 5.8, null, 0, 18, 280, [210, 210, 210]], ["dust", 8, 1420, 760, 26, 120, WHITE, 200], ["dust", 8.6, 1420, 760, 20, 120, WHITE, 200]],
    beds: [["rain_loop", 0.26, 6, 13]], snd: "toy_siren 0.3 .4; zoom_away 1.2 .3; skid 5 .45; hmm 6; drip 6.2 .6; fizz 7.6 .4; ohhh 9; awww 11; heehee 13.4" });
  story("dx_mailvan_m", { name: "mail van", bg: "townstreet", w: 340, gy: 955, tune: "tune_bouncy1", seed: 152, cam: [600, 512, 1.25], follow: 1,
    X: [[0, 1480], [2, 1290, "o"], [2.7, 1290], [3.7, 1110, "o"], [5.5, 820], [6.2, 820], [7.2, 640, "o"], [9, 285], [9.7, 285], [10.9, 110, "o"], [13.4, 220], [15, 220]], flip: [[11.4, 13.4]],
    mods: [["tilt", 2.7, 3.8, -8], ["tilt", 6.2, 7.3, -9], ["tilt", 9.7, 11, -10]],
    fx: [["wind", [[0, -0.2], [2.5, -0.2], [2.8, -2], [3.7, -0.2], [6, -0.2], [6.3, -2.2], [7.2, -0.2], [9.5, -0.2], [9.8, -2.4], [10.9, -0.2], [15, -0.2]], 200, 1000]],
    snd: "hmm 2; gust 2.6 .5; eek 3; hmm2 5.6; gust 6.1 .5; uhoh 6.6; phew 9.2; gust 9.6 .55; eeeek 10; ohhh 11.6; awww 13.6" });
  story("dx_policecar_p", { name: "police car", bg: "townstreet", w: 340, gy: 955, tune: "tune_race", seed: 153, cam: [600, 512, 1.25], follow: 1, knock: [6.6],
    X: [[0, 1320], [1.6, 1320], [5, 560, "i"], [6.6, 360, "o"], [15, 360]], mods: [["shake", 0.4, 1.6, 4, 14], ["spin", 5, 6.6, -1.5], ["wig", 7, 9.4, 8, 1.3]], flip: [[6.6, 15]],
    fx: [["dark", [[0, 0.5], [15, 0.5]]], ["rain", 0, 15, 1], ["blink", 0.3, 15, 2.2, 150, [90, 140, 255]], ["trail", 1.6, 6.6, 26, WATER], ["dust", 6.6, null, 0, 26, 360, WATER, 80]],
    beds: [["rain_loop", 0.22]], snd: "toy_siren 0.4 .4; zoom_away 1.6 .35; whee 3; skid 5 .5; eeeek 5.4; uhoh 7; phew 9.6; heehee 12" });
  story("dx_van_v", { name: "van", bg: "townstreet", w: 340, gy: 955, tune: "tune_snowy", seed: 154, cam: [600, 512, 1.25], follow: 1,
    X: [[0, 200], [2, 480], [4.2, 480], [6.2, 820], [8.4, 820], [10.4, 1150], [15, 1150]], mods: [["hops", 0, 2, 6, 2.5], ["hops", 4.2, 6.2, 6, 2.5], ["hops", 8.4, 10.4, 6, 2.5], ["shake", 12.8, 13.8, 10, 10]],
    fx: [["tint", 0.22, [225, 235, 250]], ["snow", 0, 15, 1.7], ["pile", 0.6, 13]],
    snd: "hmm 2.6; brrr 5; hmm2 7; ohhh 9; haha 11; flurry 12.8 .4; snow_whump 13 .45; phew 13.8" });
  story("dx_limo_l", { name: "limo", bg: "townstreet", w: 1320, gy: 965, tune: "tune_sneaky", seed: 155, X: 768, cam: [[[0, 290], [1.6, 290], [10.6, 1246, "l"], [12, 1246], [15, 1246]], 512, 1.25],
    mods: [["hop", 11.2, 40]], fx: [["dark", [[0, 0.5], [15, 0.5]]], ["light", [[0, 0.5], [15, 0.5]], 300, 640, 120, [255, 240, 190]], ["light", [[0, 0.5], [15, 0.5]], 1240, 640, 120, [255, 240, 190]], ["sparkle", 11, 13, 16]],
    beds: [["crickets_loop", 0.08]], snd: "hmm 1.6; hmm2 4; oooh 6.2; ohhh 8.4; phew 10.6; toot 11.2 .4; haha 12.2" });
  story("dx_bus_b", { name: "bus", bg: "townstreet", w: 400, gy: 960, tune: "tune_rainy", seed: 156, cam: [600, 512, 1.25], follow: 0.85, knock: [6.3],
    X: [[0, 60], [6.2, 720, "l"], [15, 1330, "l"]], mods: [["hops", 0, 6, 5, 2]],
    fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 1.1], ["puddle", 860, 0, 0.1, 420], ["dust", 6.3, 800, 950, 70, 620, WATER, 200], ["splat", 6.45]],
    beds: [["rain_loop", 0.24]], snd: "hmm 2; oooh 4.6; puddle_splash 6.3 .7; splash 6.4 .5; eeeek 6.5; drip 8 .5; haha 9.4; awww 12" });
  story("dx_bubblecar_8", { name: "bubble car", bg: "townstreet", w: 300, gy: 955, tune: "tune_bouncy3", seed: 157, cam: [600, 512, 1.25], follow: 1, knock: [12.3],
    X: [[0, 150], [12.3, 1330, "l"], [15, 1340]], mods: [["hop", 0.6, 60, 1.2], ["hop", 1.8, 110, 1.4], ["hop", 3.2, 180, 1.6], ["hop", 4.8, 270, 1.8], ["hop", 6.6, 380, 2.2], ["hop", 8.8, 900, 3.5], ["squash", 12.3, 0.5, 0.2], ["wig", 13, 14.6, 6, 1.5]],
    snd: "boing 0.6 .3; boing 1.8 .3; boing 3.2 .35; whee 3.6; boing 4.8 .4; boing 6.6 .45; whee2 7; boing 8.8 .5; eeeek 9.4; whistle_down 11 .3; bonk 12.3 .5; phew 13.2" });
  story("dx_recoverytruck_r", { name: "recovery truck", bg: "countryroad", w: 380, gy: 855, tune: "tune_rainy", seed: 158, cam: [600, 512, 1.25], follow: 1,
    X: [[0, 280], [4, 800, "o"], [6, 480, "i"], [7.6, 330], [8.2, 330], [10.8, 1260, "i"], [15, 1330]], R: [[0, 0], [1, -7], [4, -9], [6, -5], [7.6, 0], [8.2, 0], [9, -8], [10.8, -8], [11.4, 0], [15, 0]],
    mods: [["shake", 3.4, 4.4, 4, 14], ["hop", 11, 60]], fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 1.1], ["trail", 0.4, 4.4, 20, MUD], ["trail", 8.2, 10.8, 26, MUD], ["dust", 4.2, 760, 850, 14, 300, MUD, 80]],
    beds: [["rain_loop", 0.24], ["engine_putter", 0.12, 0, 11]], snd: "hmm 1.6; skid 3.6 .3; uhoh 4.2; whistle_down 4.4 .25; ohhh 6.2; hmm2 7.6; zoom_away 8.2 .35; whee 9.6; yaaay 11.2" });
  story("dx_lorry_l", { name: "lorry", bg: "countryroad", w: 400, gy: 860, shadow: false, tune: "tune_bouncy2", seed: 159, cam: [900, 512, 1.25], follow: 1,
    X: [[0, 1420], [15, 300, "l"]], H: [[0, 0], [3, 0], [4, 100, "o"], [6, 100], [7.2, -60, "o"], [9, -60], [10.2, 110, "o"], [12, 110], [13.4, 10], [15, 10]],
    mods: [["tilt", 3, 4.4, 10], ["tilt", 6, 7.6, -10], ["tilt", 9, 10.6, 10], ["hops", 0, 15, 4, 2]],
    fx: [["wind", [[0, 0.3], [2.8, 0.3], [3.1, 2], [4, 0.3], [5.8, 0.3], [6.1, -2], [7.2, -0.3], [8.8, 0.3], [9.1, 2.2], [10.2, 0.3], [15, 0.3]], 300, 1000]],
    beds: [["breeze_loop", 0.14]], snd: "hmm 1.6; gust 3 .5; eek 3.4; gust 6 .5; uhoh 6.4; gust 9 .55; eeeek 9.4; phew 13.4" });
  story("dx_caravan_c", { name: "caravan", bg: "countryroad", w: 380, gy: 858, tune: "tune_sunshine", seed: 160, cam: [600, 512, 1.25], follow: 1,
    X: [[0, 150], [1.5, 170], [11, 1330, "i"], [11.8, 1380, "o"], [15, 1380]], R: [[0, 0], [1.5, 0], [3, 6], [11, 6], [11.8, 0], [15, 0]],
    mods: [["hop", 3.5, 40, 0.5], ["hop", 5, 60, 0.5], ["hop", 6.2, 80, 0.5], ["hop", 7.2, 100, 0.5], ["hop", 8.1, 120, 0.5], ["hop", 8.9, 140, 0.5], ["hop", 9.6, 160, 0.5], ["hop", 10.3, 180, 0.6], ["wig", 12, 14, 6, 1.4]],
    fx: [["trail", 4, 11, 26, DUST], ["dust", 11.6, null, 0, 24, 320, DUST]],
    snd: "hmm 1; uhoh 2.6; boing 3.5 .25; boing 5 .3; whee 5.6; boing 6.2 .3; boing 7.2 .3; boing 8.1 .35; eeeek 8.4; boing 8.9 .35; boing 9.6 .35; boing 10.3 .4; skid 11 .4; phew 12.4" });
  story("dx_yellowmotorbike_y", { name: "motorbike", bg: "countryroad", w: 330, gy: 858, tune: "tune_race", seed: 161, cam: [900, 512, 1.25], follow: 1, knock: [10.1],
    X: [[0, 1420], [12.4, 320, "l"], [15, 300]], mods: [["tilt", 2, 3.6, 26], ["tilt", 5, 7, 52], ["spin", 8.6, 10.1, 1, "l"], ["hop", 8.6, 200, 1.5], ["squash", 10.1, 0.4, 0.14], ["wig", 10.4, 12.4, 10, 1.4]],
    fx: [["trail", 0.3, 8.6, 24, DUST], ["dust", 10.1, null, 0, 20, 300, DUST]],
    snd: "zoom_away 0.3 .3; whee 2.2; tadaa 3.6 .25; whee2 5.4; oooh 7; eeeek 8.8; bonk 10.1 .45; uhoh 10.6; phew 12.6" });
  story("dx_ambulance_a", { name: "ambulance", bg: "countryroad", w: 360, gy: 858, tune: "tune_snowy", seed: 162, cam: [600, 512, 1.25], follow: 1,
    X: [[0, 150], [1, 150], [3, 480, "i"], [9.4, 1180, "l"], [10.4, 1260, "o"], [15, 1260]],
    mods: [["shake", 0.2, 1, 4, 14], ["wig", 3, 6, 14, 0.9], ["spin", 6, 7.6, 1], ["wig", 7.6, 9.6, 20, 0.9], ["wig", 10.4, 12.6, 5, 1.4]],
    fx: [["tint", 0.4, [232, 240, 252]], ["snow", 0, 15, 1.2], ["blink", 0.2, 10, 2.2, 140, [120, 170, 255]], ["trail", 3, 10, 30, SNOW, 14]],
    snd: "toy_siren 0.2 .4; zoom_away 1 .3; eek 3.2; skid 3.4 .35; whee 5; skid 6 .4; eeeek 6.4; uhoh 8; skid 9.4 .3; phew 10.8; brrr 12.6" });
  story("dx_oldracer_9", { name: "old racer", bg: "countryroad", w: 340, gy: 858, tune: "tune_sunshine", stop: [5, 8.5], seed: 163, cam: [600, 512, 1.25], follow: 1, knock: [8.4],
    X: [[0, 200], [3.4, 500, "l"], [5, 600, "o"], [8.4, 600], [9.1, 1000, "o"], [12.6, 1220, "l"], [15, 1220]],
    mods: [["hops", 0, 3.4, 5, 3], ["shake", 3.5, 3.9, 8, 14], ["shake", 4.4, 4.9, 10, 14], ["hop", 8.4, 190, 0.7], ["hops", 9.2, 12.6, 5, 3]],
    fx: [["steam", 3.4, 8.2, -150, -10, 26], ["flash", 8.4], ["dust", 8.4, 520, 850, 40, 460, [90, 90, 90], 60]],
    beds: [["engine_putter", 0.16, 0, 5], ["engine_putter", 0.16, 9.2, 12.6]], snd: "stall 3.5 .35; uhoh 3.9; stall 4.4 .45; ohhh 5.4; hmm 7; pop 8.4 .9; eeeek 8.5; whee 9; phew 12.8" });
  story("dx_monstertruck_m", { name: "monster truck", bg: "buildingsite", w: 360, gy: 1270, tune: "tune_race", seed: 164, follow: 0.5, knock: [7, 8, 8.7],
    X: [[0, 220], [2, 220], [4, 520, "i"], [7, 800, "l"], [8.7, 880, "o"], [15, 880]], cam: [512, [[0, 940], [4, 940], [5.4, 700], [7, 940]], 1.1],
    mods: [["shake", 0.4, 2, 5, 14], ["hop", 4, 720, 3], ["tilt", 4, 5.4, -16], ["hop", 7, 220, 1], ["hop", 8, 90, 0.7], ["squash", 8.7, 0.4, 0.16], ["wig", 9.4, 11.4, 5, 1.4]],
    fx: [["trail", 2, 4, 16, DUST], ["dust", 7, null, 0, 40, 440, DUST, 50], ["dust", 8, null, 0, 20, 300, DUST], ["dust", 8.7, null, 0, 14, 240, DUST]],
    snd: "rocket 0.4 .3; zoom_away 2 .4; whee 4.2; whee2 5.6; eeeek 6.2; bonk 7 .55; boing 7 .4; bonk 8 .4; bonk 8.7 .3; phew 9.6; yaaay 11.4" });
  story("dx_digger_d", { name: "digger", bg: "buildingsite", w: 380, gy: 1270, tune: "tune_bouncy1", seed: 165, knock: [10.2],
    X: [[0, 380], [9.2, 380], [10.2, 640, "i"], [15, 640]], H: [[0, 0], [9.2, 0], [10.2, -70, "i"], [15, -70]], R: [[0, 0], [9.2, 0], [10.2, 20], [15, 20]],
    mods: [["tilt", 1, 1.8, 8], ["tilt", 2.2, 3, 8], ["tilt", 3.4, 4.2, 8], ["hop", 5, 50], ["wig", 6.6, 9, 3, 1.2], ["shake", 9, 9.4, 5, 12]],
    fx: [["puddle", 680, 1, 4.4, 250, "#5d4630"], ["dust", 1.4, 640, 1260, 10, 260, MUD, 90], ["dust", 2.6, 640, 1260, 10, 260, MUD, 90], ["dust", 3.8, 640, 1260, 12, 280, MUD, 90], ["tint", [[0, 0], [5.4, 0], [6.6, 0.36], [15, 0.36]], [50, 65, 80]], ["rain", 5.6, 15, 1.2], ["puddle", 680, 6, 9, 270], ["dust", 10.2, 660, 1260, 46, 480, WATER, 150], ["ring", 10.2, 660, 1270, 320]],
    beds: [["rain_loop", 0.24, 5.6, 15]], snd: "crunch 1.4 .4; crunch 2.6 .4; crunch 3.8 .4; tadaa 5 .3; drip 5.8 .6; hmm 7; uhoh 9; puddle_splash 10.2 .6; ohhh 11; haha 13" });
  story("dx_excavator_e", { name: "excavator", bg: "buildingsite", w: 380, gy: 1270, tune: "tune_bouncy2", seed: 166, X: 500, knock: [4.6],
    R: [[0, 0], [1.6, 0], [2.4, -6], [3.6, -6], [4.6, 26, "i"], [15, 0]], mods: [["wig", 5, 11.6, 22, 0.5], ["wig", 11.6, 14, 7, 0.5]],
    fx: [["crumb", 4.3, [[4.3, 700], [5, 780]], [[4.3, 1080], [5, 1250, "i"]], 90, "#a98a5c"], ["dust", 2.4, 700, 1260, 14, 260, DUST, 90], ["dust", 5, 780, 1260, 26, 340, DUST]],
    snd: "crunch 2.4 .45; hmm 3.2; uhoh 4.2; bonk 4.6 .4; eeeek 5; whee 7; ohhh 9.4; phew 12; heehee 13.6" });
  story("dx_quarrytruck_q", { name: "quarry truck", bg: "buildingsite", w: 360, gy: 1270, tune: "tune_race", seed: 167, cam: [512, 900, 1.1], knock: [11.4],
    X: [[0, 820], [3.4, 520], [5.4, 800, "i"], [6.4, 880], [7.2, 880], [9.8, 300, "i"], [11.4, 200], [15, 200]], H: [[0, 0], [3.4, 190], [5.4, 0, "i"], [7.2, 0], [9.8, 340, "l"], [10.4, 420, "o"], [11.4, 330, "i"], [15, 330]],
    R: [[0, 0], [0.6, 18], [3.4, 18], [5.4, 14], [6, 0], [7.2, 0], [7.8, 20], [9.8, 20], [11.4, 0], [15, 0]], S: [[0, 1], [3.4, 0.86], [5.4, 1], [7.2, 1], [9.8, 0.78], [15, 0.74]],
    mods: [["squash", 11.4, 0.4, 0.14], ["wig", 12, 14, 5, 1.4]], fx: [["trail", 0.4, 3.4, 16, DUST], ["trail", 3.6, 5.4, 12, DUST], ["trail", 7.2, 9.8, 30, DUST], ["dust", 11.4, null, 0, 20, 280, DUST]],
    beds: [["engine_putter", 0.14, 0, 3.6]], snd: "hmm 1.6; uhoh 3.5; whistle_down 3.7 .25; ohhh 5.6; zoom_away 7.2 .4; whee 8.4; bonk 11.4 .4; yaaay 11.8; tadaa 12.6 .3" });
  story("dx_dumper_d", { name: "dumper", bg: "buildingsite", w: 380, gy: 1270, tune: "tune_bouncy3", seed: 168, X: 540, knock: [10.6],
    R: [[0, 0], [2.6, 0], [4.6, -16], [6, -16], [8, -42], [9.6, -42], [10.6, 0, "i"], [15, 0]], mods: [["wig", 8, 9.6, 6, 1.6], ["squash", 10.6, 0.4, 0.14], ["wig", 11.2, 13, 4, 1.5]],
    fx: [["dust", 3.2, 330, 1180, 14, 160, DUST, -160], ["dust", 3.8, 330, 1180, 14, 160, DUST, -160], ["dust", 4.4, 330, 1180, 14, 160, DUST, -160], ["dust", 6.4, 300, 1150, 22, 200, DUST, -200], ["dust", 7.2, 300, 1150, 22, 200, DUST, -200], ["mound", 300, 1275, 150, 70, "#b99a6a", 1], ["dust", 10.6, null, 0, 24, 320, DUST]],
    snd: "hmm 1.6; crunch 3.2 .4; tadaa 5 .3; crunch 6.4 .45; uhoh 7.6; eeeek 8.6; bonk 10.6 .5; phew 11.4; heehee 13.4" });
  story("dx_mixer_c", { name: "mixer", bg: "buildingsite", w: 380, gy: 1270, tune: "tune_bouncy1", seed: 169, X: 512,
    H: [[0, 0], [5, 0], [6, 150], [11, 150], [11.8, 0, "i"], [15, 0]], mods: [["pulse", 0.6, 5, 0.03, 2], ["shake", 3, 5, 4, 10], ["spin", 5, 8, -1, "l"], ["spin", 8, 11, -5, "l"], ["squash", 11.8, 0.4, 0.14], ["wig", 12, 14.6, 12, 1.1]],
    fx: [["dust", 11.8, null, 0, 22, 300, DUST]], snd: "hmm 1.6; uhoh 4; whee 5.6; whee2 8.2; eeeek 9.6; bonk 11.8 .4; ohhh 12.4; phew 14" });
  story("dx_gokart_g", { name: "go-kart", bg: "racetrack", w: 360, gy: 1240, tune: "tune_race", seed: 170, knock: [5.6],
    X: [[0, -220], [2.8, 1260, "l"], [3.2, 1260], [3.3, -260], [5.6, 512, "o2"], [15, 512]], mods: [["spin", 5.6, 10.4, 5, "o"], ["wig", 10.6, 13.4, 9, 1.2]],
    fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 1], ["puddle", 512, 0, 0.1, 380], ["dust", 5.6, 512, 1230, 40, 460, WATER, 130], ["ring", 5.6, 512, 1240, 300], ["trail", 5.6, 10, 30, WATER, 60]],
    beds: [["rain_loop", 0.22]], snd: "zoom_away 0.2 .4; whee 1.4; zoom_away 3.4 .35; puddle_splash 5.6 .55; eeeek 5.8; skid 6 .35; whee2 8; uhoh 10.8; phew 13" });
  story("dx_speedster_7", { name: "speedster", bg: "racetrack", w: 420, gy: 1240, tune: "tune_race", seed: 171,
    X: [[0, -260], [0.6, -260], [2.2, 1300, "l"], [3.6, 1300], [3.7, -300], [9, 1300, "l"], [9.4, 1300], [9.5, -300], [12.6, 512, "o"], [15, 512]],
    mods: [["hops", 3.7, 9, 22, 1.5], ["hop", 13, 90], ["wig", 13.6, 14.8, 5, 1.5]], fx: [["finish", 512, 1015, 1300], ["flash", 1.42], ["sparkle", 3.7, 9, 40], ["sparkle", 12.6, 14.4, 16]],
    snd: "zoom_away 0.5 .45; shutter 1.42 .55; yaaay 2.4; whee 4.6; haha 6.6; whee2 8.2; tadaa 12.8 .4; heehee 13.8" });
  story("dx_racer_6", { name: "racer", bg: "racetrack", w: 420, gy: 1240, tune: "tune_rainy", seed: 172, follow: 0.4,
    X: [[0, -260], [0.8, -260], [4, 380, "l"], [8.4, 830, "o2"], [15, 830]], R: [[0, 0], [4, 0], [4.7, -90, "o"], [8, -90], [9, 0, "b"], [15, 0]], H: [[0, 0], [4, 0], [4.7, -50], [8, -50], [9, 0], [15, 0]],
    mods: [["wig", 9.4, 11.6, 6, 1.4]], fx: [["tint", 0.3, [50, 65, 80]], ["rain", 0, 15, 1.1], ["puddle", 620, 0, 0.1, 560], ["trail", 0.8, 4, 20, WATER], ["trail", 4, 8.4, 40, WATER, 70], ["dust", 4.1, 400, 1230, 30, 400, WATER, 120]],
    beds: [["rain_loop", 0.24]], snd: "zoom_away 0.8 .4; whee 2.4; puddle_splash 4.1 .5; eeeek 4.6; skid 4.8 .35; whee2 6.4; uhoh 8.6; phew 10; heehee 12.6" });
  story("dx_dragster_5", { name: "dragster", bg: "racetrack", w: 440, gy: 1240, music: [["tune_race", 3, 15, 0.5]], seed: 173, follow: 0.5, knock: [9.6],
    X: [[0, 250], [3, 250], [8, 1400, "i"], [8.4, 1400], [8.5, -330], [11.6, 520, "o"], [15, 520]], R: [[0, 0], [3, 0], [3.5, -46, "o"], [8.4, -46], [8.5, -46], [9.6, 0, "i"], [15, 0]], H: [[0, 0], [3, 0], [3.5, 50], [9, 50], [9.6, 0], [15, 0]],
    mods: [["shake", 1, 3, 4, 16], ["squash", 9.6, 0.4, 0.12], ["wig", 11.8, 13.6, 4, 1.5]],
    fx: [["light", [[0, 0.95], [2.9, 0.95], [3, 0]], 512, 640, 60, [255, 60, 50]], ["light", [[0, 0], [2.9, 0], [3, 1], [5, 1], [6, 0]], 512, 640, 60, [80, 255, 110]], ["trail", 3, 8, 30, [200, 200, 200]], ["steam", 1, 3, -160, 0, 16]],
    snd: "rocket 1 .3; hmm 1.6; pop 3 .6; zoom_away 3 .5; whee 3.6; eeeek 5.6; bonk 9.6 .4; phew 11.8; yaaay 12.8" });
  story("dx_racecar_1", { name: "race car", bg: "racetrack", w: 420, gy: 1240, tune: "tune_race", seed: 174,
    X: [[0, 1300], [0.5, 1300], [2.6, -300, "l"], [3.6, -300], [3.7, 1300], [6, -300, "l"], [6.8, -300], [6.9, 1300], [8.6, -300, "l"], [9.6, -300], [9.7, 1300], [13.2, 560, "o"], [15, 560]],
    mods: [["wig", 13.4, 14.8, 5, 1.5]], fx: [["finish", 512, 1015, 1300], ["flash", 1.5], ["sparkle", 1.5, 2.6, 14], ["steam", 11, 15, 0, null, 24]],
    snd: "zoom_away 0.5 .45; shutter 1.5 .5; yaaay 1.9; zoom_away 3.7 .4; uhoh 4.6; zoom_away 6.9 .4; eeeek 7.6; ohhh 10.4; stall 12.8 .3; phew 13.6" });
  story("dx_train_t", { name: "train", bg: "railway", w: 420, gy: 772, tune: "tune_bouncy1", seed: 175, cam: [900, 512, 1.25], follow: 1,
    X: [[0, 1560], [7, 800, "o"], [7.8, 770], [10.2, -320, "i"], [11.6, -320], [11.7, 1800], [14.4, 900, "o"], [15, 900]], R: [[0, 0], [1, 7], [7, 9], [7.8, 0], [8.4, -8], [10.2, -8], [11.7, 0], [15, 0]],
    mods: [["hops", 0, 7, 4, 2], ["shake", 5.6, 7.4, 3, 9]], fx: [["steam", 0, 7.6, -140, null, 40], ["steam", 7.8, 10.2, -140, null, 20], ["trail", 7.8, 10.2, 20, [200, 200, 200]]],
    snd: "toot 0.6 .4; hmm 2.6; phew 4.6; uhoh 6.4; oooh 7.6; whee 8.4; zoom_away 8.6 .4; toot 12 .35; heehee 13.6" });
  story("dx_electrictrain_e", { name: "electric train", bg: "railway", w: 440, gy: 772, tune: "tune_race", seed: 176, cam: [700, 512, 1.25], follow: 0.9,
    X: [[0, 60], [0.8, 60], [4.2, 1560, "i"], [6, 1560], [6.1, -340], [9.4, 620, "o"], [15, 640]], A: [[0, 1], [3.5, 1], [3.75, 0], [6.1, 0], [6.2, 1], [15, 1]],
    mods: [["shake", 10, 10.8, 8, 10], ["wig", 11.4, 13.4, 3, 1.4]],
    fx: [["tint", [[0, 0], [4.4, 0], [5.6, 0.45], [15, 0.45]], [232, 240, 252]], ["snow", 4.6, 15, 1.5], ["hat", 6.1, 10.4, "snow"], ["dust", 10.4, 620, 660, 26, 320, SNOW, -60], ["trail", 0.8, 3.6, 20, [200, 200, 200]]],
    snd: "zoom_away 0.8 .45; whee 2; toot 3.4 .35; hmm 5; brrr 7; ohhh 9.4; flurry 10 .35; snow_whump 10.4 .4; haha 11.6" });

  /* ---- batch 8: kitchen, cafe, dining table, living room, playroom */
  var WARM = [255, 150, 40], CRUMB = [240, 215, 160];
  story("dx_upsidedowncake_u", { name: "upside-down cake", bg: "kitchen", w: 330, gy: 1290, tune: "tune_kitchen", seed: 180, X: 512, knock: [3.3, 6.3, 11.4],
    mods: [["hop", 2.5, 260, 0.8], ["spin", 2.5, 3.3, 0.5, "l"], ["hop", 5.5, 260, 0.8], ["spin", 5.5, 6.3, 0.5, "l"], ["tilt", 7.4, 9.4, 12], ["hop", 10, 520, 1.4], ["spin", 10, 11.4, 1, "l"], ["squash", 11.4, 0.4, 0.14], ["wig", 12, 14, 5, 1.5]],
    snd: "hmm 1.2; whee 2.6; bonk 3.3 .35; hmm2 4.2; whee2 5.6; bonk 6.3 .35; hmm 7.6; whee 10.2; bonk 11.4 .4; tadaa 11.6 .35; heehee 13" });
  story("dx_salad_s", { name: "salad", bg: "kitchen", w: 340, gy: 1290, tune: "tune_kitchen", seed: 181, X: 512, knock: [3, 5.8, 10.1], cam: [512, [[0, 960], [7.5, 960], [8.4, 760], [9.4, 760], [10.1, 960]], 1.1],
    mods: [["hop", 2, 320, 1], ["hop", 4.5, 620, 1.3], ["spin", 4.5, 5.8, 1, "l"], ["hop", 7.5, 1800, 2.6], ["spin", 7.5, 10.1, 2, "l"], ["squash", 10.1, 0.5, 0.2], ["wig", 10.8, 13.4, 7, 1.4]],
    fx: [["fall", 2.6, 3.6, 8], ["fall", 5.2, 6.4, 14], ["fall", 8, 11, 34]], snd: "whee 2.1; plop 3 .4; whee2 4.7; plop 5.8 .45; hmm 6.6; whee 7.7; eeeek 8.4; whistle_down 9 .3; bonk 10.1 .45; ohhh 10.8; haha 13" });
  story("dx_drumstick_d", { name: "drumstick", bg: "kitchen", w: 320, gy: 1290, tune: "tune_kitchen", seed: 182,
    X: [[0, 300], [3.9, 300], [4.5, 660, "io"], [8.4, 660], [9, 300, "io"], [10.9, 300], [11.5, 660, "io"], [15, 660]],
    mods: [["tilt", 1, 1.4, -24], ["tilt", 1.5, 1.9, -24], ["tilt", 2, 2.4, -24], ["tilt", 2.5, 2.9, -24], ["tilt", 3, 3.4, -24], ["tilt", 5, 5.4, 26], ["tilt", 5.5, 5.9, 26], ["tilt", 6, 6.4, 26], ["tilt", 6.5, 6.9, 26], ["tilt", 7, 7.4, 26], ["tilt", 7.5, 7.9, 26], ["tilt", 9.5, 9.9, -24], ["tilt", 10, 10.4, -24], ["tilt", 12, 12.4, 26], ["tilt", 12.5, 12.9, 26], ["hop", 13.4, 120], ["spin", 13.4, 14, 1]],
    snd: "crunch 1.2 .3; crunch 1.7 .3; crunch 2.2 .3; crunch 2.7 .3; crunch 3.2 .3; bonk 5.2 .35; bonk 5.7 .35; bonk 6.2 .35; bonk 6.7 .35; bonk 7.2 .35; bonk 7.7 .35; heehee 8.4; crunch 9.7 .3; crunch 10.2 .3; bonk 12.2 .35; bonk 12.7 .35; tadaa 13.4 .35" });
  story("dx_avocado_a", { name: "avocado", bg: "kitchen", w: 290, gy: 1290, tune: "tune_kitchen", seed: 183, knock: [9.9], X: [[0, 512], [9.4, 512], [9.9, 620], [12, 720, "o"], [15, 720]],
    R: [[0, 0], [9.4, 0], [9.9, 90, "i"], [15, 90]], H: [[0, 0], [9.4, 0], [9.9, -60], [15, -60]], mods: [["wig", 0.6, 3, 8, 0.8], ["wig", 3, 6, 20, 0.8], ["wig", 6, 9.4, 40, 0.8], ["shake", 6, 9.4, 30, 0.8]],
    snd: "hmm 1; whee 3.6; whee2 6.4; eeeek 8.8; bonk 9.9 .45; ohhh 10.6; heehee 12.6" });
  story("dx_quiche_q", { name: "quiche", bg: "kitchen", w: 340, gy: 1290, tune: "tune_kitchen", seed: 184, X: 512,
    mods: [["stretch", 1, 6.6, -0.34], ["stretch", 7.2, 11, 0.26], ["hop", 11.6, 70], ["wig", 12.2, 14.2, 5, 1.5]],
    fx: [["tint", [[0, 0], [1, 0], [3, 0.22], [6, 0.22], [7.4, 0]], WARM], ["steam", 1.5, 7, 0, null, 30], ["tint", [[0, 0], [7, 0], [8.4, 0.2], [11, 0.2], [12.4, 0]], [150, 190, 235]]],
    snd: "oooh 1.6; whistle_up 2 .2; tadaa 4.4 .35; aaah 5.4; brrr 7.4; whistle_down 7.6 .25; awww 9; phew 10.6; heehee 12.2" });
  story("dx_loaf_l", { name: "loaf", bg: "kitchen", w: 320, gy: 1300, tune: "tune_kitchen", seed: 185, X: 512,
    S: [[0, 0.5], [1, 0.5], [3, 0.8], [6, 1.3], [9, 2.2], [11.6, 4.6, "i"], [12.6, 4.6], [13, 1, "o"], [15, 1]], mods: [["pulse", 1, 11.6, 0.025, 1.5], ["wig", 13.2, 14.6, 5, 1.5]],
    cam: [512, [[0, 960], [6, 960], [11.6, 700], [12.6, 700], [13.2, 960]], 1.1], fx: [["tint", [[0, 0], [1, 0.22], [12.4, 0.26], [13.2, 0]], WARM], ["steam", 1, 9, 0, null, 30]],
    snd: "hmm 1.2; oooh 3.4; whistle_up 5 .2; whee 6.6; uhoh 9.2; eeeek 11; pop 12.9 .7; phew 13.4" });
  story("dx_orange_o", { name: "orange", bg: "kitchen", w: 270, gy: 1290, tune: "tune_kitchen", stop: [5.2, 7.2], seed: 186, roll: 68, knock: [8.5],
    X: [[0, 180], [4.6, 720, "l"], [8.5, 760], [9.4, 760], [13, 430], [15, 430]], H: [[0, 0], [4.6, 0], [5, -70], [6.1, -900, "i"], [7.3, 420, "o"], [8.5, 0, "i"], [15, 0]],
    mods: [["squash", 8.5, 0.5, 0.2], ["hop", 8.9, 70]], snd: "whee 1.4; uhoh 4.4; whistle_down 5 .3; eeeek 5.2; boing 6.2 .6; whee2 6.6; bonk 8.5 .4; phew 9.4; heehee 12.6" });
  story("dx_banana_y", { name: "banana", bg: "kitchen", w: 300, gy: 1290, tune: "tune_kitchen", seed: 187, follow: 0.4, knock: [4.5],
    X: [[0, 200], [4.2, 430, "l"], [7.4, 820, "o2"], [10.6, 820], [15, 640]], R: [[0, 0], [4.2, 0], [4.6, -88, "o"], [10, -88], [10.6, 0, "b"], [15, 0]], H: [[0, 0], [4.4, 0], [4.6, -70], [10, -70], [10.6, 0], [15, 0]],
    mods: [["hops", 0, 4.2, 26, 2], ["wig", 0, 4.2, 6, 1], ["hops", 11, 15, 8, 2]], flip: [[10.8, 15]],
    fx: [["trail", 4.6, 7.4, 14, CRUMB]], snd: "tadaa 0.8 .3; heehee 2.4; eek 4.2; skid 4.4 .4; whee 5.2; bonk 7.4 .3; ohhh 8.4; hmm 10; phew 11.4" });
  story("dx_zucchinismoothie_z", { name: "smoothie", bg: "kitchen", w: 290, gy: 1290, tune: "tune_kitchen", seed: 188, X: 512,
    H: [[0, 0], [2, 0], [2.6, 120], [8, 120], [8.6, 0, "i"], [15, 0]], mods: [["shake", 1, 2, 5, 12], ["spin", 2, 8.4, 9], ["shake", 2, 7, 12, 5], ["squash", 8.6, 0.4, 0.14], ["wig", 8.8, 12.6, 14, 1.1], ["wig", 12.6, 14.6, 5, 1.1]],
    fx: [["wind", [[0, 0], [2, 0], [2.6, 2], [6.5, 1.6], [8.4, 0]], 900, 1250], ["sparkle", 2.4, 7, 20, [150, 210, 110]]],
    beds: [["fizz", 0.14, 2, 8]], snd: "hmm 1; whee 2.4; eeeek 4.4; whee2 6.4; bonk 8.6 .35; uhoh 9.2; ohhh 11.2; phew 13" });
  story("dx_waffle_w", { name: "waffle", bg: "kitchen", w: 320, gy: 1290, tune: "tune_kitchen", stop: [0, 2], seed: 189, X: 512, knock: [2, 4.7],
    H: [[0, -700], [2, -700], [3.3, 700, "o"], [4.7, 0, "i"], [15, 0]], mods: [["spin", 2.4, 4.7, 2, "l"], ["squash", 4.7, 0.5, 0.2], ["wig", 5.4, 7.4, 6, 1.5], ["hop", 9, 330, 1.1], ["spin", 9, 10.1, 1, "l"], ["squash", 10.1, 0.4, 0.14], ["hop", 12, 60]],
    fx: [["steam", 4.8, 9, 0, null, 26], ["sparkle", 2, 4.6, 14, CRUMB]], snd: "sizzle_loop 0.2 .2; pop 2 .8; whee 2.4; bonk 4.7 .4; tadaa 5 .35; aaah 6.6; whee2 9.1; bonk 10.1 .35; heehee 11.4" });
  story("dx_quinoa_q", { name: "quinoa", bg: "kitchen", w: 310, gy: 1290, tune: "tune_kitchen", seed: 190, follow: 0.4,
    X: [[0, 220], [1.5, 220], [2.5, 340], [3.3, 340], [4.3, 470], [5.1, 470], [6.1, 600], [6.9, 600], [7.9, 730], [8.7, 730], [10.2, 800], [15, 800]],
    mods: [["hop", 1.5, 170, 1], ["hop", 3.3, 200, 1], ["hop", 5.1, 230, 1], ["hop", 6.9, 260, 1], ["hop", 8.7, 520, 1.5], ["spin", 8.7, 10.2, 1, "l"], ["squash", 10.2, 0.4, 0.16], ["wig", 10.8, 13, 6, 1.4]],
    fx: [["pop", 0.5, 1.5, 220, 1270, 46], ["pop", 2.3, 3.3, 340, 1270, 50], ["pop", 4.1, 5.1, 470, 1270, 54], ["pop", 5.9, 6.9, 600, 1270, 58], ["pop", 7.5, 8.7, 730, 1270, 80], ["steam", 0, 9, 0, 100, 20]],
    beds: [["bubbles", 0.14, 0, 9]], snd: "pop 1.5 .5; whee 1.7; pop 3.3 .5; pop 5.1 .55; heehee 5.6; pop 6.9 .55; pop 8.7 .75; whee2 9; bonk 10.2 .35; yaaay 11" });
  story("dx_onion_o", { name: "onion", bg: "kitchen", w: 300, gy: 1290, tune: "tune_rainy", seed: 191, X: 512, S: [[0, 0.8], [3, 1.0], [8, 1.3], [15, 1.3]],
    mods: [["wig", 0.6, 3, 4, 1.2], ["wig", 10.6, 13.6, 7, 1.5]],
    fx: [["fog", [[0, 0], [2.4, 0], [4, 0.3], [6, 0.5], [8.6, 0.72], [9.8, 0.72], [10.4, 0]]], ["splat", 3.2, [170, 210, 240]], ["splat", 6.2, [170, 210, 240]], ["splat", 8.2, [170, 210, 240]]],
    snd: "hmm 1.2; uhoh 3; drip 3.3 .6; awww 4.8; drip 6.3 .6; ohhh 7; drip 8.3 .6; skid 9.9 .35; phew 10.6; heehee 12" });
  story("dx_hotcrossbun_h", { name: "hot cross bun", bg: "kitchen", w: 330, gy: 1290, tune: "tune_kitchen", seed: 192, X: [[0, 400], [9.4, 400], [13.4, 680, "l"], [15, 680]],
    S: [[0, 0.7], [1.5, 0.7], [7.4, 1.25], [15, 1.25]], mods: [["pulse", 1.5, 7.4, 0.03, 1.2], ["hop", 8, 90], ["hops", 9.4, 13.4, 26, 1.5], ["wig", 9.4, 13.4, 6, 0.75]],
    fx: [["tint", [[0, 0], [1.2, 0.3], [7, 0.3], [8.4, 0]], WARM], ["glow", [[0, 0], [1.5, 0.7], [7, 0.7], [8.4, 0]], 260, [255, 170, 60]], ["steam", 7.4, 12, 0, null, 24], ["sparkle", 7.6, 9, 14]],
    snd: "hmm 1; oooh 3; whistle_up 5 .2; aaah 6.2; tadaa 7.6 .4; yaaay 8.2; heehee 10.6; haha 13" });
  story("dx_egg_e", { name: "egg", bg: "kitchen", w: 290, gy: 1290, tune: "tune_sneaky", seed: 193, X: 512,
    H: [[0, 70], [3, -110], [4.4, -110], [6, 70], [7, 70], [9, -135], [10.6, -135], [12, 50], [15, 50]], S: [[0, 0.9], [3, 1.08], [4.4, 1.08], [6, 0.9], [7, 0.9], [9, 1.1], [10.6, 1.1], [12, 0.92], [15, 0.92]],
    mods: [["wig", 0.4, 3, 7, 1.4], ["wig", 3, 4.4, 14, 1.8], ["wig", 4.4, 6, 7, 1.4], ["wig", 7, 9, 8, 1.4], ["wig", 9, 10.6, 24, 2], ["wig", 10.6, 12, 7, 1.4], ["hop", 12.6, 40]],
    snd: "hmm 1.4; uhoh 3.2; phew 5.4; hmm2 7.4; eeeek 9.2; uhoh2 10; phew2 12; heehee 13.6" });
  story("dx_friedeggs_8", { name: "fried eggs", bg: "kitchen", w: 330, gy: 1290, tune: "tune_kitchen", seed: 194,
    X: [[0, 300], [2, 700, "o"], [3.6, 380, "o"], [5, 760, "o"], [6.6, 300, "o"], [8, 640, "o"], [9.6, 360, "o"], [11.4, 512, "o"], [15, 512]],
    mods: [["hops", 0.4, 11.4, 34, 2.2], ["wig", 0.4, 11.4, 9, 1.1], ["spin", 5, 6.6, 1], ["spin", 9.6, 11.4, -1], ["wig", 12, 14.4, 5, 1.5]],
    fx: [["tint", [[0, 0.16], [11.4, 0.16], [13, 0]], WARM], ["steam", 0, 12, 0, 100, 44], ["trail", 0.4, 11.4, 40, [255, 240, 190], 60]],
    beds: [["sizzle_loop", 0.24, 0, 11.6]], snd: "eek 0.8; whee 2.4; eek2 4; whee2 5.4; haha 7.4; eeeek 9.8; phew 12; heehee 13.6" });
  story("dx_toast_2", { name: "toast", bg: "kitchen", w: 300, gy: 1290, tune: "tune_kitchen", stop: [0.8, 2.3], seed: 195, X: 512, knock: [4.6, 7.8],
    R: [[0, 0], [2.2, 0], [4.6, 540, "l"], [7, 540], [7.8, 720, "l"], [15, 720]], mods: [["stretch", 0.8, 2.3, 0.3], ["hop", 2.2, 1700, 2.4], ["squash", 4.6, 0.5, 0.2], ["wig", 5.2, 6.6, 5, 1.5], ["hop", 7, 300, 0.8], ["squash", 7.8, 0.4, 0.14], ["wig", 8.6, 10.6, 6, 1.5], ["hop", 12, 60]],
    cam: [512, [[0, 960], [2.2, 960], [2.8, 760], [4, 760], [4.6, 960]], 1.1], fx: [["sparkle", 2.2, 3, 10, CRUMB], ["fall", 2.4, 5, 16, CRUMB, 6]],
    snd: "hmm 1; pop 2.2 .8; whee 2.5; whistle_down 3.6 .3; bonk 4.6 .4; uhoh 5.2; hmm2 6.2; whee2 7.1; bonk 7.8 .35; tadaa 8 .35; yaaay 9" });
  story("dx_xiaolongbao_x", { name: "xiao long bao", bg: "cafe", w: 340, gy: 1300, tune: "tune_floaty", stop: [9, 10.2], seed: 196, knock: [9.6],
    X: [[0, 400], [4, 420], [7, 660], [9, 560], [15, 560]], H: [[0, 0], [2, 0], [4, 270, "io"], [9, 250], [9.6, 0, "i"], [15, 0]], B: [[0, 0], [3, 0], [4, 1], [9, 1], [9.2, 0]], bob: [14, 0.8],
    mods: [["wig", 4, 9, 5, 0.6], ["squash", 9.6, 0.5, 0.24], ["wig", 10.4, 12.4, 5, 1.4]],
    fx: [["dust", 2, 400, 1290, 20, 160, WHITE, 60], ["trail", 2, 9, 70, WHITE, -70], ["steam", 2, 9, 0, 140, 40]],
    beds: [["kettle", 0.05, 2, 9]], snd: "hmm 1; oooh 2.6; whee 4.4; aaah 6.6; uhoh 9; plop 9.6 .6; ohhh 10.4; heehee 12.4" });
  story("dx_eclair_e", { name: "eclair", bg: "cafe", w: 340, gy: 1300, tune: "tune_sneaky", seed: 197,
    X: [[0, 320], [4, 320], [4.8, 540, "o"], [7.8, 540], [8.6, 740, "o"], [11.6, 740], [12.6, 420, "o"], [15, 420]], mods: [["hops", 4, 4.8, 18, 4], ["hops", 7.8, 8.6, 18, 4], ["hops", 11.6, 12.6, 24, 4], ["stretch", 2.4, 4, 0.1], ["stretch", 6.6, 7.8, 0.1], ["stretch", 10.4, 11.6, 0.1]],
    fx: [["spot", [[0, -300], [3.4, 320], [5, 320], [7.2, 540], [9, 540], [11, 740], [12.8, 740], [14.8, 420]], 1220, 0.62, 200, [255, 232, 130]]],
    snd: "aaah 1; uhoh 3.4; zip 4 .3; phew 5; uhoh2 7.2; zip 7.8 .3; hmm 9; eek 11; zip 11.6 .3; ohhh 14.2" });
  story("dx_muffin_m", { name: "muffin", bg: "cafe", w: 320, gy: 1300, tune: "tune_snowy", seed: 198,
    X: [[0, 512], [1.6, 512], [2.2, 360, "o"], [3.4, 360], [4, 660, "o"], [5.2, 660], [5.8, 440, "o"], [6.8, 440], [7.4, 620, "o"], [8.4, 620], [9.2, 512, "o"], [15, 512]],
    mods: [["tilt", 1.6, 2.4, -8], ["tilt", 3.4, 4.2, 8], ["tilt", 5.2, 6, -8], ["tilt", 6.8, 7.6, 8], ["hop", 10, 90], ["wig", 10.8, 13.4, 5, 1.5]],
    fx: [["snow", 0, 15, 0.9], ["hat", 8.6, null, "snow"], ["sparkle", 9.2, 11, 16, WHITE]],
    snd: "oooh 1; plop 2.3 .3; plop 4.1 .3; heehee 4.6; plop 5.9 .3; plop 7.5 .3; tadaa 9.4 .35; yaaay 10" });
  story("dx_croissant_c", { name: "croissant", bg: "cafe", w: 330, gy: 1300, tune: "tune_sneaky", seed: 199,
    X: [[0, 640], [3.2, 640], [4.2, 500, "o"], [7.2, 500], [8.2, 380, "o"], [11.2, 380], [12.4, 235, "o"], [15, 235]], S: [[0, 1], [11.2, 1], [12.4, 0.74], [15, 0.74]],
    mods: [["hops", 3.2, 4.2, 10, 5], ["hops", 7.2, 8.2, 10, 5], ["hops", 11.2, 12.4, 10, 5], ["squash", 2.6, 0.6, 0.16], ["squash", 6.6, 0.6, 0.16], ["wig", 13, 14.6, 3, 1.5]],
    fx: [["shadow", 2, 1.3], ["shadow", 6, 1.3], ["shadow", 10, 1.3]],
    snd: "hmm 1; gust 2 .25; eek 2.6; gust 6 .25; eek2 6.6; uhoh 8.6; gust 10 .3; eeeek 10.6; zip 11.2 .3; phew 13.4" });
  story("dx_udon_u", { name: "udon", bg: "cafe", w: 330, gy: 1300, tune: "tune_bouncy2", stop: [3, 8.4], seed: 200, X: 512, knock: [8.6],
    H: [[0, 0], [3, 0], [3.6, 60], [5.2, 1750, "i"], [7.6, 1750], [8.6, 0, "i"], [15, 0]], mods: [["stretch", 2.6, 5.2, -0.5], ["shake", 2.6, 3.6, 4, 14], ["squash", 8.6, 0.6, 0.26], ["wig", 9.4, 12.6, 9, 1.3]],
    cam: [512, [[0, 970], [3.6, 970], [4.6, 760], [7.8, 760], [8.6, 970]], 1.1], fx: [["dust", 8.6, 512, 1290, 16, 260, [250, 240, 215]]],
    snd: "hmm 1.4; uhoh 2.8; whistle_up 3.2 .45; eeeek 3.8; hmm2 6.4; whistle_down 7.6 .35; plop 8.6 .65; ohhh 9.4; heehee 12.4" });
  story("dx_dimsum_d", { name: "dim sum", bg: "cafe", w: 340, gy: 1300, tune: "tune_sneaky", seed: 201,
    X: [[0, 330], [4.4, 330], [4.5, 700], [9, 700], [9.1, 512], [15, 512]], S: [[0, 1], [9, 1], [9.1, 1.35], [15, 1.35]], mods: [["wig", 1.6, 3, 5, 1.6], ["wig", 6.2, 7.6, 5, 1.6], ["wig", 11, 13.6, 5, 1.6]],
    fx: [["fog", [[0, 0.9], [1, 0.9], [1.8, 0.12], [3, 0.12], [3.8, 0.95], [5.2, 0.95], [6, 0.12], [7.6, 0.12], [8.4, 0.95], [9.8, 0.95], [10.8, 0.05], [15, 0.05]]], ["steam", 0, 15, 0, null, 30]],
    beds: [["kettle", 0.04, 0, 10]], snd: "hmm 1.8; heehee 2.6; oooh 4; pop 6 .4; hmm2 6.6; uhoh 8.4; pop 10.8 .5; haha 11.4" });
  story("dx_sushi_s", { name: "sushi", bg: "cafe", w: 340, gy: 1300, tune: "tune_race", seed: 202,
    X: [[0, -280], [0.6, -280], [3.4, 1300, "l"], [3.5, -300], [5.3, 1300, "l"], [5.4, -300], [6.6, 1300, "l"], [6.7, -300], [7.6, 1300, "l"], [7.7, -300], [8.4, 1300, "l"], [8.5, -300], [11.6, 512, "o2"], [15, 512]],
    mods: [["tilt", 3.5, 8.4, 7], ["wig", 11.8, 14.4, 12, 1.1]], fx: [["wind", [[0, 0.6], [3.4, 1], [8.4, 2.4], [10, 1], [11.6, 0]], 1050, 1280], ["trail", 3.5, 11, 40, [250, 250, 250], 10]],
    snd: "hmm 1.4; whee 3.8; zoom_away 5.4 .3; eeeek 6; zoom_away 6.7 .35; zoom_away 7.7 .35; whee2 8.6; skid 10.4 .3; uhoh 11.8; phew 13.6" });
  story("dx_pretzel_3", { name: "pretzel", bg: "cafe", w: 320, gy: 1300, tune: "tune_bouncy3", seed: 203, follow: 0.3,
    X: [[0, 260], [8.2, 740, "l"], [9, 640], [15, 640]], mods: [["spin", 1, 2, 1], ["hop", 1, 90, 1], ["spin", 3, 4, -1], ["hop", 3, 90, 1], ["spin", 5, 6.6, 2], ["hop", 5, 190, 1.6], ["spin", 7, 8, -1], ["hop", 7, 110, 1], ["tilt", 9.6, 11.6, 34], ["hop", 12.2, 70], ["wig", 12.8, 14.4, 5, 1.5]],
    fx: [["sparkle", 5, 6.6, 14], ["sparkle", 9.6, 12, 22], ["fall", 9.6, 11.6, 14, PINK, 9]],
    snd: "whee 1.1; heehee 3.1; whee2 5.2; oooh 7; tadaa 9.6 .4; yaaay 10.4; aaah 12.4" });
  story("dx_fruit_f", { name: "fruit", bg: "diningtable", w: 330, gy: 1300, tune: "tune_bouncy1", stop: [8.2, 10.6], seed: 204, knock: [10.6],
    X: [[0, 400], [3, 700], [10.4, 730], [10.9, 540, "o"], [15, 540]], mods: [["hops", 0, 3, 14, 2], ["tilt", 3.2, 5, 14], ["tilt", 5.6, 8, 27], ["tilt", 8.4, 10.6, 40], ["shake", 8.6, 10.4, 5, 12], ["hop", 10.5, 120], ["wig", 11.2, 13.6, 6, 1.5]],
    snd: "hmm 1.6; uhoh 3.4; ohhh 5.8; eeeek 8.6; uhoh2 9.6; boing 10.5 .35; phew 11.2; heehee 13.4" });
  story("dx_yoghurt_y", { name: "yoghurt", bg: "diningtable", w: 320, gy: 1300, tune: "tune_snowy", seed: 205, X: 560,
    mods: [["shake", 0.3, 7.8, 5, 11], ["pulse", 8.6, 10.6, 0.03, 1], ["hop", 11.4, 70], ["wig", 12, 14.2, 5, 1.5]],
    fx: [["tint", [[0, 0.4], [6.4, 0.4], [9, 0]], [215, 232, 255]], ["sparkle", 0.3, 7, 26, WHITE], ["spot", [[0, 1300], [5.6, 1300], [8.4, 560, "o"], [15, 560]], 1180, [[0, 0], [5.6, 0], [6.6, 0.6], [15, 0.6]], 230, [255, 232, 130]], ["puddle", 560, 8.6, 11, 200], ["dust", 9, null, 0, 4, 40, WATER, -60], ["dust", 10, null, 0, 4, 40, WATER, -60]],
    snd: "brrr 0.6; brrr 3; hmm 5; oooh 6.8; drip 9 .5; aaah 9.4; drip 10 .5; phew 11.4; heehee 13" });
  story("dx_teapot_t", { name: "teapot", bg: "diningtable", w: 340, gy: 1300, tune: "tune_kitchen", stop: [7.2, 9], seed: 206, X: 540, knock: [7.4, 12.2],
    H: [[0, 0], [7.4, 0], [8.4, 1750, "o"], [9.6, 1750], [12.2, 0, "l"], [15, 0]], cam: [512, [[0, 970], [7.4, 970], [8, 760], [10.4, 760], [12.2, 970]], 1.1],
    mods: [["shake", 2.4, 4.6, 4, 12], ["shake", 4.6, 7.4, 10, 15], ["pulse", 4.6, 7.4, 0.04, 6], ["wig", 9.6, 12.2, 10, 0.8], ["squash", 12.2, 0.4, 0.14]],
    fx: [["steam", 0.5, 4.6, 120, -90, 16], ["steam", 4.6, 7.4, 120, -90, 40], ["dust", 7.4, 540, 1290, 40, 420, WHITE, 60], ["steam", 7.4, 8.4, 0, 140, 30]],
    snd: "hmm 1.4; uhoh 3.6; kettle 4.8 .4; eeeek 6.6; pop 7.4 .7; whee 7.6; whistle_down 9.8 .3; aaah 10.6; bonk 12.2 .35; phew 12.8" });
  story("dx_jamjar_j", { name: "jam jar", bg: "diningtable", w: 290, gy: 1300, tune: "tune_bouncy2", seed: 207, X: [[0, 480], [15, 600]], knock: [8, 9.6],
    mods: [["pulse", 1, 2, 0.04, 3], ["hop", 2, 110, 0.6], ["pulse", 3.4, 4.5, 0.05, 3], ["hop", 4.5, 190, 0.8], ["pulse", 6.4, 8, 0.07, 4], ["shake", 6.4, 8, 5, 12], ["hop", 8, 600, 1.6], ["spin", 8, 9.6, 1, "l"], ["squash", 9.6, 0.4, 0.16], ["wig", 10.4, 13, 6, 1.5]],
    fx: [["sparkle", 2, 2.6, 8, [240, 90, 110]], ["sparkle", 4.5, 5.2, 12, [240, 90, 110]], ["sparkle", 8, 9, 26, [240, 90, 110]], ["flash", 8]],
    snd: "hmm 1; pop 2 .5; eek 2.1; hmm2 3.4; pop 4.5 .6; eek2 4.6; uhoh 6.6; pop 8 .9; eeeek 8.1; bonk 9.6 .35; phew 10.4; haha 12.6" });
  story("dx_cup_c", { name: "cup", bg: "diningtable", w: 330, gy: 1300, tune: "tune_floaty", seed: 208, X: 540, knock: [8],
    mods: [["squash", 2.5, 0.4, 0.07], ["squash", 5, 0.4, 0.1], ["hop", 8, 330, 0.9], ["shake", 8.9, 9.8, 6, 12], ["wig", 10.4, 12.6, 5, 1.4]],
    fx: [["drop", 2.5, 0, -60], ["drop", 5, 0, -60], ["drop", 8, 0, -60], ["ring", 2.5, 540, 1160, 90, 0.3], ["ring", 5, 540, 1160, 110, 0.3], ["steam", 0, 7.6, 0, null, 18]],
    snd: "aaah 1; drip 2.5 .7; hmm 3; drip 5 .7; hmm2 5.6; drip 8 .8; eeeek 8.05; boing 8 .35; uhoh 9.2; phew 10.6; heehee 12.6" });
  story("dx_cat_c", { name: "cat", bg: "livingroom", w: 340, gy: 1320, tune: "tune_sneaky", seed: 209,
    X: [[0, 320], [2.9, 320], [3.6, 640, "o"], [5.9, 640], [6.6, 360, "o"], [8.9, 360], [9.6, 660, "o"], [11.2, 660], [15, 660]], flip: [[5.9, 8.9]],
    mods: [["hop", 2.9, 110, 0.7], ["hop", 5.9, 110, 0.7], ["hop", 8.9, 110, 0.7], ["tilt", 2, 2.8, 8], ["spin", 11.6, 12.6, 1], ["wig", 12.8, 14.6, 8, 1.5]],
    fx: [["spot", [[0, 700], [3.1, 700], [3.4, 300, "o"], [6.1, 300], [6.4, 720, "o"], [9.1, 720], [9.4, 400, "o"], [10.9, 400], [11.2, 660, "o"], [15, 660]], [[0, 1290], [10.9, 1290], [11.2, 1150, "o"], [15, 1150]], 0.75, 85, [255, 240, 150]], ["glow", [[0, 0], [11.1, 0], [11.3, 0.7], [15, 0.7]], 150, [255, 240, 150]]],
    snd: "hmm 1.4; whee 3; hmm2 4.4; whee2 6; uhoh 7.6; whee 9; pop 11.2 .4; eek 11.4; hmm 12.8; heehee 14" });
  story("dx_nachos_n", { name: "nachos", bg: "livingroom", w: 330, gy: 1320, tune: "tune_sneaky", stop: [4, 11.4], seed: 210, knock: [1.9, 2.9, 3.9, 10.4],
    X: [[0, 220], [1.5, 220], [1.9, 300], [2.5, 300], [2.9, 380], [3.5, 380], [3.9, 460], [5.6, 460], [9.4, 640, "l"], [10, 640], [10.4, 720], [15, 720]],
    mods: [["hop", 1.5, 90, 0.4], ["hop", 2.5, 90, 0.4], ["hop", 3.5, 90, 0.4], ["squash", 4.2, 1.2, 0.14], ["stretch", 5.6, 9.4, 0.1], ["hops", 5.6, 9.4, 7, 2], ["hop", 10, 110, 0.4], ["shake", 10.5, 11.2, 4, 14], ["wig", 12, 14.4, 5, 1.4]],
    fx: [["dust", 1.9, null, 0, 8, 200, [240, 200, 90]], ["dust", 2.9, null, 0, 8, 200, [240, 200, 90]], ["dust", 3.9, null, 0, 8, 200, [240, 200, 90]], ["dust", 10.4, null, 0, 26, 380, [240, 200, 90]]],
    snd: "crunch 1.9 .6; crunch 2.9 .6; crunch 3.9 .65; uhoh 4.4; hmm 6; hmm2 8.2; crunch 10.4 .95; eeeek 10.5; ohhh 12; haha 13.6" });
  story("dx_xmaspudding_x", { name: "Christmas pudding", bg: "livingroom", w: 340, gy: 1320, tune: "tune_snowy", seed: 211, X: 512,
    S: [[0, 1], [5, 1], [6, 1.15, "b"], [15, 1.15]], mods: [["pulse", 6, 12, 0.025, 1], ["hop", 12.6, 70], ["wig", 13.2, 14.6, 4, 1.5]],
    fx: [["dark", [[0, 0], [1.6, 0], [3.6, 0.78], [15, 0.78]]], ["blink", 4.2, 6, 2, 200, [90, 150, 255]], ["glow", [[0, 0], [5.6, 0], [6.4, 0.95], [15, 0.95]], 230, [90, 150, 255]], ["sparkle", 6, 15, 46, [170, 200, 255]], ["steam", 6, 15, 0, null, 20]],
    snd: "hmm 2; oooh 4.2; sparkle 4.2 .3; tadaa 6 .4; aaah 8; sparkle 9 .25; yaaay 11; heehee 13" });
  story("dx_popcorn_7", { name: "popcorn", bg: "livingroom", w: 310, gy: 1320, tune: "tune_bouncy3", seed: 212, X: [[0, 440], [15, 600]], knock: [9.9], cam: [512, [[0, 990], [7.2, 990], [8, 780], [9.2, 780], [9.9, 990]], 1.1],
    mods: [["pulse", 0.6, 1.5, 0.04, 4], ["hop", 1.5, 160, 0.8], ["hop", 3.2, 320, 1], ["hop", 5, 560, 1.3], ["pulse", 6.4, 7.2, 0.06, 5], ["hop", 7.2, 1800, 2.7], ["spin", 7.2, 9.9, 2, "l"], ["squash", 9.9, 0.5, 0.2], ["wig", 10.6, 13.2, 6, 1.5]],
    fx: [["dust", 1.5, null, 0, 6, 220, [255, 250, 225], 60], ["dust", 3.2, null, 0, 10, 280, [255, 250, 225], 60], ["dust", 5, null, 0, 14, 340, [255, 250, 225], 60], ["dust", 7.2, null, 0, 30, 480, [255, 250, 225], 60], ["fall", 7.6, 10.4, 30, [255, 250, 225], 9]],
    snd: "pop 1.5 .5; pop 3.2 .55; whee 3.4; pop 5 .65; whee2 5.3; uhoh 6.6; pop 7.2 .9; eeeek 7.5; whistle_down 8.8 .3; bonk 9.9 .4; phew 10.6; haha 12.8" });
  story("dx_tomatoes_t", { name: "tomatoes", bg: "playroom", w: 290, gy: 1310, tune: "tune_bouncy1", seed: 213, knock: [11.7], cam: [512, [[0, 940], [8, 940], [9, 740], [11, 740], [11.7, 940]], 1.1],
    X: [[0, 330], [1, 330], [2.4, 690, "l"], [2.8, 690], [4.2, 330, "l"], [4.6, 330], [6, 690, "l"], [6.4, 690], [7.8, 330, "l"], [8.4, 330], [11.7, 620, "l"], [15, 620]],
    mods: [["hop", 1, 520, 1.4], ["hop", 2.8, 520, 1.4], ["hop", 4.6, 520, 1.4], ["hop", 6.4, 520, 1.4], ["spin", 1, 2.4, 1, "l"], ["spin", 2.8, 4.2, -1, "l"], ["spin", 4.6, 6, 1, "l"], ["spin", 6.4, 7.8, -1, "l"], ["hop", 8.4, 1900, 3.3], ["spin", 8.4, 11.7, 3, "l"], ["squash", 11.7, 0.5, 0.22], ["wig", 12.4, 14.4, 7, 1.4]],
    snd: "whee 1.2; plop 2.4 .3; plop 4.2 .3; heehee 4.8; plop 6 .3; whee2 6.6; plop 7.8 .3; uhoh 8.4; eeeek 9; whistle_down 10.4 .3; bonk 11.7 .45; phew 12.6" });
  story("dx_liquorice_9", { name: "liquorice", bg: "playroom", w: 300, gy: 1310, tune: "tune_bouncy2", seed: 214, roll: 92, follow: 0.4,
    X: [[0, -220], [4.6, 560, "l"], [7, 800, "l"], [7.6, 800], [12, 330, "io"], [15, 330]], mods: [["loop", 4.6, 7, 190, 1], ["wig", 12.2, 14.6, 10, 1.2]],
    snd: "whee 1.4; hmm 3.4; whee2 5; eeeek 5.8; tadaa 7.2 .35; haha 9; uhoh 12.2; phew 13.6" });
  /*STORIES*/
  /* ---------------------------------------------------------------- loading */
  var IMG = {}, AC = null, BUF = {};
  function loadImg(src) { if (!IMG[src]) IMG[src] = new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { delete IMG[src]; rej(new Error("picture " + src)); }; i.src = src; }); return IMG[src]; }
  function actx() { if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (C) { try { AC = new C(); } catch (e) { AC = null; } } } if (AC && AC.state !== "running" && AC.state !== "closed") { try { AC.resume(); } catch (e) {} } return AC; }
  function loadSnd(n) {
    var a = actx(); if (!a) return Promise.resolve(null);
    if (!BUF[n]) { BUF[n] = fetch(BASE + "snd/" + n + ".mp3?v=" + VER).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (res, rej) { var p = a.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); }); BUF[n].catch(function () { delete BUF[n]; }); }
    return BUF[n].catch(function () { return null; });
  }
  function sounds(def) { var n = { scribble: 1 }; (def.music || []).concat(def.beds || [], def.cues || []).forEach(function (c) { n[c[0]] = 1; }); return Object.keys(n); }

  /* ---------------------------------------------------------------- the player */
  var css = document.createElement("style");
  css.textContent = "#mkplay{position:fixed;inset:0;z-index:1000;background:#000;display:flex;align-items:center;justify-content:center}#mkplay.off,#mkplay .mkend.off{display:none}" +
    "#mkplay canvas{width:100%;height:100%;object-fit:contain;background:#000}#mkplay.done,#mkplay.done canvas{background:#bbddf8}" +
    "#mkplay .mkx{position:absolute;left:max(14px,env(safe-area-inset-left));top:max(14px,env(safe-area-inset-top))}" +
    "#mkplay .mkend{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;gap:30px;padding:0 16px max(26px,calc(env(safe-area-inset-bottom) + 12px))}" +
    "#mkplay .mkend .shc{flex:none}#mkplay .mkend .shc.big{width:92px;height:92px;border-radius:50%}#mkplay .shc:active{transform:translateY(4px)}";
  document.head.appendChild(css);
  var NAVY = "#081130";
  var ICO = {
    close: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="' + NAVY + '" stroke-width="3.2" stroke-linecap="round"/></svg>',
    replay: '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M5 12a7 7 0 1 1 2.2 5.1" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M4 7v5.4h5.4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true"><path d="M12 15V4M7.5 8.2L12 3.8l4.5 4.4M5 13v5.5A1.5 1.5 0 0 0 6.500 20h11a1.5 1.5 0 0 0 1.5-1.5V13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var P = null;   /* what is playing: {key, film, raf, t0, nodes, rec, file, ended} */
  function build() {
    if (G("mkplay")) return;
    var w = document.createElement("div"); w.id = "mkplay"; w.className = "off";
    w.innerHTML = '<canvas id="mkcv" width="' + W + '" height="' + H + '"></canvas><button type="button" class="round mkx" aria-label="Close">' + ICO.close + "</button>" +
      '<div class="mkend off" id="mkend"><button type="button" class="shc" id="mkagain" aria-label="Watch again">' + ICO.replay + '</button><button type="button" class="shc big keep" id="mkshare" aria-label="Share my film">' + ICO.share + "</button></div>";
    document.body.appendChild(w);
    w.querySelector(".mkx").onclick = stop; G("mkagain").onclick = function () { if (P) start(P); };
    G("mkshare").onclick = function () { var M = window.__mimFilms; if (P && P.file && M && M.share) M.share(P.file); else if (P && P.file) save(P.file); };
  }
  function save(f) { var u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name || "step-by-draw-film.mp4"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  function quiet(p) { (p.nodes || []).forEach(function (n) { try { n.stop(); } catch (e) {} }); p.nodes = []; if (p.raf) cancelAnimationFrame(p.raf); p.raf = 0; if (p.rec) { var r = p.rec; p.rec = null; r.keep = false; try { r.mr.stop(); } catch (e) {} } }
  function stop() { if (P) quiet(P); P = null; var w = G("mkplay"); if (w) { w.classList.add("off"); w.classList.remove("done"); } }
  function sound(p, when) {
    var a = AC, def = p.film.def; if (!a || !p.snd) return; var out = a.createGain(); out.gain.value = 0.85; var lim = a.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; out.connect(lim); lim.connect(a.destination); if (p.dest) lim.connect(p.dest); p.nodes.push({ stop: function () { try { out.disconnect(); lim.disconnect(); } catch (e) {} } });
    function one(name, t, gain, off, dur, rate, loop, fo) {
      var b = p.snd[name]; if (!b) return; var s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = !!loop; if (rate) s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(out);
      if (fo && dur) { g.gain.setValueAtTime(gain, when + t + dur - 0.06); g.gain.linearRampToValueAtTime(0, when + t + dur); }
      try { if (dur) s.start(when + t, off || 0, dur); else s.start(when + t, off || 0); } catch (e) {} p.nodes.push(s);
    }
    (def.music || []).forEach(function (m) { one(m[0], m[1], m[3], m[1], m[2] - m[1], 0, false, m[2] < DUR); });
    (def.beds || []).forEach(function (m) { var a0 = m[2] || 0, a1 = m[3] == null ? DUR : m[3]; one(m[0], a0, m[1], 0, a1 - a0, 0, true, true); });
    (def.cues || []).forEach(function (c) { one(c[0], c[1], c[2] * 0.9, 0, 0, c[3] ? 1.19 : 0); });
    one("scribble", DUR + 0.02, 0.9);   /* the end page's pencil scribble */
  }
  function record(p) {
    var cv = G("mkcv"); if (p.file || !window.MediaRecorder || !cv.captureStream || !AC) return;
    var st, ty = "", mr, types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    try { st = cv.captureStream(30); p.dest = AC.createMediaStreamDestination(); p.dest.stream.getAudioTracks().forEach(function (tr) { st.addTrack(tr); }); } catch (e) { p.dest = null; return; }
    for (var i = 0; i < types.length; i++) { try { if (MediaRecorder.isTypeSupported(types[i])) { ty = types[i]; break; } } catch (e) {} }
    try { mr = ty ? new MediaRecorder(st, { mimeType: ty, videoBitsPerSecond: 5000000 }) : new MediaRecorder(st); } catch (e) { p.dest = null; return; }
    var R = { mr: mr, ch: [], keep: false }; mr.ondataavailable = function (e) { if (e.data && e.data.size) R.ch.push(e.data); };
    mr.onstop = function () {
      st.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} }); if (!R.keep || !R.ch.length) return;
      var mt = (mr.mimeType || ty || "video/webm").split(";")[0], name = "step-by-draw-" + p.film.def.name + (/mp4/.test(mt) ? ".mp4" : ".webm"), blob = new Blob(R.ch, { type: mt });
      try { p.file = new File([blob], name, { type: mt }); } catch (e) { p.file = blob; p.file.name = name; }
    };
    try { mr.start(250); p.rec = R; } catch (e) { p.dest = null; }
  }
  function start(p) {
    quiet(p); p.ended = false; var w = G("mkplay"), g = G("mkcv").getContext("2d"); w.classList.remove("done"); G("mkend").classList.add("off");
    actx(); p.dest = null; record(p);
    var when = AC ? AC.currentTime + 0.12 : 0, t0 = performance.now() + 120; sound(p, when);
    function tick() {
      if (P !== p) return; var t = AC && AC.state === "running" ? AC.currentTime - when : (performance.now() - t0) / 1000;
      if (t < 0) t = 0;
      if (t < DUR) p.film.render(g, t);
      else { /* 8 Dec 2026: straight to the end page. The film no longer fades out over it, so the drawing never shows on the end page. */ g.globalAlpha = 1; g.drawImage(p.end, 0, 0, W, H); }
      if (t >= DUR + END) { finish(p); return; }
      p.raf = requestAnimationFrame(tick);
    }
    p.raf = requestAnimationFrame(tick);
  }
  function finish(p) {
    p.raf = 0; p.ended = true; if (p.rec) { var r = p.rec; p.rec = null; r.keep = true; try { r.mr.stop(); } catch (e) {} }
    var w = G("mkplay"); if (w && P === p) { w.classList.add("done"); G("mkend").classList.remove("off"); }
  }
  /* src: the child's cut-out drawing, as a Blob, an address or a picture */
  function play(key, src) {
    var def = FILMS[key]; if (!def) return Promise.reject(new Error("no kit film"));
    build(); stop(); actx();
    var w = G("mkplay"); w.classList.remove("off"); var g = G("mkcv").getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    var url = null, sp; if (src && typeof src !== "string" && !(src instanceof HTMLElement)) { url = URL.createObjectURL(src); sp = loadOnce(url); } else if (typeof src === "string") sp = loadOnce(src); else sp = Promise.resolve(src);
    var names = sounds(def), p = { key: key, nodes: [] }; P = p;
    return Promise.all([loadImg(BASE + "bg/" + def.bg + ".jpg?v=" + VER), sp, loadImg(BASE + "end.jpg?v=" + VER), Promise.all(names.map(loadSnd))]).then(function (r) {
      if (P !== p) return; p.film = new Film(def, r[0], trim(r[1])); p.end = r[2]; p.snd = {}; names.forEach(function (n, i) { if (r[3][i]) p.snd[n] = r[3][i]; });
      start(p);
    }).catch(function (e) { if (P === p) stop(); throw e; });
  }
  function loadOnce(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error("drawing")); }; i.src = src; }); }
  /* the cut-out is trimmed to the drawing itself, so see-through edges do not change its size */
  function trim(img) {
    try {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(1, 900 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
      var x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height); var d = x.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1, i, j;
      for (j = 0; j < c.height; j++) for (i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
      if (x1 < x0 || (x0 === 0 && y0 === 0 && x1 === c.width - 1 && y1 === c.height - 1)) return c;
      var o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
    } catch (e) { return img; }
  }
  /* the Make it move button on a photo in My drawings */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest(".mdxmim"); if (!b) return;
    var k = b.getAttribute("data-key"); if (!k || !FILMS[k]) return;
    var vw = b.closest(".mdview"), im = vw && vw.querySelector("img"); if (!im || !im.src) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); play(k, im.src).catch(function () {});
  }, true);
  window.__mimKit = {
    films: FILMS, has: function (k) { return !!FILMS[k]; }, play: play, stop: stop,
    /* for checks: draw one moment of a film into a canvas */
    _frame: function (key, bg, sprite, t, cv) { var f = new Film(FILMS[key], bg, trim(sprite)); f.render(cv.getContext("2d"), t); return f; },
    _state: function () { return P; }
  };
})();
