/* Tema natalizio Geometry Dash Web
 * Attivo dal 17 dicembre 2026 alle 18:00 (ora italiana) fino alle 23:59:59 del 31 dicembre 2026.
 * Aggiunge schermate a tema, neve animata, musica natalizia e blocchi natalizi.
 */
(function () {
  "use strict";

  /* Orari in UTC: l'Italia a dicembre e' UTC+1. */
  var START_AT = Date.UTC(2026, 11, 17, 17, 0, 0, 0); // 17/12/2026 18:00 ora italiana
  var END_AT = Date.UTC(2026, 11, 31, 22, 59, 59, 0);  // 31/12/2026 23:59:59 ora italiana

  var active = false;
  var observer = null;
  var domTick = null;
  var scheduleTick = null;
  var layer = null;
  var snowCanvas = null;
  var snowCtx = null;
  var snowW = 0;
  var snowH = 0;
  var snowParticles = [];
  var snowRaf = 0;
  var snowLast = 0;
  var countdownEl = null;

  /* ---------- Attivazione in base a data e ora ---------- */

  function forcedSeason() {
    var src = String(location.search || "") + "&" + String(location.hash || "");
    var m = /(?:^|[?&#])xmas=(1|0|on|off)(?:[&#]|$)/i.exec(src);
    if (!m) return null;
    var v = m[1].toLowerCase();
    return v === "1" || v === "on";
  }

  function isSeason() {
    var forced = forcedSeason();
    if (forced !== null) return forced;
    var now = Date.now();
    return now >= START_AT && now <= END_AT;
  }

  function updateBadge() {
    if (!countdownEl) return;
    var now = Date.now();
    if (now < START_AT) {
      countdownEl.textContent = "inizia oggi alle 18:00";
      return;
    }
    var days = Math.ceil(Math.max(0, END_AT - now) / 86400000);
    countdownEl.textContent = days <= 1 ? "ultimo giorno" : "mancano " + days + " giorni";
  }

  /* ---------- Blocchi natalizi (disegnati nel canvas del gioco) ---------- */

  function isBlockObject(o) {
    if (!o || typeof o.t !== "string") return false;
    return o.t === "block" || o.t === "brick" || o.t.indexOf("gd_") === 0;
  }

  function styleForBlock(o) {
    if (!isBlockObject(o)) return "";
    var x = Number(o.x) || 0;
    var y = Number(o.y) || 0;
    var r = Math.abs(Math.round(x * 37 + y * 91 + o.t.length * 17)) % 100;
    if (r < 18) return "gift";
    if (r < 30) return "candy";
    if (r < 46) return "snow";
    if (r < 58) return "cap";
    return "";
  }

  window.__gdXmasKey = function (o) {
    if (!active) return "";
    return styleForBlock(o);
  };

  function rrectPath(ctx, x, y, w, h, r) {
    var rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawSnowCap(ctx, L, T, w, h, u, rad) {
    ctx.save();
    rrectPath(ctx, L, T, w, h, rad);
    ctx.clip();
    var capH = Math.max(3, h * 0.22);
    ctx.fillStyle = "rgba(255,255,255,.94)";
    ctx.beginPath();
    ctx.moveTo(L, T);
    ctx.lineTo(L + w, T);
    ctx.lineTo(L + w, T + capH * 0.6);
    var n = Math.max(3, Math.min(7, Math.round(w / Math.max(6, u * 0.26))));
    for (var i = n; i >= 1; i--) {
      var x1 = L + w * (i - 0.5) / n;
      var x2 = L + w * (i - 1) / n;
      var yy = T + capH * (0.78 + 0.25 * Math.sin(i * 1.9 + L * 0.03));
      ctx.quadraticCurveTo(x1, yy + capH * 0.24, x2, T + capH * 0.74);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.fillRect(L, T, w, Math.max(1, u * 0.045));
    ctx.restore();
  }

  function drawGift(ctx, L, T, w, h, u, rad, o) {
    var even = Math.abs(Math.round((Number(o.x) || 0) + (Number(o.y) || 0))) % 2 === 0;
    var g = ctx.createLinearGradient(L, T, L + w, T + h);
    g.addColorStop(0, even ? "#f05462" : "#2bb673");
    g.addColorStop(1, even ? "#7a0d1b" : "#0b4f2a");
    ctx.save();
    rrectPath(ctx, L, T, w, h, rad);
    ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(L, T, w, h);
    ctx.fillStyle = "rgba(0,0,0,.14)";
    ctx.fillRect(L, T + h * 0.58, w, h * 0.42);
    ctx.fillStyle = "rgba(255,255,255,.16)";
    ctx.fillRect(L, T, w, h * 0.18);
    /* fiocchi decorativi sparsi */
    ctx.fillStyle = "rgba(255,255,255,.35)";
    var dots = [[0.16, 0.28], [0.82, 0.22], [0.26, 0.78], [0.74, 0.8]];
    for (var i = 0; i < dots.length; i++) {
      ctx.beginPath();
      ctx.arc(L + w * dots[i][0], T + h * dots[i][1], Math.max(1, u * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    /* nastro dorato */
    var rw = Math.max(2, Math.min(w, h) * 0.18);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(L + w / 2 - rw / 2, T, rw, h);
    ctx.fillRect(L, T + h / 2 - rw / 2, w, rw);
    ctx.fillStyle = "rgba(255,255,255,.34)";
    ctx.fillRect(L + w / 2 - rw / 6, T, Math.max(1, rw / 3), h);
    ctx.restore();

    /* fiocco in cima */
    var bx = L + w / 2;
    var by = T;
    ctx.save();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.ellipse(bx - w * 0.16, by - h * 0.02, w * 0.15, Math.max(2, h * 0.085), -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(bx + w * 0.16, by - h * 0.02, w * 0.15, Math.max(2, h * 0.085), 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e0a82e";
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(2, w * 0.055), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawSnowCap(ctx, L, T, w, h, u, rad);
  }

  function drawCandy(ctx, L, T, w, h, u, rad) {
    ctx.save();
    rrectPath(ctx, L, T, w, h, rad);
    ctx.clip();
    ctx.fillStyle = "#fff4e6";
    ctx.fillRect(L, T, w, h);
    ctx.save();
    ctx.translate(L + w / 2, T + h / 2);
    ctx.rotate(-Math.PI / 4);
    var m = Math.max(w, h) * 1.5;
    var sw = Math.max(3, u * 0.2);
    ctx.fillStyle = "#d62839";
    for (var sx = -m; sx < m; sx += sw * 2) {
      ctx.fillRect(sx, -m, sw, m * 2);
    }
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.38)";
    ctx.fillRect(L, T, w, h * 0.2);
    /* agrifoglio al centro */
    var cx = L + w / 2;
    var cy = T + h * 0.58;
    ctx.fillStyle = "#1f7a3e";
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.11, cy, w * 0.16, Math.max(1.5, h * 0.07), -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + w * 0.11, cy, w * 0.16, Math.max(1.5, h * 0.07), 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e63946";
    ctx.beginPath();
    ctx.arc(cx - w * 0.05, cy + h * 0.02, Math.max(1.5, u * 0.045), 0, Math.PI * 2);
    ctx.arc(cx + w * 0.05, cy + h * 0.02, Math.max(1.5, u * 0.045), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawSnowCap(ctx, L, T, w, h, u, rad);
  }

  function drawSnowBlock(ctx, L, T, w, h, u, rad) {
    ctx.save();
    rrectPath(ctx, L, T, w, h, rad);
    ctx.clip();
    ctx.fillStyle = "rgba(196,239,255,.56)";
    ctx.fillRect(L, T, w, h);
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.fillRect(L, T, w, h * 0.35);
    ctx.restore();
    drawSnowCap(ctx, L, T, w, h, u, rad);

    /* palline e fili natalizi */
    ctx.save();
    rrectPath(ctx, L, T, w, h, rad);
    ctx.clip();
    var balls = [
      [-0.2, 0.48, "#e63946"],
      [0.16, 0.42, "#ffd166"],
      [0.0, 0.7, "#4ade80"]
    ];
    for (var i = 0; i < balls.length; i++) {
      var bx = L + w * (0.5 + balls[i][0]);
      var by = T + h * balls[i][1];
      var br = Math.max(1.5, Math.min(w, h) * 0.085);
      ctx.strokeStyle = "rgba(255,255,255,.7)";
      ctx.lineWidth = Math.max(1, u * 0.02);
      ctx.beginPath();
      ctx.moveTo(bx, T + h * 0.1);
      ctx.lineTo(bx, by - br);
      ctx.stroke();
      ctx.fillStyle = balls[i][2];
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.6)";
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.35, br * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  window.__gdXmasBlock = function (ctx, o, def, L, T, w, h, u, lw, dw, dh, isGlass, isDeco, isBrick) {
    if (!active) return;
    if (!def || (def.kind !== "solid" && def.kind !== "brick")) return;
    if (isGlass || isDeco) return;
    if (!isBlockObject(o) || w < 8 || h < 8) return;
    var style = styleForBlock(o);
    if (!style) return;
    var rad = Math.min(u * 0.09, w * 0.16, h * 0.16);
    if (style === "gift") drawGift(ctx, L, T, w, h, u, rad, o);
    else if (style === "candy") drawCandy(ctx, L, T, w, h, u, rad);
    else if (style === "snow") drawSnowBlock(ctx, L, T, w, h, u, rad);
    else if (style === "cap") drawSnowCap(ctx, L, T, w, h, u, rad);
  };

  /* ---------- Musica natalizia (Web Audio del gioco) ---------- */

  var XMAS_BEATS = 64;
  var XMAS_STEPS = XMAS_BEATS * 4;
  var XMAS_EVENTS = null;
  var xmasTrackMode = null;
  var xmasUserInteracted = false;
  var audioPatchTimer = null;

  function buildXmasEvents() {
    if (XMAS_EVENTS) return XMAS_EVENTS;
    var ev = [];
    for (var i = 0; i < XMAS_STEPS; i++) ev.push([]);
    function add(beat, midi, dur, type, vol) {
      var step = Math.round(beat * 4) % XMAS_STEPS;
      ev[step].push({ m: midi, d: Math.max(1, Math.round(dur * 4)), t: type, v: vol });
    }

    /* Jingle Bells (prime 8 battute) */
    var jingle = [
      [64, 0, 1], [64, 1, 1], [64, 2, 2],
      [64, 4, 1], [64, 5, 1], [64, 6, 2],
      [64, 8, 1], [67, 9, 1], [72, 10, 1], [74, 11, 1],
      [76, 12, 4],
      [65, 16, 1], [65, 17, 1], [65, 18, 1.5], [65, 19.5, 0.5],
      [65, 20, 1], [64, 21, 1], [64, 22, 1], [64, 23, 0.5], [64, 23.5, 0.5],
      [64, 24, 1], [62, 25, 1], [62, 26, 1], [64, 27, 1],
      [62, 28, 2], [67, 30, 2]
    ];
    /* We Wish You a Merry Christmas (4 battute) */
    var wish = [
      [72, 32, 1], [72, 33, 1], [74, 34, 1], [72, 35, 1],
      [77, 36, 1.5], [76, 37.5, 1.5],
      [72, 40, 1], [72, 41, 1], [74, 42, 1], [72, 43, 1],
      [79, 44, 1.5], [77, 45.5, 1.5]
    ];
    /* Deck the Halls (4 battute) */
    var deck = [
      [65, 48, 0.5], [65, 48.5, 0.5], [67, 49, 0.5], [69, 49.5, 0.5], [69, 50, 0.5], [67, 50.5, 0.5], [65, 51, 0.5], [64, 51.5, 0.5],
      [62, 52, 0.5], [60, 52.5, 0.5], [60, 53, 0.5], [62, 53.5, 0.5], [64, 54, 0.5], [64, 54.5, 0.5], [62, 55, 0.5], [62, 55.5, 0.5],
      [65, 56, 0.5], [65, 56.5, 0.5], [67, 57, 0.5], [69, 57.5, 0.5], [69, 58, 0.5], [67, 58.5, 0.5], [65, 59, 0.5], [64, 59.5, 0.5],
      [62, 60, 0.5], [60, 60.5, 0.5], [60, 61, 0.5], [62, 61.5, 0.5], [64, 62, 0.5], [64, 62.5, 0.5], [65, 63, 1]
    ];

    var melody = jingle.concat(wish, deck);
    for (var n = 0; n < melody.length; n++) {
      var note = melody[n];
      add(note[1], note[0], note[2], "triangle", 0.13);
      if (note[2] >= 0.5) add(note[1], note[0] + 12, note[2], "sine", 0.032);
    }

    /* accordi e basso: 16 battute (4 battute per giro armonico) */
    var chords = [36, 36, 36, 36, 41, 36, 43, 43, 36, 41, 36, 43, 41, 36, 41, 36];
    for (var b = 0; b < 16; b++) {
      var root = chords[b];
      var bs = b * 4;
      add(bs, root, 4, "triangle", 0.15);
      add(bs + 2, root, 2, "triangle", 0.10);
      add(bs, root + 12, 4, "sine", 0.028);
      add(bs, root + 16, 4, "sine", 0.028);
      add(bs, root + 19, 4, "sine", 0.028);
    }
    XMAS_EVENTS = ev;
    return ev;
  }

  function startXmasTrack(audio, offset, mode) {
    var origStop = audio.__gdXmasOrigStop;
    if (typeof origStop === "function") origStop.call(audio);
    var ctx = audio.ensure();
    var bpm = mode === "menu" ? 112 : 126;
    var sixteenth = 60 / bpm / 4;
    var events = buildXmasEvents();
    audio.song = {
      bpm: bpm,
      root: 60,
      prog: [0, 0, 0, 0],
      lead: [],
      bassOct: [],
      wave: "triangle",
      __xmas: true,
      __xmasMode: mode
    };
    audio.step = Math.floor(Math.max(0, offset) / sixteenth) % XMAS_STEPS;
    audio.nextTime = ctx.currentTime + 0.06;
    audio.startTime = audio.nextTime - Math.max(0, offset);
    xmasTrackMode = mode;

    function tick() {
      if (!audio.song || !audio.song.__xmas || !audio.ctx) return;
      var now = audio.ctx.currentTime;
      audio.dest = audio.musicGain;
      try {
        while (audio.nextTime < now + 0.14) {
          var s = audio.step % XMAS_STEPS;
          var list = events[s];
          var t = audio.nextTime;
          if (list) {
            for (var i = 0; i < list.length; i++) {
              var e = list[i];
              var dur = Math.max(0.07, e.d * sixteenth * 0.94);
              audio.tone(e.t, audio.freq(e.m), t, dur, e.v);
            }
          }
          /* campanellini slitta ogni croma */
          if (s % 2 === 0) {
            audio.hit(t, 0.045, s % 4 === 0 ? 0.055 : 0.035, 7200, "highpass");
          }
          audio.step++;
          audio.nextTime += sixteenth;
        }
      } catch (err) {
        /* niente: la musica non deve bloccare il gioco */
      } finally {
        audio.dest = null;
      }
    }
    audio.timer = window.setInterval(tick, 25);
    tick();
  }

  function patchAudio(audio) {
    if (!audio || audio.__gdXmasPatched) return;
    audio.__gdXmasPatched = true;
    var origPlay = audio.play;
    var origStop = audio.stop;
    audio.__gdXmasOrigPlay = origPlay;
    audio.__gdXmasOrigStop = origStop;

    audio.play = function (seed, at) {
      if (!active || typeof seed !== "number") {
        xmasTrackMode = null;
        return origPlay.apply(this, arguments);
      }
      startXmasTrack(this, Math.max(0, Number(at) || 0), "level");
    };
    audio.stop = function () {
      if (this.song && this.song.__xmas) xmasTrackMode = null;
      return origStop.apply(this, arguments);
    };
  }

  function ensureAudioPatched() {
    if (window.__gdAudio && !window.__gdAudio.__gdXmasPatched) {
      try { patchAudio(window.__gdAudio); } catch (e) { }
      if (window.__gdAudio && window.__gdAudio.__gdXmasPatched && audioPatchTimer) {
        window.clearInterval(audioPatchTimer);
        audioPatchTimer = null;
      }
      if (active) maybeStartMenuMusic();
    }
  }

  function isPlayRoute() {
    return /^#\/play\//.test(String(location.hash || ""));
  }

  function maybeStartMenuMusic() {
    if (!active || !xmasUserInteracted || isPlayRoute()) return;
    var a = window.__gdAudio;
    if (!a || !a.__gdXmasPatched) return;
    if (a.muted) return;
    if (a.song && a.song.user && !a.song.__xmas) return;
    if (a.trackSrc) return;
    if (xmasTrackMode === "menu" && a.timer !== null) return;
    try { startXmasTrack(a, 0, "menu"); } catch (e) { }
  }

  function stopCurrentXmas() {
    var a = window.__gdAudio;
    if (a && a.song && a.song.__xmas) {
      try { a.stop(); } catch (e) { }
    }
    xmasTrackMode = null;
  }

  /* ---------- Neve animata ---------- */

  function resizeSnow() {
    if (!snowCanvas) return;
    snowW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
    snowH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    snowCanvas.width = Math.floor(snowW * dpr);
    snowCanvas.height = Math.floor(snowH * dpr);
    snowCanvas.style.width = snowW + "px";
    snowCanvas.style.height = snowH + "px";
    snowCtx = snowCanvas.getContext("2d");
    if (snowCtx) snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildParticles();
  }

  function buildParticles() {
    snowParticles = [];
    var count = Math.round(Math.min(150, Math.max(55, snowW * snowH / 14000)));
    if (window.__gdFx && !window.__gdFx()) count = Math.min(70, count);
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) count = Math.round(count * 0.55);
    } catch (e) { }
    for (var i = 0; i < count; i++) {
      snowParticles.push(spawnParticle(true));
    }
  }

  function spawnParticle(anywhere) {
    var depth = Math.random();
    var r = 1.1 + depth * 3.1;
    return {
      x: Math.random() * snowW,
      y: anywhere ? Math.random() * snowH : -8,
      r: r,
      vy: 26 + depth * 78 + Math.random() * 22,
      vx: -10 + Math.random() * 20,
      sway: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.45 + depth * 0.5,
      flake: r > 3.15
    };
  }

  function drawSnowflake(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = "rgba(255,255,255," + p.alpha.toFixed(2) + ")";
    ctx.lineWidth = Math.max(0.7, p.r * 0.28);
    ctx.lineCap = "round";
    var arm = p.r * 1.45;
    for (var i = 0; i < 3; i++) {
      var a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * arm, -Math.sin(a) * arm);
      ctx.lineTo(Math.cos(a) * arm, Math.sin(a) * arm);
      ctx.stroke();
    }
    ctx.restore();
  }

  function snowFrame(ts) {
    if (!active || !snowCtx) return;
    var dt = snowLast ? Math.min(0.05, (ts - snowLast) / 1000) : 0.016;
    snowLast = ts;
    snowCtx.clearRect(0, 0, snowW, snowH);
    for (var i = 0; i < snowParticles.length; i++) {
      var p = snowParticles[i];
      p.phase += dt * p.sway;
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
      if (p.y > snowH + 10) {
        snowParticles[i] = spawnParticle(false);
        p = snowParticles[i];
      }
      if (p.x < -10) p.x = snowW + 10;
      else if (p.x > snowW + 10) p.x = -10;
      if (p.flake) {
        drawSnowflake(snowCtx, p);
      } else {
        snowCtx.beginPath();
        snowCtx.fillStyle = "rgba(255,255,255," + p.alpha.toFixed(2) + ")";
        snowCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        snowCtx.fill();
      }
    }
    snowRaf = window.requestAnimationFrame(snowFrame);
  }

  function startSnow() {
    if (snowRaf) {
      try { window.cancelAnimationFrame(snowRaf); } catch (e) { }
      snowRaf = 0;
    }
    if (!snowCanvas) return;
    resizeSnow();
    snowLast = 0;
    snowRaf = window.requestAnimationFrame(snowFrame);
  }

  function stopSnow() {
    if (snowRaf) {
      try { window.cancelAnimationFrame(snowRaf); } catch (e) { }
      snowRaf = 0;
    }
    snowCtx = null;
    snowCanvas = null;
    snowParticles = [];
  }

  /* ---------- Decorazioni DOM ---------- */

  function buildLayer() {
    if (layer) return;
    layer = document.createElement("div");
    layer.className = "gd-xmas-layer";
    layer.setAttribute("data-gd-xmas", "layer");
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML =
      '<div class="gd-xmas-frame"></div>' +
      '<div class="gd-xmas-lights"></div>' +
      '<span class="gd-xmas-corner gd-xmas-tl">&#10052;&#65039;</span>' +
      '<span class="gd-xmas-corner gd-xmas-tr">&#127876;</span>' +
      '<span class="gd-xmas-corner gd-xmas-bl">&#127873;</span>' +
      '<span class="gd-xmas-corner gd-xmas-br">&#10052;&#65039;</span>' +
      '<canvas class="gd-xmas-snow"></canvas>' +
      '<div class="gd-xmas-badge">&#127876; <b>Natale 2026</b> <span></span></div>';
    document.body.appendChild(layer);
    snowCanvas = layer.querySelector(".gd-xmas-snow");
    countdownEl = layer.querySelector(".gd-xmas-badge span");
    updateBadge();
  }

  function ensureBanner() {
    if (!active) return;
    var home = document.querySelector('[data-testid="home-page"]');
    if (!home) return;
    if (home.querySelector('[data-gd-xmas="banner"]')) return;
    var banner = document.createElement("section");
    banner.className = "gd-xmas-banner";
    banner.setAttribute("data-gd-xmas", "banner");
    banner.setAttribute("aria-label", "Evento natalizio");
    banner.innerHTML =
      '<span class="gd-xmas-banner-orn" aria-hidden="true">&#127876;</span>' +
      '<span class="gd-xmas-banner-text"><strong>Buon Natale da Geometry Dash Web!</strong>' +
      '<span>Tema natalizio attivo fino al 31 dicembre 2026 &middot; neve, musica e blocchi speciali</span></span>' +
      '<span class="gd-xmas-banner-orn" aria-hidden="true">&#127873;</span>';
    var header = home.querySelector('[data-testid="top-bar"]');
    if (header && header.parentNode) header.parentNode.insertBefore(banner, header.nextSibling);
    else home.insertBefore(banner, home.firstChild);
  }

  function removeDecorations() {
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    layer = null;
    countdownEl = null;
    var banners = document.querySelectorAll('[data-gd-xmas="banner"]');
    for (var i = 0; i < banners.length; i++) {
      if (banners[i].parentNode) banners[i].parentNode.removeChild(banners[i]);
    }
  }

  function scheduleDomUpdate() {
    if (domTick) return;
    domTick = window.setTimeout(function () {
      domTick = null;
      if (!active) return;
      ensureBanner();
      updateBadge();
    }, 80);
  }

  function updateRoute() {
    var playing = /^#\/play\//.test(String(location.hash || ""));
    if (playing) document.documentElement.classList.add("gd-xmas-playing");
    else document.documentElement.classList.remove("gd-xmas-playing");
    if (!active) return;
    if (playing) {
      if (xmasTrackMode === "menu") stopCurrentXmas();
    } else {
      window.setTimeout(maybeStartMenuMusic, 140);
    }
    scheduleDomUpdate();
  }

  /* ---------- Attivazione / disattivazione ---------- */

  function activate() {
    if (active) return;
    active = true;
    document.documentElement.classList.add("gd-xmas");
    buildLayer();
    startSnow();
    updateRoute();
    ensureBanner();
    try { ensureAudioPatched(); } catch (e) { }
    try {
      observer = new MutationObserver(scheduleDomUpdate);
      observer.observe(document.body, { childList: true, subtree: true });
    } catch (e) {
      observer = null;
    }
    window.addEventListener("resize", onResize);
  }

  function deactivate() {
    if (!active) return;
    active = false;
    stopCurrentXmas();
    stopSnow();
    removeDecorations();
    if (observer) {
      try { observer.disconnect(); } catch (e) { }
      observer = null;
    }
    if (domTick) {
      window.clearTimeout(domTick);
      domTick = null;
    }
    window.removeEventListener("resize", onResize);
    document.documentElement.classList.remove("gd-xmas");
    document.documentElement.classList.remove("gd-xmas-playing");
  }

  function onResize() {
    if (!active) return;
    resizeSnow();
  }

  function checkSeason() {
    var should = isSeason();
    if (should && !active) activate();
    else if (!should && active) deactivate();
    if (active) updateBadge();
  }

  /* ---------- Avvio ---------- */

  function onGesture() {
    xmasUserInteracted = true;
    if (active) maybeStartMenuMusic();
  }

  ["pointerdown", "keydown", "touchstart", "click"].forEach(function (evt) {
    try { window.addEventListener(evt, onGesture, true); } catch (e) { }
  });
  window.addEventListener("hashchange", updateRoute);
  window.addEventListener("popstate", updateRoute);

  try { ensureAudioPatched(); } catch (e) { }
  if (!window.__gdAudio) audioPatchTimer = window.setInterval(ensureAudioPatched, 300);
  window.setInterval(function () {
    if (!window.__gdAudio || !window.__gdAudio.__gdXmasPatched) ensureAudioPatched();
    if (active && xmasUserInteracted && !isPlayRoute()) maybeStartMenuMusic();
  }, 1500);

  window.__gdXmas = {
    START_AT: START_AT,
    END_AT: END_AT,
    isActive: function () { return active; },
    isSeason: isSeason,
    start: activate,
    stop: deactivate
  };

  checkSeason();
  scheduleTick = window.setInterval(checkSeason, 10000);
})();
