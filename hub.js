// Clinora main page (tools/landing_page.py, hub): "from one paper to the whole hospital". Hand-written, no library.
//
// One drawing, seen from above, moved by the scroll:
//   the desk     a reception desk full of paper. Three papers (the appointment book, a handwritten prescription, the
//                receipt pad) lift off, turn over and become the real demo screens that replace them; each lands in
//                the tablet on the desk, and the clutter around it leaves.
//   the clinic   the camera pulls back, like a map: the desk is one spot in the clinic's floor plan.
//   the department, the hospital
//                it pulls back twice more: the clinic is the outpatient corner of a hospital, one department beside
//                it lights up, and at the end the whole hospital. Each zoom level is one edition.
//
// The page holds all its text without this script. A small script in the page head sets the mode before the first
// paint: js-film (motion) or js-static (the visitor asked for reduced motion: nothing moves, the opening is a normal
// page with one still drawing of the whole plan).
(function () {
  "use strict";
  var root = document.documentElement;
  var still = root.classList.contains("js-static");
  if (!still && !root.classList.contains("js-film")) return;
  var rtl = root.dir === "rtl";
  var TAU = Math.PI * 2;
  var coarse = window.matchMedia("(pointer: coarse)").matches;
  var all = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var clamp01 = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var ease = function (x) { var k = clamp01(x); return k * k * (3 - 2 * k); };
  var smooth = function (a, b, x) { return ease((x - a) / (b - a)); };
  var out = function (x) { var k = 1 - clamp01(x); return 1 - k * k * k; };
  var rgba = function (c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + clamp01(a).toFixed(3) + ")"; };
  var rnd = function (n) { var x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  var NAVY = [15, 42, 63], TEAL = [10, 111, 120], MINT = [63, 208, 188], BLUE = [31, 95, 175], HOSP = [11, 127, 110];
  var INK = [27, 58, 122], RED = [180, 35, 24];
  var FONT = "Plex, system-ui, sans-serif";

  /* A sharp 2D canvas that only runs while it is on screen. draw(f): f.ctx, f.w, f.h, f.t (seconds), f.dt, and the
     pointer inside the host (f.px, f.py from -1 to 1, eased). On a device that cannot keep up it draws fewer pixels,
     not fewer pictures. */
  function stage2d(canvas, draw, host) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var f = { ctx: ctx, w: 0, h: 0, t: still ? 9 : 0, age: still ? 9 : 0, dt: 0, px: 0, py: 0 };   // age: seconds since the first picture, by the clock
    var born = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    var slow = 0, raf = 0, last = 0, tx = 0, ty = 0;
    var fit = function () {
      f.w = canvas.clientWidth; f.h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(f.w * dpr)); canvas.height = Math.max(1, Math.round(f.h * dpr));
    };
    var paint = function () {
      if (!f.w || !f.h) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, f.w, f.h);
      draw(f);
    };
    var loop = function (now) {
      if (last) slow = slow * 0.96 + (now - last) * 0.04;
      if (slow > 26 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.75); slow = 0; fit(); }
      f.dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      f.t += f.dt;
      if (!born) born = now;
      f.age = (now - born) / 1000;
      var k = 1 - Math.exp(-f.dt * 5);
      f.px += (tx - f.px) * k; f.py += (ty - f.py) * k;
      paint();
      raf = window.requestAnimationFrame(loop);
    };
    var refit = function () { fit(); paint(); };
    if ("ResizeObserver" in window) new ResizeObserver(refit).observe(canvas); else window.addEventListener("resize", refit);
    fit();
    if (still || !("IntersectionObserver" in window)) {
      paint();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
      if (still) return { redraw: paint };
    }
    host = host || canvas.parentElement || canvas;
    if (!coarse) {
      host.addEventListener("pointermove", function (ev) {
        var r = canvas.getBoundingClientRect();
        tx = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
        ty = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      }, { passive: true });
      host.addEventListener("pointerleave", function () { tx = ty = 0; });
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        window.cancelAnimationFrame(raf);
        last = 0;
        if (en[0].isIntersecting) raf = window.requestAnimationFrame(loop);
      }, { rootMargin: "80px" }).observe(canvas);
    } else raf = window.requestAnimationFrame(loop);
    return { redraw: paint };
  }

  /* ---------- small drawing helpers ---------- */
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function shade(ctx, blur, dy, a) { ctx.shadowColor = rgba(NAVY, a); ctx.shadowBlur = blur; ctx.shadowOffsetY = dy; ctx.shadowOffsetX = 0; }
  function noshade(ctx) { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
  // a handwritten word: a wavy line that starts at x and runs `len` in direction dir
  function scribble(ctx, x, y, len, amp, seed, dir, k) {            // k (1 to 0): how much of the hand's wobble is left
    var n = Math.max(3, Math.round(len / (amp * 1.7)));
    if (k === undefined) k = 1;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (var i = 1; i <= n; i++) {
      ctx.quadraticCurveTo(x + dir * len * (i - 0.5) / n, y + (rnd(seed + i * 9.1) - 0.5) * amp * 2.8 * k,
        x + dir * len * i / n, y + (i === n ? 0 : (rnd(seed + i * 3.7) - 0.5) * amp * 1.6 * k));
    }
    ctx.stroke();
  }
  var DIR = rtl ? -1 : 1;                              // handwriting runs the way the page reads


  /* ---------- the three papers that come alive. Each is drawn around (0, 0) in a box of w by h pixels.
     m (0 to 1): the handwriting straightens into the clean rows of a card; a (0 to 1): what the system adds to it.
     Positions are fractions of the box: u from the side the writing starts on, v from the top. ---------- */
  var CREAM = [255, 253, 247], WHITE = [255, 255, 255], SLATE = [192, 204, 214], DARK = [62, 88, 110], GREEN = [37, 164, 102], AMBER = [240, 180, 41];
  var mixc = function (c1, c2, k, al) { return rgba([Math.round(lerp(c1[0], c2[0], k)), Math.round(lerp(c1[1], c2[1], k)), Math.round(lerp(c1[2], c2[2], k))], al === undefined ? 1 : al); };
  function fade(ctx, k, fn) { if (k <= 0.004) return; var g = ctx.globalAlpha; ctx.globalAlpha = g * Math.min(1, k); fn(); ctx.globalAlpha = g; }
  function px(w, u) { return DIR * (u - 0.5) * w; }
  function box(ctx, w, h, u, v, bw, bh, r) {            // a rounded bar: starts at u, centred on v, bw of w wide, bh of h high
    var x = DIR > 0 ? (u - 0.5) * w : (0.5 - u - bw) * w;
    rr(ctx, x, (v - 0.5) * h - bh * h / 2, bw * w, bh * h, r === undefined ? bh * h / 2 : r * h);
  }
  // one written line: P on the paper and C on the card, each [u, v, length]
  function ink(ctx, w, h, P, C, m, seed, col, thick) {
    var u = lerp(P[0], C[0], m), v = lerp(P[1], C[1], m), len = lerp(P[2], C[2], m);
    ctx.lineWidth = lerp(Math.max(0.8, h * 0.011), h * (thick || 0.034), m);
    ctx.strokeStyle = mixc(INK, col || SLATE, m, lerp(0.8, 1, m));
    ctx.lineCap = "round";
    scribble(ctx, px(w, u), (v - 0.5) * h, len * w, h * 0.015, seed, DIR, (1 - m) * (1 - m));
    ctx.lineCap = "butt";
  }
  function sheet(ctx, w, h, m, flat, tone) {
    if (!flat) shade(ctx, h * 0.09, h * 0.03, 0.27);
    rr(ctx, -w / 2, -h / 2, w, h, lerp(h * 0.012, Math.min(18, h * 0.05), m)); ctx.fillStyle = mixc(tone || CREAM, WHITE, m); ctx.fill();
    noshade(ctx);
    if (m > 0.01) { ctx.lineWidth = 1; ctx.strokeStyle = rgba(NAVY, 0.14 * m); ctx.stroke(); }
  }
  function digits(ctx, text, x, y, size, col) {
    if (size < 5.5) return;
    ctx.font = "700 " + size.toFixed(1) + "px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "ltr";
    ctx.fillStyle = col; ctx.fillText(text, x, y + size * 0.06);
  }
  var TIMES = [["9:00", "9:20", "9:40", "10:00"], ["9:10", "9:30", "9:50", "10:10"]];
  var DOC = {
    // the appointment book: two pages of names become two doctors' lists, and one patient gets ticket A-07
    book: function (ctx, w, h, m, a, flat) {
      var lw = Math.max(0.7, h * 0.007), pg, j, c0, pv, cv, rows = 7;
      fade(ctx, 1 - m, function () { rr(ctx, -w / 2 - h * 0.02, -h / 2 - h * 0.02, w + h * 0.04, h * 1.04, h * 0.03); ctx.fillStyle = "#1d4361"; ctx.fill(); });
      sheet(ctx, w, h, m, flat);
      fade(ctx, 1 - m, function () {                    // the ruled pages and the rings
        ctx.strokeStyle = rgba(BLUE, 0.2); ctx.lineWidth = lw; ctx.beginPath();
        for (pg = 0; pg < 2; pg++) {
          c0 = pg ? 0.52 : 0.04;
          for (j = 0; j < rows; j++) { pv = (0.12 + j * 0.118 + 0.05 - 0.5) * h; ctx.moveTo(px(w, c0), pv); ctx.lineTo(px(w, c0 + 0.44), pv); }
          ctx.moveTo(px(w, c0 + 0.085), -h * 0.43); ctx.lineTo(px(w, c0 + 0.085), h * 0.44);
        }
        ctx.stroke();
        ctx.fillStyle = rgba(NAVY, 0.1); ctx.fillRect(-w * 0.006, -h / 2, w * 0.012, h);
        ctx.fillStyle = "#8fa3b3";
        for (j = 0; j < 9; j++) { ctx.beginPath(); ctx.arc(0, -h / 2 + h * (0.08 + j * 0.105), Math.max(1, h * 0.012), 0, TAU); ctx.fill(); }
      });
      fade(ctx, m, function () { ctx.fillStyle = rgba(NAVY, 0.1); ctx.fillRect(-0.5, -h * 0.41, 1, h * 0.82); });
      for (pg = 0; pg < 2; pg++) {
        c0 = pg ? 0.52 : 0.04;
        fade(ctx, m, function () { ctx.fillStyle = rgba(pg ? BLUE : TEAL, 0.9); ctx.beginPath(); ctx.arc(px(w, c0 + 0.035), (0.15 - 0.5) * h, h * 0.046, 0, TAU); ctx.fill(); });
        ink(ctx, w, h, [c0 + 0.11, 0.12, 0.2], [c0 + 0.09, 0.15, 0.19], m, pg * 50 + 1, DARK, 0.042);       // the doctor
        for (j = 1; j < rows; j++) {
          pv = 0.12 + j * 0.118; cv = 0.36 + (j - 1) * 0.155;
          var star = pg === 0 && j === 2, seed = pg * 90 + j * 5;
          var blank = !star && rnd(pg * 17 + j * 3.3) < 0.2, struck = !star && !blank && rnd(pg * 31 + j * 1.7) < 0.24;
          var len = 0.13 + rnd(pg * 7 + j) * 0.14;
          if (j > 4) {                                   // the lines the list has no room for
            fade(ctx, 1 - m, function () { ink(ctx, w, h, [c0 + 0.005, pv, 0.05], [c0 + 0.005, pv, 0.05], m, seed + 1); if (!blank) ink(ctx, w, h, [c0 + 0.11, pv, len], [c0 + 0.11, pv, len], m, seed); });
            continue;
          }
          if (star) fade(ctx, a, function () { box(ctx, w, h, c0 - 0.012, cv, 0.465, 0.125, 0.025); ctx.fillStyle = rgba(MINT, 0.22); ctx.fill(); });
          fade(ctx, 1 - m, function () { ink(ctx, w, h, [c0 + 0.005, pv, 0.05], [c0 + 0.01, cv, 0.05], m, seed + 1); });
          fade(ctx, m, function () {                     // the time
            box(ctx, w, h, c0, cv, 0.088, 0.082, 0.02); ctx.fillStyle = rgba(TEAL, 0.12); ctx.fill();
            digits(ctx, TIMES[pg][j - 1], px(w, c0 + 0.044), (cv - 0.5) * h, h * 0.04, rgba(TEAL, 1));
          });
          if (blank) fade(ctx, m, function () {          // a free slot
            box(ctx, w, h, c0 + 0.105, cv, 0.2, 0.06); ctx.setLineDash([h * 0.014, h * 0.012]); ctx.lineWidth = Math.max(1, h * 0.004); ctx.strokeStyle = rgba(SLATE, 1); ctx.stroke(); ctx.setLineDash([]);
          });
          else {
            ink(ctx, w, h, [c0 + 0.11, pv, len], [c0 + 0.105, cv, star ? 0.19 : Math.min(0.26, len + 0.03)], m, seed, struck ? [222, 228, 233] : SLATE, 0.036);
            if (struck) fade(ctx, 1 - m, function () {
              ctx.strokeStyle = rgba(RED, 0.7); ctx.lineWidth = Math.max(0.8, h * 0.011); ctx.beginPath();
              ctx.moveTo(px(w, c0 + 0.1), (pv + 0.012 - 0.5) * h); ctx.lineTo(px(w, c0 + 0.125 + len), (pv - 0.02 - 0.5) * h); ctx.stroke();
            });
          }
          if (!blank && !(star && a > 0.02)) fade(ctx, m * (star ? 1 - a : 1), function () {
            ctx.fillStyle = struck ? rgba(SLATE, 1) : rgba(j % 2 ? GREEN : AMBER, 1);
            ctx.beginPath(); ctx.arc(px(w, c0 + 0.415), (cv - 0.5) * h, h * 0.017, 0, TAU); ctx.fill();
          });
          if (star && a > 0.01) {                        // the ticket
            var k = out(a), tw = w * 0.1 * k, th = h * 0.085 * k;
            shade(ctx, th * 0.5, th * 0.15, 0.25); rr(ctx, px(w, c0 + 0.385) - tw / 2, (cv - 0.5) * h - th / 2, tw, th, th * 0.22); ctx.fillStyle = "#ffd166"; ctx.fill(); noshade(ctx);
            digits(ctx, "A-07", px(w, c0 + 0.385), (cv - 0.5) * h, th * 0.5, "#0f2a3f");
          }
        }
      }
    },
    // the prescription: every line is checked, and the one that meets an allergy is caught
    rx: function (ctx, w, h, m, a, flat) {
      var lw = Math.max(0.7, h * 0.006), i, pv, cv, good = 0;
      sheet(ctx, w, h, m, flat, [255, 254, 251]);
      ctx.fillStyle = rgba(TEAL, 0.85); ctx.beginPath(); ctx.arc(px(w, lerp(0.14, 0.075, m)), (lerp(0.085, 0.135, m) - 0.5) * h, h * lerp(0.03, 0.05, m), 0, TAU); ctx.fill();
      ink(ctx, w, h, [0.24, 0.07, 0.42], [0.125, 0.11, 0.22], m, 11, DARK, 0.042);
      ink(ctx, w, h, [0.24, 0.105, 0.28], [0.125, 0.172, 0.13], m, 12, SLATE, 0.028);
      ctx.strokeStyle = mixc(TEAL, NAVY, m, lerp(0.5, 0.12, m)); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(-w * 0.44, (lerp(0.15, 0.255, m) - 0.5) * h); ctx.lineTo(w * 0.44, (lerp(0.15, 0.255, m) - 0.5) * h); ctx.stroke();
      ctx.fillStyle = rgba(NAVY, lerp(0.8, 0.28, m)); ctx.font = "italic 700 " + (h * 0.1).toFixed(1) + "px Georgia, 'Times New Roman', serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "ltr";
      ctx.fillText("Rx", px(w, lerp(0.17, 0.9, m)), (lerp(0.255, 0.135, m) - 0.5) * h);
      for (i = 0; i < 6; i++) {
        pv = 0.36 + i * 0.075; cv = 0.365 + i * 0.152;
        var plen = 0.42 + rnd(i * 2.9) * 0.3, bad = i === 1;
        if (i > 3) { fade(ctx, 1 - m, function () { ink(ctx, w, h, [0.1, pv, plen], [0.1, pv, plen], m, 300 + i * 7); }); continue; }
        if (bad) fade(ctx, a, function () {
          box(ctx, w, h, 0.035, cv, 0.93, 0.128, 0.028); ctx.fillStyle = rgba(RED, 0.08); ctx.fill();
          ctx.lineWidth = Math.max(1, h * 0.005); ctx.strokeStyle = rgba(RED, 0.6); ctx.stroke();
        });
        fade(ctx, m, function () {                       // the capsule, the dose, how often
          var cx = px(w, 0.09), cy = (cv - 0.5) * h, pl = h * 0.085, ph = h * 0.04, col = bad ? mixc(TEAL, RED, a) : rgba(TEAL, 1);
          ctx.globalAlpha *= 0.3; rr(ctx, cx - pl / 2, cy - ph / 2, pl, ph, ph / 2); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha /= 0.3;
          rr(ctx, cx - pl / 2, cy - ph / 2, pl / 2, ph, ph / 2); ctx.fillStyle = col; ctx.fill();
          ctx.fillStyle = rgba(SLATE, 0.6); box(ctx, w, h, 0.52, cv, 0.1, 0.032); ctx.fill(); box(ctx, w, h, 0.65, cv, 0.07, 0.032); ctx.fill();
        });
        ink(ctx, w, h, [0.1, pv, plen], [0.155, cv, 0.22 + rnd(i * 2.9) * 0.1], m, 300 + i * 7, bad ? [Math.round(lerp(192, 222, a)), Math.round(lerp(204, 132, a)), Math.round(lerp(214, 124, a))] : SLATE, 0.038);
        var mx = px(w, 0.895), my = (cv - 0.5) * h, mr = h * 0.036;
        if (bad) {                                       // caught
          var kb = out(clamp01(a * 2 - 0.7));
          if (kb > 0.01) {
            ctx.save(); ctx.translate(mx, my); ctx.scale(kb, kb);
            ctx.beginPath(); ctx.moveTo(0, -mr * 1.05); ctx.lineTo(mr * 1.15, mr * 0.85); ctx.lineTo(-mr * 1.15, mr * 0.85); ctx.closePath();
            ctx.lineJoin = "round"; ctx.lineWidth = mr * 0.5; ctx.strokeStyle = rgba(RED, 1); ctx.stroke(); ctx.fillStyle = rgba(RED, 1); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.fillRect(-mr * 0.11, -mr * 0.5, mr * 0.22, mr * 0.7); ctx.beginPath(); ctx.arc(0, mr * 0.55, mr * 0.14, 0, TAU); ctx.fill();
            ctx.restore(); ctx.lineJoin = "miter";
          }
        } else {                                         // checked, one after another
          fade(ctx, clamp01(a * 3.4 - good * 0.55), function () {
            ctx.fillStyle = rgba(GREEN, 0.16); ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
            ctx.strokeStyle = rgba(GREEN, 1); ctx.lineWidth = Math.max(1.2, mr * 0.24); ctx.lineCap = "round"; ctx.lineJoin = "round";
            ctx.beginPath(); ctx.moveTo(mx - mr * 0.42, my + mr * 0.02); ctx.lineTo(mx - mr * 0.1, my + mr * 0.34); ctx.lineTo(mx + mr * 0.46, my - mr * 0.32); ctx.stroke();
            ctx.lineCap = "butt"; ctx.lineJoin = "miter";
          });
          good++;
        }
      }
      fade(ctx, 1 - m, function () {                     // the signature and the clinic's stamp
        ctx.strokeStyle = rgba(INK, 0.8); ctx.lineWidth = lw * 1.4; ctx.lineCap = "round";
        scribble(ctx, px(w, 0.9), h * 0.4, w * 0.34, h * 0.035, 77, -DIR);
        ctx.save(); ctx.translate(px(w, 0.24), h * 0.37); ctx.rotate(-0.3);
        ctx.strokeStyle = rgba(TEAL, 0.55); ctx.lineWidth = lw * 1.8; ctx.beginPath(); ctx.arc(0, 0, h * 0.07, 0, TAU); ctx.stroke();
        ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, h * 0.052, 0, TAU); ctx.stroke();
        scribble(ctx, -h * 0.035, 0, h * 0.07, h * 0.008, 5, 1);
        ctx.restore(); ctx.lineCap = "butt";
      });
    },
    // the receipt pad: the day's receipts add up to the owner's picture, paid and still unpaid
    receipt: function (ctx, w, h, m, a, flat) {
      var lw = Math.max(0.7, h * 0.006), i, pv, cv;
      fade(ctx, 1 - m, function () { ctx.save(); ctx.rotate(0.05); rr(ctx, -w / 2 + w * 0.04, -h / 2 + h * 0.02, w, h, 2); ctx.fillStyle = "#f6c9d0"; ctx.fill(); ctx.restore(); });
      sheet(ctx, w, h, m, flat, [255, 254, 248]);
      fade(ctx, 1 - m, function () {
        ctx.fillStyle = "#c9d3da"; ctx.fillRect(-w / 2, -h / 2, w, h * 0.045);
        ctx.strokeStyle = rgba(NAVY, 0.16); ctx.lineWidth = lw; ctx.beginPath();
        for (i = 0; i <= 5; i++) { pv = (0.2 + i * 0.105 - 0.5) * h; ctx.moveTo(-w * 0.42, pv); ctx.lineTo(w * 0.42, pv); }
        ctx.stroke();
        ctx.strokeStyle = rgba(NAVY, 0.6); ctx.lineWidth = lw * 1.6; box(ctx, w, h, 0.5, 0.875, 0.42, 0.1, 0.004); ctx.stroke();
      });
      ink(ctx, w, h, [0.3, 0.12, 0.4], [0.06, 0.14, 0.2], m, 9, DARK, 0.042);
      for (i = 0; i < 5; i++) {
        pv = 0.255 + i * 0.105; cv = 0.36 + i * 0.122;
        ink(ctx, w, h, [0.1, pv, 0.3 + rnd(i * 4.1) * 0.16], [0.06, cv, 0.15 + rnd(i * 4.1) * 0.08], m, 500 + i * 3, SLATE, 0.032);
        ink(ctx, w, h, [0.72, pv, 0.17], [0.33, cv, 0.08], m, 600 + i * 3, i === 2 || i === 4 ? [244, 205, 110] : [126, 196, 196], 0.032);
      }
      ink(ctx, w, h, [0.56, 0.875, 0.3], [0.54, 0.15, 0.17], m, 71, NAVY, 0.062);              // the total
      fade(ctx, m, function () {
        var base = (0.89 - 0.5) * h, hs = [0.46, 0.62, 0.5, 0.78, 0.66, 0.94], un = [0.12, 0.2, 0.08, 0.24, 0.14, 0.3], c;
        ctx.fillStyle = rgba(NAVY, 0.1); ctx.fillRect(px(w, 0.47) - 0.5, -h * 0.4, 1, h * 0.8);
        ctx.fillStyle = rgba(TEAL, 1); ctx.beginPath(); ctx.arc(px(w, 0.8), (0.12 - 0.5) * h, h * 0.014, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(AMBER, 1); ctx.beginPath(); ctx.arc(px(w, 0.8), (0.185 - 0.5) * h, h * 0.014, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(SLATE, 0.7); box(ctx, w, h, 0.825, 0.12, 0.1, 0.026); ctx.fill(); box(ctx, w, h, 0.825, 0.185, 0.07, 0.026); ctx.fill();
        ctx.fillStyle = rgba(NAVY, 0.16); ctx.fillRect(Math.min(px(w, 0.52), px(w, 0.95)), base, w * 0.43, 1);
        for (c = 0; c < 6; c++) {                        // each day's column rises: paid, and on top what is still unpaid
          var g = out(clamp01(a * 1.9 - c * 0.14)), full = hs[c] * 0.52 * h * g, top = full * un[c], bw = w * 0.044;
          var x = DIR > 0 ? px(w, 0.545 + c * 0.068) : px(w, 0.545 + c * 0.068) - bw;
          if (full < 1) continue;
          ctx.fillStyle = rgba(TEAL, c === 5 ? 1 : 0.55); ctx.fillRect(x, base - full + top, bw, full - top);
          rr(ctx, x, base - full, bw, top + 2, Math.min(4, bw * 0.2)); ctx.fillStyle = rgba(AMBER, c === 5 ? 1 : 0.6); ctx.fill();
        }
      });
    }
  };

  /* ---------- the things on the desk; each is drawn around (0, 0) in a box of w by h pixels ---------- */
  var PAPER = {
    // the three that come alive (DOC), still handwritten
    book: function (ctx, w, h) { DOC.book(ctx, w, h, 0, 0); },
    rx: function (ctx, w, h) { DOC.rx(ctx, w, h, 0, 0); },
    receipt: function (ctx, w, h) { DOC.receipt(ctx, w, h, 0, 0); },
    // a loose sheet of notes
    plain: function (ctx, w, h, it) {
      var lw = Math.max(0.7, h * 0.006), i, sx = rtl ? w / 2 - w * 0.1 : -w / 2 + w * 0.1;
      shade(ctx, h * 0.06, h * 0.02, 0.2);
      rr(ctx, -w / 2, -h / 2, w, h, 2); ctx.fillStyle = it.tint || "#fbfbf6"; ctx.fill();
      noshade(ctx);
      ctx.strokeStyle = rgba(INK, 0.55); ctx.lineWidth = lw * 1.5; ctx.lineCap = "round";
      for (i = 0; i < 8; i++) scribble(ctx, sx, -h / 2 + h * (0.14 + i * 0.1), w * (0.4 + rnd(it.seed + i * 2.2) * 0.38), h * 0.012, it.seed * 10 + i, DIR);
      ctx.lineCap = "butt";
    },
    // a pile of patient files
    folder: function (ctx, w, h) {
      var i, tones = ["#e9c98a", "#efd39a", "#f4dcaa"];
      for (i = 0; i < 3; i++) {
        ctx.save(); ctx.translate((i - 1) * w * 0.035, (1 - i) * h * 0.03); ctx.rotate((i - 1) * 0.05);
        shade(ctx, h * 0.05, h * 0.015, 0.22);
        rr(ctx, -w / 2, -h / 2, w, h, h * 0.02); ctx.fillStyle = tones[i]; ctx.fill();
        noshade(ctx);
        rr(ctx, rtl ? -w / 2 + w * 0.08 : w / 2 - w * 0.4, -h / 2 - h * 0.045, w * 0.32, h * 0.07, h * 0.015); ctx.fill();   // the tab
        ctx.restore();
      }
      ctx.fillStyle = "#fffdf5"; ctx.fillRect(-w * 0.3 + w * 0.035, -h * 0.3 - h * 0.03, w * 0.6, h * 0.18);
      ctx.strokeStyle = rgba(INK, 0.7); ctx.lineWidth = Math.max(0.8, h * 0.008); ctx.lineCap = "round";
      scribble(ctx, (rtl ? w * 0.24 : -w * 0.24) + w * 0.035, -h * 0.21 - h * 0.03, w * 0.4, h * 0.012, 41, DIR);
      ctx.lineCap = "butt";
    },
    sticky: function (ctx, w, h, it) {
      shade(ctx, w * 0.14, w * 0.05, 0.22);
      ctx.fillStyle = it.tint; ctx.fillRect(-w / 2, -w / 2, w, w);
      noshade(ctx);
      ctx.fillStyle = "rgba(0,0,0,.06)"; ctx.fillRect(-w / 2, -w / 2, w, w * 0.16);
      ctx.strokeStyle = rgba(INK, 0.7); ctx.lineWidth = Math.max(0.8, w * 0.03); ctx.lineCap = "round";
      scribble(ctx, DIR * -w * 0.32, -w * 0.05, w * 0.6, w * 0.05, it.seed, DIR);
      scribble(ctx, DIR * -w * 0.32, w * 0.2, w * 0.4, w * 0.05, it.seed + 3, DIR);
      ctx.lineCap = "butt";
    },
    calc: function (ctx, w, h) {
      var i, j, k = w * 0.17, g = w * 0.05;
      shade(ctx, h * 0.07, h * 0.02, 0.26);
      rr(ctx, -w / 2, -h / 2, w, h, w * 0.1); ctx.fillStyle = "#dde5ea"; ctx.fill();
      noshade(ctx);
      rr(ctx, -w * 0.4, -h * 0.42, w * 0.8, h * 0.2, w * 0.04); ctx.fillStyle = "#a9bdb0"; ctx.fill();
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) {
        rr(ctx, -w * 0.4 + j * (k + g), -h * 0.15 + i * (k + g) * 0.86, k, k * 0.8, k * 0.2);
        ctx.fillStyle = j === 3 ? rgba(TEAL, 0.75) : "#f7fafb"; ctx.fill();
      }
    },
    stamp: function (ctx, w, h) {
      shade(ctx, h * 0.1, h * 0.03, 0.26);
      rr(ctx, -w / 2, -h / 2, w, h, h * 0.1); ctx.fillStyle = "#24384b"; ctx.fill();
      noshade(ctx);
      rr(ctx, -w * 0.4, -h * 0.36, w * 0.8, h * 0.72, h * 0.06); ctx.fillStyle = "#1c4f8f"; ctx.fill();
      shade(ctx, h * 0.12, h * 0.04, 0.35);
      ctx.fillStyle = "#b98a56"; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.05, h * 0.3, 0, TAU); ctx.fill();    // the stamp beside its pad
      noshade(ctx);
      ctx.fillStyle = "#d6a871"; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.05, h * 0.16, 0, TAU); ctx.fill();
    },
    cup: function (ctx, w) {
      var r = w / 2;
      shade(ctx, r * 0.4, r * 0.12, 0.25);
      ctx.fillStyle = "#eef2f4"; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      noshade(ctx);
      ctx.strokeStyle = rgba(NAVY, 0.12); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.stroke();
      rr(ctx, r * 0.5, -r * 0.14, r * 0.5, r * 0.28, r * 0.12); ctx.fillStyle = "#fff"; ctx.fill();               // the handle
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.fill();
      ctx.fillStyle = "#6b4226"; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = Math.max(1, r * 0.06); ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 3.6, 4.7); ctx.stroke();
    },
    pen: function (ctx, w, h) {
      shade(ctx, h * 1.2, h * 0.5, 0.3);
      rr(ctx, -w / 2, -h / 2, w * 0.86, h, h / 2); ctx.fillStyle = "#14324b"; ctx.fill();
      noshade(ctx);
      ctx.fillStyle = "#c2ccd3"; ctx.beginPath(); ctx.moveTo(w * 0.36, -h / 2); ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.36, h / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(MINT, 1); ctx.fillRect(-w * 0.42, -h * 0.5, w * 0.3, h * 0.3);
    },
    // the patient's ticket: the same number the rest of the site follows
    ticket: function (ctx, w, h) {
      shade(ctx, h * 0.3, h * 0.1, 0.25);
      rr(ctx, -w / 2, -h / 2, w, h, h * 0.16); ctx.fillStyle = "#ffd166"; ctx.fill();
      noshade(ctx);
      if (h > 9) {
        ctx.fillStyle = "#0f2a3f"; ctx.font = "700 " + (h * 0.56).toFixed(1) + "px " + FONT;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "ltr";
        ctx.fillText("A-07", 0, h * 0.04);
      }
    }
  };

  // The desk, 1.9 m by 1.0 m, and what lies on it (metres from its middle; r in radians). `paper` 1 to 3: the ones
  // that become screens. `gone`: the stage at which a piece of clutter leaves, and the way it goes (dx, dy).
  var DESK = { x: 3.5, y: 27.2, w: 1.9, h: 1.0 };
  var KIND = ["book", "rx", "receipt"];               // the papers, in the order they come alive
  var ITEMS = [
    { t: "folder", x: -0.66, y: -0.2, w: 0.36, h: 0.46, r: -0.16, gone: 3.25, dx: -1, dy: -0.4 },
    { t: "plain", x: -0.5, y: 0.2, w: 0.25, h: 0.34, r: 0.32, seed: 3, gone: 1.3, dx: -0.6, dy: 1 },
    { t: "plain", x: 0.26, y: -0.24, w: 0.25, h: 0.34, r: -0.46, seed: 8, tint: "#f4f8fb", gone: 2.3, dx: 0.3, dy: -1 },
    { t: "tablet", x: 0.03, y: -0.13, w: 0.58, h: 0.4, r: 0.03 },
    { t: "stamp", x: -0.42, y: -0.38, w: 0.15, h: 0.1, r: 0.1, gone: 2.35, dx: -0.2, dy: -1 },
    { t: "book", paper: 1, x: -0.13, y: 0.13, w: 0.52, h: 0.37, r: -0.1 },
    { t: "rx", paper: 2, x: 0.43, y: 0.1, w: 0.27, h: 0.37, r: 0.17 },
    { t: "receipt", paper: 3, x: 0.72, y: -0.21, w: 0.2, h: 0.34, r: -0.27 },
    { t: "sticky", x: -0.2, y: -0.38, w: 0.1, h: 0.1, r: 0.12, seed: 21, tint: "#ffe38a", gone: 1.4, dx: 0, dy: -1 },
    { t: "sticky", x: 0.5, y: -0.4, w: 0.1, h: 0.1, r: -0.14, seed: 25, tint: "#ffc2d1", gone: 2.4, dx: 0.4, dy: -1 },
    { t: "sticky", x: -0.84, y: 0.33, w: 0.1, h: 0.1, r: 0.2, seed: 29, tint: "#bfe8c9", gone: 3.3, dx: -1, dy: 0.3 },
    { t: "calc", x: 0.79, y: 0.27, w: 0.16, h: 0.22, r: 0.18, gone: 3.3, dx: 1, dy: 0.5 },
    { t: "pen", x: 0.16, y: 0.41, w: 0.2, h: 0.022, r: -0.2 },
    { t: "ticket", x: -0.34, y: 0.42, w: 0.15, h: 0.08, r: 0.08 },
    { t: "cup", x: -0.84, y: -0.02, w: 0.15, h: 0.15, r: 0 }
  ];

  /* ---------- the plan (metres; x to the right, y down). The clinic is the outpatient corner of the hospital. ---------- */
  var CL = [1.5, 24, 13, 14];                          // the clinic: a corridor (y 6 to 8) with four rooms on each side
  var mk = function (o, list) { return list.map(function (a) { return { r: [o[0] + a[0], o[1] + a[1], a[2], a[3]], door: a[4], furn: a[5] || [], g: a[6] }; }); };
  var CLINIC = mk(CL, [
    [0, 0, 4, 6, ["b", 3.1, "t", 0.6], [], "c"],                                               // reception (the desk is drawn apart)
    [4, 0, 3.5, 6, ["b", 1.75], [["seat", 0.5, 0.6], ["seat", 1.2, 0.6], ["seat", 1.9, 0.6], ["seat", 2.6, 0.6], ["seat", 0.5, 2.6], ["seat", 1.2, 2.6], ["seat", 1.9, 2.6], ["seat", 2.6, 2.6], ["ring", 1.75, 4.6, 0.3]], "c"],
    [7.5, 0, 3, 6, ["b", 1.5], [["desk", 0.4, 0.5, 1.5, 0.75], ["chair", 1.15, 1.75], ["bed", 0.45, 3.2, 0.8, 2]], "c"],
    [10.5, 0, 2.5, 6, ["b", 1.25], [["bed", 0.4, 0.5, 0.8, 2], ["desk", 1.5, 0.5, 0.6, 1.3], ["ring", 1.8, 3.6, 0.28]], "c"],
    [0, 8, 3.5, 6, ["t", 1.75], [["desk", 0.35, 4.6, 2.8, 0.7], ["ring", 0.9, 3.9, 0.22], ["ring", 2.5, 3.9, 0.22], ["box", 0.4, 1.7, 1.3, 1.5], ["ring", 1.05, 2.45, 0.42]], "c"],
    [3.5, 8, 3.5, 6, ["t", 1.75], [["desk", 0.4, 2, 2.7, 0.6], ["box", 0.4, 3.5, 2.7, 0.45], ["box", 0.4, 4.3, 2.7, 0.45], ["box", 0.4, 5.1, 2.7, 0.45]], "c"],
    [7, 8, 3, 6, ["t", 1.5], [["desk", 0.4, 2.2, 2.2, 0.7], ["box", 1.9, 3.3, 0.6, 0.5], ["chair", 1.2, 3.5]], "c"],
    [10, 8, 3, 6, ["t", 1.5], [["desk", 0.6, 3.4, 1.8, 0.8], ["chair", 1.5, 4.8], ["seat", 0.8, 2.3], ["seat", 1.7, 2.3], ["ring", 2.5, 5.4, 0.25]], "c"]
  ]);
  var DEPT = mk([33, 23, 13, 16], [                    // one department: its requests desk on the corridor, the work behind it
    [0, 0, 13, 3.5, ["t", 6.5], [["desk", 3.5, 1.5, 6, 0.8], ["chair", 5, 2.75], ["chair", 8, 2.75]], "d"],
    [0, 3.5, 7.5, 7, ["t", 2], [["bed", 3.1, 1.4, 1, 4.2], ["circ", 3.6, 2.6, 1.5], ["desk", 0.5, 5.6, 2, 0.8]], "d"],
    [7.5, 3.5, 5.5, 7, ["t", 3.5], [["box", 0.6, 0.7, 1.6, 1.6], ["box", 3.2, 0.7, 1.6, 1.6], ["box", 0.6, 4.4, 1.6, 1.6], ["bed", 3.2, 3.6, 1, 2.6]], "d"],
    [0, 10.5, 6, 5.5, ["t", 4.5], [["box", 0.5, 0.5, 3, 0.3], ["desk", 1.5, 2.4, 3, 1.2], ["seat", 2, 1.7], ["seat", 3.4, 1.7], ["seat", 2, 4], ["seat", 3.4, 4]], "d"],
    [6, 10.5, 7, 5.5, ["t", 1.5], [["desk", 2, 2.6, 3, 1], ["chair", 3.5, 4.2], ["seat", 2.6, 1.7], ["seat", 4.2, 1.7]], "d"]
  ]);
  var beds = function (n, x, y, dx, w, h) { var a = []; for (var i = 0; i < n; i++) a.push(["bed", x + i * dx, y, w, h]); return a; };
  var HOSPITAL = mk([0, 0], [
    [1, 1, 13, 16, ["b", 6.5], beds(5, 1.2, 1, 2.3, 1.3, 3).concat(beds(5, 1.2, 12, 2.3, 1.3, 3)).concat([["desk", 4, 7.2, 5, 1.4]]), "h"],          // emergency
    [15, 1, 12, 7, ["r", 3.5], [["desk", 2, 2.2, 5, 1.3], ["box", 8.5, 0.8, 2.6, 0.5], ["chair", 3.5, 4.6], ["chair", 5.5, 4.6]], "h"],               // bed office
    [15, 9, 12, 8, ["r", 4], beds(4, 1.2, 1, 2.7, 1.5, 3.2).concat([["desk", 3.5, 5.6, 5, 1.2]]), "h"],                                               // critical care
    [33, 1, 13, 16, ["l", 14.5], [["bed", 5.2, 3.2, 2.6, 5.4], ["circ", 6.5, 5.9, 3.4], ["box", 1, 1, 3, 1.2], ["box", 9.5, 1, 2.6, 1.2]].concat(beds(3, 1.5, 11.5, 3.8, 1.6, 3.2)), "h"],   // theatre and recovery
    [47, 1, 12, 7, null, [["box", 1, 0.8, 2, 2.4], ["box", 3.6, 0.8, 2, 2.4], ["box", 6.2, 0.8, 2, 2.4], ["desk", 2.5, 4.6, 6, 1.2]], "h"],          // blood bank
    [47, 9, 12, 8, ["b", 3], [["bed", 1, 1, 1.6, 2.6], ["bed", 3.8, 1, 1.6, 2.6], ["bed", 6.6, 1, 1.6, 2.6], ["bed", 9.4, 1, 1.6, 2.6], ["desk", 3.5, 5.6, 5, 1.2]], "h"],   // chemotherapy
    [47, 23, 12, 10, ["t", 3], beds(5, 0.8, 0.8, 2.2, 1.3, 2.8).concat(beds(5, 0.8, 6.4, 2.2, 1.3, 2.8)), "h"],                                      // wards and nursing
    [47, 34, 12, 5, ["l", 2.5], [["box", 1, 0.7, 10, 0.5], ["box", 1, 1.9, 10, 0.5], ["desk", 3, 3.3, 6, 0.9]], "h"],                                 // pharmacist checks
    [15.5, 31.5, 11, 6.5, ["t", 5.5], [["desk", 1, 4.4, 3, 1], ["bed", 6, 3, 1.2, 2.8], ["seat", 1.2, 1.2], ["seat", 2.2, 1.2], ["seat", 3.2, 1.2]], "h"],   // outpatient clinics (the others)
    [15.5, 24, 5, 6.5, ["b", 2.5], [["desk", 0.8, 0.8, 2.4, 0.9], ["bed", 3.4, 2.6, 1, 2.6]], "h"],
    [21.5, 24, 5, 6.5, ["b", 2.5], [["desk", 0.8, 0.8, 2.4, 0.9], ["bed", 3.4, 2.6, 1, 2.6]], "h"]
  ]);
  var HO = [0, 0, 60, 40];                             // the hospital's outer wall; the corridors meet at (30, 20)
  var DP = [33, 23, 13, 16];
  // what the camera frames at each level: [middle x, middle y, width, height] in metres
  var FRAME = [[DESK.x, DESK.y + 0.06, 2.35, 1.6], [8, 31, 14.8, 16.2], [24, 30.6, 49, 20.5], [30, 20, 63, 44.5]];
  // the route of ticket A-07 through the clinic: in at the door, the desk, the doctor, the pharmacy, the cashier, out
  var ROUTE = [[2.1, 23.2], [2.1, 26], [2.6, 26.4], [2.6, 26.4], [4.9, 26.6], [4.6, 30], [4.6, 31], [10.5, 31], [10.5, 28.2], [10.5, 28.2],
    [10.5, 31], [6.75, 31], [6.75, 34.3], [6.75, 34.3], [6.75, 31], [10, 31], [10, 34.6], [10, 34.6], [10, 31], [4.6, 31], [4.6, 29.4], [2.1, 26], [2.1, 23.2]];
  var routeLen = (function () { var a = [0], i; for (i = 1; i < ROUTE.length; i++) a.push(a[i - 1] + Math.max(1.4, Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]))); return a; })();
  function along(q) {                                  // q from 0 to 1 along the route; a repeated point is a pause
    var d = (q % 1) * routeLen[routeLen.length - 1], i = 1;
    while (i < routeLen.length - 1 && routeLen[i] < d) i++;
    var k = (d - routeLen[i - 1]) / (routeLen[i] - routeLen[i - 1]);
    return [lerp(ROUTE[i - 1][0], ROUTE[i][0], k), lerp(ROUTE[i - 1][1], ROUTE[i][1], k)];
  }

  function makeScene(canvas) {
    var plan = {};
    try { plan = JSON.parse(canvas.getAttribute("data-plan") || "{}"); } catch (err) { plan = {}; }
    var names = { c: plan.clinic || [], d: (plan.dept || []).slice(1), h: plan.hospital || [] };
    var deptName = (plan.dept || [])[0] || "", eds = plan.eds || [], metre = plan.metre || "m";
    var cam = { x: 0, y: 0, s: 1, cx: 0, cy: 0 };
    var X = function (x) { return cam.cx + (x - cam.x) * cam.s; };
    var Y = function (y) { return cam.cy + (y - cam.y) * cam.s; };

    // a wall from (ax, ay) to (bx, by), in pixels, with gaps for the doors
    function wall(ctx, ax, ay, bx, by, gaps) {
      var len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, at = 0, i;
      for (i = 0; i < gaps.length; i++) {
        ctx.moveTo(ax + ux * at, ay + uy * at); ctx.lineTo(ax + ux * gaps[i][0], ay + uy * gaps[i][0]);
        at = gaps[i][1];
      }
      ctx.moveTo(ax + ux * at, ay + uy * at); ctx.lineTo(bx, by);
    }
    // one room: its floor (tinted by `lit`), its walls with door gaps, the swing of each door, and its furniture
    function room(ctx, o, tint, lit, wallA, lw, laid) {
      var r = o.r, x = X(r[0]), y = Y(r[1]), w = r[2] * cam.s, h = r[3] * cam.s, d = 0.95 * cam.s, i, g = { t: [], b: [], l: [], r: [] };
      if (!laid) {
        ctx.fillStyle = "#fff"; ctx.fillRect(x, y, w, h);
        if (lit > 0.01) { ctx.fillStyle = rgba(tint, 0.13 * lit); ctx.fillRect(x, y, w, h); }
      }
      if (o.door) for (i = 0; i < o.door.length; i += 2) g[o.door[i]].push([o.door[i + 1] * cam.s - d / 2, o.door[i + 1] * cam.s + d / 2]);
      ctx.beginPath();
      wall(ctx, x, y, x + w, y, g.t); wall(ctx, x, y + h, x + w, y + h, g.b); wall(ctx, x, y, x, y + h, g.l); wall(ctx, x + w, y, x + w, y + h, g.r);
      ctx.lineWidth = lw; ctx.strokeStyle = rgba(NAVY, wallA); ctx.stroke();
      if (d > 9 && o.door) {                             // the door leaf and its swing, as an architect draws them
        ctx.lineWidth = Math.max(0.8, lw * 0.45); ctx.strokeStyle = rgba(NAVY, wallA * 0.5);
        for (i = 0; i < o.door.length; i += 2) {
          var s = o.door[i], a = o.door[i + 1] * cam.s - d / 2;
          ctx.beginPath();
          if (s === "t") { ctx.moveTo(x + a, y); ctx.lineTo(x + a, y + d); ctx.arc(x + a, y, d, Math.PI / 2, 0, true); }
          else if (s === "b") { ctx.moveTo(x + a, y + h); ctx.lineTo(x + a, y + h - d); ctx.arc(x + a, y + h, d, -Math.PI / 2, 0); }
          else if (s === "l") { ctx.moveTo(x, y + a); ctx.lineTo(x + d, y + a); ctx.arc(x, y + a, d, 0, Math.PI / 2); }
          else { ctx.moveTo(x + w, y + a); ctx.lineTo(x + w - d, y + a); ctx.arc(x + w, y + a, d, Math.PI, Math.PI / 2, true); }
          ctx.stroke();
        }
      }
      var fa = smooth(46, 96, Math.min(w, h)) * 0.9;     // furniture only when the room is large enough to read it
      if (fa > 0.02) {
        ctx.lineWidth = Math.max(0.8, lw * 0.5); ctx.strokeStyle = rgba(NAVY, 0.34 * fa); ctx.fillStyle = rgba(tint, (0.1 + 0.16 * lit) * fa);
        for (i = 0; i < o.furn.length; i++) {
          var q = o.furn[i], fx = x + q[1] * cam.s, fy = y + q[2] * cam.s, m = cam.s;
          if (q[0] === "bed") { rr(ctx, fx, fy, q[3] * m, q[4] * m, 0.12 * m); ctx.fill(); ctx.stroke(); rr(ctx, fx + q[3] * m * 0.14, fy + q[4] * m * 0.06, q[3] * m * 0.72, Math.min(q[4], q[3]) * m * 0.3, 0.08 * m); ctx.stroke(); }
          else if (q[0] === "desk") { rr(ctx, fx, fy, q[3] * m, q[4] * m, 0.08 * m); ctx.fill(); ctx.stroke(); }
          else if (q[0] === "box") { ctx.fillRect(fx, fy, q[3] * m, q[4] * m); ctx.strokeRect(fx, fy, q[3] * m, q[4] * m); }
          else if (q[0] === "seat") { rr(ctx, fx - 0.24 * m, fy - 0.24 * m, 0.48 * m, 0.48 * m, 0.1 * m); ctx.fill(); ctx.stroke(); }
          else if (q[0] === "chair") { ctx.beginPath(); ctx.arc(fx, fy, 0.27 * m, 0, TAU); ctx.fill(); ctx.stroke(); }
          else { ctx.beginPath(); ctx.arc(fx, fy, q[3] * m, 0, TAU); if (q[0] === "ring") ctx.fill(); ctx.stroke(); }
        }
      }
    }
    // a name inside a box: one line, or two, in the largest size that fits; says whether it was drawn
    function label(ctx, text, cx, cy, maxW, maxH, alpha, bold, test) {     // test: only say whether it fits
      if (!text || (!test && alpha < 0.03) || maxW < 34) return false;
      var sizes = [13.5, 12, 11, 10], i, sz, wd, words = text.split(" "), cut, a, b, best;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = rtl ? "rtl" : "ltr";
      var put = function (lines, wide) {                  // on a white pill, so it reads over the furniture
        if (test) return true;
        var hh = lines.length * sz * 1.36 + 7;
        rr(ctx, cx - wide / 2 - 7, cy - hh / 2, wide + 14, hh, Math.min(10, hh / 2));
        ctx.fillStyle = "rgba(255,255,255," + (0.86 * alpha).toFixed(3) + ")"; ctx.fill();
        ctx.fillStyle = rgba(NAVY, 0.92 * alpha);
        lines.forEach(function (ln, k) { ctx.fillText(ln, cx, cy + (k - (lines.length - 1) / 2) * sz * 1.36 + 0.5); });
        return true;
      };
      for (i = 0; i < sizes.length; i++) {
        sz = sizes[i]; ctx.font = (bold ? "700 " : "600 ") + sz + "px " + FONT;
        wd = ctx.measureText(text).width;
        if (wd <= maxW - 16 && maxH >= sz * 1.9) return put([text], wd);
        if (words.length > 1 && maxH >= sz * 3.3) {
          best = null;
          for (cut = 1; cut < words.length; cut++) {
            a = words.slice(0, cut).join(" "); b = words.slice(cut).join(" ");
            var m = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
            if (!best || m < best[0]) best = [m, a, b];
          }
          if (best[0] <= maxW - 16) return put([best[1], best[2]], best[0]);
        }
      }
      return false;
    }
    // the mark of an edition on the plan: a frame around its part, and a tag with its letter and name
    function edition(ctx, R, col, letter, name, a, grow) {
      if (a < 0.02) return;
      var pad = 0.45 * cam.s + grow, x = X(R[0]) - pad, y = Y(R[1]) - pad, w = R[2] * cam.s + pad * 2, h = R[3] * cam.s + pad * 2;
      ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(col, 0.9 * a); rr(ctx, x, y, w, h, Math.min(14, 0.5 * cam.s + 4)); ctx.stroke();
      ctx.lineWidth = 9; ctx.strokeStyle = rgba(col, 0.12 * a); ctx.stroke();
      ctx.font = "700 12.5px " + FONT;
      var tw = ctx.measureText(name).width, ph = 26, pw = tw + ph + 16, px = rtl ? x + w - pw - 10 : x + 10, py = y - ph / 2;
      if (pw > w - 8) { pw = ph; px = rtl ? x + w - pw - 8 : x + 8; name = ""; }      // no room for the name: the letter alone
      ctx.globalAlpha = a;
      shade(ctx, 10, 3, 0.18); rr(ctx, px, py, pw, ph, ph / 2); ctx.fillStyle = "#fff"; ctx.fill(); noshade(ctx);
      ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(col, 0.9); ctx.stroke();
      var bx = rtl ? px + pw - ph / 2 : px + ph / 2;
      ctx.fillStyle = rgba(col, 1); ctx.beginPath(); ctx.arc(bx, py + ph / 2, ph / 2 - 3, 0, TAU); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "ltr"; ctx.font = "700 11.5px " + FONT;
      ctx.fillText(letter, bx, py + ph / 2 + 0.5);
      if (name) {
        ctx.fillStyle = rgba(NAVY, 1); ctx.direction = rtl ? "rtl" : "ltr"; ctx.font = "700 12.5px " + FONT;
        ctx.fillText(name, rtl ? px + (pw - ph) / 2 + 4 : px + ph + (pw - ph) / 2 - 4, py + ph / 2 + 0.5);
      }
      ctx.globalAlpha = 1;
    }
    // around the hospital, as on a site plan: the road, the car park, the way in, the trees
    function outside(ctx, a, W, H) {
      var sc = cam.s, i, x, y;
      ctx.globalAlpha = a;
      ctx.fillStyle = "#e4ebef"; ctx.fillRect(0, Y(45.5), W, 5.6 * sc);                                   // the road
      ctx.fillRect(X(27.5), Y(40), 5 * sc, 5.5 * sc);                                                      // the way in
      ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1, 0.16 * sc); ctx.setLineDash([1.6 * sc, 1.4 * sc]);
      ctx.beginPath(); ctx.moveTo(X(-60) , Y(48.3)); ctx.lineTo(X(140), Y(48.3)); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = 1; ctx.strokeStyle = rgba(NAVY, 0.16);
      [[6, 25.5], [34.5, 54]].forEach(function (lot, k) {                                                  // two car parks
        ctx.fillStyle = "#edf2f5"; ctx.fillRect(X(lot[0]), Y(41.2), (lot[1] - lot[0]) * sc, 4.3 * sc);
        ctx.beginPath();
        for (x = lot[0], i = 0; x <= lot[1] + 0.01; x += 2.6, i++) { ctx.moveTo(X(x), Y(41.2)); ctx.lineTo(X(x), Y(45.1)); }
        ctx.stroke();
        for (x = lot[0], i = 0; x < lot[1] - 1; x += 2.6, i++) {
          if (rnd(i * 3.1 + k * 17) < 0.36) continue;
          rr(ctx, X(x + 0.45), Y(41.55), 1.7 * sc, 3.3 * sc, 0.4 * sc);
          ctx.fillStyle = rnd(i + k * 5) < 0.3 ? rgba(TEAL, 0.3) : rnd(i * 7 + k) < 0.3 ? rgba(NAVY, 0.3) : "#fff"; ctx.fill(); ctx.stroke();
        }
      });
      for (i = 0; i < 44; i++) {                                                                         // trees
        var side = i % 4, q = rnd(i * 1.7), r = (1.1 + rnd(i * 4.4) * 1.1) * sc;
        if (side === 0) { x = -8 + q * 76; y = -3 - rnd(i * 9.2) * 9; if (x > 25 && x < 35) continue; }
        else if (side === 1) { x = -10 + q * 80; y = 53.5 + rnd(i * 9.2) * 7; }
        else if (side === 2) { x = -3 - rnd(i * 9.2) * 7; y = -4 + q * 46; if (y > 15 && y < 25) continue; }
        else { x = 63 + rnd(i * 9.2) * 7; y = -4 + q * 46; if (y > 15 && y < 25) continue; }
        ctx.fillStyle = "rgba(63,208,188,.16)"; ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0, TAU); ctx.fill();
        ctx.strokeStyle = "rgba(11,127,110,.28)"; ctx.stroke();
        ctx.fillStyle = "rgba(11,127,110,.2)"; ctx.beginPath(); ctx.arc(X(x) + r * 0.12, Y(y) - r * 0.1, r * 0.45, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // the tablet on the desk: dark until the first paper lands in it, then it holds the last card
    function tablet(ctx, w, h, kind) {
      shade(ctx, h * 0.12, h * 0.04, 0.34);
      rr(ctx, -w / 2, -h / 2, w, h, h * 0.07); ctx.fillStyle = "#0f2a3f"; ctx.fill();
      noshade(ctx);
      var sw = w * 0.92, sh = h * 0.86;
      ctx.save(); rr(ctx, -sw / 2, -sh / 2, sw, sh, h * 0.03); ctx.clip();
      if (kind) DOC[kind](ctx, sw, sh, 1, 1, true);
      else {
        ctx.fillStyle = "#17344d"; ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
        ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.beginPath(); ctx.moveTo(-sw / 2, -sh / 2); ctx.lineTo(sw * 0.1, -sh / 2); ctx.lineTo(-sw * 0.25, sh / 2); ctx.lineTo(-sw / 2, sh / 2); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    return function (f, s) {                             // s: 0 the desk, 1 to 3 the papers, then one stage per edition
      var ctx = f.ctx, W = f.w, H = f.h, t = f.t, i, n, it, a, x, y, w, h;
      var E0 = +plan.first || 4;                         // the stage of the first edition (the clinic)
      var zc = ease((s - (E0 - 0.12)) / 0.5), zd = ease((s - (E0 + 0.86)) / 0.5), zh = ease((s - (E0 + 1.86)) / 0.5);

      // the camera: each frame fits the canvas; between two frames the middle slides and the scale changes evenly
      var fit = FRAME.map(function (fr) { return Math.min(W * 0.9 / fr[2], H * 0.82 / fr[3]); });
      var key = function (k) { return [FRAME[k][0], FRAME[k][1], Math.log(fit[k])]; };
      var mix = function (A, B, k) { return [lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k)]; };
      var c = mix(mix(mix(key(0), key(1), zc), key(2), zd), key(3), zh);
      cam.x = c[0]; cam.y = c[1]; cam.s = Math.exp(c[2]);
      cam.cx = W / 2 - f.px * 5; cam.cy = H * 0.5 - f.py * 4;
      var sc = cam.s;
      var litC = [], litD = [], litH = [];
      for (i = 0; i < 12; i++) {                         // the rooms of a level light one after another
        litC.push(smooth(E0 - 0.02 + i * 0.03, E0 + 0.26 + i * 0.03, s));
        litD.push(smooth(E0 + 0.98 + i * 0.04, E0 + 1.26 + i * 0.04, s));
        litH.push(smooth(E0 + 1.98 + i * 0.03, E0 + 2.26 + i * 0.03, s));
      }
      var LC = litC[0], LD = litD[0], LH = litH[0];

      // the ground: a grid that keeps a readable pitch at every zoom
      var pitch = [0.25, 1, 5, 20], gi;
      for (gi = 0; gi < pitch.length; gi++) {
        var gp = pitch[gi] * sc, ga = smooth(9, 26, gp) * (1 - smooth(120, 360, gp)) * 0.07;
        if (ga < 0.004) continue;
        ctx.beginPath();
        var gx0 = Math.floor((cam.x - cam.cx / sc) / pitch[gi]) * pitch[gi], gy0 = Math.floor((cam.y - cam.cy / sc) / pitch[gi]) * pitch[gi];
        for (x = gx0; X(x) < W; x += pitch[gi]) { ctx.moveTo(Math.round(X(x)) + 0.5, 0); ctx.lineTo(Math.round(X(x)) + 0.5, H); }
        for (y = gy0; Y(y) < H; y += pitch[gi]) { ctx.moveTo(0, Math.round(Y(y)) + 0.5); ctx.lineTo(W, Math.round(Y(y)) + 0.5); }
        ctx.lineWidth = 1; ctx.strokeStyle = rgba(NAVY, ga); ctx.stroke();
      }

      var lw = Math.max(1.2, Math.min(4, 0.16 * sc));
      var seenH = smooth(E0 + 0.2, E0 + 1.0, s);          // the rest of the building comes into view as the camera leaves the clinic
      if (seenH > 0.01) outside(ctx, seenH, W, H);
      // the hospital: its floor, its rooms, its outer wall with the two ends of the main corridor open
      if (seenH > 0.01) {
        ctx.globalAlpha = seenH;
        ctx.fillStyle = rgba(HOSP, 0.035 + 0.05 * LH); ctx.fillRect(X(HO[0]), Y(HO[1]), HO[2] * sc, HO[3] * sc);
        for (i = 0; i < HOSPITAL.length; i++) room(ctx, HOSPITAL[i], HOSP, litH[i], 0.34 + 0.5 * litH[i], lw);
        for (i = 0; i < DEPT.length; i++) room(ctx, DEPT[i], BLUE, litD[i], 0.34 + 0.5 * litD[i], lw);
        ctx.beginPath();
        wall(ctx, X(0), Y(0), X(60), Y(0), [[28 * sc, 32 * sc]]); wall(ctx, X(0), Y(40), X(60), Y(40), [[28 * sc, 32 * sc]]);
        wall(ctx, X(0), Y(0), X(0), Y(40), [[18 * sc, 22 * sc]]); wall(ctx, X(60), Y(0), X(60), Y(40), [[18 * sc, 22 * sc]]);
        ctx.lineWidth = lw * 1.5; ctx.strokeStyle = rgba(NAVY, 0.4 + 0.5 * LH); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // the clinic
      ctx.fillStyle = "#fff"; ctx.fillRect(X(CL[0]), Y(CL[1]), CL[2] * sc, CL[3] * sc);
      if (LC > 0.01) {
        ctx.fillStyle = rgba(MINT, 0.09 * LC); ctx.fillRect(X(CL[0]), Y(CL[1]), CL[2] * sc, CL[3] * sc);
        for (i = 0; i < CLINIC.length; i++) { ctx.fillStyle = rgba(MINT, 0.12 * litC[i]); ctx.fillRect(X(CLINIC[i].r[0]), Y(CLINIC[i].r[1]), CLINIC[i].r[2] * sc, CLINIC[i].r[3] * sc); }
      }
      var tile = smooth(70, 240, sc) * 0.055;
      if (tile > 0.004) {
        ctx.beginPath();
        for (x = CL[0]; x <= CL[0] + CL[2]; x += 0.5) { ctx.moveTo(Math.round(X(x)) + 0.5, Y(CL[1])); ctx.lineTo(Math.round(X(x)) + 0.5, Y(CL[1] + CL[3])); }
        for (y = CL[1]; y <= CL[1] + CL[3]; y += 0.5) { ctx.moveTo(X(CL[0]), Math.round(Y(y)) + 0.5); ctx.lineTo(X(CL[0] + CL[2]), Math.round(Y(y)) + 0.5); }
        ctx.lineWidth = 1; ctx.strokeStyle = rgba(NAVY, tile); ctx.stroke();
      }
      for (i = 0; i < CLINIC.length; i++) room(ctx, CLINIC[i], MINT, litC[i], 0.9, lw, true);
      ctx.lineWidth = lw * 1.4; ctx.strokeStyle = rgba(NAVY, 0.92);
      ctx.beginPath();
      wall(ctx, X(CL[0]), Y(CL[1]), X(CL[0] + CL[2]), Y(CL[1]), [[0.125 * sc, 1.075 * sc]]); wall(ctx, X(CL[0]), Y(CL[1] + CL[3]), X(CL[0] + CL[2]), Y(CL[1] + CL[3]), []);
      wall(ctx, X(CL[0]), Y(CL[1]), X(CL[0]), Y(CL[1] + CL[3]), []); wall(ctx, X(CL[0] + CL[2]), Y(CL[1]), X(CL[0] + CL[2]), Y(CL[1] + CL[3]), [[6.2 * sc, 7.8 * sc]]);
      ctx.stroke();

      // people: the yellow one carries ticket A-07 through the clinic; the others walk the hospital's corridors
      var pa = smooth(150, 70, sc) * LC, pr = Math.max(2.4, Math.min(6, 0.24 * sc)), tagAt = null;
      if (pa > 0.02) {
        ctx.globalAlpha = pa;
        var seats = CLINIC[1].furn, sx0 = X(CLINIC[1].r[0]), sy0 = Y(CLINIC[1].r[1]);
        ctx.fillStyle = rgba(TEAL, 0.9);
        for (i = 0; i < 8; i += 1) if (i !== 2 && i !== 5 && i !== 7) { ctx.beginPath(); ctx.arc(sx0 + seats[i][1] * sc, sy0 + seats[i][2] * sc, pr, 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.arc(X(DESK.x), Y(DESK.y + 0.95), pr, 0, TAU); ctx.fill();      // the receptionist
        var me = along(t / 46 + 0.05);
        ctx.fillStyle = "rgba(255,209,102,.35)"; ctx.beginPath(); ctx.arc(X(me[0]), Y(me[1]), pr * 2.1, 0, TAU); ctx.fill();
        ctx.fillStyle = "#f0b429"; ctx.beginPath(); ctx.arc(X(me[0]), Y(me[1]), pr * 1.15, 0, TAU); ctx.fill();
        tagAt = [X(me[0]), Y(me[1])];
        var two = along(t / 46 + 0.55);
        ctx.fillStyle = rgba(TEAL, 0.9); ctx.beginPath(); ctx.arc(X(two[0]), Y(two[1]), pr, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (seenH > 0.3) {
        ctx.globalAlpha = seenH * (0.35 + 0.65 * LH);
        for (i = 0; i < 16; i++) {
          var q = (t * (0.012 + rnd(i) * 0.012) * (i % 2 ? 1 : -1) + rnd(i * 5.3)) % 1; if (q < 0) q += 1;
          var onH = i % 3 !== 0, px = onH ? 1 + q * 58 : 29 + rnd(i * 2.1) * 2, py = onH ? 19 + rnd(i * 2.1) * 2 : 1 + q * 38;
          ctx.fillStyle = rgba(i % 4 === 1 ? BLUE : HOSP, 0.85); ctx.beginPath(); ctx.arc(X(px), Y(py), Math.max(2, pr * 0.8), 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // the desk, and what lies on it
      var dw = DESK.w * sc, dh = DESK.h * sc, dx = X(DESK.x), dy = Y(DESK.y);
      var detail = smooth(42, 105, sc);                    // from far away the desk is only its outline
      shade(ctx, 0.1 * sc, 0.03 * sc, 0.2 * detail);         // the chair: arms, seat, back
      ctx.fillStyle = "#1d4361";
      rr(ctx, dx - 0.31 * sc, dy + 0.7 * sc, 0.07 * sc, 0.3 * sc, 0.03 * sc); ctx.fill();
      rr(ctx, dx + 0.24 * sc, dy + 0.7 * sc, 0.07 * sc, 0.3 * sc, 0.03 * sc); ctx.fill();
      ctx.fillStyle = "#3a6787"; rr(ctx, dx - 0.25 * sc, dy + 0.62 * sc, 0.5 * sc, 0.46 * sc, 0.11 * sc); ctx.fill();
      noshade(ctx);
      ctx.fillStyle = "#1d4361"; rr(ctx, dx - 0.27 * sc, dy + 1.03 * sc, 0.54 * sc, 0.11 * sc, 0.055 * sc); ctx.fill();
      shade(ctx, 0.12 * sc, 0.04 * sc, 0.22 * detail);
      rr(ctx, dx - dw / 2, dy - dh / 2, dw, dh, 0.05 * sc); ctx.fillStyle = "#efe4d2"; ctx.fill();
      noshade(ctx);
      ctx.lineWidth = Math.max(1, 0.012 * sc); ctx.strokeStyle = "#cdbb9c"; ctx.stroke();
      if (detail > 0.02) {
        ctx.save(); rr(ctx, dx - dw / 2, dy - dh / 2, dw, dh, 0.05 * sc); ctx.clip();
        ctx.strokeStyle = "rgba(150,120,80," + (0.16 * detail).toFixed(3) + ")"; ctx.lineWidth = 1;
        for (i = 1; i < 9; i++) { y = dy - dh / 2 + dh * i / 9 + (rnd(i) - 0.5) * 4; ctx.beginPath(); ctx.moveTo(dx - dw / 2, y); ctx.bezierCurveTo(dx - dw / 6, y + (rnd(i * 3) - 0.5) * 9, dx + dw / 6, y + (rnd(i * 7) - 0.5) * 9, dx + dw / 2, y + (rnd(i * 2) - 0.5) * 5); ctx.stroke(); }
        ctx.restore();
      }
      var landed = Math.floor(s - 0.86), flying = null;    // how many papers are already screens in the tablet
      if (detail > 0.02) for (n = 0; n < ITEMS.length; n++) {
        it = ITEMS[n];
        var u = it.paper ? s - it.paper : 0;
        if (it.paper && u >= -0.14) { if (u < 0.86 && !flying) flying = it; if (u >= -0.14) continue; }
        a = detail;
        var ox = 0, oy = 0, rot = it.r + (still ? 0 : Math.sin(t * 0.7 + n * 1.9) * 0.006);
        if (it.gone) { var g = smooth(it.gone, it.gone + 0.4, s); a *= 1 - g; ox = it.dx * g * 0.8; oy = it.dy * g * 0.8; rot += g * it.dx * 0.6; }
        var drop = still || s > 0.6 ? 1 : out((f.age - 0.15 - n * 0.07) / 0.75);     // at the start everything lands on the desk
        if (drop < 1) { a *= clamp01(drop * 1.6); oy -= (1 - drop) * 0.5; rot += (1 - drop) * (n % 2 ? 0.5 : -0.5); }
        if (a < 0.02) continue;
        var lift = it.t === "pen" || it.t === "cup" || it.t === "ticket" ? 1.6 : 1;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(dx + (it.x + ox) * sc - f.px * lift * 2.2, dy + (it.y + oy) * sc - f.py * lift * 1.6);
        ctx.rotate(rot);
        if (drop < 1) ctx.scale(1 + (1 - drop) * 0.3, 1 + (1 - drop) * 0.3);
        if (it.t === "tablet") tablet(ctx, it.w * sc, it.h * sc, landed >= 1 ? KIND[Math.min(KIND.length, landed) - 1] : null);
        else PAPER[it.t](ctx, it.w * sc, it.h * sc, it);
        ctx.restore();
      }

      // the marks of the three editions, and the names of the rooms
      var drawn = 0, R;
      for (i = 0; i < CLINIC.length; i++) { R = CLINIC[i].r; if (label(ctx, names.c[i], X(R[0] + R[2] / 2), Y(R[1] + R[3] * (i === 0 ? 0.86 : 0.5)), R[2] * sc, R[3] * sc * (i === 0 ? 0.3 : 1), litC[i] * smooth(120, 70, sc))) drawn++; }
      drawn = 0;                                           // the department: every room's name, or only its own
      for (i = 0; i < DEPT.length; i++) { R = DEPT[i].r; if (label(ctx, names.d[i], 0, 0, R[2] * sc, R[3] * sc, 1, false, true)) drawn++; }
      if (drawn === DEPT.length) for (i = 0; i < DEPT.length; i++) { R = DEPT[i].r; label(ctx, names.d[i], X(R[0] + R[2] / 2), Y(R[1] + R[3] / 2), R[2] * sc, R[3] * sc, litD[i] * seenH); }
      else label(ctx, deptName, X(DP[0] + DP[2] / 2), Y(DP[1] + DP[3] / 2), DP[2] * sc, DP[3] * sc, LD * seenH, true);
      for (i = 0; i < names.h.length && i < HOSPITAL.length; i++) { R = HOSPITAL[i].r; label(ctx, names.h[i], X(R[0] + R[2] / 2), Y(R[1] + R[3] / 2), R[2] * sc, R[3] * sc, litH[i] * seenH); }
      edition(ctx, HO, HOSP, "H", eds[2] || "", LH, 6);
      edition(ctx, DP, BLUE, "D", eds[1] || "", LD, 0);
      edition(ctx, CL, TEAL, "C", eds[0] || "", LC * smooth(E0 + 0.3, E0 + 0.6, s), 0);

      // the ticket's number beside its light
      if (tagAt && pa > 0.4 && sc > 20) {
        ctx.globalAlpha = pa * (1 - zd);
        ctx.font = "700 11.5px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "ltr";
        rr(ctx, tagAt[0] + 8, tagAt[1] - 26, 44, 20, 6); ctx.fillStyle = "#0f2a3f"; ctx.fill();
        ctx.fillStyle = "#ffd166"; ctx.fillText("A-07", tagAt[0] + 30, tagAt[1] - 15.5);
        ctx.globalAlpha = 1;
      }

      // the scale, as on a map
      var steps = [0.5, 1, 2, 5, 10, 20, 50], bar = steps[steps.length - 1];
      for (i = 0; i < steps.length; i++) if (steps[i] * sc >= 64) { bar = steps[i]; break; }
      var bw = bar * sc, bx0 = rtl ? 24 : W - 24 - bw, by0 = H - 22;        // in the drawing's outer corner
      ctx.strokeStyle = rgba(NAVY, 0.5); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(bx0, by0 - 5); ctx.lineTo(bx0, by0); ctx.lineTo(bx0 + bw, by0); ctx.lineTo(bx0 + bw, by0 - 5); ctx.stroke();
      ctx.fillStyle = rgba(NAVY, 0.6); ctx.font = "600 11.5px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.direction = rtl ? "rtl" : "ltr";
      ctx.fillText(bar + " " + metre, bx0 + bw / 2, by0 - 6);

      // a paper in the air: it lifts off the desk, its handwriting tidies into a card, the system adds its part,
      // and the card lands in the tablet
      if (flying && detail > 0.5) {
        it = flying;
        var uu = s - it.paper, L = ease((uu + 0.14) / 0.26), M = ease((uu - 0.03) / 0.27), Acc = clamp01((uu - 0.26) / 0.26), D = ease((uu - 0.64) / 0.22);
        var tb = ITEMS[3], A = 1.5;
        var cw = Math.min(W * 0.84, H * 0.58 * A), ch = cw / A;
        var px0 = dx + it.x * sc, py0 = dy + it.y * sc, pw0 = it.w * sc, ph0 = it.h * sc;
        var hh = lerp(ph0, ch, L), ww = lerp(lerp(pw0, ch * it.w / it.h, L), cw, M);
        var cx = lerp(px0, W / 2, L), cy = lerp(py0, H * 0.46, L) - Math.sin(L * Math.PI) * H * 0.03, rot2 = lerp(it.r, 0, L);
        if (D > 0) {
          cx = lerp(cx, dx + tb.x * sc, D); cy = lerp(cy, dy + tb.y * sc, D);
          ww = lerp(ww, tb.w * sc * 0.92, D); hh = lerp(hh, tb.h * sc * 0.86, D); rot2 = lerp(0, tb.r, D);
        }
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(rot2 + Math.sin(M * Math.PI) * -0.012);
        DOC[it.t](ctx, ww, hh, M, Acc, D > 0.97);
        ctx.restore();
      }
    };
  }

  function film() {
    var el = document.getElementById("film"), canvas = document.getElementById("scene");
    if (!el || !canvas) return;
    var scene = makeScene(canvas);
    var panels = all(".fp", el).map(function (p) { return { el: p, a: +p.getAttribute("data-start"), b: +p.getAttribute("data-end") }; });
    var last = panels.length - 1;
    if (last < 1) return;
    if (still) { stage2d(canvas, function (f) { scene(f, last + 0.999); }); return; }
    var marks = all(".zoom-nav li", el);
    var target = 0, shown = -1;
    var range = function () { return Math.max(1, el.offsetHeight - window.innerHeight); };
    var top = function () { return el.getBoundingClientRect().top + window.pageYOffset; };
    var at = function () { return clamp01(-el.getBoundingClientRect().top / range()); };
    var stageOf = function (p) {                          // which panel, and how far through it
      for (var i = 0; i <= last; i++) if (p < panels[i].b || i === last) return i + clamp01((p - panels[i].a) / (panels[i].b - panels[i].a)) * 0.9999;
      return last;
    };
    var text = function (p) {
      panels.forEach(function (x, i) {
        var span = x.b - x.a;
        var o = Math.min(i === 0 ? 1 : smooth(x.a, x.a + span * 0.22, p), i === last ? 1 : 1 - smooth(x.b - span * 0.22, x.b, p));
        x.el.style.opacity = o.toFixed(3);
        x.el.style.transform = "translateY(" + ((1 - o) * 18).toFixed(1) + "px)";
        x.el.classList.toggle("is-on", o > 0.5);
      });
      root.classList.toggle("film-moved", p > 0.03);
      var now = Math.floor(stageOf(p)), on = -1;
      marks.forEach(function (m, i) { if (+m.getAttribute("data-go") <= now) on = i; });
      marks.forEach(function (m, i) { m.classList.toggle("is-on", i === on); });
    };
    var go = function (i) {                              // bring a panel into view: scroll to the middle of its share
      var x = panels[Math.max(0, Math.min(last, i))];
      window.scrollTo(0, top() + (i === 0 ? 0 : x.a + (x.b - x.a) * 0.6) * range());
    };
    // a link inside a panel that is not showing gets the keyboard: show its panel
    panels.forEach(function (x, i) {
      x.el.addEventListener("focusin", function () { if (!x.el.classList.contains("is-on")) go(i); });
    });
    marks.forEach(function (m) { m.addEventListener("click", function () { go(+m.getAttribute("data-go")); }); });
    stage2d(canvas, function (f) {
      target = at();
      if (shown < 0) shown = target;
      shown += (target - shown) * (1 - Math.exp(-f.dt * 7));      // the drawing glides after the scroll
      if (Math.abs(target - shown) < 0.0002) shown = target;
      text(shown);
      scene(f, stageOf(shown));
    }, el.querySelector(".film-stage"));
    text(at());
    root.classList.add("film-ready");
  }

  var safely = function (fn) { try { fn(); } catch (err) { if (window.console) console.error(err); } };
  var start = function () { safely(film); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
