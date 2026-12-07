/* 7 Dec 2026: Studio (the clapperboard), one stage. Live for everyone from 7 Dec 14:30 (was on a test link first).
   The child's photographed drawings are the cast (up to 4 on stage). Hold a drawing and talk: the voice is recorded while the
   finger slides it, then it plays straight back in a funny voice (smaller drawings squeakier, bigger ones deeper; pinch to
   resize). Hold without talking and it just moves there. 36 real places (the Make it move photos plus six new ones), each with
   its own tune and one surprise to tap (the twinkling star). Three buttons: places, undo and the curtain. The curtain plays the
   show back as a film (the camera goes to whoever is talking, the music dips under voices), ending on the Step by Draw end page.
   Sharing goes through the grown-ups gate (mim-films.js). Voices stay on this device: nothing is uploaded. */
(function () {
  "use strict";
  var G = function (i) { return document.getElementById(i); };
  var BASE = "mim-kit/", VER = "s1", TAU = Math.PI * 2, FA = 0.5625;   /* the stage is a 9:16 frame: 0.5625 wide, 1 high */
  var FW = 720, FH = 1280, MAXLINES = 8, MAXHOLD = 6, MAXON = 4, END = 2.6;
  var NAVY = "#081130";
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function eio(u) { u = clamp(u, 0, 1); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ------------------------------------------------------------ places: photo, tune, surprise, its sound, nothing to stand on */
  var PL = [
    ["livingroom", "bouncy1", "dim", "sparkle"], ["kitchen", "kitchen", "steam", "kettle"], ["diningtable", "floaty", "beam", "sparkle"], ["playroom", "bouncy3", "siren", "toy_siren"],
    ["bedroom", "lullaby", "night", "sparkle"], ["party", "party", "confetti", "party_horn"], ["garden", "sunshine", "rain", "rain_loop"], ["park", "sunshine", "leaves", "breeze_loop"],
    ["playground", "bouncy2", "bounce", "boing"], ["classroom", "bouncy1", "jump", "school_bell"], ["cafe", "kitchen", "steam", "cup_clink"], ["townstreet", "bouncy1", "jump", "doorbell"],
    ["countryroad", "rainy", "rain", "puddle_splash"], ["railway", "bouncy2", "cloud", "toot"], ["racetrack", "race", "flash", "shutter"], ["buildingsite", "bouncy2", "dust", "crunch"],
    ["farm", "sunshine", "sunrise", "rooster"], ["field", "floaty", "rainbow", "sparkle"], ["forest", "sneaky", "night", "owl"], ["jungle", "bouncy3", "leaves", "monkey"],
    ["savanna", "sneaky", "quake", "lion_roar"], ["desert", "bouncy2", "tumble", "gust"], ["mountains", "floaty", "storm", "thunder"], ["snow", "snowy", "snow", "snow_whump"],
    ["beach", "sunshine", "wave", "seagulls"], ["harbour", "floaty", "fog", "toot"], ["river", "bouncy3", "splash", "splash"], ["canal", "sunshine", "flood", "bubbles"],
    ["pond", "rainy", "rings", "plop"], ["arcticice", "snowy", "flurry", "flurry"], ["reef", "sea", "bubbles", "pop", 1], ["deepsea", "sea", "glimmer", "sparkle", 1],
    ["sky", "floaty", "gust", "gust", 1], ["space", "race", "rocket", "rocket", 1], ["castle", "fairytale", "sparkle", "fanfare"], ["stage", "showtime", "spot", "applause"]
  ];
  var PK = {}; PL.forEach(function (p) { PK[p[0]] = { k: p[0], tune: p[1], fx: p[2], snd: p[3], float: !!p[4] }; });
  var LEAD = { bouncy1: 1.3 };
  var FXDUR = { dim: 3.4, night: 3.6, sunrise: 3.6, rain: 3.6, snow: 3.8, storm: 3.4, fog: 3.6, flood: 3.4, spot: 3.4 };

  /* ------------------------------------------------------------ pictures and sounds */
  var IMG = {}, AC = null, BUF = {};
  function img(src) { if (!IMG[src]) IMG[src] = new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { delete IMG[src]; rej(new Error(src)); }; i.src = src; }); return IMG[src]; }
  function photo(k) { return img(BASE + "bg/" + k + ".jpg?v=" + VER); }
  function actx() { if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (C) try { AC = new C(); } catch (e) { AC = null; } } if (AC && AC.state === "suspended") try { AC.resume(); } catch (e) {} return AC; }
  function snd(n) {
    var a = actx(); if (!a) return Promise.resolve(null);
    if (!BUF[n]) { BUF[n] = fetch(BASE + "snd/" + n + ".mp3?v=" + VER).then(function (r) { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (res, rej) { var p = a.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); }); BUF[n].catch(function () { delete BUF[n]; }); }
    return BUF[n].catch(function () { return null; });
  }
  function fire(name, gain, rate, dest, when) {
    return snd(name).then(function (b) {
      if (!b || !AC) return null; var s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; if (rate) s.playbackRate.value = rate; g.gain.value = gain == null ? 0.8 : gain;
      s.connect(g); g.connect(dest || OUT()); try { s.start(when || 0); } catch (e) {} return s;
    });
  }
  var OUTN = null;
  function OUT() { var a = actx(); if (!OUTN && a) { OUTN = a.createDynamicsCompressor(); OUTN.threshold.value = -10; OUTN.ratio.value = 5; OUTN.connect(a.destination); } return OUTN; }
  /* a tune that loops forever: each copy fades into the next, so the endings never show */
  function loopTune(name, dest, when, until) {
    var a = actx(), nodes = [], stopAt = until || 0;
    return snd("loop_" + name).then(function (b) {
      if (!b || !a) return { stop: function () {} };
      var lead = LEAD[name] || 0.15, L = b.duration - lead - 3.2, X = 1.6, t = when || a.currentTime, n = 0;
      function one(at, first) {
        var s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.connect(g); g.connect(dest);
        g.gain.setValueAtTime(first ? 1 : 0, at); if (!first) g.gain.linearRampToValueAtTime(1, at + X);
        g.gain.setValueAtTime(1, at + L); g.gain.linearRampToValueAtTime(0, at + L + X);
        try { s.start(at, lead, L + X + 0.05); } catch (e) {} nodes.push(s);
      }
      var live = true, timer = 0;
      function plan() { if (!live) return; while (t < a.currentTime + 40 && (!stopAt || t < stopAt)) { one(t, n === 0); n++; t += L; } timer = setTimeout(plan, 15000); }
      plan();
      return { stop: function () { live = false; clearTimeout(timer); nodes.forEach(function (s) { try { s.stop(); } catch (e) {} }); } };
    });
  }

  /* ------------------------------------------------------------ the funny voice: pitch moved, speed kept (WSOLA, then resampled) */
  function pitchShift(x, p) {
    var n = x.length, N = 1024, Hs = 256, Ha = Hs / p, T = 160, L = 256, i, k;
    var outLen = Math.ceil(n * p) + N * 2, y = new Float32Array(outLen), ws = new Float32Array(outLen), w = new Float32Array(N);
    for (i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(TAU * i / (N - 1));
    var prev = 0;
    for (k = 0; ; k++) {
      var ip = Math.round(k * Ha), op = k * Hs, best = 0;
      if (ip + N + T >= n || op + N >= outLen) break;
      if (k > 0) {   /* the nearby piece that carries on most smoothly from the last one */
        var nat = prev + Hs, bc = -1e9;
        for (var d = -T; d <= T; d += 4) { var q = ip + d; if (q < 0 || q + L >= n || nat + L >= n) continue; var c = 0; for (i = 0; i < L; i += 2) c += x[q + i] * x[nat + i]; if (c > bc) { bc = c; best = d; } }
      }
      var src = Math.max(0, ip + best); prev = src;
      for (i = 0; i < N; i++) { y[op + i] += x[src + i] * w[i]; ws[op + i] += w[i]; }
    }
    for (i = 0; i < outLen; i++) if (ws[i] > 0.05) y[i] /= ws[i];
    var z = new Float32Array(n), pk = 0;
    for (var j = 0; j < n; j++) { var r = j * p, i0 = r | 0, f = r - i0; z[j] = (y[i0] || 0) * (1 - f) + (y[i0 + 1] || 0) * f; if (Math.abs(z[j]) > pk) pk = Math.abs(z[j]); }
    if (pk > 0.001) { var s = Math.min(6, 0.9 / pk); for (j = 0; j < n; j++) z[j] *= s; }
    for (j = 0; j < Math.min(400, n); j++) { z[j] *= j / 400; z[n - 1 - j] *= j / 400; }
    return z;
  }
  function envelope(z, sr) { var step = Math.round(sr / 50), e = [], m = 0; for (var i = 0; i < z.length; i += step) { var s = 0; for (var j = i; j < Math.min(z.length, i + step); j++) s += z[j] * z[j]; var v = Math.sqrt(s / step); e.push(v); if (v > m) m = v; } return e.map(function (v) { return m ? v / m : 0; }); }
  function voiceFor(s) { return clamp(1.62 * Math.pow(0.24 / s, 0.55), 0.68, 2.1); }

  /* ------------------------------------------------------------ the microphone: on only while a drawing is held */
  var MIC = null, MICASK = 0;
  function micOn() {
    if (MIC) return Promise.resolve(MIC);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(null);
    var a = actx(); if (!a) return Promise.resolve(null);
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }).then(function (st) {
      var src = a.createMediaStreamSource(st), sp = a.createScriptProcessor(2048, 1, 1), mute = a.createGain(); mute.gain.value = 0;
      src.connect(sp); sp.connect(mute); mute.connect(a.destination);
      sp.onaudioprocess = function (e) { var R = ST && ST.hold && ST.hold.rec; if (!R) return; var d = e.inputBuffer.getChannelData(0), c = new Float32Array(d), s = 0; for (var i = 0; i < c.length; i++) s += c[i] * c[i]; var v = Math.sqrt(s / c.length); R.ch.push(c); R.lv = v; if (v > R.pk) R.pk = v; };
      MIC = { st: st, src: src, sp: sp, mute: mute }; return MIC;
    }).catch(function () { MICASK = 2; return null; });
  }
  function micOff() { if (!MIC) return; try { MIC.sp.onaudioprocess = null; MIC.src.disconnect(); MIC.sp.disconnect(); MIC.mute.disconnect(); } catch (e) {} MIC.st.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); MIC = null; }

  /* ------------------------------------------------------------ the cast: newest photo of each drawing */
  function trim(src) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, s = Math.min(1, 700 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(2, Math.round(w * s)); c.height = Math.max(2, Math.round(h * s));
    var x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(src, 0, 0, c.width, c.height);
    try {
      var d = x.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1, i, j;
      for (j = 0; j < c.height; j++) for (i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
      if (x1 > x0 && y1 > y0) { var o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); c = o; }
    } catch (e) {}
    var f = document.createElement("canvas"), fs = 84 / Math.max(c.width, c.height); f.width = f.height = 96; f.getContext("2d").drawImage(c, (96 - c.width * fs) / 2, (96 - c.height * fs) / 2, c.width * fs, c.height * fs);
    return { cv: c, ar: c.width / c.height, face: f.toDataURL("image/png") };
  }
  function makes() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open("stepby-makes", 1); r.onupgradeneeded = function () { r.result.createObjectStore("m", { keyPath: "id" }); };
        r.onsuccess = function () { try { var q = r.result.transaction("m").objectStore("m").getAll(); q.onsuccess = function () { res(q.result || []); }; q.onerror = function () { res([]); }; } catch (e) { res([]); } };
        r.onerror = function () { res([]); };
      } catch (e) { res([]); }
    }).then(function (all) {
      var seen = {}, out = [];
      all.filter(function (m) { return m.prod === "draw" && m.kind === "img" && m.blob; }).sort(function (a, b) { return (b.t || 0) - (a.t || 0); })
        .forEach(function (m) { var k = m.key || m.id; if (!seen[k] && out.length < 12) { seen[k] = 1; out.push(m); } });
      return out;
    });
  }
  function blobImg(b) { return new Promise(function (res) { var u = URL.createObjectURL(b), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = u; }); }

  /* ------------------------------------------------------------ state */
  var ST = null;   /* {cast:[{id,key,cv,ar,face,x,y,s,on}], place, ev:[], snaps:[], fx:{k,t0}, hold, open} */
  function snapshot() { return { place: ST.place, cast: ST.cast.map(function (c) { return { x: c.x, y: c.y, s: c.s, on: c.on }; }) }; }
  function restore(S) { ST.place = S.place; S.cast.forEach(function (o, i) { var c = ST.cast[i]; if (c) { c.x = o.x; c.y = o.y; c.s = o.s; c.on = o.on; } }); }
  function onStage() { return ST.cast.filter(function (c) { return c.on; }); }
  function lines() { return ST.ev.filter(function (e) { return e.type === "say" || e.type === "move"; }).length; }
  function push(e) { ST.ev.push(e); paintStrip(); paintButtons(); }

  /* ------------------------------------------------------------ drawing a frame (live stage and the film share this) */
  /* V: {W,H,k (px per stage unit), ox, oy} */
  function frameView(W, H, cam) {
    var z = cam ? cam.z : 1, k = H * z, cx = cam ? cam.x : FA / 2, cy = cam ? cam.y : 0.5;
    var hw = W / 2 / k, hh = H / 2 / k;
    if (cam) { cx = clamp(cx, Math.min(hw, FA / 2), Math.max(FA - hw, FA / 2)); cy = clamp(cy, Math.min(hh, 0.5), Math.max(1 - hh, 0.5)); }
    return { W: W, H: H, k: k, ox: W / 2 - cx * k, oy: H / 2 - cy * k };
  }
  function drawPhoto(g, V, im, alpha) {
    if (!im) return; var pw = im.width, ph = im.height;
    var vw = V.W / V.k, vh = V.H / V.k, sc = Math.max(FA / pw, 1 / ph, vw / pw * 1.0001, vh / ph * 1.0001);   /* stage units per photo pixel: covers the frame and the screen */
    var x0 = FA / 2 - pw * sc / 2, y0 = 0.5 - ph * sc / 2;
    g.globalAlpha = alpha == null ? 1 : alpha; g.drawImage(im, V.ox + x0 * V.k, V.oy + y0 * V.k, pw * sc * V.k, ph * sc * V.k); g.globalAlpha = 1;
  }
  function drawCast(g, V, c, o) {
    o = o || {}; var h = c.s * V.k * (o.sq || 1), w = c.s * c.ar * V.k * (o.sx || 1), x = V.ox + (c.x + (o.dx || 0)) * V.k, y = V.oy + (c.y + (o.dy || 0)) * V.k;
    if (o.alpha === 0) return;
    g.save(); g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    if (!o.float) { g.save(); g.filter = "blur(" + Math.max(2, h * 0.02) + "px)"; g.fillStyle = "rgba(10,20,40," + (0.26 * (1 - clamp(-(o.dy || 0) * 3, 0, 0.8))) + ")"; g.beginPath(); g.ellipse(V.ox + c.x * V.k, V.oy + c.y * V.k - 2, w * 0.42, Math.max(3, w * 0.07), 0, 0, TAU); g.fill(); g.restore(); }
    g.translate(x, y - h / 2); g.rotate((o.rot || 0) * Math.PI / 180); if (o.flip) g.scale(-1, 1);
    g.shadowColor = "rgba(10,20,40,0.28)"; g.shadowBlur = Math.max(3, h * 0.03); g.shadowOffsetY = Math.max(1, h * 0.012);
    g.drawImage(c.cv, -w / 2, -h / 2, w, h); g.shadowColor = "transparent";
    if (o.hat) { g.fillStyle = "#fbfdff"; g.beginPath(); g.ellipse(0, -h / 2 + h * 0.05, w * 0.28, h * 0.08 * o.hat, 0, Math.PI, TAU); g.fill(); }
    g.restore();
  }

  /* ------------------------------------------------------------ the surprises (drawn over the whole picture; u: 0..1, el: seconds) */
  var FXP = {};
  function fxParts(kind, n, seed) { var key = kind + n + seed; if (!FXP[key]) { var r = rng(seed || 7), a = []; for (var i = 0; i < n; i++) a.push([r(), r(), r(), r(), r()]); FXP[key] = a; } return FXP[key]; }
  function env(u, a, b) { return seg(u, 0, a) * (1 - seg(u, 1 - b, 1)); }
  function tint(g, W, H, rgb, a) { if (a <= 0.003) return; g.fillStyle = "rgba(" + rgb + "," + a + ")"; g.fillRect(0, 0, W, H); }
  function glow(g, x, y, r, rgb, a) { if (a <= 0.003) return; var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(" + rgb + "," + a + ")"); q.addColorStop(1, "rgba(" + rgb + ",0)"); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function fxDraw(g, W, H, kind, el) {
    var D = FXDUR[kind] || 3, u = el / D, e = env(u, 0.12, 0.25), P, i, q, s = H / 1280;
    if (u < 0 || u > 1) return;
    g.save();
    switch (kind) {
      case "dim": tint(g, W, H, "15,10,30", 0.55 * e); glow(g, W * 0.12, H * 0.42, H * 0.35, "255,150,60", 0.55 * e * (0.85 + 0.15 * Math.sin(el * 13))); break;
      case "night": tint(g, W, H, "10,18,60", 0.6 * e); P = fxParts("st", 40, 3); for (i = 0; i < P.length; i++) { q = P[i]; g.fillStyle = "rgba(255,255,230," + e * (0.5 + 0.5 * Math.sin(el * 5 + q[2] * 9)) + ")"; g.beginPath(); g.arc(q[0] * W, q[1] * H * 0.55, (1.5 + q[3] * 2.5) * s * 2, 0, TAU); g.fill(); } glow(g, W * 0.8, H * 0.14, H * 0.12, "255,250,220", 0.8 * e); break;
      case "sunrise": tint(g, W, H, "10,18,60", 0.7 * (1 - seg(u, 0.1, 0.6)) * (1 - seg(u, 0.85, 1) * 0)); glow(g, W * 0.75, lerp(H * 0.55, H * 0.18, eio(seg(u, 0.05, 0.7))), H * 0.3, "255,200,90", 0.75 * e); break;
      case "rain": case "storm":
        tint(g, W, H, "40,55,80", (kind === "storm" ? 0.45 : 0.28) * e);
        g.strokeStyle = "rgba(225,240,255," + 0.65 * e + ")"; g.lineWidth = 2.6 * s * 1.6; g.lineCap = "round"; g.beginPath(); P = fxParts("rn", 140, 5);
        for (i = 0; i < P.length; i++) { q = P[i]; var ry = ((q[1] + el * 1.4 * (0.7 + q[2] * 0.6)) % 1) * (H + 80) - 40, rx = q[0] * W; g.moveTo(rx, ry); g.lineTo(rx - 6 * s, ry + 34 * s * (0.7 + q[2] * 0.6)); }
        g.stroke();
        if (kind === "storm") { [0.3, 0.62].forEach(function (t) { var d = u - t; if (d > 0 && d < 0.07) tint(g, W, H, "255,255,255", 0.85 * (1 - d / 0.07)); }); }
        break;
      case "snow": case "flurry":
        tint(g, W, H, "230,240,255", 0.2 * e); P = fxParts("sn", kind === "flurry" ? 160 : 110, 9); g.fillStyle = "rgba(255,255,255," + 0.9 * e + ")";
        for (i = 0; i < P.length; i++) { q = P[i]; var sy = ((q[1] + el * (kind === "flurry" ? 0.5 : 0.15) * (0.6 + q[2])) % 1) * (H + 20) - 10, sx = ((q[0] + (kind === "flurry" ? el * 0.35 : 0.03 * Math.sin(q[3] * 6 + el))) % 1 + 1) % 1 * W; g.beginPath(); g.arc(sx, sy, (2 + q[2] * 3.5) * s * 1.6, 0, TAU); g.fill(); }
        break;
      case "confetti": P = fxParts("cf", 90, 11); var C = ["#e5484d", "#f5b301", "#2fb344", "#2a8fd8", "#a855f7", "#ff7ab8"];
        for (i = 0; i < P.length; i++) { q = P[i]; var cy = -30 + (el - q[4] * 0.6) * H * 0.42 * (0.7 + q[2] * 0.6), cx = q[0] * W + 30 * s * Math.sin(el * 3 + q[3] * 9); if (cy < -30) continue; g.save(); g.translate(cx, cy); g.rotate(el * 6 * (q[3] - 0.5)); g.globalAlpha = 1 - seg(u, 0.8, 1); g.fillStyle = C[i % 6]; g.fillRect(-7 * s * 1.6, -4 * s * 1.6, 14 * s * 1.6, 8 * s * 1.6); g.restore(); }
        break;
      case "leaves": case "tumble": case "gust":
        g.strokeStyle = "rgba(255,255,255," + 0.55 * e + ")"; g.lineWidth = 3 * s * 1.6; g.lineCap = "round"; P = fxParts("wd", 18, 13);
        for (i = 0; i < P.length; i++) { q = P[i]; var wx = ((q[0] + el * (0.9 + q[2])) % 1.4 - 0.2) * W, wy = q[1] * H * 0.85; g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx - 60 * s, wy - 10 * s, wx - 130 * s * (0.6 + q[3]), wy + 4 * s); g.stroke(); }
        if (kind === "leaves") { P = fxParts("lf", 30, 17); for (i = 0; i < P.length; i++) { q = P[i]; var lx = ((q[0] + el * 0.25) % 1) * W + 40 * s * Math.sin(el * 2 + q[3] * 9), ly = -20 + (el - q[4] * 0.8) * H * 0.3 * (0.7 + q[2]); if (ly < -20) continue; g.save(); g.translate(lx, ly); g.rotate(el * 3 + q[3] * 6); g.globalAlpha = 1 - seg(u, 0.8, 1); g.fillStyle = i % 3 ? "#7cb342" : "#d99a2b"; g.beginPath(); g.ellipse(0, 0, 13 * s * 1.6, 6 * s * 1.6, 0, 0, TAU); g.fill(); g.restore(); } }
        if (kind === "tumble") { var tx = lerp(-0.15, 1.15, u) * W, ty = H * 0.86 - Math.abs(Math.sin(u * Math.PI * 5)) * 90 * s; g.save(); g.translate(tx, ty); g.rotate(u * 20); g.strokeStyle = "#8a6a3a"; g.lineWidth = 4 * s; for (i = 0; i < 7; i++) { g.beginPath(); g.ellipse(0, 0, 60 * s, (16 + i * 6) * s, i * 0.9, 0, TAU); g.stroke(); } g.restore(); }
        break;
      case "steam": case "cloud": P = fxParts("sm", kind === "cloud" ? 34 : 22, 19);
        for (i = 0; i < P.length; i++) { q = P[i]; var a0 = q[4] * 0.6, age = (el - a0) / 2.2; if (age < 0 || age > 1) continue; var bx = kind === "cloud" ? lerp(-0.05, 0.6, age) * W + q[0] * 120 * s : W * (0.78 + 0.12 * (q[0] - 0.5)), by = kind === "cloud" ? H * (0.55 + 0.25 * q[1]) - age * 80 * s : H * 0.5 - age * H * 0.3; glow(g, bx, by, (40 + age * 110) * s * (kind === "cloud" ? 1.8 : 1), "255,255,255", 0.8 * (1 - age) * e); }
        break;
      case "beam": g.globalCompositeOperation = "lighter"; var bxp = lerp(-0.3, 1.1, eio(u)) * W, gr = g.createLinearGradient(bxp - 200 * s, 0, bxp + 200 * s, 0); gr.addColorStop(0, "rgba(255,220,140,0)"); gr.addColorStop(0.5, "rgba(255,220,140," + 0.45 * e + ")"); gr.addColorStop(1, "rgba(255,220,140,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(bxp - 120 * s, 0); g.lineTo(bxp + 60 * s, 0); g.lineTo(bxp + 300 * s, H); g.lineTo(bxp - 20 * s, H); g.fill(); break;
      case "siren": var on = Math.floor(el * 4) % 2; glow(g, on ? W * 0.15 : W * 0.85, H * 0.25, H * 0.45, on ? "255,40,40" : "40,110,255", 0.55 * e); break;
      case "flash": [0.1, 0.32, 0.46, 0.7].forEach(function (t, j) { var d = u - t; if (d > 0 && d < 0.05) glow(g, W * (0.2 + 0.2 * j), H * (0.3 + 0.1 * (j % 2)), H * 0.7, "255,255,255", 0.9 * (1 - d / 0.05)); }); break;
      case "dust": P = fxParts("du", 30, 23); for (i = 0; i < P.length; i++) { q = P[i]; var age2 = (el - q[4] * 0.5) / 2.4; if (age2 < 0 || age2 > 1) continue; glow(g, W * (0.5 + (q[0] - 0.5) * 1.4 * (0.3 + age2)), H * (0.86 - age2 * 0.25 * q[1]), (50 + age2 * 140) * s * 1.4, "214,190,150", 0.75 * (1 - age2)); } break;
      case "rainbow": g.globalAlpha = 0.55 * e; g.lineWidth = 22 * s * 1.6; ["#e8423c", "#f59a2e", "#f7e04a", "#57b85a", "#3f8fe0", "#7a55c9"].forEach(function (c, j) { g.strokeStyle = c; g.beginPath(); g.arc(W * 0.5, H * 0.62, W * 0.62 - j * 22 * s * 1.6, Math.PI, Math.PI + Math.PI * eio(seg(u, 0, 0.45))); g.stroke(); }); break;
      case "fog": tint(g, W, H, "236,240,244", 0.86 * e); break;
      case "wave": var wy2 = lerp(H * 1.05, H * 0.72, Math.sin(Math.PI * clamp(u * 1.15, 0, 1))); g.fillStyle = "rgba(140,205,225,0.78)"; g.beginPath(); g.moveTo(0, H); for (i = 0; i <= 12; i++) g.lineTo(W * i / 12, wy2 + 12 * s * Math.sin(i * 1.7 + el * 3)); g.lineTo(W, H); g.fill(); g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 10 * s; g.beginPath(); for (i = 0; i <= 12; i++) { var yy = wy2 + 12 * s * Math.sin(i * 1.7 + el * 3); if (i) g.lineTo(W * i / 12, yy); else g.moveTo(0, yy); } g.stroke(); break;
      case "flood": var fy = lerp(H * 1.02, H * 0.7, Math.sin(Math.PI * u)); g.fillStyle = "rgba(70,130,170,0.6)"; g.fillRect(0, fy, W, H - fy); g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(0, fy - 3, W, 6); break;
      case "splash": case "rings":
        P = fxParts("sp", kind === "rings" ? 7 : 40, 29);
        if (kind === "rings") for (i = 0; i < P.length; i++) { q = P[i]; var ra = (el - q[4] * 2) / 0.9; if (ra < 0 || ra > 1) continue; g.strokeStyle = "rgba(255,255,255," + 0.8 * (1 - ra) + ")"; g.lineWidth = 4 * s; g.beginPath(); g.ellipse(W * (0.15 + q[0] * 0.7), H * (0.7 + q[1] * 0.2), (20 + ra * 120) * s, (6 + ra * 30) * s, 0, 0, TAU); g.stroke(); }
        else for (i = 0; i < P.length; i++) { q = P[i]; var sa = el / 1.6; if (sa > 1) continue; var vx = (q[0] - 0.5) * 900 * s, vy = -(500 + q[1] * 700) * s, px = W * 0.5 + vx * sa, py = H * 0.82 + vy * sa + 1400 * s * sa * sa; g.fillStyle = "rgba(200,232,255," + (1 - sa) + ")"; g.beginPath(); g.arc(px, py, (6 + q[2] * 10) * s, 0, TAU); g.fill(); }
        break;
      case "bubbles": P = fxParts("bu", 40, 31); for (i = 0; i < P.length; i++) { q = P[i]; var ba = (el - q[4] * 1.2) / 2; if (ba < 0 || ba > 1) continue; var bx2 = W * q[0] + 14 * s * Math.sin(el * 4 + q[3] * 9), by2 = H * (1 - ba * 0.9 * (0.6 + q[1] * 0.4)), br = (8 + q[2] * 18) * s * 1.4; g.strokeStyle = "rgba(255,255,255," + 0.85 * (1 - ba * ba) + ")"; g.lineWidth = 2.5 * s * 1.4; g.beginPath(); g.arc(bx2, by2, br, 0, TAU); g.stroke(); g.fillStyle = "rgba(255,255,255,0.25)"; g.fill(); } break;
      case "glimmer": tint(g, W, H, "0,10,40", 0.45 * e); P = fxParts("gl", 50, 37); for (i = 0; i < P.length; i++) { q = P[i]; glow(g, q[0] * W, q[1] * H, (6 + q[2] * 14) * s * 1.6, "150,230,255", e * (0.5 + 0.5 * Math.sin(el * 4 + q[3] * 9))); } break;
      case "rocket": var rx2 = lerp(-0.2, 1.2, eio(seg(u, 0.1, 0.6))) * W, ry2 = lerp(H * 0.35, H * 0.12, seg(u, 0.1, 0.6)); g.strokeStyle = "rgba(255,230,160,0.8)"; g.lineWidth = 10 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(rx2, ry2); g.lineTo(rx2 - 260 * s, ry2 + 60 * s); g.stroke(); glow(g, rx2, ry2, 40 * s * 1.6, "255,255,255", 1); break;
      case "sparkle": P = fxParts("sk", 40, 41); for (i = 0; i < P.length; i++) { q = P[i]; var sa2 = (el - q[4] * 1.6) / 1.1; if (sa2 < 0 || sa2 > 1) continue; star(g, q[0] * W, q[1] * H * 0.8, (8 + q[2] * 14) * s * 1.6 * Math.sin(Math.PI * sa2)); } break;
      case "spot": tint(g, W, H, "0,0,0", 0.55 * e); break;
      case "bounce": case "jump": case "quake": break;   /* these move the cast (fxCast) */
    }
    g.restore();
  }
  function fxCast(kind, el, i) {
    var D = FXDUR[kind] || 3, u = el / D, o = {}; if (u < 0 || u > 1) return o;
    if (kind === "bounce" || kind === "confetti") { var h = Math.abs(Math.sin(el * Math.PI * (kind === "bounce" ? 2.2 : 1.6) + i * 0.6)) * (1 - u); o.dy = -h * (kind === "bounce" ? 0.16 : 0.05); o.sq = 1 + 0.06 * h; }
    if (kind === "jump") { var j = seg(el, 0.05 + i * 0.08, 0.6 + i * 0.08); o.dy = -Math.sin(Math.PI * j) * 0.09; o.rot = 8 * Math.sin(el * 30) * (1 - seg(el, 0.6, 1.6)); }
    if (kind === "quake" || kind === "storm") { var a = (1 - u) * (kind === "quake" ? 0.012 : 0.006); o.dx = a * Math.sin(el * 60 + i); o.rot = 6 * Math.sin(el * 40 + i) * (1 - u); }
    if (kind === "gust" || kind === "tumble" || kind === "leaves") { o.rot = 10 * Math.sin(Math.PI * u) * (kind === "gust" ? 1.4 : 0.8); o.dx = 0.02 * Math.sin(Math.PI * u) * (kind === "gust" ? 1 : 0.4); }
    if (kind === "snow") o.hat = seg(u, 0.15, 0.6) * (1 - seg(u, 0.9, 1));
    if (kind === "siren") o.dy = -Math.abs(Math.sin(el * 8)) * 0.02;
    if (kind === "wave") { var wv = Math.sin(Math.PI * clamp(u * 1.15, 0, 1)); o.dy = -0.03 * wv; o.rot = 8 * wv * Math.sin(el * 3 + i); }
    return o;
  }
  function star(g, x, y, r) { if (r <= 0.5) return; g.save(); g.translate(x, y); glow(g, 0, 0, r * 2.4, "255,244,170", 0.9); g.fillStyle = "#fff"; g.strokeStyle = "#f5b301"; g.lineWidth = Math.max(1.5, r * 0.18); g.lineJoin = "round"; g.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, rr = i % 2 ? r * 0.36 : r; g.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr); } g.closePath(); g.fill(); g.stroke(); g.restore(); }
  function spotOn(g, V, list, el) { /* the stage's spotlight: a pool of light on the cast */ var D = FXDUR.spot, u = el / D; if (u < 0 || u > 1) return; var e = env(u, 0.12, 0.25); g.save(); g.globalCompositeOperation = "lighter"; list.forEach(function (c) { glow(g, V.ox + c.x * V.k, V.oy + (c.y - c.s * 0.5) * V.k, c.s * V.k * 0.9, "255,240,200", 0.35 * e); }); g.restore(); }

  /* ------------------------------------------------------------ the stage on screen */
  var css = document.createElement("style");
  css.textContent =
    "#sbst{position:fixed;inset:0;z-index:995;background:#081130;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden}#sbst.off{display:none}" +
    "#sbst canvas.stc{position:absolute;inset:0;width:100%;height:100%}" +
    "#sbst .rb{position:absolute;width:54px;height:54px;border-radius:50%;border:0;background:#fff;color:" + NAVY + ";display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 rgba(8,17,48,.28),0 6px 14px rgba(8,17,48,.25);padding:0}" +
    "#sbst .rb:active{transform:translateY(3px)}#sbst .rb svg{width:26px;height:26px}#sbst .rb.dim{opacity:.45}" +
    "#stx{left:max(14px,env(safe-area-inset-left));top:max(14px,calc(env(safe-area-inset-top) + 8px))}" +
    "#stcur{right:max(14px,env(safe-area-inset-right));top:max(8px,calc(env(safe-area-inset-top) + 2px));width:66px!important;height:66px!important}#stcur svg{width:46px!important;height:46px!important}" +
    "#stcur.go{box-shadow:0 0 0 5px #ffd43b,0 4px 0 rgba(8,17,48,.28),0 6px 14px rgba(8,17,48,.25);animation:stpulse 1.4s infinite}@keyframes stpulse{50%{transform:scale(1.07)}}" +
    "#stpl{left:max(14px,env(safe-area-inset-left));bottom:calc(122px + env(safe-area-inset-bottom));width:62px!important;height:62px!important;border:4px solid #fff!important;background-size:cover!important;background-position:center 70%!important}" +
    "#stun{right:max(14px,env(safe-area-inset-right));bottom:calc(126px + env(safe-area-inset-bottom))}" +
    "#ststrip{position:absolute;left:82px;right:92px;top:max(26px,calc(env(safe-area-inset-top) + 20px));height:34px;display:flex;gap:3px;align-items:center;justify-content:flex-start;overflow:hidden;pointer-events:none}" +
    "#ststrip i{width:27px;height:27px;border-radius:50%;flex:none;border:2.5px dashed rgba(255,255,255,.9);background:rgba(8,17,48,.18) center/82% no-repeat}" +
    "#ststrip i.f{border:2.5px solid #fff;background-color:#fff;box-shadow:0 2px 5px rgba(8,17,48,.35)}#ststrip i.m{border-style:dashed;border-color:#fff;background-color:#fff}" +
    "#ststrip i.p{border:2.5px solid #fff;background-size:cover;box-shadow:0 2px 5px rgba(8,17,48,.35)}#ststrip i.j{border:2.5px solid #2fb344;background-color:#fff}#ststrip i.l{border:2.5px solid #fff;background-color:#fff;opacity:.45}" +
    "#ststrip i.s{border:2.5px solid #fff;background-color:#fff;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z' fill='%23f5b301'/%3E%3C/svg%3E\");background-size:62%}" +
    "#sttray{position:absolute;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));height:96px;border-radius:26px;background:rgba(255,255,255,.94);box-shadow:0 5px 0 rgba(8,17,48,.22),0 8px 18px rgba(8,17,48,.25);display:flex;align-items:center;gap:10px;padding:0 12px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x}" +
    "#sttray .tt{width:72px;height:72px;border-radius:16px;background:#e9f4ff center/84% no-repeat;border:0;border-bottom:4px solid #3d7fc4;position:relative;flex:none;padding:0}" +
    "#sttray .tt.on{opacity:.38}#sttray .tt.on:after{content:'';position:absolute;right:-5px;top:-5px;width:22px;height:22px;border-radius:50%;background:#2fb344 url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5 9-10'/%3E%3C/svg%3E\") center/70% no-repeat}" +
    "#sttray .tt.cam{background:#fff3c4;border-bottom-color:#e0a800;display:flex;align-items:center;justify-content:center}#sttray .tt.cam svg{width:38px;height:38px}" +
    "#stsheet{position:absolute;inset:0;background:#fdf3d7;display:none;overflow-y:auto;z-index:3}#stsheet.on{display:block}" +
    "#stgrid{padding:calc(max(14px,env(safe-area-inset-top)) + 70px) 12px 30px;display:grid;grid-template-columns:repeat(6,1fr);gap:7px;max-width:720px;margin:0 auto}" +
    "#stgrid button{aspect-ratio:9/16;border-radius:10px;border:0;padding:0;background:#ddd center/cover;box-shadow:0 3px 0 rgba(8,17,48,.25)}#stgrid button.sel{outline:4px solid #2a8fd8;outline-offset:1px}" +
    "#stsback{left:max(14px,env(safe-area-inset-left));top:max(14px,calc(env(safe-area-inset-top) + 8px));z-index:4}" +
    "#stcard{position:absolute;inset:0;background:rgba(8,17,48,.55);display:none;align-items:center;justify-content:center;z-index:5}#stcard.on{display:flex}" +
    "#stcard>div{background:#fff;border-radius:26px;padding:26px 24px 22px;width:min(330px,86vw);text-align:center;font:600 17px/1.4 -apple-system,system-ui,sans-serif;color:" + NAVY + "}" +
    "#stcard b{display:block;font-size:20px;margin:10px 0 6px}#stcard p{margin:0 0 18px;font-weight:500;color:#3b4560}#stcard .row{display:flex;gap:12px;justify-content:center}" +
    "#stcard button{border:0;border-radius:16px;padding:13px 18px;font:700 17px -apple-system,system-ui,sans-serif}#stcard .yes{background:#2fb344;color:#fff}#stcard .no{background:#eef1f6;color:" + NAVY + "}" +
    "#stfilm{position:absolute;inset:0;background:#000;display:none;z-index:6;align-items:center;justify-content:center}#stfilm.on{display:flex}#stfilm.done{background:#bbddf8}" +
    "#stfilm canvas{width:100%;height:100%;object-fit:contain}#stfx{left:max(14px,env(safe-area-inset-left));top:max(14px,calc(env(safe-area-inset-top) + 8px));z-index:2}" +
    "#stend{position:absolute;left:0;right:0;bottom:0;display:none;align-items:center;justify-content:center;gap:30px;padding:0 16px max(26px,calc(env(safe-area-inset-bottom) + 12px))}#stfilm.done #stend{display:flex}" +
    "#stend .rb{position:static}#stend .stbig{width:92px!important;height:92px!important;background:#2fb344!important;color:#fff!important}#stend .stbig svg{width:44px!important;height:44px!important}";
  document.head.appendChild(css);
  var ICON = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>',
    cur: '<svg viewBox="0 0 60 60"><rect x="4" y="6" width="52" height="46" rx="5" fill="#cfeaff" stroke="#081130" stroke-width="3"/><path d="M4 6h14q-4 22 0 46H4zM56 6H42q4 22 0 46h14z" fill="#e5484d" stroke="#081130" stroke-width="2.5"/><path d="M25 19l14 10-14 10z" fill="#081130"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="#081130" stroke-width="2.4" stroke-linejoin="round"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="#081130" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#ffd9d6"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12a7 7 0 1 1 2.2 5.1"/><path d="M4 7v5.4h5.4"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.2L12 3.8l4.5 4.4M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"/></svg>'
  };
  function build() {
    if (G("sbst")) return;
    var w = document.createElement("div"); w.id = "sbst"; w.className = "off";
    w.innerHTML = '<canvas class="stc" id="stcv"></canvas><div id="ststrip"></div>' +
      '<button class="rb" id="stx" aria-label="Close">' + ICON.x + '</button><button class="rb" id="stcur" aria-label="Play the show">' + ICON.cur + '</button>' +
      '<button class="rb" id="stpl" aria-label="Places"></button><button class="rb" id="stun" aria-label="Undo">' + ICON.undo + '</button><div id="sttray"></div>' +
      '<div id="stsheet"><button class="rb" id="stsback" aria-label="Back">' + ICON.back + '</button><div id="stgrid"></div></div>' +
      '<div id="stcard"><div>' + ICON.mic + '<b>Grown-ups</b><p>Studio records voices for the show. They stay on this device and are never uploaded.</p><div class="row"><button class="no" id="stno">Not now</button><button class="yes" id="styes">Allow</button></div></div></div>' +
      '<div id="stfilm"><canvas id="stfcv" width="' + FW + '" height="' + FH + '"></canvas><button class="rb" id="stfx" aria-label="Back to the stage">' + ICON.x + '</button><div id="stend"><button class="rb" id="stagain" aria-label="Watch again">' + ICON.replay + '</button><button class="rb stbig" id="stshare" aria-label="Share my show">' + ICON.share + '</button></div></div>' +
      '<input type="file" id="stfile" accept="image/*" capture="environment" style="display:none">';
    document.body.appendChild(w);
    G("stx").onclick = close; G("stun").onclick = undo; G("stcur").onclick = premiere; G("stpl").onclick = openPlaces; G("stsback").onclick = function () { G("stsheet").classList.remove("on"); };
    G("stfx").onclick = endFilm; G("stagain").onclick = function () { if (FILM) runFilm(); }; G("stshare").onclick = function () { var n = 0; (function tryIt() { var M = window.__mimFilms; if (!FILM) return; if (FILM.file) { if (M && M.share) M.share(FILM.file); else save(FILM.file); } else if (n++ < 30) setTimeout(tryIt, 100); })(); };
    G("stfile").onchange = gotPhoto;
    var grid = G("stgrid"); PL.forEach(function (p) { var b = document.createElement("button"); b.setAttribute("data-k", p[0]); b.setAttribute("aria-label", p[0]); b.style.backgroundImage = "url(" + BASE + "thumb/" + p[0] + ".jpg?v=" + VER + ")"; b.onclick = function () { pickPlace(p[0]); }; grid.appendChild(b); });
    var cv = G("stcv"); cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    window.addEventListener("resize", size);
  }
  function save(f) { var u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name || "step-by-draw-show.mp4"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  var DPR = 1, VW = 0, VH = 0;
  function size() { var cv = G("stcv"); if (!cv) return; DPR = Math.min(2, window.devicePixelRatio || 1); VW = window.innerWidth; VH = window.innerHeight; cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); }
  function liveView() { return frameView(VW, VH, null); }
  function toStage(e) { var V = liveView(), r = G("stcv").getBoundingClientRect(); return { x: (e.clientX - r.left - V.ox) / V.k, y: (e.clientY - r.top - V.oy) / V.k, sy: e.clientY - r.top }; }
  function visX() { var V = liveView(); return [(-V.ox) / V.k, (VW - V.ox) / V.k]; }
  function trayTop() { var t = G("sttray"); return t ? t.getBoundingClientRect().top : VH; }

  /* ------------------------------------------------------------ opening and closing */
  function open(opt) {
    opt = opt || {}; build(); actx(); size();
    var w = G("sbst"); w.classList.remove("off");
    var fresh = !ST; if (fresh) ST = { cast: [], place: "stage", ev: [], snaps: [], fx: null, hold: null, s0: null, k: opt.key || null };
    ST.open = true;
    var want = opt.key || null, K = window.__mimKit, def = want && K && K.films && K.films[want];
    if (fresh && def && PK[def.bg]) ST.place = def.bg;
    paintButtons(); paintStrip(); tune(); loop();
    if (!fresh) { paintTray(); return; }
    makes().then(function (list) {
      if (want) list.sort(function (a, b) { return (b.key === want) - (a.key === want); });
      return Promise.all(list.map(function (m) { return blobImg(m.blob).then(function (im) { if (!im) return null; var t = trim(im); return { id: m.id, key: m.key, cv: t.cv, ar: t.ar, face: t.face, x: 0, y: 0, s: 0.24, on: false }; }); }));
    }).then(function (cast) {
      ST.cast = cast.filter(Boolean);
      if (ST.cast[0]) { var c = ST.cast[0]; c.on = true; c.x = FA / 2; c.y = 0.8; }
      ST.s0 = snapshot(); paintTray(); paintButtons();
    });
  }
  function close() {
    stopHold(true); micOff(); if (TUNE) { TUNE.then(function (t) { t.stop(); }); TUNE = null; }
    var w = G("sbst"); if (w) w.classList.add("off"); if (ST) ST.open = false; if (RAF) cancelAnimationFrame(RAF); RAF = 0;
  }
  var TUNE = null, TUNEK = "", MUSG = null;
  function tune() {
    var a = actx(); if (!a || !ST) return; var k = PK[ST.place].tune;
    if (!MUSG) { MUSG = a.createGain(); MUSG.gain.value = 0.22; MUSG.connect(OUT()); }
    if (TUNE && TUNEK === k) return; if (TUNE) TUNE.then(function (t) { t.stop(); });
    TUNEK = k; TUNE = loopTune(k, MUSG);
  }
  function musicTo(v) { if (MUSG && AC) { MUSG.gain.cancelScheduledValues(AC.currentTime); MUSG.gain.setTargetAtTime(v, AC.currentTime, 0.08); } }

  /* ------------------------------------------------------------ tray, strip, buttons */
  function paintTray() {
    var t = G("sttray"); if (!t || !ST) return; t.innerHTML = "";
    ST.cast.forEach(function (c, i) { var b = document.createElement("button"); b.className = "tt" + (c.on ? " on" : ""); b.style.backgroundImage = "url(" + c.face + ")"; b.setAttribute("aria-label", "Drawing " + (i + 1)); b.onclick = function () { join(i); }; t.appendChild(b); });
    var cam = document.createElement("button"); cam.className = "tt cam"; cam.setAttribute("aria-label", "Photo of a drawing"); cam.innerHTML = ICON.cam; cam.onclick = function () { G("stfile").click(); }; t.appendChild(cam);
    G("stpl").style.backgroundImage = "url(" + BASE + "thumb/" + ST.place + ".jpg?v=" + VER + ")";
  }
  function paintStrip() {
    var s = G("ststrip"); if (!s || !ST) return; var h = "", cap = Math.max(3, Math.floor((s.clientWidth || 210) / 30)), empty = Math.max(0, Math.min(MAXLINES - lines(), cap - ST.ev.length));
    ST.ev.slice(Math.max(0, ST.ev.length - (cap - empty))).forEach(function (e) {
      var c = ST.cast[e.who];
      if (e.type === "say") h += '<i class="f" style="background-image:url(' + c.face + ')"></i>';
      else if (e.type === "move") h += '<i class="m" style="background-image:url(' + c.face + ')"></i>';
      else if (e.type === "join") h += '<i class="j" style="background-image:url(' + c.face + ')"></i>';
      else if (e.type === "leave") h += '<i class="l" style="background-image:url(' + c.face + ')"></i>';
      else if (e.type === "place") h += '<i class="p" style="background-image:url(' + BASE + "thumb/" + e.k + ".jpg?v=" + VER + ')"></i>';
      else if (e.type === "sur") h += '<i class="s"></i>';
    });
    for (var i = 0; i < empty; i++) h += "<i></i>";
    s.innerHTML = h;
  }
  function paintButtons() { if (!ST) return; G("stun").classList.toggle("dim", !ST.ev.length); var n = lines(); G("stcur").classList.toggle("dim", !n); G("stcur").classList.toggle("go", n >= 2); }

  /* ------------------------------------------------------------ what the child does */
  function hit(p) {
    var on = ST.cast.map(function (c, i) { return i; }).filter(function (i) { return ST.cast[i].on; });
    for (var j = on.length - 1; j >= 0; j--) { var c = ST.cast[on[j]], hw = c.s * c.ar / 2 + 0.02; if (p.x > c.x - hw && p.x < c.x + hw && p.y > c.y - c.s - 0.02 && p.y < c.y + 0.03) return on[j]; }
    return -1;
  }
  function starPos() { var vx = visX(); return { x: Math.min(vx[1], FA) - 0.09, y: 0.24 }; }
  var PTR = {};
  function down(e) {
    if (!ST || FILM) return; actx(); var p = toStage(e); PTR[e.pointerId] = p;
    try { G("stcv").setPointerCapture(e.pointerId); } catch (x) {}
    var H = ST.hold;
    if (H && Object.keys(PTR).length === 2) { var ids = Object.keys(PTR), a = PTR[ids[0]], b = PTR[ids[1]]; H.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 0.01, s: ST.cast[H.who].s }; return; }
    if (H) return;
    var sp = starPos(); if (!ST.fx && Math.hypot(p.x - sp.x, p.y - sp.y) < 0.06) { surprise(); return; }
    var i = hit(p); if (i < 0) return;
    startHold(i, p, e.pointerId);
  }
  function move(e) {
    if (!ST || !PTR[e.pointerId]) return; var p = toStage(e); PTR[e.pointerId] = p; var H = ST.hold; if (!H) return;
    var c = ST.cast[H.who];
    if (H.pinch && Object.keys(PTR).length >= 2) { var ids = Object.keys(PTR), a = PTR[ids[0]], b = PTR[ids[1]]; c.s = clamp(H.pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / H.pinch.d, 0.1, 0.55); H.moved = true; }
    else if (e.pointerId === H.pid) { var vx = visX(); c.x = clamp(p.x - H.ox, Math.max(vx[0], 0) + 0.03, Math.min(vx[1], FA) - 0.03); c.y = clamp(p.y - H.oy, 0.2, 1.02); if (Math.hypot(c.x - H.x0, c.y - H.y0) > 0.02) H.moved = true; }
    var t = (performance.now() - H.t0) / 1000, L = H.path[H.path.length - 1];
    if (t - L[0] > 0.03) H.path.push([t, c.x, c.y, c.s]);
  }
  function up(e) { if (!ST) return; var H = ST.hold, p = PTR[e.pointerId]; delete PTR[e.pointerId]; if (!H) return; if (e.pointerId === H.pid) endHold(p); else if (H.pinch) H.pinch = null; }
  function startHold(i, p, pid) {
    if (lines() >= MAXLINES) { var cb = G("stcur"); if (cb && cb.animate) cb.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], 500); return; }   /* the show is full: time for the curtain */
    var c = ST.cast[i], H = { who: i, pid: pid, t0: performance.now(), ox: p.x - c.x, oy: p.y - c.y, x0: c.x, y0: c.y, path: [[0, c.x, c.y, c.s]], moved: false, rec: null, snap: snapshot() };
    ST.hold = H; H.timer = setTimeout(function () { if (ST.hold === H) endHold(null); }, MAXHOLD * 1000);
    if (MICASK === 0) { MICASK = 1; G("stcard").classList.add("on"); G("styes").onclick = function () { G("stcard").classList.remove("on"); micOn().then(function (m) { MICASK = m ? 3 : 2; if (m) micOff(); }); }; G("stno").onclick = function () { G("stcard").classList.remove("on"); MICASK = 2; }; stopHold(true); return; }
    if (MICASK === 3) { musicTo(0.0); micOn().then(function (m) { if (ST.hold !== H || !m) { if (!m) MICASK = 2; return; } H.rec = { ch: [], pk: 0, lv: 0, sr: AC.sampleRate, at: (performance.now() - H.t0) / 1000 }; }); }
  }
  function stopHold(drop) { var H = ST && ST.hold; if (!H) return; clearTimeout(H.timer); ST.hold = null; if (H.rec) H.rec = null; micOff(); musicTo(0.22); if (drop) PTR = {}; }
  function endHold(p) {
    var H = ST.hold; if (!H) return; clearTimeout(H.timer); var c = ST.cast[H.who], t = (performance.now() - H.t0) / 1000, R = H.rec;
    H.path.push([t, c.x, c.y, c.s]); ST.hold = null; PTR = {};
    var full = false;
    /* dropped on the tray: off the stage */
    if (p && p.sy > trayTop() - 6 && !full) { restore(H.snap); ST.snaps.push(H.snap); c.on = false; micOff(); musicTo(0.22); push({ type: "leave", who: H.who }); paintTray(); fire("zip", 0.5); return; }
    if (c.y > 0.96) c.y = 0.96;
    var voice = R && R.ch.length && R.pk > 0.03 && t > 0.4;
    micOff(); musicTo(0.22);
    if (full) return;
    if (voice) {
      var n = 0; R.ch.forEach(function (x) { n += x.length; }); var x = new Float32Array(n), o = 0; R.ch.forEach(function (q) { x.set(q, o); o += q.length; });
      var pch = voiceFor(c.s), z = pitchShift(x, pch), b = AC.createBuffer(1, z.length, R.sr); b.getChannelData(0).set(z);
      var ev = { type: "say", who: H.who, path: H.path, buf: b, env: envelope(z, R.sr), at: R.at, dur: Math.max(t, R.at + b.duration) };
      ST.snaps.push(H.snap); push(ev); say(ev);
    } else if (H.moved) { ST.snaps.push(H.snap); push({ type: "move", who: H.who, path: H.path, dur: t }); }
    else { restore(H.snap); giggle(H.who); }
  }
  var TALK = null;   /* {who, t0, env} the live play-back after letting go */
  function say(ev) { var a = actx(); if (!a) return; var s = a.createBufferSource(); s.buffer = ev.buf; s.connect(OUT()); musicTo(0.07); try { s.start(); } catch (e) {} TALK = { who: ev.who, t0: performance.now(), env: ev.env, dur: ev.buf.duration }; s.onended = function () { musicTo(0.22); }; }
  function giggle(i) { var c = ST.cast[i], v = ["heehee", "haha", "heehee2"][Math.floor(Math.random() * 3)]; fire(v, 0.6, 1.19 * clamp(voiceFor(c.s) / 1.62, 0.7, 1.3)); TALK = { who: i, t0: performance.now(), env: [0.4, 0.9, 0.6, 1, 0.5, 0.8, 0.3, 0.7, 0.2, 0], dur: 0.6 }; }
  function join(i) {
    if (!ST || FILM) return; var c = ST.cast[i]; if (c.on) return; if (onStage().length >= MAXON) { var b = G("sttray").children[i]; if (b && b.animate) b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], 260); return; }
    var snap = snapshot(), vx = visX(), slots = [0.5, 0.25, 0.75, 0.38, 0.62], used = onStage().map(function (o) { return o.x; }), best = slots[0], bd = -1;
    slots.forEach(function (f) { var x = lerp(vx[0] + 0.08, vx[1] - 0.08, f), d = used.length ? Math.min.apply(null, used.map(function (u) { return Math.abs(u - x); })) : 1; if (d > bd + 0.001) { bd = d; best = x; } });
    c.on = true; c.x = best; c.y = 0.8; c.s = 0.24; c.pop = performance.now();
    ST.snaps.push(snap); push({ type: "join", who: i, x: c.x, y: c.y, s: c.s }); paintTray(); fire("pop", 0.6);
  }
  function surprise() { var P = PK[ST.place]; ST.snaps.push(snapshot()); ST.fx = { k: P.fx, t0: performance.now() }; push({ type: "sur", k: ST.place }); fire(P.snd, P.snd === "applause" ? 0.75 : 0.7); }
  function openPlaces() { if (!ST || FILM) return; [].forEach.call(G("stgrid").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-k") === ST.place); }); G("stsheet").classList.add("on"); G("stsheet").scrollTop = 0; PL.forEach(function (p) { img(BASE + "thumb/" + p[0] + ".jpg?v=" + VER).catch(function () {}); }); }
  function pickPlace(k) { G("stsheet").classList.remove("on"); if (k === ST.place) return; ST.snaps.push(snapshot()); ST.place = k; ST.fx = null; push({ type: "place", k: k }); paintTray(); tune(); fire("zip", 0.4); photo(k).catch(function () {}); }
  function undo() {
    if (!ST || !ST.ev.length || FILM) return; var e = ST.ev.pop(), S = ST.snaps.pop(); if (S) restore(S);
    ST.fx = null; TALK = null; paintStrip(); paintButtons(); paintTray(); tune(); fire("zip", 0.35, 0.8);
  }
  function gotPhoto() {
    var f = G("stfile").files && G("stfile").files[0]; G("stfile").value = ""; if (!f) return;
    blobImg(f).then(function (im) {
      if (!im) return; var S = window.__showTest, cv = null; try { cv = S && S.cutout ? S.cutout(im) : null; } catch (e) { cv = null; }
      var t = trim(cv || im), i = ST.cast.length; ST.cast.push({ id: "p" + Date.now(), key: "", cv: t.cv, ar: t.ar, face: t.face, x: 0, y: 0, s: 0.24, on: false });
      if (!ST.s0) ST.s0 = snapshot(); else ST.s0.cast.push({ x: 0, y: 0, s: 0.24, on: false });
      ST.snaps.forEach(function (s) { s.cast.push({ x: 0, y: 0, s: 0.24, on: false }); });
      paintTray(); join(i);
    });
  }

  /* ------------------------------------------------------------ the live picture */
  var RAF = 0;
  function loop() {
    if (RAF) cancelAnimationFrame(RAF);
    function f() { if (!ST || !ST.open) { RAF = 0; return; } RAF = requestAnimationFrame(f); if (!FILM) live(); }
    RAF = requestAnimationFrame(f);
  }
  var PHOTO = {};
  function getPhoto(k) { if (!PHOTO[k]) { PHOTO[k] = { im: null }; photo(k).then(function (i) { PHOTO[k].im = i; }).catch(function () {}); } return PHOTO[k].im; }
  function live() {
    var cv = G("stcv"), g = cv.getContext("2d"), V = liveView(), now = performance.now(), el = now / 1000, P = PK[ST.place];
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = NAVY; g.fillRect(0, 0, VW, VH);
    drawPhoto(g, V, getPhoto(ST.place));
    var fel = ST.fx ? (now - ST.fx.t0) / 1000 : -1; if (ST.fx && fel > (FXDUR[ST.fx.k] || 3)) { ST.fx = null; fel = -1; }
    if (fel >= 0 && ST.fx.k === "spot") fxDraw(g, VW, VH, "spot", fel);
    var on = []; ST.cast.forEach(function (c, i) { if (c.on) on.push(i); });
    if (ST.hold) { on = on.filter(function (i) { return i !== ST.hold.who; }); on.push(ST.hold.who); }
    if (fel >= 0 && ST.fx.k === "spot") spotOn(g, V, on.map(function (i) { return ST.cast[i]; }), fel);
    on.forEach(function (i, j) {
      var c = ST.cast[i], o = fel >= 0 ? fxCast(ST.fx.k, fel, j) : {}; o.float = P.float;
      o.sq = (o.sq || 1) * (1 + 0.012 * Math.sin(el * 2.2 + i * 1.7));
      if (c.pop) { var u = (now - c.pop) / 350; if (u < 1) o.sq *= 0.6 + 0.4 * u + 0.15 * Math.sin(u * Math.PI); else c.pop = 0; }
      if (TALK && TALK.who === i) { var tt = (now - TALK.t0) / 1000; if (tt > TALK.dur + 0.1) TALK = null; else { var lv = TALK.env[Math.min(TALK.env.length - 1, Math.floor(tt * 50 * TALK.env.length / Math.max(1, TALK.dur * 50)))] || 0; o.sq *= 1 + 0.08 * lv; o.rot = (o.rot || 0) + 4 * lv * Math.sin(el * 18); } }
      if (ST.hold && ST.hold.who === i) { o.sq *= 1.04; o.rot = (o.rot || 0) + 3 * Math.sin(el * 9); }
      drawCast(g, V, c, o);
    });
    if (fel >= 0 && ST.fx.k !== "spot") fxDraw(g, VW, VH, ST.fx.k, fel);
    if (ST.hold) holdRing(g, V, ST.cast[ST.hold.who], (now - ST.hold.t0) / 1000 / MAXHOLD, ST.hold.rec);
    if (!ST.fx && !ST.hold) { var sp = starPos(); star(g, V.ox + sp.x * V.k, V.oy + sp.y * V.k, 13 + 1.5 * Math.sin(el * 4)); }
    if (!ST.ev.length && !ST.hold && on.length) hint(g, V, ST.cast[on[0]], el);
  }
  function holdRing(g, V, c, u, rec) {
    var x = V.ox + c.x * V.k, y = V.oy + (c.y - c.s / 2) * V.k, r = Math.max(c.s, c.s * c.ar) * V.k * 0.56;
    g.save(); g.lineWidth = 8; g.strokeStyle = rec ? "rgba(255,59,48,0.28)" : "rgba(255,255,255,0.35)"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = rec ? "#ff3b30" : "#fff"; g.lineCap = "round"; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(u, 0, 1)); g.stroke();
    if (rec) { var lv = clamp(rec.lv * 14, 0, 1), bx = x - 52, by = y - c.s * V.k / 2 - 70; g.fillStyle = "#fff"; g.shadowColor = "rgba(8,17,48,.3)"; g.shadowBlur = 10; g.beginPath(); g.roundRect ? g.roundRect(bx, by, 104, 48, 20) : g.rect(bx, by, 104, 48); g.fill(); g.shadowColor = "transparent"; g.fillStyle = "#ff3b30"; for (var i = 0; i < 6; i++) { var h = 8 + 26 * lv * (0.5 + 0.5 * Math.sin(performance.now() / 90 + i * 1.3)); g.fillRect(bx + 14 + i * 14, by + 24 - h / 2, 7, h); } }
    g.restore();
  }
  function hint(g, V, c, el) {
    var x = V.ox + c.x * V.k, y = V.oy + (c.y - c.s * 0.45) * V.k, p = (el % 1.6) / 1.6;
    g.save(); g.strokeStyle = "rgba(255,255,255," + (1 - p) + ")"; g.lineWidth = 4; g.beginPath(); g.arc(x + 8, y + 8, 24 + 30 * p, 0, TAU); g.stroke();
    g.translate(x - 16, y - 2); g.scale(0.9, 0.9); g.fillStyle = "#fff"; g.strokeStyle = NAVY; g.lineWidth = 3; g.lineJoin = "round";
    g.beginPath(); g.moveTo(27, 40); g.lineTo(27, 15); g.arc(33, 15, 6, Math.PI, 0); g.lineTo(39, 32); g.lineTo(54, 36); g.quadraticCurveTo(62, 38, 60, 45); g.lineTo(57, 62); g.quadraticCurveTo(55, 68, 50, 68); g.lineTo(36, 68); g.quadraticCurveTo(32, 68, 30, 65); g.lineTo(17, 47); g.quadraticCurveTo(15, 40, 25, 40); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  /* ------------------------------------------------------------ the curtain: the show played back as a film */
  var FILM = null;   /* {segs, total, file, raf, nodes} */
  function premiere() {
    if (!ST || !lines() || FILM) return; stopHold(true); micOff(); if (TUNE) { TUNE.then(function (t) { t.stop(); }); TUNE = null; TUNEK = ""; }
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    FILM = { nodes: [] }; G("stfilm").classList.add("on"); G("stfilm").classList.remove("done");
    var g = G("stfcv").getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, FW, FH);
    /* everything the film needs, then it starts */
    var places = {}; places[ST.s0 ? ST.s0.place : ST.place] = 1; ST.ev.forEach(function (e) { if (e.type === "place") places[e.k] = 1; if (e.type === "sur") places[e.k] = 1; });
    var sn = { drumroll: 1, curtain: 1, applause: 1, scribble: 1, pop: 1, zip: 1 }; Object.keys(places).forEach(function (k) { sn["loop_" + PK[k].tune] = 1; sn[PK[k].snd] = 1; });
    Promise.all([img(BASE + "bg/curtain.jpg?v=" + VER), img(BASE + "end.jpg?v=" + VER)].concat(Object.keys(places).map(photo)).concat(Object.keys(sn).map(snd))).then(function (r) {
      if (!FILM) return; FILM.curtain = r[0]; FILM.end = r[1]; FILM.photos = {}; Object.keys(places).forEach(function (k, i) { FILM.photos[k] = r[2 + i]; });
      compile(); runFilm();
    }).catch(function () { endFilm(); });
  }
  function compile() {
    var S = ST.s0 ? JSON.parse(JSON.stringify(ST.s0)) : snapshot(), t = 2.9, segs = [], place = S.place;
    var pos = S.cast.map(function (c) { return { x: c.x, y: c.y, s: c.s, on: c.on }; });
    ST.ev.forEach(function (e) {
      var d = e.type === "say" ? e.dur + 0.35 : e.type === "move" ? e.dur + 0.2 : e.type === "place" ? 1.3 : e.type === "sur" ? (FXDUR[PK[e.k].fx] || 3) + 0.2 : 0.8;
      segs.push({ e: e, t0: t, t1: t + d, pos: pos.map(function (p) { return { x: p.x, y: p.y, s: p.s, on: p.on }; }), place: place });
      if (e.path) { var L = e.path[e.path.length - 1]; pos[e.who].x = L[1]; pos[e.who].y = L[2]; pos[e.who].s = L[3]; }
      if (e.type === "join") { pos[e.who] = { x: e.x, y: e.y, s: e.s, on: true }; }
      if (e.type === "leave") pos[e.who].on = false;
      if (e.type === "place") place = e.k;
      t += d;
    });
    var bows = { t0: t, t1: t + 3.0, pos: pos, place: place };
    FILM.segs = segs; FILM.bows = bows; FILM.total = bows.t1; FILM.s0 = S; FILM.place0 = S.place;
  }
  function stateAt(t) {
    var F = FILM, sg = null, i; for (i = 0; i < F.segs.length; i++) if (t >= F.segs[i].t0 && t < F.segs[i].t1) { sg = F.segs[i]; break; }
    if (!sg) { if (t >= F.bows.t0) return { pos: F.bows.pos, place: F.bows.place, bows: t - F.bows.t0 }; return { pos: F.segs.length ? F.segs[0].pos : F.bows.pos, place: F.place0 }; }
    var e = sg.e, lt = t - sg.t0, pos = sg.pos.map(function (p) { return { x: p.x, y: p.y, s: p.s, on: p.on }; }), st = { pos: pos, place: sg.place, seg: sg, lt: lt };
    if (e.path) { var P = e.path, q = P[P.length - 1]; for (var j = 1; j < P.length; j++) if (P[j][0] >= lt) { var a = P[j - 1], b = P[j], u = (lt - a[0]) / Math.max(0.001, b[0] - a[0]); q = [lt, lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)]; break; } pos[e.who].x = q[1]; pos[e.who].y = q[2]; pos[e.who].s = q[3]; }
    if (e.type === "join") { pos[e.who] = { x: e.x, y: e.y, s: e.s, on: true, pop: lt }; }
    if (e.type === "leave") { pos[e.who].leave = lt; }
    if (e.type === "place") { st.from = sg.place; st.place = e.k; st.mix = seg(lt, 0.1, 0.8); }
    if (e.type === "sur") st.fx = { k: PK[e.k].fx, el: lt };
    return st;
  }
  function runFilm() {
    var F = FILM, a = actx(); quietFilm(); G("stfilm").classList.remove("done");
    F.file = F.file || null; var rec = F.file ? null : record();
    var when = a ? a.currentTime + 0.15 : 0, t0 = performance.now() + 150, bus = a.createGain(), mus = a.createGain(); bus.gain.value = 0.9; bus.connect(OUT()); if (F.dest) bus.connect(F.dest);
    mus.gain.value = 0.3; mus.connect(bus); F.nodes.push({ stop: function () { try { bus.disconnect(); } catch (e) {} } });
    function one(name, at, gain, rate) { snd(name).then(function (buf) { if (!buf || !FILM) return; var s = a.createBufferSource(), gg = a.createGain(); s.buffer = buf; if (rate) s.playbackRate.value = rate; gg.gain.value = gain; s.connect(gg); gg.connect(bus); try { s.start(when + at); } catch (e) {} F.nodes.push(s); }); }
    one("drumroll", 0.2, 0.7); one("curtain", 1.55, 0.7);
    /* music: each place's tune from where the show goes there */
    var mk = [{ t: 0.9, k: F.place0 }]; F.segs.forEach(function (s) { if (s.e.type === "place") mk.push({ t: s.t0 + 0.4, k: s.e.k }); });
    mk.forEach(function (m, i) {
      var g2 = a.createGain(), end = i + 1 < mk.length ? mk[i + 1].t : F.total + 0.5; g2.gain.setValueAtTime(0, when); g2.gain.setValueAtTime(0, when + m.t); g2.gain.linearRampToValueAtTime(1, when + m.t + 0.6); g2.gain.setValueAtTime(1, when + end); g2.gain.linearRampToValueAtTime(0, when + end + 0.6); g2.connect(mus);
      loopTune(PK[m.k].tune, g2, when + m.t, when + end + 0.7).then(function (h) { if (FILM) F.nodes.push(h); else h.stop(); });
    });
    F.segs.forEach(function (s) {
      var e = s.e;
      if (e.type === "say") { mus.gain.setValueAtTime(0.3, when + s.t0 + Math.max(0, e.at - 0.15)); mus.gain.linearRampToValueAtTime(0.08, when + s.t0 + e.at); mus.gain.setValueAtTime(0.08, when + s.t0 + e.at + e.buf.duration); mus.gain.linearRampToValueAtTime(0.3, when + s.t0 + e.at + e.buf.duration + 0.3);
        var v = a.createBufferSource(); v.buffer = e.buf; v.connect(bus); try { v.start(when + s.t0 + e.at); } catch (x) {} F.nodes.push(v); }
      if (e.type === "sur") { var P = PK[e.k]; one(P.snd, s.t0 + 0.05, P.snd === "applause" ? 0.75 : 0.7); }
      if (e.type === "join") one("pop", s.t0 + 0.05, 0.6);
      if (e.type === "leave") one("zip", s.t0 + 0.05, 0.5);
      if (e.type === "place") one("zip", s.t0 + 0.1, 0.4);
    });
    one("applause", F.bows.t0 + 0.2, 0.8); one("curtain", F.bows.t1 - 1.0, 0.6); one("scribble", F.total + 0.02, 0.9);
    var g = G("stfcv").getContext("2d"), cam = { x: FA / 2, y: 0.5, z: 1 }, last = -1;
    function tick() {
      if (!FILM) return; var t = a && a.state === "running" ? a.currentTime - when : (performance.now() - t0) / 1000; if (t < 0) t = 0;
      var dt = last < 0 ? 0 : clamp(t - last, 0, 0.1); last = t;
      if (t < F.total) drawFilm(g, t, cam, dt);
      else { g.drawImage(F.end, 0, 0, FW, FH); }
      if (t >= F.total + END) { F.raf = 0; if (F.rec) { var r = F.rec; F.rec = null; r.keep = true; try { r.mr.stop(); } catch (e) {} } G("stfilm").classList.add("done"); return; }
      F.raf = requestAnimationFrame(tick);
    }
    F.raf = requestAnimationFrame(tick);
  }
  function drawFilm(g, t, cam, dt) {
    var F = FILM, S = stateAt(t), place = S.place, P = PK[place];
    /* where the camera looks: whoever is talking or moving, otherwise the whole stage */
    var tx = FA / 2, ty = 0.5, tz = 1;
    if (S.seg && (S.seg.e.type === "say" || S.seg.e.type === "move")) { var p = S.pos[S.seg.e.who]; tx = p.x; ty = p.y - p.s * 0.55; tz = S.seg.e.type === "say" ? 1.16 : 1.06; }
    var k = 1 - Math.exp(-dt * 2.6); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    var V = frameView(FW, FH, cam);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, FW, FH);
    if (S.from) { drawPhoto(g, V, F.photos[S.from]); drawPhoto(g, V, F.photos[place], eio(S.mix)); } else drawPhoto(g, V, F.photos[place]);
    var fx = S.fx;
    if (fx && fx.k === "spot") fxDraw(g, FW, FH, "spot", fx.el);
    var list = []; S.pos.forEach(function (p, i) { if (p.on) list.push(i); });
    if (S.seg && S.seg.e.who != null) { list = list.filter(function (i) { return i !== S.seg.e.who; }); if (S.pos[S.seg.e.who].on) list.push(S.seg.e.who); }
    if (fx && fx.k === "spot") spotOn(g, V, list.map(function (i) { var p = S.pos[i]; return { x: p.x, y: p.y, s: p.s }; }), fx.el);
    list.forEach(function (i, j) {
      var p = S.pos[i], c = ST.cast[i], o = fx ? fxCast(fx.k, fx.el, j) : {}; o.float = (S.from ? PK[S.from] : P).float && P.float;
      o.sq = (o.sq || 1) * (1 + 0.012 * Math.sin(t * 2.2 + i * 1.7));
      if (p.pop != null) { var u = p.pop / 0.4; if (u < 1) { o.sq *= 0.3 + 0.7 * u + 0.2 * Math.sin(u * Math.PI); o.alpha = clamp(u * 2, 0, 1); } }
      if (p.leave != null) { var lu = clamp(p.leave / 0.5, 0, 1); o.dy = (o.dy || 0) + 0.4 * lu * lu; o.alpha = 1 - lu; }
      if (S.seg && S.seg.e.type === "say" && S.seg.e.who === i) { var e = S.seg.e, lt = S.lt - e.at, idx = Math.floor(lt * 50); if (idx >= 0 && idx < e.env.length) { var lv = e.env[idx]; o.sq *= 1 + 0.08 * lv; o.rot = (o.rot || 0) + 4 * lv * Math.sin(t * 18); } }
      if (S.bows != null) { var bu = S.bows; o.rot = (o.rot || 0) - 14 * Math.sin(Math.PI * seg(bu, 0.3 + j * 0.12, 1.2 + j * 0.12)) * (1); o.dy = (o.dy || 0) - 0.05 * Math.abs(Math.sin(Math.PI * seg(bu, 1.3, 2.2) * 2)); }
      drawCast(g, V, { cv: c.cv, ar: c.ar, x: p.x, y: p.y, s: p.s }, o);
    });
    if (fx && fx.k !== "spot") fxDraw(g, FW, FH, fx.k, fx.el);
    /* the curtain opens at the start and closes at the end */
    var open = t < 3 ? eio(seg(t, 1.5, 2.8)) : S.bows != null ? 1 - eio(seg(S.bows, 2.0, 3.0)) : 1;
    if (open < 1) curtain(g, 1 - open);
  }
  function curtain(g, closed) {
    var c = FILM.curtain, hw = c.width / 2, dw = FW / 2, off = (1 - closed) * dw * 0.92;
    g.drawImage(c, 0, 0, hw, c.height, -off, 0, dw, FH); g.drawImage(c, hw, 0, hw, c.height, FW / 2 + off, 0, dw, FH);
    var sh = g.createLinearGradient(0, 0, 0, 80); sh.addColorStop(0, "rgba(20,0,0,.5)"); sh.addColorStop(1, "rgba(20,0,0,0)"); g.fillStyle = sh; g.fillRect(0, 0, FW, 80);
  }
  function record() {
    var F = FILM, cv = G("stfcv"); if (!window.MediaRecorder || !cv.captureStream || !AC) return null;
    var st, ty = "", mr, types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    try { st = cv.captureStream(30); F.dest = AC.createMediaStreamDestination(); F.dest.stream.getAudioTracks().forEach(function (tr) { st.addTrack(tr); }); } catch (e) { F.dest = null; return null; }
    for (var i = 0; i < types.length; i++) { try { if (MediaRecorder.isTypeSupported(types[i])) { ty = types[i]; break; } } catch (e) {} }
    try { mr = ty ? new MediaRecorder(st, { mimeType: ty, videoBitsPerSecond: 5000000 }) : new MediaRecorder(st); } catch (e) { F.dest = null; return null; }
    var R = { mr: mr, ch: [], keep: false }; mr.ondataavailable = function (e) { if (e.data && e.data.size) R.ch.push(e.data); };
    mr.onstop = function () {
      st.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} }); if (!R.keep || !R.ch.length || !FILM) return;
      var mt = (mr.mimeType || ty || "video/webm").split(";")[0], name = "step-by-draw-show" + (/mp4/.test(mt) ? ".mp4" : ".webm"), blob = new Blob(R.ch, { type: mt });
      try { FILM.file = new File([blob], name, { type: mt }); } catch (e) { FILM.file = blob; FILM.file.name = name; }
    };
    try { mr.start(250); F.rec = R; } catch (e) { F.dest = null; return null; }
    return R;
  }
  function quietFilm() { var F = FILM; if (!F) return; (F.nodes || []).forEach(function (n) { try { n.stop(); } catch (e) {} }); F.nodes = []; if (F.raf) cancelAnimationFrame(F.raf); F.raf = 0; if (F.rec) { var r = F.rec; F.rec = null; r.keep = false; try { r.mr.stop(); } catch (e) {} } }
  function endFilm() { quietFilm(); FILM = null; G("stfilm").classList.remove("on", "done"); if (ST && ST.open) tune(); }

  /* ------------------------------------------------------------ the way in (7 Dec 2026: the only Studio; the old Show modes and My shows are no longer reached)
     The clapperboard on the home screen and the "make a show with it" button on a finished drawing both open this stage.
     step-by.com/draw/?studio opens it straight away. */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("#showtile,#mkshow"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); open({});
  }, true);
  if (/[?&]studio\b/.test(location.search)) { var go = function () { setTimeout(function () { open({}); }, 600); }; if (document.readyState === "complete") go(); else window.addEventListener("load", go); }
  window.__studio = { open: open, close: close, _st: function () { return ST; }, _film: function () { return FILM; }, _pitch: pitchShift, _places: PL };
})();
