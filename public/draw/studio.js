/* 7 Dec 2026: Studio (the clapperboard), one stage. Live for everyone from 7 Dec 14:30 (was on a test link first).
   The stage opens empty and the child chooses who is in the show from the tray: tap a drawing to put it on, tap again to take it
   off (up to 4). The tray holds a camera tile (photograph a new drawing) and the child's photographed drawings (the newest photo
   of each, up to 40). With no photographed drawing yet, the tray shows three pictures (draw it, take its photo, it comes to the stage)
   and a hand taps the camera tile. Ready-made drawings are no longer offered (8 Dec); two are still used in the picture guide. Before the first line the cast lines itself up.
   Hold a drawing and talk: the voice is recorded while the finger slides it, then it plays straight back in a funny voice (pinch
   to resize: smaller is squeakier, bigger deeper). Hold without talking and it just moves there. Tap a drawing and it does a
   trick with a sound (jump, spin, wiggle, flip, rocket, ta-da: each tap the next one). Drawings sway gently by themselves.
   36 real places (the Make it move photos plus six new ones), each with its own tune and one surprise to tap (the twinkling star).
   Buttons: places, undo, the curtain, and a yellow ? that opens a picture guide (six moving pictures, no words; it opens by
   itself the first time). The curtain plays the show back as a film (the camera goes to whoever is talking, the music dips under
   voices), ending on the Step by Draw end page with watch again, share and new show. Choosing the cast and the place before the
   first line is not part of the film. Sharing goes through the grown-ups gate (mim-films.js).
   Voices stay on this device: nothing is uploaded. The microphone is asked for on the first real hold (grown-ups card), kept
   ready while the stage is in use so the first word is not lost, and let go after a quiet minute, for the film and on closing.
   If it is refused a crossed-out microphone button shows, to try again. */
(function () {
  "use strict";
  var G = function (i) { return document.getElementById(i); };
  var BASE = "mim-kit/", VER = "s1", TAU = Math.PI * 2, FA = 0.5625;   /* the stage is a 9:16 frame: 0.5625 wide, 1 high */
  var FW = 720, FH = 1280, MAXLINES = 10, MAXHOLD = 6, MAXON = 4, END = 2.6, S0 = 0.2;   /* S0: a drawing's height when it comes on */
  var NAVY = "#081130";
  var READY = ["dx_lion", "dx_robot", "dx_monkey_m", "dx_octopus_o", "dx_unicorn", "dx_frog", "dx_owl_o", "dx_astronaut"];   /* ready-made drawings from the app, so there is always someone to put on the stage */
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
  function base(c) { return Math.min(S0, 0.27 / c.ar); }   /* the height a drawing comes on at: S0, less for a wide one, so it is never wider than about half a phone screen */
  function voiceFor(c) { return clamp(1.62 * Math.pow(base(c) / c.s, 0.55), 0.68, 2.1); }   /* pinched smaller is squeakier, bigger is deeper */

  var BADGE = {}; (function () { var S = {"me": "<circle cx='24' cy='25' r='19' fill='#f8cfa6' stroke='#081130' stroke-width='2.5'/><path d='M7 21q1-15 17-15t17 15q-8-7-17-7T7 21z' fill='#6b3f1f' stroke='#081130' stroke-width='2.5' stroke-linejoin='round'/><circle cx='18' cy='25' r='2.4' fill='#081130'/><circle cx='30' cy='25' r='2.4' fill='#081130'/><path d='M17 32q7 6 14 0' fill='none' stroke='#081130' stroke-width='2.5' stroke-linecap='round'/>", "funny": "<circle cx='24' cy='24' r='20' fill='#ffd43b' stroke='#081130' stroke-width='2.5'/><path d='M13 20q3.5-3.5 7 0' fill='none' stroke='#081130' stroke-width='2.5' stroke-linecap='round'/><circle cx='31' cy='19' r='2.6' fill='#081130'/><path d='M12 27q12 15 24 0z' fill='#081130'/><path d='M19.5 33.5q4.5 5 9 0q-4.5-2.5-9 0z' fill='#f0308a'/>", "squeak": "<circle cx='11' cy='13' r='9' fill='#f7b6c9' stroke='#081130' stroke-width='2.5'/><circle cx='37' cy='13' r='9' fill='#f7b6c9' stroke='#081130' stroke-width='2.5'/><ellipse cx='24' cy='28' rx='16' ry='15' fill='#c9ced8' stroke='#081130' stroke-width='2.5'/><circle cx='18' cy='25' r='2.4' fill='#081130'/><circle cx='30' cy='25' r='2.4' fill='#081130'/><circle cx='24' cy='32' r='3' fill='#f0308a'/><path d='M3 30l10 1.5M3 37l10-2.5M45 30l-10 1.5M45 37l-10-2.5' stroke='#081130' stroke-width='2' stroke-linecap='round'/>", "giant": "<circle cx='11' cy='12' r='7' fill='#a0622d' stroke='#081130' stroke-width='2.5'/><circle cx='37' cy='12' r='7' fill='#a0622d' stroke='#081130' stroke-width='2.5'/><circle cx='24' cy='26' r='19' fill='#a0622d' stroke='#081130' stroke-width='2.5'/><ellipse cx='24' cy='33' rx='9' ry='7' fill='#e8c39a'/><path d='M14 18l7 3M34 18l-7 3' stroke='#081130' stroke-width='3' stroke-linecap='round'/><circle cx='18' cy='24.5' r='2.4' fill='#081130'/><circle cx='30' cy='24.5' r='2.4' fill='#081130'/><ellipse cx='24' cy='30' rx='3.5' ry='2.5' fill='#081130'/><path d='M19 36q5 3 10 0' fill='none' stroke='#081130' stroke-width='2.2' stroke-linecap='round'/>", "robot": "<path d='M24 4v6' stroke='#081130' stroke-width='2.5'/><circle cx='24' cy='4.5' r='3' fill='#e5484d' stroke='#081130' stroke-width='2'/><rect x='7' y='10' width='34' height='32' rx='6' fill='#b9c3d1' stroke='#081130' stroke-width='2.5'/><rect x='13' y='18' width='8' height='8' rx='1.5' fill='#3fa9f5' stroke='#081130' stroke-width='2'/><rect x='27' y='18' width='8' height='8' rx='1.5' fill='#3fa9f5' stroke='#081130' stroke-width='2'/><rect x='14' y='31' width='20' height='6' rx='1.5' fill='#fff' stroke='#081130' stroke-width='2'/><path d='M19 31v6M24 31v6M29 31v6' stroke='#081130' stroke-width='1.6'/>", "monster": "<path d='M13 15L8 3l10 8M35 15l5-12-10 8' fill='#f5e6c8' stroke='#081130' stroke-width='2.2' stroke-linejoin='round'/><path d='M5 30q0-20 19-20t19 20q0 14-19 14T5 30z' fill='#57c25a' stroke='#081130' stroke-width='2.5'/><circle cx='24' cy='23' r='7' fill='#fff' stroke='#081130' stroke-width='2.2'/><circle cx='25' cy='24' r='3.2' fill='#081130'/><path d='M13 33q11 9 22 0z' fill='#081130'/><path d='M17 33.6l2 3.2 2-3M27 33.6l2 3.2 2-3' fill='#fff'/>", "move": "<circle cx='24' cy='24' r='22' fill='#2a8fd8'/><path d='M10 24h28M31 16l8 8-8 8M17 16l-8 8 8 8' fill='none' stroke='#fff' stroke-width='4.5' stroke-linecap='round' stroke-linejoin='round'/>", "act": "<circle cx='24' cy='24' r='22' fill='#f5b301'/><path d='M24 9l4.4 9.6 10.4 1.1-7.8 7 2.3 10.3L24 31.6l-9.3 5.4 2.3-10.3-7.8-7 10.4-1.1z' fill='#fff'/>", "join": "<circle cx='24' cy='24' r='22' fill='#2fb344'/><path d='M24 13v22M13 24h22' stroke='#fff' stroke-width='5' stroke-linecap='round'/>", "leave": "<circle cx='24' cy='24' r='22' fill='#8a93a6'/><path d='M13 24h22' stroke='#fff' stroke-width='5' stroke-linecap='round'/>", "sur": "<rect width='48' height='48' fill='#fff8dc'/><path d='M24 4l5 15 15 5-15 5-5 15-5-15-15-5 15-5z' fill='#f5b301' stroke='#c98a00' stroke-width='1.5' stroke-linejoin='round'/>"}; Object.keys(S).forEach(function (k) { BADGE[k] = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'>" + S[k] + "</svg>"); }); })();
  var VO = ["me", "funny", "squeak", "giant", "robot", "monster"];   /* my own voice, funny, mouse, bear (deep), robot, monster */
  function norm(z) { var pk = 0, j, n = z.length; for (j = 0; j < n; j++) if (Math.abs(z[j]) > pk) pk = Math.abs(z[j]); if (pk > 0.001) { var k = Math.min(6, 0.9 / pk); for (j = 0; j < n; j++) z[j] *= k; } for (j = 0; j < Math.min(400, n); j++) { z[j] *= j / 400; z[n - 1 - j] *= j / 400; } return z; }
  function voiceFx(x, sr, vo, pf) {
    var z, i;
    if (vo === "me") return norm(new Float32Array(x));
    if (vo === "squeak") return pitchShift(x, 2.0);
    if (vo === "giant") return pitchShift(x, 0.66);
    if (vo === "robot") { z = pitchShift(x, 1.0); var d = Math.round(sr * 0.011), y = new Float32Array(z.length); for (i = 0; i < z.length; i++) { var r = z[i] * (0.2 + 0.8 * Math.sin(TAU * 52 * i / sr)); y[i] = r + (i >= d ? 0.55 * y[i - d] : 0); } return norm(y); }
    if (vo === "monster") { z = pitchShift(x, 0.6); var t = Math.tanh(2.4); for (i = 0; i < z.length; i++) z[i] = Math.tanh(2.4 * z[i]) / t; return norm(z); }
    return pitchShift(x, pf || 1.62);
  }
  function applyVoice(ev) { var z = voiceFx(ev.raw, ev.sr, ev.vo, ev.pf), b = AC.createBuffer(1, z.length, ev.sr); b.getChannelData(0).set(z); ev.buf = b; ev.env = envelope(z, ev.sr); ev.dur = Math.max(ev.t, ev.at + b.duration); }
  /* ------------------------------------------------------------ the microphone: on only while a drawing is held */
  var MIC = null, MICP = null, MICWANT = false, MICERR = false, MICFAIL = false, MICASK = 0;   /* MICASK: 0 not asked yet, 1 asking, 2 off, 3 allowed */
  function sess(t) { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) {} }   /* iPhone: say when we record and when we only play, so play-back is not left quiet */
  function micOn() {
    MICWANT = true;
    if (MIC) return Promise.resolve(MIC);
    if (MICP) return MICP;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { MICERR = true; return Promise.resolve(null); }
    var a = actx(); if (!a) { MICERR = true; return Promise.resolve(null); }
    sess("play-and-record");
    MICP = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }).then(function (st) {
      MICP = null;
      if (!MICWANT) { st.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); sess("playback"); return null; }   /* let go before the microphone was ready */
      var src = a.createMediaStreamSource(st), sp = a.createScriptProcessor(2048, 1, 1), mute = a.createGain(); mute.gain.value = 0;
      src.connect(sp); sp.connect(mute); mute.connect(a.destination);
      sp.onaudioprocess = function (e) { var R = ST && ST.hold && ST.hold.rec; if (!R) return; var d = e.inputBuffer.getChannelData(0), c = new Float32Array(d), s = 0; for (var i = 0; i < c.length; i++) s += c[i] * c[i]; var v = Math.sqrt(s / c.length); R.ch.push(c); R.lv = v; if (v > R.pk) R.pk = v; };
      MIC = { st: st, src: src, sp: sp, mute: mute }; return MIC;
    }).catch(function () { MICP = null; MICERR = true; sess("playback"); return null; });
    return MICP;
  }
  function micOff() { MICWANT = false; if (!MIC) return; try { MIC.sp.onaudioprocess = null; MIC.src.disconnect(); MIC.sp.disconnect(); MIC.mute.disconnect(); } catch (e) {} MIC.st.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); MIC = null; sess("playback"); }
  var WARM = 0;
  function warm() {   /* keeps the microphone ready while the stage is being used, so the first word is not lost; let go after a quiet minute, for the film, the guide and when the stage closes */
    if (MICASK !== 3 || !ST || !ST.open || FILM || HELP) return Promise.resolve(null);
    clearTimeout(WARM); WARM = setTimeout(cool, 60000); return micOn();
  }
  function cool() { clearTimeout(WARM); WARM = 0; if (ST && ST.hold) { WARM = setTimeout(cool, 10000); return; } micOff(); }
  function micBtn() { var b = G("stmic"); if (b) b.classList.toggle("on", MICASK === 2); }
  function askMic() {   /* the grown-ups card: shown the first time a drawing is held, and again from the crossed-out microphone button */
    MICASK = 1;
    G("stcardp").textContent = MICFAIL ? "The microphone is switched off for this site. Allow it in your browser settings, then tap Allow." : "The Studio records voices for the show. They stay on this device and are never uploaded.";
    G("stcard").classList.add("on");
    G("styes").onclick = function () { G("stcard").classList.remove("on"); MICERR = false; micOn().then(function (m) { MICASK = m ? 3 : 2; MICFAIL = !m; MICERR = false; if (m) warm(); else micOff(); micBtn(); }); };
    G("stno").onclick = function () { G("stcard").classList.remove("on"); MICASK = 2; micBtn(); };
  }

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
  /* ready-made drawings: the app's own finished picture as a paper cut-out with a white edge, like a photographed one */
  var RCACHE = {};
  function sticker(c) {
    var w = c.width, h = c.height, d;
    try { d = c.getContext("2d").getImageData(0, 0, w, h).data; } catch (e) { return c; }
    var out = new Uint8Array(w * h), st = new Int32Array(w * h), n = 0, i, p, x, y;
    function see(q) { if (!out[q] && d[q * 4 + 3] < 40) { out[q] = 1; st[n++] = q; } }
    for (i = 0; i < w; i++) { see(i); see((h - 1) * w + i); } for (i = 0; i < h; i++) { see(i * w); see(i * w + w - 1); }
    while (n) { p = st[--n]; x = p % w; y = (p - x) / w; if (x > 0) see(p - 1); if (x < w - 1) see(p + 1); if (y > 0) see(p - w); if (y < h - 1) see(p + w); }
    var m = document.createElement("canvas"); m.width = w; m.height = h; var mg = m.getContext("2d"), im = mg.createImageData(w, h), o = im.data;
    for (i = 0; i < w * h; i++) if (!out[i]) { o[i * 4] = 255; o[i * 4 + 1] = 254; o[i * 4 + 2] = 249; o[i * 4 + 3] = 255; }   /* everything the outline closes in is paper */
    mg.putImageData(im, 0, 0);
    var r = document.createElement("canvas"); r.width = w; r.height = h; var rg = r.getContext("2d"), R = Math.max(5, Math.round(Math.max(w, h) * 0.016));
    for (i = 0; i < 20; i++) rg.drawImage(m, Math.cos(i / 20 * TAU) * R, Math.sin(i / 20 * TAU) * R);
    rg.drawImage(m, 0, 0); rg.drawImage(c, 0, 0);
    return r;
  }
  function readyCast(key) {
    if (RCACHE[key] !== undefined) return RCACHE[key];
    var res = null;
    try {
      var D = (typeof DX !== "undefined" && DX && DX.get) ? DX.get(key) : null;
      if (D && D.steps && D.canvas) {
        var cw = D.canvas.w || 100, ch = D.canvas.h || 100, k = 520 / Math.max(cw, ch), pad = 22, c = document.createElement("canvas"); c.width = Math.round(cw * k) + pad * 2; c.height = Math.round(ch * k) + pad * 2;
        var g = c.getContext("2d", { willReadFrequently: true }); g.translate(pad, pad); g.scale(k, k);
        D.steps.forEach(function (s) { (s.add || []).forEach(function (it) { if (!it.fill) return; g.fillStyle = it.fill; if (it.cut) { g.save(); it.cut.forEach(function (q) { g.clip(new Path2D("M-9999 -9999H9999V9999H-9999Z " + q), "evenodd"); }); g.fill(new Path2D(it.d)); g.restore(); } else g.fill(new Path2D(it.d)); }); });
        g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#2b2b2b";
        D.steps.forEach(function (s) { (s.add || []).forEach(function (it) { if (it.fill) return; g.lineWidth = (it.w || 1.4) * 0.6; g.stroke(new Path2D(it.d)); }); });
        res = trim(sticker(c));
      }
    } catch (e) { res = null; }
    RCACHE[key] = res; return res;
  }
  /* test page (step-by.com/draw/?studio&demo): the 26 Animals A to Z drawings redrawn the way a child might (wobbly lines, coloured in a
     bit outside them, a little crooked), so the Studio can be tried without real photos. Nothing is saved; the real app never shows these. */
  var DEMO = /[?&]demo\b/.test(location.search);
  function demoKeys() {
    var out = []; try { (window.SBSETS || []).forEach(function (cat) { (cat.cols || []).forEach(function (c) { if (c.id === "animals-AZ" && c.has) "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(function (L) { if (c.has[L]) out.push(c.has[L]); }); }); }); } catch (e) {}
    return out;
  }
  function kidCast(key, n) {
    try {
      var D = (typeof DX !== "undefined" && DX && DX.get) ? DX.get(key) : null; if (!D || !D.steps || !D.canvas) return null;
      var r = rng(97 + n * 131), cw = D.canvas.w || 100, ch = D.canvas.h || 100, k = 480 / Math.max(cw, ch), pad = 44, c = document.createElement("canvas"); c.width = Math.round(cw * k) + pad * 2; c.height = Math.round(ch * k) + pad * 2;
      var g = c.getContext("2d", { willReadFrequently: true }); g.translate(pad, pad); g.scale(k, k);
      D.steps.forEach(function (s) { (s.add || []).forEach(function (it) { if (!it.fill) return; g.save(); g.globalAlpha = 0.8; g.translate((r() - 0.5) * 2.2, (r() - 0.5) * 2.2); g.fillStyle = it.fill; if (it.cut) it.cut.forEach(function (q) { g.clip(new Path2D("M-9999 -9999H9999V9999H-9999Z " + q), "evenodd"); }); g.fill(new Path2D(it.d)); g.restore(); }); });
      g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = ["#2b2b2b", "#3a2a5c", "#5a3312", "#1d3d6b"][n % 4];
      D.steps.forEach(function (s) { (s.add || []).forEach(function (it) { if (it.fill) return; g.lineWidth = (it.w || 1.4) * (0.8 + 0.35 * r()); g.stroke(new Path2D(it.d)); }); });
      var w = c.width, h = c.height, src = g.getImageData(0, 0, w, h), o = g.createImageData(w, h), a = 3.5 + 3 * r(), f1 = 34 + 26 * r(), f2 = 30 + 30 * r(), p1 = r() * 9, p2 = r() * 9, x, y;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var sx = Math.round(x + a * Math.sin(y / f1 + p1) + a * 0.45 * Math.sin(y / (f1 * 0.31) + p2)), sy = Math.round(y + a * Math.sin(x / f2 + p2) + a * 0.45 * Math.sin(x / (f2 * 0.29) + p1));
        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; var q = (sy * w + sx) * 4, t = (y * w + x) * 4; o.data[t] = src.data[q]; o.data[t + 1] = src.data[q + 1]; o.data[t + 2] = src.data[q + 2]; o.data[t + 3] = src.data[q + 3];
      }
      var m = document.createElement("canvas"); m.width = w; m.height = h; m.getContext("2d").putImageData(o, 0, 0);
      var R = document.createElement("canvas"); R.width = w + 60; R.height = h + 60; var rg = R.getContext("2d", { willReadFrequently: true }); rg.translate(R.width / 2, R.height / 2); rg.rotate((r() - 0.5) * 0.16); rg.drawImage(m, -w / 2, -h / 2);
      return trim(sticker(R));
    } catch (e) { return null; }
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
        .forEach(function (m) { var k = m.key || m.id; if (!seen[k] && out.length < 40) { seen[k] = 1; out.push(m); } });
      return out;
    });
  }
  function blobImg(b) { return new Promise(function (res) { var u = URL.createObjectURL(b), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = u; }); }

  /* ------------------------------------------------------------ state */
  var ST = null;   /* {cast:[{id,key,cv,ar,face,x,y,s,on}], place, ev:[], snaps:[], fx:{k,t0}, hold, open} */
  function snapshot() { return { place: ST.place, cast: ST.cast.map(function (c) { return { x: c.x, y: c.y, s: c.s, on: c.on }; }) }; }
  function restore(S) { ST.place = S.place; S.cast.forEach(function (o, i) { var c = ST.cast[i]; if (c) { c.x = o.x; c.y = o.y; c.s = o.s; c.on = o.on; } }); }
  function onStage() { return ST.cast.filter(function (c) { return c.on; }); }
  function setup(e) { return e.type === "join" || e.type === "leave" || e.type === "place"; }
  function lines() { return ST.ev.filter(function (e) { return e.type === "say" || e.type === "move" || e.type === "act"; }).length; }
  function push(e) { ST.ev.push(e); ST.done = false; ST.was = null; paintStrip(); paintButtons(); }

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
    "#sbst #stvo{right:max(14px,env(safe-area-inset-right));bottom:calc(258px + env(safe-area-inset-bottom));background:#fff center/84% no-repeat}" +
    "#stvsg{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}#stvsg button{aspect-ratio:1;border-radius:50%;border:0;background:#f1f4f9 center/80% no-repeat;padding:0}#stvsg button.sel{box-shadow:0 0 0 4px #2fb344;background-color:#dff6e3}" +
    "#sttray .tth{flex:none;height:72px;display:flex;align-items:center;margin-left:8px}#sttray .tth svg{height:72px;width:auto;display:block}" +
    "#stbl{left:max(18px,calc(env(safe-area-inset-left) + 4px));bottom:calc(196px + env(safe-area-inset-bottom))}#sbst #stbl svg{width:30px;height:30px}" +
    "#ststrip{position:absolute;left:82px;right:12px;top:calc(max(14px,calc(env(safe-area-inset-top) + 8px)) + 70px);height:72px;display:flex;gap:8px;align-items:center;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;padding:0 6px;scrollbar-width:none}#ststrip::-webkit-scrollbar{display:none}" +
    "#ststrip .sbc{position:relative;flex:none;width:52px;height:58px;border-radius:14px;border:0;padding:0;background:#fff center 42%/72% no-repeat;box-shadow:0 3px 0 rgba(8,17,48,.25),0 4px 10px rgba(8,17,48,.22)}#ststrip .sbc.pl{background-size:cover}#ststrip .sbc.cur{box-shadow:0 0 0 4px #2a8fd8,0 4px 10px rgba(8,17,48,.22)}" +
    "#ststrip .sbc b{position:absolute;left:-5px;top:-5px;min-width:20px;height:20px;border-radius:10px;background:#081130;color:#fff;font:700 12px/20px -apple-system,system-ui,sans-serif;text-align:center}" +
    "#ststrip .sbc i{position:absolute;right:-6px;bottom:-6px;width:26px;height:26px;border-radius:50%;background:#fff center/88% no-repeat;box-shadow:0 1px 3px rgba(8,17,48,.45)}#ststrip .sbc.nw{animation:stin .45s}@keyframes stin{0%{transform:scale(.3)}70%{transform:scale(1.12)}100%{transform:scale(1)}}" +
    "#ststrip .sbe{flex:none;width:52px;height:58px;border-radius:14px;border:3px dashed rgba(255,255,255,.9);box-sizing:border-box;background:rgba(8,17,48,.14)}" +
    "#stcsbg{position:absolute;inset:0;z-index:4;display:none}#stcsbg.on{display:block}" +
    "#stcs,#stms,#stvs{position:absolute;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:5;background:#fff;border-radius:26px;box-shadow:0 6px 0 rgba(8,17,48,.22),0 10px 24px rgba(8,17,48,.3);padding:14px;display:none;box-sizing:border-box}#stcs.on,#stms.on,#stvs.on{display:block;animation:stup .22s ease-out}@keyframes stup{0%{transform:translateY(40px);opacity:0}100%{transform:none;opacity:1}}" +
    "#sbst .r1{display:flex;align-items:center;gap:14px;margin-bottom:12px}#stcsf{width:64px;height:64px;border-radius:16px;background:#e9f4ff center/80% no-repeat;flex:none}" +
    "#sbst #stcsp{position:static;width:64px;height:64px;background:#2fb344;color:#fff;flex:none}#sbst #stcsp svg{width:32px;height:32px}#sbst .shx{position:static;margin-left:auto;width:46px;height:46px;flex:none}" +
    "#stcsv{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}#stcsv button{aspect-ratio:1;border-radius:50%;border:0;background:#f1f4f9 center/80% no-repeat;padding:0}#stcsv button.sel{box-shadow:0 0 0 4px #2fb344;background-color:#dff6e3}" +
    "#stmsg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}#stmsg button{aspect-ratio:1;border-radius:16px;border:0;background:#f1f4f9;font-size:30px;line-height:1;padding:0;font-family:'Apple Color Emoji','Noto Color Emoji',sans-serif}#stmsg button.sel{box-shadow:0 0 0 4px #2fb344;background:#dff6e3}" +
    "#stmu{right:max(14px,env(safe-area-inset-right));bottom:calc(192px + env(safe-area-inset-bottom))}#sbst #stmu.on{background:#2fb344;color:#fff}" +
    "#ststrip i{width:27px;height:27px;border-radius:50%;flex:none;border:2.5px dashed rgba(255,255,255,.9);background:rgba(8,17,48,.18) center/82% no-repeat}" +
    "#ststrip i.f{border:2.5px solid #fff;background-color:#fff;box-shadow:0 2px 5px rgba(8,17,48,.35)}#ststrip i.m{border-style:dashed;border-color:#fff;background-color:#fff}" +
    "#ststrip i.p{border:2.5px solid #fff;background-size:cover;box-shadow:0 2px 5px rgba(8,17,48,.35)}#ststrip i.j{border:2.5px solid #2fb344;background-color:#fff}#ststrip i.l{border:2.5px solid #fff;background-color:#fff;opacity:.45}" +
    "#ststrip i.a{border:2.5px solid #f5b301;background-color:#fff8dc;box-shadow:0 2px 5px rgba(8,17,48,.35)}" +
    "#ststrip i.s{border:2.5px solid #fff;background-color:#fff;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z' fill='%23f5b301'/%3E%3C/svg%3E\");background-size:62%}" +
    "#sttray{position:absolute;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));height:96px;border-radius:26px;background:rgba(255,255,255,.94);box-shadow:0 5px 0 rgba(8,17,48,.22),0 8px 18px rgba(8,17,48,.25);display:flex;align-items:center;gap:10px;padding:0 12px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x}" +
    "#sttray .tt{width:72px;height:72px;border-radius:16px;background:#e9f4ff center/84% no-repeat;border:0;border-bottom:4px solid #3d7fc4;position:relative;flex:none;padding:0}" +
    "#sttray .tt.on{background-color:#dff6e3;border-bottom-color:#2fb344;box-shadow:inset 0 0 0 4px #2fb344}#sttray .tt.on:after{content:'';position:absolute;right:-5px;top:-5px;width:22px;height:22px;border-radius:50%;background:#2fb344 url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5 9-10'/%3E%3C/svg%3E\") center/70% no-repeat}" +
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
    "#stend .rb{position:static}#stend .stbig{width:92px!important;height:92px!important;background:#2fb344!important;color:#fff!important}#stend .stbig svg{width:44px!important;height:44px!important}" +
    "#sbst #sthb{left:max(14px,env(safe-area-inset-left));top:calc(max(14px,calc(env(safe-area-inset-top) + 8px)) + 66px);background:#ffd43b}" +
    "#sbst #stmic{left:max(14px,env(safe-area-inset-left));top:calc(max(14px,calc(env(safe-area-inset-top) + 8px)) + 132px);display:none}#sbst #stmic.on{display:flex;animation:stpulse 1.6s infinite}" +
    "#sttray .tt.cam:before{content:'';position:absolute;right:-5px;top:-5px;width:22px;height:22px;border-radius:50%;background:#2a8fd8 url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='4.5' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E\") center/66% no-repeat}" +
    "#sttray .tt .hd{position:absolute;left:20px;top:33px;width:40px;height:50px;pointer-events:none;z-index:2;background:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='12 4 54 68'%3E%3Cpath d='M27 40V15A6 6 0 0 1 39 15V32L54 36Q62 38 60 45L57 62Q55 68 50 68H36Q32 68 30 65L17 47Q15 40 25 40Z' fill='%23fff' stroke='%23081130' stroke-width='3' stroke-linejoin='round'/%3E%3C/svg%3E\") center/contain no-repeat;filter:drop-shadow(0 2px 3px rgba(8,17,48,.4));animation:sttap 1.3s ease-in-out infinite}" +
    "#sttray .tt .rp{position:absolute;left:14px;top:14px;width:44px;height:44px;border-radius:50%;border:4px solid #2a8fd8;box-sizing:border-box;pointer-events:none;opacity:0;animation:strip 1.3s ease-out infinite}" +
    "@keyframes sttap{0%,100%{transform:translate(9px,11px)}42%,62%{transform:translate(0,0) scale(.93)}}@keyframes strip{0%,45%{opacity:0;transform:scale(.5)}55%{opacity:.95}100%{opacity:0;transform:scale(1.45)}}" +
    "#sthelp{position:absolute;inset:0;z-index:7;background:#fdf3d7;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;box-sizing:border-box;padding:calc(max(14px,env(safe-area-inset-top)) + 64px) 16px calc(env(safe-area-inset-bottom) + 16px)}#sthelp.on{display:flex}" +
    "#sthcv{flex:none;width:min(88vw,calc((100vh - 300px)*.75),450px);width:min(88vw,calc((100dvh - 280px)*.75),450px);height:auto;aspect-ratio:3/4;border-radius:28px;background:#081130;box-shadow:0 6px 0 rgba(8,17,48,.25),0 10px 24px rgba(8,17,48,.25)}" +
    "#sthdots{display:flex;gap:14px;align-items:center;height:18px;flex:none}#sthdots i{width:14px;height:14px;border-radius:50%;background:rgba(8,17,48,.22);transition:transform .15s}#sthdots i.on{background:#081130;transform:scale(1.3)}" +
    "#sbst #sthx{left:max(14px,env(safe-area-inset-left));top:max(14px,calc(env(safe-area-inset-top) + 8px))}" +
    "#sbst #sthnext{position:static;flex:none;width:84px;height:84px;background:#2fb344;color:#fff}#sbst #sthnext svg{width:42px;height:42px}";
  document.head.appendChild(css);
  var ICON = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>',
    cur: '<svg viewBox="0 0 60 60"><rect x="4" y="6" width="52" height="46" rx="5" fill="#cfeaff" stroke="#081130" stroke-width="3"/><path d="M4 6h14q-4 22 0 46H4zM56 6H42q4 22 0 46h14z" fill="#e5484d" stroke="#081130" stroke-width="2.5"/><path d="M25 19l14 10-14 10z" fill="#081130"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="#081130" stroke-width="2.4" stroke-linejoin="round"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="#081130" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#ffd9d6"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12a7 7 0 1 1 2.2 5.1"/><path d="M4 7v5.4h5.4"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.2L12 3.8l4.5 4.4M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.2 8.6a3.9 3.9 0 1 1 5.6 3.5c-1.2.7-1.8 1.4-1.8 2.9"/><path d="M12 19.2v.1"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M12.5 5.5L19 12l-6.5 6.5"/></svg>',
    tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.8 4.8L19 7.5"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    blank: '<svg viewBox="0 0 24 24" fill="#fff" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14.5 3v4.5H19" fill="#cfeaff"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5.5l11-2.2V15.5"/><circle cx="6.5" cy="18" r="2.7" fill="currentColor"/><circle cx="17.5" cy="15.5" r="2.7" fill="currentColor"/></svg>',
    micoff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/><path d="M4 3.5l16 17" stroke="#e5484d" stroke-width="3"/></svg>'
  };
  function build() {
    if (G("sbst")) return;
    var w = document.createElement("div"); w.id = "sbst"; w.className = "off";
    w.innerHTML = '<canvas class="stc" id="stcv"></canvas><div id="ststrip"></div>' +
      '<button class="rb" id="stx" aria-label="Close">' + ICON.x + '</button><button class="rb" id="stcur" aria-label="Play the show">' + ICON.cur + '</button>' +
      '<button class="rb" id="stpl" aria-label="Places"></button><button class="rb" id="stun" aria-label="Undo">' + ICON.undo + '</button>' +
      '<button class="rb" id="sthb" aria-label="How it works">' + ICON.help + '</button><button class="rb" id="stmic" aria-label="Turn the microphone on">' + ICON.micoff + '</button><button class="rb" id="stmu" aria-label="Music">' + ICON.note + '</button><button class="rb" id="stbl" aria-label="Start blank">' + ICON.blank + '</button><button class="rb" id="stvo" aria-label="Voices"></button><div id="sttray"></div><div id="stcsbg"></div>' +
      '<div id="stcs"><div class="r1"><div id="stcsf"></div><button class="rb" id="stcsp" aria-label="Play it">' + ICON.play + '</button><button class="rb shx" id="stcsx" aria-label="Close">' + ICON.x + '</button></div><div id="stcsv"></div></div>' +
      '<div id="stms"><div class="r1"><span style="font-size:34px;font-family:Apple Color Emoji,Noto Color Emoji,sans-serif">\ud83c\udfb5</span><button class="rb shx" id="stmsx" aria-label="Close">' + ICON.x + '</button></div><div id="stmsg"></div></div>' +
      '<div id="stvs"><div class="r1">' + ICON.mic + '<button class="rb shx" id="stvsx" aria-label="Close">' + ICON.x + '</button></div><div id="stvsg"></div></div>' +
      '<div id="stsheet"><button class="rb" id="stsback" aria-label="Back">' + ICON.back + '</button><div id="stgrid"></div></div>' +
      '<div id="stcard"><div>' + ICON.mic + '<b>Grown-ups</b><p id="stcardp">The Studio records voices for the show. They stay on this device and are never uploaded.</p><div class="row"><button class="no" id="stno">Not now</button><button class="yes" id="styes">Allow</button></div></div></div>' +
      '<div id="stfilm"><canvas id="stfcv" width="' + FW + '" height="' + FH + '"></canvas><button class="rb" id="stfx" aria-label="Back to the stage">' + ICON.x + '</button><div id="stend"><button class="rb" id="stagain" aria-label="Watch again">' + ICON.replay + '</button><button class="rb stbig" id="stshare" aria-label="Share my show">' + ICON.share + '</button><button class="rb" id="stnew" aria-label="New show">' + ICON.plus + '</button></div></div>' +
      '<div id="sthelp"><button class="rb" id="sthx" aria-label="Close">' + ICON.x + '</button><canvas id="sthcv" width="900" height="1200" aria-label="How it works, in pictures"></canvas><div id="sthdots"><i></i><i></i><i></i><i></i><i></i><i></i></div><button class="rb" id="sthnext" aria-label="Next">' + ICON.next + '</button></div>' +
      '<input type="file" id="stfile" accept="image/*" capture="environment" style="display:none">';
    document.body.appendChild(w);
    G("stx").onclick = close; G("stun").onclick = undo; G("stcur").onclick = premiere; G("stpl").onclick = openPlaces; G("stsback").onclick = function () { G("stsheet").classList.remove("on"); };
    G("stfx").onclick = endFilm; G("stagain").onclick = function () { if (FILM) runFilm(); }; G("stshare").onclick = function () { var n = 0; (function tryIt() { var M = window.__mimFilms; if (!FILM) return; if (FILM.file) { if (M && M.share) M.share(FILM.file); else save(FILM.file); } else if (n++ < 30) setTimeout(tryIt, 100); })(); };
    G("stfile").onchange = gotPhoto;
    G("stnew").onclick = function () { endFilm(); reset(); };
    G("sthb").onclick = openHelp; G("sthx").onclick = closeHelp; G("sthnext").onclick = function () { if (HELP) helpGo(HELP.n + 1); }; G("sthcv").onclick = function () { if (HELP) helpGo(HELP.n + 1); };
    [].forEach.call(G("sthdots").children, function (d, i) { d.onclick = function () { helpGo(i); }; });
    G("stcsbg").onclick = closeSheets; G("stcsx").onclick = closeSheets; G("stmsx").onclick = closeSheets; G("stmu").onclick = openMusic; G("stbl").onclick = blank; G("stvo").onclick = openVoices; G("stvsx").onclick = closeSheets;
    VO.forEach(function (k) { var b = document.createElement("button"); b.setAttribute("data-v", k); b.setAttribute("aria-label", "Voice " + k); b.style.backgroundImage = 'url("' + BADGE[k] + '")'; b.onclick = function () { pickVoice(k); }; G("stvsg").appendChild(b); });
    G("stcsp").onclick = function () { var e = ST && ST.ev[CARD]; if (e) playEv(e); };
    VO.forEach(function (k) { var b = document.createElement("button"); b.setAttribute("data-v", k); b.setAttribute("aria-label", "Voice " + k); b.style.backgroundImage = 'url("' + BADGE[k] + '")'; b.onclick = function () { setVoice(k); }; G("stcsv").appendChild(b); });
    TUNES.forEach(function (q) { var b = document.createElement("button"); b.setAttribute("data-t", q[0]); b.setAttribute("aria-label", q[0] ? "Music " + q[0] : "No music"); b.textContent = q[1]; b.onclick = function () { pickTune(q[0]); }; G("stmsg").appendChild(b); });
    G("stmic").onclick = function () { if (ST && !FILM) { stopHold(true); askMic(); } };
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
    opt = opt || {}; build(); actx(); size(); if (!MIC && !MICP) sess("playback");
    var w = G("sbst"); w.classList.remove("off");
    if (ST && (ST.done || !lines())) ST = null;   /* a finished show, or one not begun: start again with the newest drawings */
    var fresh = !ST; if (fresh) ST = { mus: MUSPICK, vo: VOPICK, cast: [], place: "stage", ev: [], snaps: [], fx: null, hold: null, s0: null, k: opt.key || null };
    ST.open = true;
    var want = opt.key || null, K = window.__mimKit, def = want && K && K.films && K.films[want], mine = ST;
    if (fresh && def && PK[def.bg]) ST.place = def.bg;
    paintButtons(); paintStrip(); tune(); loop(); micBtn();
    ACTS.forEach(function (A) { A.snds.forEach(function (q) { snd(q[0]); }); }); snd("pop"); snd("zip");   /* so the first tap answers at once */
    if (!fresh) {
      paintTray();
      makes().then(function (list) {
        var have = {}; ST.cast.forEach(function (c) { have[c.id] = 1; });
        return Promise.all(list.filter(function (m) { return !have[m.id]; }).map(function (m) { return blobImg(m.blob).then(function (im) { if (!im) return null; var t = trim(im); return { id: m.id, key: m.key, nw: m.t || Date.now(), cv: t.cv, ar: t.ar, face: t.face, x: 0, y: 0, s: S0, on: false }; }); }));
      }).then(function (add) {
        if (ST !== mine) return;
        add.filter(Boolean).forEach(function (c) { ST.cast.push(c); if (ST.s0) ST.s0.cast.push({ x: 0, y: 0, s: S0, on: false }); ST.snaps.forEach(function (q) { q.cast.push({ x: 0, y: 0, s: S0, on: false }); }); });
        if (add.length) paintTray();
        if (want) { var j = -1; ST.cast.forEach(function (c, i) { if (j < 0 && c.key === want && !c.rm) j = i; }); if (j >= 0 && !ST.cast[j].on) join(j); }
      });
      return;
    }
    (DEMO ? Promise.resolve([]) : makes()).then(function (list) {
      return Promise.all(list.map(function (m) { return blobImg(m.blob).then(function (im) { if (!im) return null; var t = trim(im); return { id: m.id, key: m.key, cv: t.cv, ar: t.ar, face: t.face, x: 0, y: 0, s: S0, on: false }; }); }));
    }).then(function (cast) {
      if (ST !== mine) return;
      ST.cast = cast.filter(Boolean);
      if (DEMO) demoKeys().forEach(function (k, n) { var t = kidCast(k, n); if (t) ST.cast.push({ id: "d_" + k, key: k, cv: t.cv, ar: t.ar, face: t.face, x: 0, y: 0, s: S0, on: false }); });   /* the test page's 26 animals */
      /* the stage starts empty: the child chooses who is in the show from the tray. Coming from one drawing, that one is already there. */
      if (want) { var c = ST.cast.filter(function (q) { return q.key === want && !q.rm; })[0]; if (c) { c.on = true; c.x = FA / 2; c.y = 0.775; c.s = base(c); c.jn = 1; } }
      ST.s0 = snapshot(); paintTray(); paintButtons();
      var seen = 1; try { seen = localStorage.getItem("sbst-help"); } catch (e) {}
      if (!seen && !opt.quiet) openHelp();   /* the first time: the picture guide */
    });
  }
  function reset() {   /* a new show: an empty stage, the same drawings in the tray */
    if (!ST) return; stopHold(true); ST.ev = []; ST.snaps = []; ST.fx = null; ST.done = false; ST.was = null; TALK = null; ST.place = "stage";
    ST.cast.forEach(function (c) { c.on = false; c.s = base(c); }); ST.s0 = snapshot(); paintStrip(); paintButtons(); paintTray(); tune();
  }
  function isBlank() { return !ST.ev.length && !onStage().length && ST.place === "stage" && !ST.mus; }
  function blank() {   /* the blank-page button: an empty stage, nothing in the storyboard and no music. Undo brings it all back, until something new is added. */
    if (!ST || FILM || ST.hold || isBlank()) return; closeSheets();
    var keep = { ev: ST.ev, snaps: ST.snaps, s0: ST.s0, now: snapshot(), mus: ST.mus, done: ST.done };
    ST.cast.forEach(function (c) { c.act = null; }); ST.mus = MUSPICK = ""; reset(); ST.was = keep; paintButtons(); fire("zip", 0.5, 0.7);
  }
  function unblank() {
    var w = ST.was; ST.was = null; ST.ev = w.ev; ST.snaps = w.snaps; ST.s0 = w.s0; restore(w.now); ST.done = w.done; ST.mus = MUSPICK = w.mus; ST.fx = null; TALK = null;
    paintStrip(); paintButtons(); paintTray(); tune(); fire("pop", 0.5);
  }
  function close() {
    closeHelp(); stopHold(true); clearTimeout(WARM); micOff(); sess("auto"); if (TUNE) { TUNE.then(function (t) { t.stop(); }); TUNE = null; }
    var w = G("sbst"); if (w) w.classList.add("off"); if (ST) ST.open = false; if (RAF) cancelAnimationFrame(RAF); RAF = 0;
  }
  var TUNE = null, TUNEK = "", MUSG = null, MUSV = 0.22, MUSPICK = "", VOPICK = "";
  var TUNES = [["", "\ud83d\udd07"], ["showtime", "\u2b50"], ["party", "\ud83c\udf88"], ["bouncy1", "\ud83d\udc38"], ["bouncy2", "\ud83c\udfc0"], ["bouncy3", "\ud83c\udfaa"], ["sunshine", "\u2600\ufe0f"], ["floaty", "\u2601\ufe0f"], ["sneaky", "\ud83d\udc40"], ["lullaby", "\ud83c\udf19"], ["fairytale", "\ud83d\udc51"], ["race", "\ud83c\udfc1"], ["sea", "\ud83c\udf0a"], ["snowy", "\u2744\ufe0f"], ["rainy", "\u2614"]];
  function tune() {   /* background music: none unless the child picks one with the music button */
    var a = actx(); if (!a || !ST) return; var k = ST.mus || "";
    if (!MUSG) { MUSG = a.createGain(); MUSG.gain.value = MUSV; MUSG.connect(OUT()); }
    if (TUNE && TUNEK === k) return; if (TUNE) { TUNE.then(function (t) { t.stop(); }); TUNE = null; }
    TUNEK = k; if (k) TUNE = loopTune(k, MUSG);
    var b = G("stmu"); if (b) b.classList.toggle("on", !!k);
  }
  function openMusic() { if (!ST || FILM) return; closeSheets(); [].forEach.call(G("stmsg").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-t") === (ST.mus || "")); }); G("stms").classList.add("on"); G("stcsbg").classList.add("on"); }
  function voiceNow() { return (ST && ST.vo) || "funny"; }
  function openVoices() { if (!ST || FILM || ST.hold) return; closeSheets(); [].forEach.call(G("stvsg").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-v") === voiceNow()); }); G("stvs").classList.add("on"); G("stcsbg").classList.add("on"); }
  function pickVoice(k) {   /* the voice button: every drawing talks in this voice from now on (a line already said is changed from its card) */
    ST.vo = VOPICK = k; ST.cast.forEach(function (c) { c.vo = null; }); [].forEach.call(G("stvsg").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-v") === k); }); paintButtons(); fire("pop", 0.4); setTimeout(closeSheets, 260);
  }
  function pickTune(k) { ST.mus = MUSPICK = k; tune(); paintButtons(); [].forEach.call(G("stmsg").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-t") === k); }); fire("pop", 0.35); }
  function musicTo(v) { if (MUSG && AC) { MUSG.gain.cancelScheduledValues(AC.currentTime); MUSG.gain.setTargetAtTime(v, AC.currentTime, 0.08); } }

  /* ------------------------------------------------------------ tray, strip, buttons */
  function order() {   /* the tray's order: photos taken here (newest first), the child's drawings, then the ready-made ones */
    var a = ST.cast.map(function (c, i) { return i; });
    a.sort(function (p, q) { var A = ST.cast[p], B = ST.cast[q]; return (A.rm ? 1 : 0) - (B.rm ? 1 : 0) || (B.nw || 0) - (A.nw || 0) || p - q; });
    return a;
  }
  function paintTray() {
    var t = G("sttray"); if (!t || !ST) return; var sl = t.scrollLeft; t.innerHTML = "";
    var cam = document.createElement("button"); cam.className = "tt cam"; cam.setAttribute("aria-label", "Add a drawing: take a photo of it"); cam.innerHTML = ICON.cam; cam.onclick = function () { G("stfile").click(); }; t.appendChild(cam);
    var show = !onStage().length && !lines();   /* nobody chosen yet: a hand taps the first drawing */
    if (!ST.cast.length && ST.s0) {   /* no drawings with a photo yet: a hand taps the camera, and three pictures say "draw it, take its photo, it comes to the stage" */
      cam.innerHTML = ICON.cam + '<i class="rp"></i><i class="hd"></i>'; var hn = document.createElement("div"); hn.className = "tth"; hn.setAttribute("role", "img"); hn.setAttribute("aria-label", "Draw a picture, take a photo of it, and it comes to the stage"); hn.innerHTML = HOWTO; t.appendChild(hn);
    }
    order().forEach(function (i, n) {
      var c = ST.cast[i], b = document.createElement("button"); b.className = "tt" + (c.on ? " on" : ""); b.style.backgroundImage = "url(" + c.face + ")"; b.setAttribute("data-i", i);
      b.setAttribute("aria-label", "Drawing " + (n + 1) + (c.on ? ", on the stage" : "")); b.setAttribute("aria-pressed", c.on ? "true" : "false");
      b.onclick = function () { if (c.on) leave(i); else join(i); };
      if (show && n === 0) b.innerHTML = '<i class="rp"></i><i class="hd"></i>';
      t.appendChild(b);
    });
    t.scrollLeft = sl;
    G("stpl").style.backgroundImage = "url(" + BASE + "thumb/" + ST.place + ".jpg?v=" + VER + ")";
  }
  var HOWTO = '<svg viewBox="0 0 262 72" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    '<g transform="rotate(-5 36 36)"><rect x="10" y="8" width="50" height="56" rx="5" fill="#fff" stroke="#081130" stroke-width="2.5"/><circle cx="33" cy="36" r="11" fill="#ffd43b" stroke="#081130" stroke-width="2.5"/><path d="M33 19v-4M33 57v-4M16 36h4M46 36h4M21 24l3 3M45 48l-3-3M21 48l3-3M45 24l-3 3" stroke="#f08c00" stroke-width="2.5"/><circle cx="29.500" cy="34" r="1.300" fill="#081130"/><circle cx="36.500" cy="34" r="1.300" fill="#081130"/><path d="M29 39q4 3.500 8 0" stroke="#081130" stroke-width="2"/></g>' +
    '<path d="M50 62l16-22 6 4-16 22-8 3z" fill="#ff922b" stroke="#081130" stroke-width="2.500"/><path d="M66 40l6 4" stroke="#081130" stroke-width="2.500"/>' +
    '<path d="M82 36h14M91 30l6 6-6 6" stroke="#081130" stroke-width="3.500"/>' +
    '<rect x="108" y="20" width="50" height="36" rx="7" fill="#fff3c4" stroke="#081130" stroke-width="2.500"/><path d="M122 20l4-7h14l4 7" fill="#fff3c4" stroke="#081130" stroke-width="2.500"/><circle cx="133" cy="38" r="10" fill="#fff" stroke="#081130" stroke-width="2.500"/><circle cx="133" cy="38" r="4.500" fill="#ffd43b" stroke="#081130" stroke-width="2"/><circle cx="150" cy="27" r="2" fill="#e5484d"/>' +
    '<path d="M168 36h14M177 30l6 6-6 6" stroke="#081130" stroke-width="3.500"/>' +
    '<rect x="194" y="8" width="60" height="56" rx="6" fill="#f7d9b8" stroke="#081130" stroke-width="2.500"/><path d="M194 14q0-6 6-6h8q-3 26 0 50h-14zM254 14q0-6-6-6h-8q3 26 0 50h14z" fill="#e5484d" stroke="#081130" stroke-width="2.500"/><path d="M194 56h60v2q0 6-6 6h-48q-6 0-6-6z" fill="#b5651d" stroke="#081130" stroke-width="2.500"/><circle cx="224" cy="40" r="10" fill="#ffd43b" stroke="#081130" stroke-width="2.500"/><circle cx="220.500" cy="38" r="1.300" fill="#081130"/><circle cx="227.500" cy="38" r="1.300" fill="#081130"/><path d="M220 43q4 3.500 8 0" stroke="#081130" stroke-width="2"/><path d="M224 14l1.800 4.700 4.700 1.800-4.700 1.800-1.800 4.700-1.800-4.700-4.700-1.800 4.700-1.800z" fill="#fff" stroke="#f5b301" stroke-width="1.500"/></svg>';
  var CARD = -1;   /* the storyboard card whose sheet is open */
  function paintStrip() {   /* the storyboard: one card for each thing in the show, in order */
    var s = G("ststrip"); if (!s || !ST) return; var f = 0; while (f < ST.ev.length && setup(ST.ev[f])) f++;
    var n0 = s.querySelectorAll(".sbc").length, evs = ST.ev.slice(f); s.innerHTML = "";
    evs.forEach(function (e, j) {
      var b = document.createElement("button"), c = ST.cast[e.who], bg = e.type === "place" ? BASE + "thumb/" + e.k + ".jpg?v=" + VER : e.type === "sur" ? BADGE.sur : c && c.face;
      b.className = "sbc" + (e.type === "place" ? " pl" : "") + (CARD === f + j ? " cur" : "") + (j >= n0 && j === evs.length - 1 ? " nw" : ""); if (bg) b.style.backgroundImage = 'url("' + bg + '")';
      b.setAttribute("aria-label", "Part " + (j + 1));
      var nb = document.createElement("b"); nb.textContent = j + 1; b.appendChild(nb);
      var bk = e.type === "say" ? (e.vo || "funny") : { move: "move", act: "act", join: "join", leave: "leave" }[e.type];
      if (bk) { var ic = document.createElement("i"); ic.style.backgroundImage = 'url("' + BADGE[bk] + '")'; b.appendChild(ic); }
      b.onclick = function () { cardTap(f + j); }; s.appendChild(b);
    });
    if (lines() < MAXLINES) { var em = document.createElement("span"); em.className = "sbe"; s.appendChild(em); }
    s.scrollLeft = s.scrollWidth;
  }
  function playEv(e) {   /* a storyboard card played again on the stage */
    if (e.type === "say") say(e);
    else if (e.type === "act") { var c = ST.cast[e.who]; c.act = { k: e.k, t0: performance.now() }; actSounds(e, function (n, at, gain, rate) { setTimeout(function () { fire(n, gain, rate); }, at * 1000); }); }
    else if (e.type === "sur") { ST.fx = { k: PK[e.k].fx, t0: performance.now() }; fire(PK[e.k].snd, 0.7); }
    else { var d = ST.cast[e.who]; if (d) d.pop = performance.now(); fire("pop", 0.45); }
  }
  function cardTap(i) {
    var e = ST && ST.ev[i]; if (!e || FILM || ST.hold) return; playEv(e);
    if (e.type !== "say") { closeSheets(); return; }
    CARD = i; G("stms").classList.remove("on"); G("stcsf").style.backgroundImage = 'url("' + ST.cast[e.who].face + '")';
    [].forEach.call(G("stcsv").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-v") === (e.vo || "funny")); });
    G("stcs").classList.add("on"); G("stcsbg").classList.add("on"); paintStrip();
  }
  function setVoice(k) {   /* the same words again in another voice; that drawing keeps the voice for its next lines */
    var e = ST && ST.ev[CARD]; if (!e || e.type !== "say" || !e.raw) return;
    e.vo = k; ST.cast[e.who].vo = k; applyVoice(e);
    [].forEach.call(G("stcsv").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-v") === k); });
    paintStrip(); say(e);
  }
  function closeSheets() { var had = CARD >= 0; CARD = -1; ["stcs", "stms", "stvs", "stcsbg"].forEach(function (id) { var x = G(id); if (x) x.classList.remove("on"); }); if (had) paintStrip(); }
  function paintButtons() { if (!ST) return; G("stun").classList.toggle("dim", !ST.ev.length && !ST.was); G("stbl").classList.toggle("dim", isBlank()); G("stvo").style.backgroundImage = 'url("' + BADGE[voiceNow()] + '")'; var n = lines(); G("stcur").classList.toggle("dim", !n); G("stcur").classList.toggle("go", n >= 2); }

  /* ------------------------------------------------------------ tricks: a tap makes a drawing do one, with its sound; each tap is the next trick */
  var ACTS = [
    { k: "jump", d: 1.3, snds: [["boing", 0, 0.6], ["boing", 0.57, 0.4, 0, 1.25]] },
    { k: "spin", d: 1.5, snds: [["whee", 0, 0.55, 1]] },
    { k: "wiggle", d: 1.8, snds: [["heehee", 0, 0.6, 1]] },
    { k: "flip", d: 1.3, snds: [["yaaay", 0, 0.55, 1]] },
    { k: "rocket", d: 1.9, snds: [["whistle_up", 0, 0.35], ["bonk", 1.42, 0.7]] },
    { k: "tadaa", d: 1.5, snds: [["tadaa", 0, 0.6, 1], ["sparkle", 0.05, 0.35]] }
  ];
  function bump(u, c, w) { return Math.exp(-Math.pow((u - c) / w, 2)); }
  function actFx(k, el) {   /* how a trick moves a drawing, el seconds in */
    var A = ACTS[k], u = el / A.d, o = {}, h, p, w; if (!A || u < 0 || u > 1) return o;
    switch (A.k) {
      case "jump": p = Math.min(u / 0.88, 1); h = p >= 1 ? 0 : (p < 0.5 ? 1 : 0.6) * 4 * ((p * 2) % 1) * (1 - (p * 2) % 1); w = bump(u, 0.44, 0.045) + bump(u, 0.88, 0.045); o.dy = -0.13 * h; o.sq = (1 + 0.08 * h) * (1 - 0.14 * w); o.sx = (1 - 0.04 * h) * (1 + 0.1 * w); break;
      case "spin": o.rot = 720 * eio(u); o.dy = -0.05 * Math.sin(Math.PI * u); break;
      case "wiggle": w = Math.sin(u * Math.PI * 8) * env(u, 0.08, 0.14); o.rot = 16 * w; o.dx = 0.022 * w; o.dy = -0.016 * Math.abs(w); break;
      case "flip": o.dy = -0.2 * Math.sin(Math.PI * u); o.rot = -360 * eio(seg(u, 0.08, 0.92)); break;
      case "rocket": h = u < 0.75 ? Math.sin(Math.PI * clamp(u / 0.75, 0, 1)) : 0; w = bump(u, 0.75, 0.04); o.dy = -1.15 * h; o.sq = (1 + 0.18 * Math.min(1, h * 3)) * (1 - 0.2 * w); o.sx = (1 - 0.1 * Math.min(1, h * 3)) * (1 + 0.16 * w); break;
      case "tadaa": p = env(u, 0.22, 0.3); o.sq = 1 + 0.38 * p; o.sx = 1 + 0.38 * p; o.rot = 5 * Math.sin(u * Math.PI * 6) * p; o.deco = p; break;
    }
    return o;
  }
  function addFx(o, f) { o.dx = (o.dx || 0) + (f.dx || 0); o.dy = (o.dy || 0) + (f.dy || 0); o.rot = (o.rot || 0) + (f.rot || 0); o.sq = (o.sq || 1) * (f.sq || 1); o.sx = (o.sx || 1) * (f.sx || 1); if (f.deco) o.deco = f.deco; return o; }
  function actDeco(g, V, c, p, t) {   /* ta-da: little stars around it */
    var x = V.ox + c.x * V.k, y = V.oy + (c.y - c.s * 0.55) * V.k, r = Math.max(c.s, c.s * c.ar) * V.k * (0.62 + 0.25 * p);
    for (var i = 0; i < 7; i++) { var a = -Math.PI * 0.95 + i / 6 * Math.PI * 0.9 + 0.15 * Math.sin(t * 3 + i); star(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, (7 + (i % 3) * 3) * p * (V.k / 844)); }
  }
  function actSounds(e, play) { ACTS[e.k].snds.forEach(function (q) { play(q[0], q[1], q[2], q[3] ? 1.19 * (e.vr || 1) : (q[4] || 0)); }); }
  function act(i, snap) {   /* a tap: the next trick */
    var c = ST.cast[i], k = c.ak = ((c.ak == null ? -1 : c.ak) + 1) % ACTS.length, e = { type: "act", who: i, k: k, dur: ACTS[k].d, vr: clamp(voiceFor(c) / 1.62, 0.7, 1.3) };
    ST.snaps.push(snap || snapshot()); c.act = { k: k, t0: performance.now() }; push(e);
    actSounds(e, function (n, at, gain, rate) { if (at > 0) setTimeout(function () { if (c.act && c.act.k === k) fire(n, gain, rate); }, at * 1000); else fire(n, gain, rate); });
  }
  /* ------------------------------------------------------------ what the child does */
  function hit(p) {
    var on = ST.cast.map(function (c, i) { return i; }).filter(function (i) { return ST.cast[i].on; }).sort(function (a, b) { return ST.cast[a].y - ST.cast[b].y; });
    for (var j = on.length - 1; j >= 0; j--) { var c = ST.cast[on[j]], hw = c.s * c.ar / 2 + 0.02; if (p.x > c.x - hw && p.x < c.x + hw && p.y > c.y - c.s - 0.02 && p.y < c.y + 0.03) return on[j]; }
    return -1;
  }
  function starPos() { var vx = visX(); return { x: Math.min(vx[1], FA) - 0.09, y: 0.28 }; }
  var PTR = {};
  function down(e) {
    if (!ST || FILM) return; actx(); warm(); var p = toStage(e); PTR[e.pointerId] = p;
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
    if (MICASK === 0) { H.ask = setTimeout(function () { if (ST && ST.hold === H) { restore(H.snap); stopHold(true); askMic(); } }, 380); return; }
    if (MICASK === 3) { musicTo(0.0); MICERR = false; warm().then(function (m) { if (!m) { if (MICERR) { MICERR = false; MICASK = 2; MICFAIL = true; micBtn(); } return; } if (ST.hold !== H) return; H.rec = { ch: [], pk: 0, lv: 0, sr: AC.sampleRate, at: (performance.now() - H.t0) / 1000 }; }); }
  }
  function stopHold(drop) { var H = ST && ST.hold; if (!H) return; clearTimeout(H.timer); clearTimeout(H.ask); ST.hold = null; if (H.rec) H.rec = null; musicTo(MUSV); if (drop) PTR = {}; }
  function endHold(p) {
    var H = ST.hold; if (!H) return; clearTimeout(H.timer); clearTimeout(H.ask); var c = ST.cast[H.who], t = (performance.now() - H.t0) / 1000, R = H.rec;
    H.path.push([t, c.x, c.y, c.s]); ST.hold = null; PTR = {};
    var full = false;
    /* dropped on the tray: off the stage */
    if (p && p.sy > trayTop() - 6 && !full) { restore(H.snap); ST.snaps.push(H.snap); c.on = false; if (!lines()) arrange(); musicTo(MUSV); push({ type: "leave", who: H.who }); paintTray(); fire("zip", 0.5); return; }
    if (c.y > 0.96) c.y = 0.96;
    var voice = R && R.ch.length && R.pk > 0.02 && t > 0.4;
    if (MICASK === 3 && t > 2.2 && (!R || !R.ch.length)) { MICASK = 2; MICFAIL = true; clearTimeout(WARM); micOff(); micBtn(); }   /* held for a while and the microphone gave nothing */
    musicTo(MUSV);
    if (full) return;
    if (voice) {
      var n = 0; R.ch.forEach(function (x) { n += x.length; }); var x = new Float32Array(n), o = 0; R.ch.forEach(function (q) { x.set(q, o); o += q.length; });
      var ev = { type: "say", who: H.who, path: H.path, raw: x, sr: R.sr, vo: c.vo || voiceNow(), pf: voiceFor(c), at: R.at, t: t }; applyVoice(ev);
      ST.snaps.push(H.snap); push(ev); say(ev);
    } else if (H.moved) { ST.snaps.push(H.snap); push({ type: "move", who: H.who, path: H.path, dur: t }); }
    else { restore(H.snap); act(H.who, H.snap); }   /* a tap: a trick */
  }
  var TALK = null;   /* {who, t0, env} the live play-back after letting go */
  function say(ev) { var a = actx(); if (!a) return; var s = a.createBufferSource(); s.buffer = ev.buf; s.connect(OUT()); musicTo(0.07); try { s.start(); } catch (e) {} TALK = { who: ev.who, t0: performance.now(), env: ev.env, dur: ev.buf.duration }; s.onended = function () { musicTo(MUSV); }; }
  function arrange() {   /* before the first line the cast lines itself up, so nobody stands on anybody: one in the middle, two side by side, three or four in two rows */
    var on = onStage(); if (!on.length) return; on.sort(function (a, b) { return (a.jn || 0) - (b.jn || 0); });
    var vx = visX(), x0 = Math.max(vx[0], 0) + 0.1, x1 = Math.min(vx[1], FA) - 0.1;
    var L = [[[0.5, 0.775]], [[0.04, 0.775], [0.96, 0.775]], [[0, 0.78], [0.5, 0.715], [1, 0.78]], [[0, 0.78], [0.34, 0.715], [0.67, 0.78], [1, 0.715]]][Math.min(on.length, 4) - 1];
    on.forEach(function (c, i) { var q = L[Math.min(i, L.length - 1)]; c.x = lerp(x0, x1, q[0]); c.y = q[1]; });
  }
  function join(i) {
    if (!ST || FILM || ST.hold) return; var c = ST.cast[i]; if (c.on) return; if (onStage().length >= MAXON) { var b = G("sttray").querySelector('[data-i="' + i + '"]'); if (b && b.animate) b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], 260); return; }
    var snap = snapshot(), vx = visX(), slots = [0.5, 0.25, 0.75, 0.38, 0.62], used = onStage().map(function (o) { return o.x; }), best = slots[0], bd = -1;
    slots.forEach(function (f) { var x = lerp(vx[0] + 0.08, vx[1] - 0.08, f), d = used.length ? Math.min.apply(null, used.map(function (u) { return Math.abs(u - x); })) : 1; if (d > bd + 0.001) { bd = d; best = x; } });
    c.on = true; c.x = best; c.y = 0.775; c.s = base(c); c.pop = c.jn = performance.now(); if (!lines()) arrange();
    warm(); ST.snaps.push(snap); push({ type: "join", who: i, x: c.x, y: c.y, s: c.s }); paintTray(); fire("pop", 0.6);
  }
  function leave(i) {   /* tapping a drawing that is on the stage takes it off again */
    if (!ST || FILM || ST.hold) return; var c = ST.cast[i]; if (!c.on) return;
    ST.snaps.push(snapshot()); c.on = false; if (TALK && TALK.who === i) TALK = null; if (!lines()) arrange(); push({ type: "leave", who: i }); paintTray(); fire("zip", 0.5);
  }
  function surprise() { var P = PK[ST.place]; ST.snaps.push(snapshot()); ST.fx = { k: P.fx, t0: performance.now() }; push({ type: "sur", k: ST.place }); fire(P.snd, P.snd === "applause" ? 0.75 : 0.7); }
  function openPlaces() { if (!ST || FILM) return; closeSheets(); [].forEach.call(G("stgrid").children, function (b) { b.classList.toggle("sel", b.getAttribute("data-k") === ST.place); }); G("stsheet").classList.add("on"); G("stsheet").scrollTop = 0; PL.forEach(function (p) { img(BASE + "thumb/" + p[0] + ".jpg?v=" + VER).catch(function () {}); }); }
  function pickPlace(k) { G("stsheet").classList.remove("on"); if (k === ST.place) return; ST.snaps.push(snapshot()); ST.place = k; ST.fx = null; push({ type: "place", k: k }); paintTray(); tune(); fire("zip", 0.4); photo(k).catch(function () {}); }
  function undo() {
    if (!ST || FILM) return; if (!ST.ev.length) { if (ST.was) { closeSheets(); unblank(); } return; } closeSheets(); var e = ST.ev.pop(), S = ST.snaps.pop(); if (S) restore(S);
    ST.fx = null; TALK = null; ST.cast.forEach(function (c) { c.act = null; }); paintStrip(); paintButtons(); paintTray(); tune(); fire("zip", 0.35, 0.8);
  }
  function gotPhoto() {
    var f = G("stfile").files && G("stfile").files[0]; G("stfile").value = ""; if (!f) return;
    blobImg(f).then(function (im) {
      if (!im) return; var S = window.__showTest, cv = null; try { cv = S && S.cutout ? S.cutout(im) : null; } catch (e) { cv = null; }
      var t = trim(cv || im), i = ST.cast.length; ST.cast.push({ id: "p" + Date.now(), key: "", nw: Date.now(), cv: t.cv, ar: t.ar, face: t.face, x: 0, y: 0, s: S0, on: false });
      if (!ST.s0) ST.s0 = snapshot(); else ST.s0.cast.push({ x: 0, y: 0, s: S0, on: false });
      ST.snaps.forEach(function (s) { s.cast.push({ x: 0, y: 0, s: S0, on: false }); });
      paintTray(); join(i);
    });
  }

  /* ------------------------------------------------------------ the live picture */
  var RAF = 0;
  function loop() {
    if (RAF) cancelAnimationFrame(RAF);
    function f() { if (!ST || !ST.open) { RAF = 0; return; } RAF = requestAnimationFrame(f); if (!FILM && !HELP) live(); }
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
    var on = []; ST.cast.forEach(function (c, i) { if (c.on) on.push(i); }); on.sort(function (a, b) { return ST.cast[a].y - ST.cast[b].y; });
    if (ST.hold) { on = on.filter(function (i) { return i !== ST.hold.who; }); on.push(ST.hold.who); }
    if (fel >= 0 && ST.fx.k === "spot") spotOn(g, V, on.map(function (i) { return ST.cast[i]; }), fel);
    on.forEach(function (i, j) {
      var c = ST.cast[i], o = fel >= 0 ? fxCast(ST.fx.k, fel, j) : {}; o.float = P.float;
      o.sq = (o.sq || 1) * (1 + 0.012 * Math.sin(el * 2.2 + i * 1.7)); o.rot = (o.rot || 0) + 1.6 * Math.sin(el * 2.6 + i * 1.3);
      if (c.act) { var ael = (now - c.act.t0) / 1000; if (ael > ACTS[c.act.k].d) c.act = null; else addFx(o, actFx(c.act.k, ael)); }
      if (c.pop) { var u = (now - c.pop) / 350; if (u < 1) o.sq *= 0.6 + 0.4 * u + 0.15 * Math.sin(u * Math.PI); else c.pop = 0; }
      if (TALK && TALK.who === i) { var tt = (now - TALK.t0) / 1000; if (tt > TALK.dur + 0.1) TALK = null; else { var lv = TALK.env[Math.min(TALK.env.length - 1, Math.floor(tt * 50 * TALK.env.length / Math.max(1, TALK.dur * 50)))] || 0; o.sq *= 1 + 0.08 * lv; o.rot = (o.rot || 0) + 4 * lv * Math.sin(el * 18); o.dy = (o.dy || 0) - 0.016 * lv; } }
      if (ST.hold && ST.hold.who === i) { o.sq *= 1.04; o.rot = (o.rot || 0) + 3 * Math.sin(el * 9); }
      drawCast(g, V, c, o); if (o.deco) actDeco(g, V, c, o.deco, el);
    });
    if (fel >= 0 && ST.fx.k !== "spot") fxDraw(g, VW, VH, ST.fx.k, fel);
    if (ST.hold) holdRing(g, V, ST.cast[ST.hold.who], (now - ST.hold.t0) / 1000 / MAXHOLD, ST.hold.rec);
    if (!ST.fx && !ST.hold) { var sp = starPos(); star(g, V.ox + sp.x * V.k, V.oy + sp.y * V.k, 13 + 1.5 * Math.sin(el * 4)); }
    if (!lines() && !ST.hold && !TALK && on.length && MICASK !== 1 && !G("stsheet").classList.contains("on")) hint(g, V, ST.cast[on[on.length - 1]], el);
  }
  function holdRing(g, V, c, u, rec) {
    var x = V.ox + c.x * V.k, y = V.oy + (c.y - c.s / 2) * V.k, r = Math.max(c.s, c.s * c.ar) * V.k * 0.56;
    g.save(); g.lineWidth = 8; g.strokeStyle = rec ? "rgba(255,59,48,0.28)" : "rgba(255,255,255,0.35)"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = rec ? "#ff3b30" : "#fff"; g.lineCap = "round"; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(u, 0, 1)); g.stroke(); g.restore();
    if (rec) recBubble(g, x, y - c.s * V.k / 2 - 70, clamp(rec.lv * 14, 0, 1));
  }
  function hint(g, V, c, el) {   /* nothing said yet: a hand shows "press on a drawing, keep your finger there, and talk" */
    var x = V.ox + c.x * V.k, cy = V.oy + (c.y - c.s / 2) * V.k, r = Math.max(c.s, c.s * c.ar) * V.k * 0.56, t = el % 3.0, dn = t > 0.5 && t < 2.3, off = (1 - eio(seg(t, 0, 0.5)) + eio(seg(t, 2.3, 2.7))) * 30;
    if (dn) {
      g.save(); g.lineWidth = 7; g.strokeStyle = "rgba(255,255,255,0.4)"; g.beginPath(); g.arc(x, cy, r, 0, TAU); g.stroke();
      g.strokeStyle = "#fff"; g.lineCap = "round"; g.beginPath(); g.arc(x, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * 0.4 * (t - 0.5) / 1.8); g.stroke(); g.restore();
      if (MICASK !== 2) recBubble(g, x, cy - c.s * V.k / 2 - 70, 0.75);
    }
    hand(g, x + 6 + off, cy + 12 + off, 1.2, dn, seg(t, 0, 0.3) * (1 - seg(t, 2.4, 2.7)));
  }

  /* ------------------------------------------------------------ the curtain: the show played back as a film */
  var FILM = null;   /* {segs, total, file, raf, nodes} */
  function premiere() {
    if (!ST || !lines() || FILM) return; closeSheets(); stopHold(true); clearTimeout(WARM); micOff(); if (TUNE) { TUNE.then(function (t) { t.stop(); }); TUNE = null; TUNEK = ""; }
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    FILM = { nodes: [] }; G("stfilm").classList.add("on"); G("stfilm").classList.remove("done");
    var g = G("stfcv").getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, FW, FH);
    /* everything the film needs, then it starts */
    var places = {}; places[ST.s0 ? ST.s0.place : ST.place] = 1; places[ST.place] = 1; ST.ev.forEach(function (e) { if (e.type === "place") places[e.k] = 1; if (e.type === "sur") places[e.k] = 1; });
    var sn = { drumroll: 1, curtain: 1, applause: 1, scribble: 1, pop: 1, zip: 1 }; Object.keys(places).forEach(function (k) { sn[PK[k].snd] = 1; }); if (ST.mus) sn["loop_" + ST.mus] = 1;
    ST.ev.forEach(function (e) { if (e.type === "act") ACTS[e.k].snds.forEach(function (q) { sn[q[0]] = 1; }); });
    Promise.all([img(BASE + "bg/curtain.jpg?v=" + VER), img(BASE + "end.jpg?v=" + VER)].concat(Object.keys(places).map(photo)).concat(Object.keys(sn).map(snd))).then(function (r) {
      if (!FILM) return; FILM.curtain = r[0]; FILM.end = r[1]; FILM.photos = {}; Object.keys(places).forEach(function (k, i) { FILM.photos[k] = r[2 + i]; });
      compile(); runFilm();
    }).catch(function () { endFilm(); });
  }
  function compile() {
    var f = 0; while (f < ST.ev.length && setup(ST.ev[f])) f++;   /* choosing who is in it and where, before the first line, is not part of the show: the curtain opens on it */
    var S = JSON.parse(JSON.stringify(f > 0 && ST.snaps[f] ? ST.snaps[f] : (ST.s0 || snapshot()))), t = 2.9, segs = [], place = S.place;
    var pos = S.cast.map(function (c) { return { x: c.x, y: c.y, s: c.s, on: c.on }; });
    ST.ev.slice(f).forEach(function (e) {
      var d = e.type === "say" ? e.dur + 0.35 : e.type === "move" ? e.dur + 0.2 : e.type === "act" ? e.dur + 0.15 : e.type === "place" ? 1.3 : e.type === "sur" ? (FXDUR[PK[e.k].fx] || 3) + 0.2 : 0.8;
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
    if (e.type === "act") st.act = { who: e.who, k: e.k, el: lt };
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
    var mk = ST.mus ? [{ t: 0.9, k: ST.mus }] : [];   /* the music the child picked, or none */
    mk.forEach(function (m, i) {
      var g2 = a.createGain(), end = i + 1 < mk.length ? mk[i + 1].t : F.total + 0.5; g2.gain.setValueAtTime(0, when); g2.gain.setValueAtTime(0, when + m.t); g2.gain.linearRampToValueAtTime(1, when + m.t + 0.6); g2.gain.setValueAtTime(1, when + end); g2.gain.linearRampToValueAtTime(0, when + end + 0.6); g2.connect(mus);
      loopTune(m.k, g2, when + m.t, when + end + 0.7).then(function (h) { if (FILM) F.nodes.push(h); else h.stop(); });
    });
    F.segs.forEach(function (s) {
      var e = s.e;
      if (e.type === "say") { mus.gain.setValueAtTime(0.3, when + s.t0 + Math.max(0, e.at - 0.15)); mus.gain.linearRampToValueAtTime(0.08, when + s.t0 + e.at); mus.gain.setValueAtTime(0.08, when + s.t0 + e.at + e.buf.duration); mus.gain.linearRampToValueAtTime(0.3, when + s.t0 + e.at + e.buf.duration + 0.3);
        var v = a.createBufferSource(); v.buffer = e.buf; v.connect(bus); try { v.start(when + s.t0 + e.at); } catch (x) {} F.nodes.push(v); }
      if (e.type === "sur") { var P = PK[e.k]; one(P.snd, s.t0 + 0.05, P.snd === "applause" ? 0.75 : 0.7); }
      if (e.type === "act") actSounds(e, function (n, at, gain, rate) { one(n, s.t0 + 0.03 + at, gain, rate); });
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
      if (t >= F.total + END) { F.raf = 0; if (F.rec) { var r = F.rec; F.rec = null; r.keep = true; try { r.mr.stop(); } catch (e) {} } G("stfilm").classList.add("done"); if (ST) ST.done = true; return; }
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
    var list = []; S.pos.forEach(function (p, i) { if (p.on) list.push(i); }); list.sort(function (a, b) { return S.pos[a].y - S.pos[b].y; });
    if (S.seg && S.seg.e.who != null) { list = list.filter(function (i) { return i !== S.seg.e.who; }); if (S.pos[S.seg.e.who].on) list.push(S.seg.e.who); }
    if (fx && fx.k === "spot") spotOn(g, V, list.map(function (i) { var p = S.pos[i]; return { x: p.x, y: p.y, s: p.s }; }), fx.el);
    list.forEach(function (i, j) {
      var p = S.pos[i], c = ST.cast[i], o = fx ? fxCast(fx.k, fx.el, j) : {}; o.float = (S.from ? PK[S.from] : P).float && P.float;
      o.sq = (o.sq || 1) * (1 + 0.012 * Math.sin(t * 2.2 + i * 1.7)); o.rot = (o.rot || 0) + 1.6 * Math.sin(t * 2.6 + i * 1.3);
      if (S.act && S.act.who === i) addFx(o, actFx(S.act.k, S.act.el));
      if (p.pop != null) { var u = p.pop / 0.4; if (u < 1) { o.sq *= 0.3 + 0.7 * u + 0.2 * Math.sin(u * Math.PI); o.alpha = clamp(u * 2, 0, 1); } }
      if (p.leave != null) { var lu = clamp(p.leave / 0.5, 0, 1); o.dy = (o.dy || 0) + 0.4 * lu * lu; o.alpha = 1 - lu; }
      if (S.seg && S.seg.e.type === "say" && S.seg.e.who === i) { var e = S.seg.e, lt = S.lt - e.at, idx = Math.floor(lt * 50); if (idx >= 0 && idx < e.env.length) { var lv = e.env[idx]; o.sq *= 1 + 0.08 * lv; o.rot = (o.rot || 0) + 4 * lv * Math.sin(t * 18); o.dy = (o.dy || 0) - 0.016 * lv; } }
      if (S.bows != null) { var bu = S.bows; o.rot = (o.rot || 0) - 14 * Math.sin(Math.PI * seg(bu, 0.3 + j * 0.12, 1.2 + j * 0.12)) * (1); o.dy = (o.dy || 0) - 0.05 * Math.abs(Math.sin(Math.PI * seg(bu, 1.3, 2.2) * 2)); }
      drawCast(g, V, { cv: c.cv, ar: c.ar, x: p.x, y: p.y, s: p.s }, o); if (o.deco) actDeco(g, V, { ar: c.ar, x: p.x, y: p.y, s: p.s }, o.deco, t);
    });
    if (fx && fx.k !== "spot") fxDraw(g, FW, FH, fx.k, fx.el);
    /* the curtain opens at the start and closes at the end */
    var open = t < 3 ? eio(seg(t, 1.5, 2.8)) : S.bows != null ? 1 - eio(seg(S.bows, 2.0, 3.0)) : 1;
    if (open < 1) curtain(g, 1 - open);
  }
  function drapes(g, c, W, H, closed) {
    if (!c) { var w = W / 2 * (0.08 + 0.92 * closed); g.fillStyle = "#a3161f"; g.fillRect(0, 0, w, H); g.fillRect(W - w, 0, w, H); return; }
    var hw = c.width / 2, dw = W / 2, off = (1 - closed) * dw * 0.92;
    g.drawImage(c, 0, 0, hw, c.height, -off, 0, dw, H); g.drawImage(c, hw, 0, hw, c.height, W / 2 + off, 0, dw, H);
    var sh = g.createLinearGradient(0, 0, 0, H / 16); sh.addColorStop(0, "rgba(20,0,0,.5)"); sh.addColorStop(1, "rgba(20,0,0,0)"); g.fillStyle = sh; g.fillRect(0, 0, W, H / 16);
  }
  function curtain(g, closed) { drapes(g, FILM.curtain, FW, FH, closed); }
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

  /* ------------------------------------------------------------ the picture guide (the ? button): six moving pictures, no words
     Each picture is a small copy of the stage with a hand showing one thing: 1 choose drawings (or photograph a new one),
     2 hold a drawing and talk, 3 tap a storyboard card to hear it and choose a voice, 4 tap a drawing for a trick, 5 the star and the places, 6 the curtain. It opens by itself the first time. */
  var HELP = null, HW = 600, HH = 800, HLEN = [7.2, 6.3, 5.6, 4.6, 6.8, 7.8], SYNC = {}, P2D = {}, DOO = null;
  function pic(src) { if (!(src in SYNC)) { SYNC[src] = null; img(src).then(function (i) { SYNC[src] = i; }).catch(function () {}); } return SYNC[src]; }
  function bgp(k) { return pic(BASE + "bg/" + k + ".jpg?v=" + VER); }
  function thp(k) { return pic(BASE + "thumb/" + k + ".jpg?v=" + VER); }
  function p2(d) { return P2D[d] || (P2D[d] = new Path2D(d)); }
  function rrp(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function keyAt(K, t) { if (t <= K[0][0]) return K[0]; for (var i = 1; i < K.length; i++) if (t < K[i][0]) { var a = K[i - 1], b = K[i], u = eio((t - a[0]) / (b[0] - a[0])), o = [t]; for (var j = 1; j < a.length; j++) o.push(lerp(a[j], b[j], u)); return o; } return K[K.length - 1]; }
  function hand(g, fx, fy, sc, down, alpha) {   /* a pointing hand; (fx, fy) is the fingertip */
    if (alpha != null && alpha <= 0.01) return;
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.translate(fx, fy); g.scale(sc * (down ? 0.92 : 1), sc * (down ? 0.92 : 1)); g.translate(-33, -9);
    g.fillStyle = "#fff"; g.strokeStyle = NAVY; g.lineWidth = 3; g.lineJoin = "round"; g.shadowColor = "rgba(8,17,48,.4)"; g.shadowBlur = 9; g.shadowOffsetY = 3;
    g.beginPath(); g.moveTo(27, 40); g.lineTo(27, 15); g.arc(33, 15, 6, Math.PI, 0); g.lineTo(39, 32); g.lineTo(54, 36); g.quadraticCurveTo(62, 38, 60, 45); g.lineTo(57, 62); g.quadraticCurveTo(55, 68, 50, 68); g.lineTo(36, 68); g.quadraticCurveTo(32, 68, 30, 65); g.lineTo(17, 47); g.quadraticCurveTo(15, 40, 25, 40); g.closePath();
    g.fill(); g.shadowColor = "transparent"; g.stroke(); g.restore();
  }
  function tapRing(g, x, y, u, col) { if (u <= 0 || u >= 1) return; g.save(); g.strokeStyle = col || "#fff"; g.globalAlpha = 1 - u; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 16 + 40 * u, 0, TAU); g.stroke(); g.restore(); }
  function recBubble(g, x, y, lv) {   /* the white bubble with red bars: this drawing is listening */
    g.save(); g.fillStyle = "#fff"; g.shadowColor = "rgba(8,17,48,.3)"; g.shadowBlur = 10; rrp(g, x - 52, y, 104, 48, 20); g.fill(); g.shadowColor = "transparent"; g.fillStyle = "#ff3b30";
    for (var i = 0; i < 6; i++) { var h = 8 + 26 * lv * (0.5 + 0.5 * Math.sin(performance.now() / 90 + i * 1.3)); g.fillRect(x - 52 + 14 + i * 14, y + 24 - h / 2, 7, h); }
    g.restore();
  }
  function waves(g, x, y, dir, t, col, r0, alpha) {   /* sound coming out */
    g.save(); g.lineCap = "round";
    for (var i = 0; i < 3; i++) { var a = (alpha == null ? 1 : alpha) * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 10 - i * 1.3))); g.globalAlpha = a; g.strokeStyle = "#fff"; g.lineWidth = 11; g.beginPath(); g.arc(x, y, r0 + i * 18, dir - 0.55, dir + 0.55); g.stroke(); g.strokeStyle = col; g.lineWidth = 6; g.stroke(); }
    g.restore();
  }
  function face(g, x, y, r, open, alpha) {   /* a face talking (open: 0 a smile, up to 1 a wide mouth) */
    if (alpha <= 0.01) return;
    g.save(); g.globalAlpha = alpha; g.translate(x, y);
    g.shadowColor = "rgba(8,17,48,.35)"; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = "#ffd43b"; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.shadowColor = "transparent"; g.strokeStyle = NAVY; g.lineWidth = 3.5; g.stroke();
    g.fillStyle = NAVY; g.beginPath(); g.arc(-r * 0.24, -r * 0.22, r * 0.09, 0, TAU); g.fill(); g.beginPath(); g.arc(r * 0.4, -r * 0.22, r * 0.09, 0, TAU); g.fill();
    if (open > 0.2) { g.beginPath(); g.ellipse(r * 0.1, r * 0.34, r * 0.27, r * (0.08 + 0.24 * open), 0, 0, TAU); g.fill(); g.fillStyle = "#e5484d"; g.beginPath(); g.ellipse(r * 0.1, r * (0.36 + 0.14 * open), r * 0.15, r * 0.1 * open, 0, 0, TAU); g.fill(); }
    else { g.lineCap = "round"; g.beginPath(); g.arc(r * 0.08, r * 0.14, r * 0.42, 0.14 * Math.PI, 0.86 * Math.PI); g.stroke(); }
    g.restore();
  }
  var HPATH = { note: ["M9 18V5.5l11-2.2V15.5", "M3.8 18a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0", "M14.8 15.5a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0"], x: ["M6 6l12 12M18 6L6 18"], undo: ["M4 12a8 8 0 1 0 3-6.2", "M4 4v5h5"], help: ["M8.2 8.6a3.9 3.9 0 1 1 5.6 3.5c-1.2.7-1.8 1.4-1.8 2.9", "M12 19.2v.1"], replay: ["M5 12a7 7 0 1 1 2.2 5.1", "M4 7v5.4h5.4"], share: ["M12 15V4M7.5 8.2L12 3.8l4.5 4.4M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"], plus: ["M12 5v14M5 12h14"], tick: ["M5 12l5 5 9-10"], blank: ["M6 3h8.5L19 7.5V21H6z", "M14.5 3v4.5H19"], cam: ["M3 8h4l2-3h6l2 3h4v11H3z", "M8.4 13a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0"] };
  function glyph(g, kind, size, col, lw) { var q = size / 24; g.save(); g.scale(q, q); g.translate(-12, -12); g.strokeStyle = col || NAVY; g.lineWidth = lw || 3; g.lineCap = "round"; g.lineJoin = "round"; HPATH[kind].forEach(function (d) { g.stroke(p2(d)); }); g.restore(); }
  function hCards(g, list) {   /* the storyboard row */
    var x0 = 100, y0 = 98, w = 64, h = 72;
    list.forEach(function (q, i) {
      if (!q) return; var x = x0 + i * 78; g.save(); var z = q.z == null ? 1 : q.z; g.translate(x + w / 2, y0 + h / 2); g.scale(z, z); g.translate(-w / 2, -h / 2);
      g.shadowColor = "rgba(8,17,48,.3)"; g.shadowBlur = 6; g.shadowOffsetY = 3; g.fillStyle = "#fff"; rrp(g, 0, 0, w, h, 15); g.fill(); g.shadowColor = "transparent";
      if (q.k) { var th = thp(q.k); if (th) { g.save(); rrp(g, 0, 0, w, h, 11); g.clip(); g.drawImage(th, 0, 0, w, w * th.height / th.width); g.restore(); } }
      else if (q.sur) { var si = pic(BADGE.sur); if (si) { g.save(); rrp(g, 0, 0, w, h, 11); g.clip(); g.drawImage(si, -3, 0, h, h); g.restore(); } }
      else if (q.c && q.c.cv) { var cv = q.c.cv, f = 48 / Math.max(cv.width, cv.height); g.drawImage(cv, w / 2 - cv.width * f / 2, h * 0.44 - cv.height * f / 2, cv.width * f, cv.height * f); }
      if (q.press) { g.strokeStyle = "#2a8fd8"; g.lineWidth = 4; rrp(g, -1, -1, w + 2, h + 2, 12); g.stroke(); }
      var im = q.b && pic(BADGE[q.b]); if (q.b) { g.fillStyle = "#fff"; g.beginPath(); g.arc(w - 2, h - 2, 17, 0, TAU); g.fill(); if (im) g.drawImage(im, w - 16, h - 16, 28, 28); }
      g.fillStyle = NAVY; g.beginPath(); g.arc(2, 2, 13, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.font = "700 15px -apple-system,system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), 2, 3);
      g.restore();
    });
    var ex = x0 + list.length * 78; if (ex < 470) { g.save(); g.setLineDash([5, 4]); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2.5; rrp(g, ex, y0, w, h, 15); g.stroke(); g.restore(); }
  }
  function hBtn(g, x, y, r, kind, o) {   /* one of the stage's round buttons */
    o = o || {}; var a = o.alpha == null ? 1 : o.alpha; if (a <= 0.01) return;
    g.save(); g.translate(x, y); var z = (o.press ? 0.9 : 1) * (o.z == null ? 1 : o.z) * (o.pulse ? 1 + 0.06 * Math.sin(o.pulse * 4.5) : 1); g.scale(z, z); g.globalAlpha = a * (o.dim ? 0.45 : 1);
    if (o.pulse) { g.fillStyle = "#ffd43b"; g.beginPath(); g.arc(0, 0, r + 6, 0, TAU); g.fill(); }
    g.shadowColor = "rgba(8,17,48,.32)"; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = o.fill || (kind === "help" ? "#ffd43b" : "#fff"); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.shadowColor = "transparent";
    if (kind === "place") { var im = thp(o.k); if (im) { var d = (r - 4) * 2, h = d * im.height / im.width; g.save(); g.beginPath(); g.arc(0, 0, r - 4, 0, TAU); g.clip(); g.drawImage(im, -d / 2, -d / 2 - (h - d) * 0.7, d, h); g.restore(); } }
    else if (kind === "cur") { var q = r * 1.42 / 60; g.scale(q, q); g.translate(-30, -29); g.fillStyle = "#cfeaff"; g.strokeStyle = NAVY; g.lineWidth = 3; rrp(g, 4, 6, 52, 46, 5); g.fill(); g.stroke(); g.fillStyle = "#e5484d"; g.lineWidth = 2.5; g.fill(p2("M4 6h14q-4 22 0 46H4zM56 6H42q4 22 0 46h14z")); g.stroke(p2("M4 6h14q-4 22 0 46H4zM56 6H42q4 22 0 46h14z")); g.fillStyle = NAVY; g.fill(p2("M25 19l14 10-14 10z")); }
    else if (kind === "voice") { var bi = pic(BADGE[o.k || "funny"]); if (bi) g.drawImage(bi, -r * 0.84, -r * 0.84, r * 1.68, r * 1.68); }
    else glyph(g, kind, r * 0.98, o.col, 3);
    g.restore();
  }
  function fit(c, s) { return c ? Math.min(s, 0.25 / c.ar) : s; }
  function idle(el, i) { return { sq: 1 + 0.012 * Math.sin(el * 2.2 + i * 1.7) }; }
  function popIn(el, i, u) { var o = idle(el, i); if (u < 1) { u = clamp(u, 0, 1); o.sq *= 0.6 + 0.4 * u + 0.15 * Math.sin(u * Math.PI); o.alpha = clamp(u * 3, 0, 1); } return o; }
  function talkTo(o, t, el) { var lv = Math.abs(Math.sin(t * 13)) * (0.45 + 0.55 * Math.abs(Math.sin(t * 4.1))); o.sq *= 1 + 0.08 * lv; o.rot = (o.rot || 0) + 4 * lv * Math.sin(el * 18); return o; }
  function hc(g, V, c, x, y, s, o) { if (!c) return; drawCast(g, V, { cv: c.cv, ar: c.ar, x: x, y: y, s: s }, o); }
  function doodle() {   /* a child's own drawing for the guide: a sun in crayon, on paper and cut out */
    if (DOO) return DOO;
    var c = document.createElement("canvas"); c.width = c.height = 280; var g = c.getContext("2d"), i, a;
    g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#f08a24"; g.lineWidth = 10;
    for (i = 0; i < 10; i++) { a = i / 10 * TAU + 0.2; g.beginPath(); g.moveTo(140 + Math.cos(a) * (80 + (i % 2) * 4), 140 + Math.sin(a) * (80 + (i % 2) * 4)); g.lineTo(140 + Math.cos(a + 0.06) * (106 + (i % 3) * 5), 140 + Math.sin(a + 0.06) * (106 + (i % 3) * 5)); g.stroke(); }
    g.fillStyle = "#ffd43b"; g.strokeStyle = "#2b2b2b"; g.lineWidth = 6; g.beginPath(); for (i = 0; i <= 40; i++) { a = i / 40 * TAU; var r = 62 + 2.6 * Math.sin(a * 3 + 1); g.lineTo(140 + Math.cos(a) * r, 140 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#2b2b2b"; g.beginPath(); g.arc(119, 127, 6.5, 0, TAU); g.fill(); g.beginPath(); g.arc(160, 125, 6.5, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(113, 152); g.quadraticCurveTo(141, 181, 169, 150); g.stroke();
    DOO = { raw: c, cut: trim(sticker(c)) }; return DOO;
  }
  function hTray(g, tiles) {   /* the tray: {slot, dx, cam | c, on, press, a, z} */
    g.save(); g.shadowColor = "rgba(8,17,48,.28)"; g.shadowBlur = 16; g.shadowOffsetY = 6; g.fillStyle = "rgba(255,255,255,.95)"; rrp(g, 26, 664, 548, 112, 30); g.fill(); g.restore();
    g.save(); rrp(g, 26, 664, 548, 112, 30); g.clip();
    tiles.forEach(function (T) {
      if (!T) return; var a = T.a == null ? 1 : T.a; if (a <= 0.01) return;
      g.save(); g.globalAlpha = a; g.translate(44 + T.slot * 92 + (T.dx || 0) + 40, 720); var z = (T.press ? 0.9 : 1) * (T.z == null ? 1 : T.z); g.scale(z, z);
      g.fillStyle = T.cam ? "#e0a800" : T.on ? "#2fb344" : "#3d7fc4"; rrp(g, -40, -36, 80, 80, 18); g.fill();
      g.fillStyle = T.cam ? "#fff3c4" : T.on ? "#dff6e3" : "#e9f4ff"; rrp(g, -40, -40, 80, 80, 18); g.fill();
      if (T.on) { g.strokeStyle = "#2fb344"; g.lineWidth = 4; rrp(g, -38, -38, 76, 76, 16); g.stroke(); }
      if (T.cam) { glyph(g, "cam", 46, NAVY, 2.4); g.fillStyle = "#2a8fd8"; g.beginPath(); g.arc(31, -31, 13, 0, TAU); g.fill(); g.save(); g.translate(31, -31); glyph(g, "plus", 17, "#fff", 4); g.restore(); }
      else if (T.c && T.c.cv) { var cv = T.c.cv, f = 64 / Math.max(cv.width, cv.height); g.drawImage(cv, -cv.width * f / 2, -cv.height * f / 2, cv.width * f, cv.height * f); if (T.on) { g.fillStyle = "#2fb344"; g.beginPath(); g.arc(31, -31, 13, 0, TAU); g.fill(); g.save(); g.translate(31, -31); glyph(g, "tick", 17, "#fff", 4); g.restore(); } }
      g.restore();
    });
    g.restore();
  }
  function chrome(g, el, o) {   /* the stage's buttons, as they sit on the real screen */
    o = o || {};
    hBtn(g, 56, 58, 27, "x"); hBtn(g, 56, 124, 27, "help");
    hBtn(g, 540, 62, 35, "cur", { pulse: o.cur ? el : 0, press: o.curPress, dim: !o.lines && !o.cur });
    hBtn(g, 62, 606, 32, "place", { k: o.place || "stage", press: o.plPress }); hBtn(g, 544, 610, 27, "undo", { dim: !o.lines }); hBtn(g, 544, 546, 27, "note"); hBtn(g, 60, 536, 27, "blank"); hBtn(g, 544, 482, 27, "voice");
    hCards(g, o.cards || []);
    if (o.star !== false) star(g, 453, 192, 17 + 2 * Math.sin(el * 4));
  }
  var HSC = [
    function (g, V, t, el, A, B) {   /* 1: tap a drawing to put it on the stage; the camera adds your own */
      drawPhoto(g, V, bgp("stage"));
      var D = doodle(), L = HLEN[0], aOn = t >= 0.9, bOn = t >= 2.1, cOn = t >= 5.15, sl = eio(seg(t, 5.0, 5.35)) * 92;
      if (aOn) hc(g, V, A, 0.14, 0.77, fit(A, 0.2), popIn(el, 0, (t - 0.9) / 0.35));
      if (bOn) hc(g, V, B, 0.44, 0.77, fit(B, 0.2), popIn(el, 1, (t - 2.1) / 0.35));
      if (cOn) hc(g, V, D.cut, 0.29, 0.775, 0.17, popIn(el, 2, (t - 5.15) / 0.35));
      chrome(g, el, { place: "stage" });
      hTray(g, [{ slot: 0, cam: 1, press: t > 3.4 && t < 3.58 }, { slot: 1, dx: sl, c: A, on: aOn, press: t > 0.8 && t < 0.98 }, { slot: 2, dx: sl, c: B, on: bOn, press: t > 2.0 && t < 2.18 }, t > 5.0 ? { slot: 1, c: D.cut, on: cOn, a: seg(t, 5.0, 5.3), z: 0.6 + 0.4 * eio(seg(t, 5.0, 5.3)) } : null]);
      tapRing(g, 176, 720, (t - 0.8) / 0.5, "#2a8fd8"); tapRing(g, 268, 720, (t - 2.0) / 0.5, "#2a8fd8"); tapRing(g, 84, 720, (t - 3.4) / 0.5, "#2a8fd8");
      if (t > 3.6 && t < 5.15) {   /* the photo: a drawing on paper, a flash, and it joins the show */
        var u = eio(seg(t, 3.6, 3.95)), out = eio(seg(t, 4.75, 5.15));
        g.fillStyle = "rgba(8,17,48," + 0.55 * u * (1 - out) + ")"; g.fillRect(0, 0, HW, HH);
        g.save(); g.translate(lerp(300, V.ox + 0.29 * V.k, out), lerp(350, V.oy + 0.69 * V.k, out)); g.rotate(-0.06 * (1 - out)); var ps = lerp(1, 0.4, out) * (0.6 + 0.4 * u); g.scale(ps, ps); g.globalAlpha = u * (1 - seg(t, 5.0, 5.15));
        g.shadowColor = "rgba(8,17,48,.4)"; g.shadowBlur = 18; g.shadowOffsetY = 8; g.fillStyle = "#fffef9"; rrp(g, -150, -190, 300, 380, 10); g.fill(); g.shadowColor = "transparent"; g.drawImage(D.raw, -130, -130, 260, 260);
        if (out <= 0) { g.strokeStyle = "#fff"; g.lineWidth = 7; g.lineCap = "round"; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { g.beginPath(); g.moveTo(q[0] * 178, q[1] * 178); g.lineTo(q[0] * 178, q[1] * 218); g.moveTo(q[0] * 178, q[1] * 218); g.lineTo(q[0] * 138, q[1] * 218); g.stroke(); }); }
        g.restore();
        var fl = t - 4.35; if (fl > 0 && fl < 0.3) { g.fillStyle = "rgba(255,255,255," + (1 - fl / 0.3) + ")"; g.fillRect(0, 0, HW, HH); }
      }
      var h = keyAt([[0, 520, 600], [0.7, 176, 724], [1.25, 176, 724], [1.9, 268, 724], [2.5, 268, 724], [3.3, 84, 724], [3.7, 84, 724], [4.2, 480, 640], [L, 480, 640]], t);
      hand(g, h[1], h[2], 1.35, (t > 0.8 && t < 0.98) || (t > 2.0 && t < 2.18) || (t > 3.4 && t < 3.58), seg(t, 0, 0.2) * (1 - seg(t, 3.75, 4.1)));
    },
    function (g, V, t, el, A, B) {   /* 2: press on a drawing, keep your finger there and talk; let go and it says it back in a funny voice */
      drawPhoto(g, V, bgp("stage"));
      var s = fit(A, 0.27), x = 0.28 + 0.14 * eio(seg(t, 2.2, 3.2)), y = 0.77, held = t > 0.8 && t < 3.8, talk = t > 4.2 && t < 5.7, o = idle(el, 0);
      if (held) { o.sq *= 1.04; o.rot = 3 * Math.sin(el * 9); } if (talk) talkTo(o, t, el);
      hc(g, V, A, x, y, s, o);
      chrome(g, el, { place: "stage", lines: t > 3.8, cards: t > 3.8 ? [{ c: A, b: "funny", z: 0.6 + 0.4 * eio(seg(t, 3.8, 4.1)) }] : [] });
      hTray(g, [{ slot: 0, cam: 1 }, { slot: 1, c: A, on: 1 }, { slot: 2, c: B }]);
      var cx = V.ox + x * V.k, cy = V.oy + (y - s / 2) * V.k, R = Math.max(s, s * (A ? A.ar : 1)) * V.k * 0.56;
      if (held) {
        g.save(); g.lineWidth = 9; g.strokeStyle = "rgba(255,59,48,0.28)"; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.strokeStyle = "#ff3b30"; g.lineCap = "round"; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * (t - 0.8) / MAXHOLD); g.stroke(); g.restore();
        if (t > 1.0) recBubble(g, cx, cy - s * V.k / 2 - 62, 0.4 + 0.6 * Math.abs(Math.sin(t * 5)));
      }
      var sp = t > 1.0 && t < 3.6, fa = seg(t, 0.6, 0.9) * (1 - seg(t, 5.8, 6.1));
      face(g, 86, 404, 46, sp ? 0.25 + 0.75 * Math.abs(Math.sin(t * 9)) : 0, fa);
      if (sp) waves(g, 86, 404, 0, t, NAVY, 64);
      if (talk) { waves(g, cx + R * 0.62, cy - 8, -0.2, t, "#f0308a", 30); waves(g, cx - R * 0.62, cy - 8, Math.PI + 0.2, t, "#f0308a", 30); }
      var hx0 = V.ox + 0.28 * V.k + 8, hx1 = V.ox + 0.42 * V.k + 8, hy = cy + 14, h = keyAt([[0, 520, 620], [0.7, hx0, hy], [2.2, hx0, hy], [3.2, hx1, hy], [3.8, hx1, hy], [4.4, 520, 640], [HLEN[1], 520, 640]], t);
      hand(g, h[1], h[2], 1.35, held, seg(t, 0, 0.2) * (1 - seg(t, 4.0, 4.4)));
    },
    function (g, V, t, el, A, B) {   /* 3: tap a picture in the storyboard to hear it again and choose a voice */
      drawPhoto(g, V, bgp("stage"));
      var s = fit(A, 0.26), x = 0.3, y = 0.77, o = idle(el, 0), robo = t > 2.3, t1 = t > 0.75 && t < 1.9, t2 = t > 2.45 && t < 4.3;
      if (t1 || t2) talkTo(o, t, el);
      hc(g, V, A, x, y, s, o);
      chrome(g, el, { place: "stage", lines: 1, cards: [{ c: A, b: robo ? "robot" : "funny", press: t > 0.6 && t < 4.6 }] });
      hTray(g, [{ slot: 0, cam: 1 }, { slot: 1, c: A, on: 1 }, { slot: 2, c: B }]);
      var cx = V.ox + x * V.k, cy = V.oy + (y - s * 0.62) * V.k;
      if (t1) waves(g, cx + s * V.k * 0.5, cy, -0.25, t, "#f0308a", 26);
      if (t2) { waves(g, cx + s * V.k * 0.5, cy, -0.25, t, "#3fa9f5", 26); var ri = pic(BADGE.robot); if (ri) { var bz = 1 + 0.08 * Math.sin(t * 12); g.drawImage(ri, cx + s * V.k * 0.42, cy - 96 * bz, 60 * bz, 60 * bz); } }
      tapRing(g, 132, 134, (t - 0.6) / 0.5, "#2a8fd8");
      var sh = eio(seg(t, 0.9, 1.15)) * (1 - eio(seg(t, 4.5, 4.75))), rx = 40 + 520 / 6 * 4.5, vy = 728;
      if (sh > 0.01) {
        g.save(); g.globalAlpha = sh; g.translate(0, (1 - sh) * 40);
        g.shadowColor = "rgba(8,17,48,.35)"; g.shadowBlur = 18; g.shadowOffsetY = 6; g.fillStyle = "#fff"; rrp(g, 26, 596, 548, 184, 26); g.fill(); g.shadowColor = "transparent";
        g.fillStyle = "#e9f4ff"; rrp(g, 44, 612, 66, 66, 16); g.fill(); if (A && A.cv) { var f = 54 / Math.max(A.cv.width, A.cv.height); g.drawImage(A.cv, 77 - A.cv.width * f / 2, 645 - A.cv.height * f / 2, A.cv.width * f, A.cv.height * f); }
        g.fillStyle = "#2fb344"; g.beginPath(); g.arc(160, 645, 33, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(150, 630); g.lineTo(150, 660); g.lineTo(174, 645); g.closePath(); g.fill();
        VO.forEach(function (k, i) {
          var vx = 40 + 520 / 6 * (i + 0.5), sel = robo ? k === "robot" : k === "funny";
          g.fillStyle = sel ? "#dff6e3" : "#f1f4f9"; g.beginPath(); g.arc(vx, vy, 36, 0, TAU); g.fill(); if (sel) { g.strokeStyle = "#2fb344"; g.lineWidth = 5; g.stroke(); }
          var im = pic(BADGE[k]); if (im) g.drawImage(im, vx - 29, vy - 29, 58, 58);
        });
        g.restore();
        tapRing(g, rx, vy, (t - 2.3) / 0.5, "#2fb344");
      }
      var h = keyAt([[0, 520, 620], [0.5, 132, 140], [0.75, 132, 140], [1.3, 300, 520], [1.9, 300, 520], [2.2, rx, vy + 4], [2.45, rx, vy + 4], [3.0, 520, 560], [HLEN[2], 520, 560]], t);
      hand(g, h[1], h[2], 1.35, (t > 0.6 && t < 0.75) || (t > 2.3 && t < 2.45), seg(t, 0, 0.2) * (1 - seg(t, 2.9, 3.3)));
    },
    function (g, V, t, el, A, B) {   /* 4: tap a drawing and it does a trick, with a sound; every tap is a new one */
      drawPhoto(g, V, bgp("stage"));
      var sa = fit(A, 0.22), sb = fit(B, 0.22), oA = idle(el, 0), oB = idle(el, 1), a1 = t - 0.9, b1 = t - 2.9;
      if (a1 > 0 && a1 < ACTS[0].d) addFx(oA, actFx(0, a1)); if (b1 > 0 && b1 < ACTS[1].d) addFx(oB, actFx(1, b1));
      hc(g, V, A, 0.17, 0.77, sa, oA); hc(g, V, B, 0.41, 0.77, sb, oB);
      chrome(g, el, { place: "stage", lines: 1, cards: [{ c: A, b: "funny" }, t > 0.9 ? { c: A, b: "act", z: 0.6 + 0.4 * eio(seg(t, 0.9, 1.2)) } : null, t > 2.9 ? { c: B, b: "act", z: 0.6 + 0.4 * eio(seg(t, 2.9, 3.2)) } : null].filter(Boolean) });
      hTray(g, [{ slot: 0, cam: 1 }, { slot: 1, c: A, on: 1 }, { slot: 2, c: B, on: 1 }]);
      var ax = V.ox + 0.17 * V.k, bx = V.ox + 0.41 * V.k, cy = V.oy + (0.77 - sa / 2) * V.k;
      tapRing(g, ax, cy, (t - 0.8) / 0.5); tapRing(g, bx, cy, (t - 2.8) / 0.5);
      if (a1 > 0 && a1 < 0.9) waves(g, ax - sa * V.k * 0.45, cy - sa * V.k * 0.35 + (oA.dy || 0) * V.k, Math.PI + 0.3, t, "#f0308a", 24);
      if (b1 > 0 && b1 < 1.1) waves(g, bx + sb * V.k * 0.45, cy - sb * V.k * 0.35 + (oB.dy || 0) * V.k, -0.3, t, "#f0308a", 24);
      var h = keyAt([[0, 520, 620], [0.7, ax + 6, cy + 10], [1.0, ax + 6, cy + 10], [1.5, (ax + bx) / 2, cy + 96], [2.3, (ax + bx) / 2, cy + 96], [2.7, bx + 6, cy + 10], [3.0, bx + 6, cy + 10], [3.5, 520, 640], [HLEN[3], 520, 640]], t);
      hand(g, h[1], h[2], 1.35, (t > 0.8 && t < 0.95) || (t > 2.8 && t < 2.95), seg(t, 0, 0.2) * (1 - seg(t, 3.2, 3.6)));
    },
    function (g, V, t, el, A, B) {   /* 5: the star is a surprise; the round picture changes the place */
      var mix = eio(seg(t, 5.45, 5.95)), fel = t - 0.9, fxOn = fel > 0 && fel < 3, oA = idle(el, 0), oB = idle(el, 1), keys = ["party", "snow", "space", "jungle", "beach", "castle"];
      drawPhoto(g, V, bgp("party")); if (mix > 0) drawPhoto(g, V, bgp("beach"), mix);
      if (fxOn) { [oA, oB].forEach(function (o, i) { var f = fxCast("confetti", fel, i); o.dy = f.dy || 0; o.sq *= f.sq || 1; }); }
      hc(g, V, A, 0.17, 0.77, fit(A, 0.22), oA); hc(g, V, B, 0.41, 0.77, fit(B, 0.22), oB);
      if (fxOn) fxDraw(g, HW, HH, "confetti", fel);
      chrome(g, el, { place: mix > 0.5 ? "beach" : "party", star: !fxOn, plPress: t > 4.0 && t < 4.18, lines: 1, cards: [{ c: A, b: "funny" }, { c: B, b: "act" }, t > 0.9 ? { sur: 1 } : null, t > 5.45 ? { k: "beach" } : null].filter(Boolean) });
      hTray(g, [{ slot: 0, cam: 1 }, { slot: 1, c: A, on: 1 }, { slot: 2, c: B, on: 1 }]);
      tapRing(g, 453, 192, (t - 0.8) / 0.5, "#f5b301"); tapRing(g, 62, 606, (t - 4.0) / 0.5);
      var sh = eio(seg(t, 4.2, 4.45)) * (1 - eio(seg(t, 5.35, 5.55)));
      if (sh > 0.01) {   /* the sheet of places */
        g.save(); g.globalAlpha = sh; g.translate(300, 351); g.scale(0.9 + 0.1 * sh, 0.9 + 0.1 * sh); g.translate(-300, -351);
        g.shadowColor = "rgba(8,17,48,.4)"; g.shadowBlur = 20; g.shadowOffsetY = 8; g.fillStyle = "#fdf3d7"; rrp(g, 78, 96, 444, 510, 26); g.fill(); g.shadowColor = "transparent";
        keys.forEach(function (k, i) {
          var tx = 96 + (i % 3) * 140, ty = 117 + Math.floor(i / 3) * 240, im = thp(k);
          g.save(); rrp(g, tx, ty, 128, 228, 12); g.fillStyle = "#ddd"; g.fill(); g.clip(); if (im) g.drawImage(im, tx, ty, 128, 228); g.restore();
          if ((t < 5.1 && k === "party") || (t >= 5.1 && k === "beach")) { g.strokeStyle = "#2a8fd8"; g.lineWidth = 6; rrp(g, tx - 3, ty - 3, 134, 234, 14); g.stroke(); }
        });
        g.restore();
        tapRing(g, 300, 471, (t - 5.1) / 0.5);
      }
      var h = keyAt([[0, 520, 600], [0.7, 453, 196], [1.4, 453, 196], [2.2, 500, 380], [3.2, 500, 380], [3.9, 62, 610], [4.4, 62, 610], [5.0, 300, 475], [5.4, 300, 475], [6.0, 520, 640], [HLEN[4], 520, 640]], t);
      hand(g, h[1], h[2], 1.35, (t > 0.8 && t < 0.98) || (t > 4.0 && t < 4.18) || (t > 5.1 && t < 5.28), seg(t, 0, 0.2) * (1 - seg(t, 1.6, 2.0) + seg(t, 3.2, 3.5)) * (1 - seg(t, 5.6, 6.0)));
    },
    function (g, V, t, el, A, B) {   /* 6: the curtain plays the show back as a film, to watch again or share */
      var sa = fit(A, 0.22), sb = fit(B, 0.22), oA = idle(el, 0), oB = idle(el, 1);
      if (t < 1.25) {
        drawPhoto(g, V, bgp("stage")); hc(g, V, A, 0.17, 0.77, sa, oA); hc(g, V, B, 0.41, 0.77, sb, oB);
        chrome(g, el, { place: "stage", cur: 1, curPress: t > 0.8 && t < 0.98, lines: 1, cards: [{ c: A, b: "funny" }, { c: B, b: "act" }, { c: A, b: "robot" }] });
        hTray(g, [{ slot: 0, cam: 1 }, { slot: 1, c: A, on: 1 }, { slot: 2, c: B, on: 1 }]);
        tapRing(g, 540, 62, (t - 0.8) / 0.45);
        var h = keyAt([[0, 520, 600], [0.7, 540, 68], [1.25, 540, 68]], t); hand(g, h[1], h[2], 1.35, t > 0.8 && t < 0.98, seg(t, 0, 0.2));
        var fd = seg(t, 1.05, 1.25); if (fd > 0) { g.fillStyle = "rgba(0,0,0," + fd + ")"; g.fillRect(0, 0, HW, HH); }
        return;
      }
      var ta = t > 3.0 && t < 4.0, tb = t > 4.15 && t < 5.15, bow = Math.sin(Math.PI * seg(t, 5.3, 5.95));
      var zk = keyAt([[1.25, 1, 0.17], [2.9, 1, 0.17], [3.25, 1.2, 0.17], [3.95, 1.2, 0.17], [4.3, 1.2, 0.41], [5.1, 1.2, 0.41], [5.4, 1, 0.41], [HLEN[5], 1, 0.41]], t), fx = V.ox + zk[2] * V.k, fy = V.oy + 0.66 * V.k;
      g.save(); g.translate(fx, fy); g.scale(zk[1], zk[1]); g.translate(-fx, -fy);
      drawPhoto(g, V, bgp("stage"));
      if (ta) talkTo(oA, t, el); if (tb) talkTo(oB, t, el); oA.rot = (oA.rot || 0) + 12 * bow; oB.rot = (oB.rot || 0) - 12 * bow;
      hc(g, V, A, 0.17, 0.77, sa, oA); hc(g, V, B, 0.41, 0.77, sb, oB);
      if (ta) waves(g, V.ox + 0.17 * V.k - sa * V.k * 0.42, V.oy + (0.77 - sa * 0.62) * V.k, Math.PI + 0.25, t, "#f0308a", 26);
      if (tb) waves(g, V.ox + 0.41 * V.k + sb * V.k * 0.42, V.oy + (0.77 - sb * 0.62) * V.k, -0.25, t, "#f0308a", 26);
      g.restore();
      var closed = t < 1.9 ? 1 : t < 2.8 ? 1 - eio(seg(t, 1.9, 2.8)) : eio(seg(t, 5.95, 6.55));
      if (closed > 0) drapes(g, pic(BASE + "bg/curtain.jpg?v=" + VER), HW, HH, closed);
      var fi = 1 - seg(t, 1.25, 1.45); if (fi > 0) { g.fillStyle = "rgba(0,0,0," + fi + ")"; g.fillRect(0, 0, HW, HH); }
      var e = seg(t, 6.55, 6.85);   /* then: watch again, share, or a new show */
      if (e > 0) { var z = 0.6 + 0.4 * e + 0.12 * Math.sin(e * Math.PI); hBtn(g, 176, 694, 36, "replay", { alpha: e, z: z }); hBtn(g, 300, 686, 50, "share", { alpha: e, z: z, fill: "#2fb344", col: "#fff" }); hBtn(g, 424, 694, 36, "plus", { alpha: e, z: z }); }
    }
  ];
  function helpDraw(fn, ft) {
    var cv = G("sthcv"), g = cv.getContext("2d"), n = fn == null ? HELP.n : fn, el = performance.now() / 1000, t = ft == null ? ((performance.now() - HELP.t0) / 1000) % HLEN[n] : ft, c = HELP ? HELP.c : helpCast();
    g.setTransform(cv.width / HW, 0, 0, cv.height / HH, 0, 0); g.fillStyle = NAVY; g.fillRect(0, 0, HW, HH);
    HSC[n](g, frameView(HW, HH, null), t, el, c[0], c[1]);
  }
  function helpCast() { var c = order().map(function (i) { return ST.cast[i]; }); return [c[0] || readyCast(READY[0]), c[1] || readyCast(READY[1])]; }
  function helpDots() { var d = G("sthdots").children; for (var i = 0; i < d.length; i++) d[i].classList.toggle("on", i === HELP.n); G("sthnext").innerHTML = HELP.n === HLEN.length - 1 ? ICON.tick : ICON.next; G("sthnext").setAttribute("aria-label", HELP.n === HLEN.length - 1 ? "Done" : "Next"); }
  function openHelp() {
    if (!ST || FILM || HELP) return; closeSheets(); stopHold(true); clearTimeout(WARM); micOff();
    HELP = { n: 0, t0: performance.now(), raf: 0, c: helpCast() };
    ["stage", "party", "beach", "curtain"].forEach(bgp); Object.keys(BADGE).forEach(function (k) { pic(BADGE[k]); }); ["party", "snow", "space", "jungle", "beach", "castle", "stage"].forEach(thp);
    G("sthelp").classList.add("on"); helpDots();
    (function f() { if (!HELP) return; HELP.raf = requestAnimationFrame(f); helpDraw(); })();
  }
  function closeHelp() { if (!HELP) return; cancelAnimationFrame(HELP.raf); HELP = null; G("sthelp").classList.remove("on"); try { localStorage.setItem("sbst-help", "1"); } catch (e) {} }
  function helpGo(n) { if (!HELP) return; if (n >= HLEN.length) { closeHelp(); fire("pop", 0.4); return; } HELP.n = clamp(n, 0, HLEN.length - 1); HELP.t0 = performance.now(); helpDots(); fire("pop", 0.3); }

  /* ------------------------------------------------------------ the way in (7 Dec 2026: the only Studio; the old Show modes and My shows are no longer reached)
     The clapperboard on the home screen and the "make a show with it" button on a finished drawing both open this stage.
     step-by.com/draw/?studio opens it straight away. */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("#showtile,#mkshow"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var key = null; if (b.id === "mkshow") { try { key = (typeof V !== "undefined" && V && V.p && V.p.key) || null; } catch (x) { key = null; } }   /* from a finished drawing: that drawing starts on the stage */
    open({ key: key });
  }, true);
  if (/[?&]studio\b/.test(location.search)) { var go = function () { setTimeout(function () { open({}); }, 600); }; if (document.readyState === "complete") go(); else window.addEventListener("load", go); }
  document.addEventListener("visibilitychange", function () { if (document.hidden && ST && ST.open) { stopHold(true); clearTimeout(WARM); micOff(); } });
  window.__studio = { open: open, close: close, help: openHelp, _st: function () { return ST; }, _film: function () { return FILM; }, _pitch: pitchShift, _places: PL, _help: function () { return HELP; }, _hf: function (n, t) { helpDraw(n, t); }, _mic: function () { return MICASK; }, _micOpen: function () { return !!MIC; }, _card: function () { return CARD; } };
})();
