/* 6 Dec 2026: Make it move "kit" films.
   A kit film is put together on the device: one real-looking place photo, the child's own photographed drawing
   (cut out of its paper, moved as ONE piece, never redrawn), and the shared sound kit (vidIQ tunes, sound effects and
   wordless voices). Nothing leaves the device. 15 seconds, then the Step by Draw end page with watch-again and share.
   Films are in FILMS below; each one says where the drawing is at every moment (pose), where the camera is (cam),
   what the place does (bubbles, darkness, a current, an ink cloud) and which sounds play when.
   A drawing without a kit film keeps its earlier Make it move. */
(function () {
  "use strict";
  var W = 720, H = 1280, DUR = 15, END = 2.6, TAU = Math.PI * 2, BASE = "mim-kit/", VER = "2";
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
    g.scale((p.sx == null ? 1 : p.sx) * k, (p.sy == null ? 1 : p.sy) * k);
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
      F.puffs.push({ t0: t0, vx: Math.cos(a) * sp, vy: sin(a) * sp, x: x + F.u(-j, j), y: y + F.u(-j, j), life: F.u(L[0], L[1]), r: F.u(R[0], R[1]), up: F.u(0.6, 1.3) * (o.up == null ? 55 : o.up), ph: F.u(0, TAU), drag: o.drag || 2.6, rd: o.delay || 0 });
    }
  };
  Film.prototype.drawPuffs = function (g, t, cam) {
    var F = this, P = F.puffs;
    for (var i = 0; i < P.length; i++) {
      var p = P[i], age = t - p.t0; if (age <= 0 || age >= p.life) continue;
      var e = (1 - Math.exp(-p.drag * age)) / p.drag, x = p.x + p.vx * e + 5 * sin(p.ph + 5.5 * age), y = p.y + p.vy * e - p.up * Math.pow(Math.max(0, age - p.rd), 1.15);
      if (F.surfY != null && y < F.surfY - 40) continue;
      var u = age / p.life; F.bubble(g, cam, x, y, p.r * (0.75 + 0.35 * u), null, Math.min(1, age / 0.06) * (1 - u * u * u) * 0.95);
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
    F.background(g, t, cam); F.shadow(g, t, cam);
    for (i = 0; i < F.behind.length; i++) F.behind[i](g, t, cam);
    F.sprite(g, t, cam);
    for (i = 0; i < F.front.length; i++) F.front[i](g, t, cam);
    F.drawPuffs(g, t, cam);
    for (i = 0; i < F.post.length; i++) F.post[i](g, t, cam);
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

  /* ---------------------------------------------------------------- loading */
  var IMG = {}, AC = null, BUF = {};
  function loadImg(src) { if (!IMG[src]) IMG[src] = new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { delete IMG[src]; rej(new Error("picture " + src)); }; i.src = src; }); return IMG[src]; }
  function actx() { if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (C) { try { AC = new C(); } catch (e) { AC = null; } } } if (AC && AC.state === "suspended") { try { AC.resume(); } catch (e) {} } return AC; }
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
    (def.beds || []).forEach(function (m) { one(m[0], 0, m[1], 0, DUR, 0, true, true); });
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
      else { g.drawImage(p.end, 0, 0, W, H); if (t < DUR + 0.35) { g.globalAlpha = 1 - (t - DUR) / 0.35; p.film.render(g, DUR - 0.001); g.globalAlpha = 1; } }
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
