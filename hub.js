// Clinora main page (tools/landing_page.py, hub): the scroll film and the drawings after it. Hand-written, no library.
//
//   film      a glass building of light. As the page scrolls it comes apart into six floors, one per stop of the clinic
//             day, and at the end it becomes three buildings (clinic, department, hospital). The small lights are
//             patients: the same lights go through the whole film and take the shape of each stop (a queue, the
//             doctor's turn, the allergy check, the pharmacy shelves, the invoice rows, the report bars). The yellow
//             one is ticket A-07.
//   doors     the three edition cards lean toward the pointer
//   tour      a camera moves through real demo screens; a band of each screen lifts off so it can be read
//   numbers   a dial with one mark per counted item (75 features are 75 marks)
//   trust     four plates that come apart
//   contact   the route line, as a wave that answers the pointer
//
// The page holds all its text without this script. A small script in the page head sets the mode before the first
// paint: js-film (motion) or js-static (the visitor asked for reduced motion: nothing moves, the film is a normal
// page with one still drawing).
(function () {
  "use strict";
  var root = document.documentElement;
  var still = root.classList.contains("js-static");
  if (!still && !root.classList.contains("js-film")) return;
  var rtl = root.dir === "rtl";
  var TAU = Math.PI * 2;
  var coarse = window.matchMedia("(pointer: coarse)").matches;
  var wide = window.matchMedia("(min-width: 900px) and (min-height: 560px)");
  var all = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var clamp01 = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var ease = function (x) { var k = clamp01(x); return k * k * (3 - 2 * k); };
  var smooth = function (a, b, x) { return ease((x - a) / (b - a)); };
  var rgba = function (c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + clamp01(a).toFixed(3) + ")"; };
  // How far an element has come up the screen: 0 when its top is at `from` (share of the height), 1 at `to`.
  var arrival = function (el, from, to) { return clamp01((from - el.getBoundingClientRect().top / window.innerHeight) / (from - to)); };

  var MINT = [63, 208, 188], PALE = [216, 250, 244], BLUE = [141, 179, 230], GOLD = [255, 209, 102], RED = [255, 128, 110];

  /* A sharp 2D canvas that only runs while it is on screen. draw(f): f.ctx, f.w, f.h, f.t (seconds), f.dt, and the
     pointer inside the host (f.px, f.py from -1 to 1, eased; f.over 0 to 1). On a device that cannot keep up it
     draws fewer pixels, not fewer pictures. */
  function stage2d(canvas, draw, host) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var f = { ctx: ctx, w: 0, h: 0, t: still ? 3 : 0, dt: 0, px: 0, py: 0, over: 0 };
    var dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    var slow = 0, raf = 0, last = 0, tx = 0, ty = 0, inside = 0;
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
      var k = 1 - Math.exp(-f.dt * 5);
      f.px += (tx - f.px) * k; f.py += (ty - f.py) * k; f.over += (inside - f.over) * k;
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
        inside = 1;
      }, { passive: true });
      host.addEventListener("pointerleave", function () { tx = ty = inside = 0; });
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

  /* ---------- the film: the choreography as a pure function of the scroll (0 to 1) ---------- */
  var STEPS = 6, HERO = 0.12, LAST = 0.84;            // hero 0 to .12, six steps of .12, the close .84 to 1
  function stateAt(p) {
    var open = smooth(HERO * 0.45, HERO + 0.03, p);    // one building comes apart into its floors
    var shut = smooth(LAST, LAST + (1 - LAST) * 0.55, p);   // the floors become three buildings
    var stage = smooth(LAST, LAST + (1 - LAST) * 0.7, p);   // where the lights are: 0 hero, 1 to 6 the stops, 7 the close
    for (var k = 1; k <= STEPS; k++) stage += smooth(HERO * k - 0.022, HERO * k + 0.041, p);
    return { open: open, shut: shut, stage: stage };
  }

  function makeScene(canvas) {
    var N = 84, TICKET = 6, H = 1.25, G = 1.0, BASE = Math.PI / 4;
    var names = (canvas.getAttribute("data-names") || "").split("|");
    var side = rtl ? -1 : 1;                           // the clinic stands where reading starts
    var Rx = Math.cos(BASE), Rz = -Math.sin(BASE), Fx = Math.sin(BASE), Fz = Math.cos(BASE);   // screen-right and away, on the ground
    var s = 11, rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
    var seed = [], i, j;
    for (i = 0; i < N; i++) seed.push([rnd(), rnd(), rnd(), rnd()]);
    var dust = [];
    for (i = 0; i < 70; i++) { var dr = 2.6 + rnd() * 2.6, dth = rnd() * TAU; dust.push([Math.cos(dth) * dr, (rnd() * 2 - 1) * 2.4, Math.sin(dth) * dr, 0.25 + rnd() * 0.5]); }
    // report bars: seven columns, 84 lights in all; the ticket ends on top of the tallest
    var barH = [8, 11, 9, 14, 12, 17, 13], barCol = [], barLvl = [];
    for (j = 0; j < barH.length; j++) for (i = 0; i < barH[j]; i++) { barCol.push(j); barLvl.push(i); }
    var tall = barCol.length - barH[6] - 1;            // top light of column 5 (17 high)
    var swap = function (a, k, m) { var v = a[k]; a[k] = a[m]; a[m] = v; };
    swap(barCol, TICKET, tall); swap(barLvl, TICKET, tall);
    // the plate: a rounded square, as points on the ground
    var plate = [];
    (function () {
      var r = 0.24, c = 1 - r, corners = [[c, c, 0], [-c, c, 1], [-c, -c, 2], [c, -c, 3]];
      corners.forEach(function (q) { for (var n = 0; n <= 6; n++) { var a = (q[2] + n / 6) * Math.PI / 2; plate.push([q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r]); } });
    })();
    var sprite = function (c) {
      var cv = document.createElement("canvas"); cv.width = cv.height = 64;
      var g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.16, rgba(c, 0.95)); gr.addColorStop(0.42, rgba(c, 0.2)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return cv;
    };
    var SPR = [sprite(MINT), sprite(PALE), sprite(RED), sprite(GOLD)];
    var building = [0, 1, 1, 2, 2, 2], level = [0, 1, 0, 2, 1, 0], floors = [1, 2, 3];   // the close: 1, 2 and 3 floors
    var C = [];                                        // this frame's floor centres: x, y, z, scale, light
    for (i = 0; i < 6; i++) C.push([0, 0, 0, 1, 0]);
    var A = { x: 0, y: 0, z: 0, size: 0, glow: 0, kind: 0 }, B = { x: 0, y: 0, z: 0, size: 0, glow: 0, kind: 0 };
    var cam = { cx: 0, cy: 0, unit: 1, cyaw: 1, syaw: 0, ce: 1, se: 0, fy: 0 }, P = [0, 0, 1];
    var D = 11;
    var proj = function (x, y, z) {
      var xr = x * cam.cyaw - z * cam.syaw, zr = x * cam.syaw + z * cam.cyaw, yy = y - cam.fy;
      var k = D / (D + zr * cam.ce - yy * cam.se);
      P[0] = cam.cx + xr * cam.unit * k; P[1] = cam.cy - (yy * cam.ce + zr * cam.se) * cam.unit * k; P[2] = k;
      return P;
    };
    var local = function (o, fl, u, h, v) { var c = C[fl]; o.x = c[0] + u * H * c[3]; o.y = c[1] + h * c[3]; o.z = c[2] + v * H * c[3]; };
    var tk = function (i) { return i === TICKET; };

    // One light at one stop. Everything is a function of the stop and the time.
    var look = function (o, stage, i, t) {
      var sd = seed[i], q, u, v, row, col, k;
      o.size = 0.12; o.glow = 0.9; o.kind = 0;
      switch (stage) {
        case 0:                                        // around the building, in no order
          q = sd[1] * TAU + t * 0.06 * (sd[2] - 0.3); u = 1.95 + sd[0] * 1.15;
          o.x = Math.cos(q) * u; o.y = (sd[3] * 2 - 1) * 1.45 + Math.sin(t * 0.5 + sd[0] * 9) * 0.07; o.z = Math.sin(q) * u;
          o.size = 0.07 + sd[2] * 0.08; o.glow = 0.45 + sd[3] * 0.4;
          break;
        case 1:                                        // reception: one queue, each in turn; the one at the front is called
          q = (((i - t * 0.4) % N) + N) % N / N;
          local(o, 0, Math.sin(Math.PI * (q * 5 - 0.5)) * 0.8, 0.04, -0.82 + 1.64 * q);
          o.size = q < 0.03 ? 0.2 : 0.12; o.kind = q < 0.03 ? 1 : 0;
          o.glow = 0.95 * smooth(0, 0.035, q) * smooth(1, 0.965, q) + (q < 0.03 ? 0.4 : 0);
          break;
        case 2:                                        // my day: one with the doctor, the others wait in order
          if (tk(i)) { local(o, 1, 0, 0.1, 0); o.size = 0.24; o.glow = 1; break; }
          q = ((i - TICKET - 1 + N) % N) / (N - 1); k = -Math.PI / 2 + q * TAU * 0.88;
          local(o, 1, Math.cos(k) * 0.84, 0.04, Math.sin(k) * 0.84);
          o.size = 0.16 - q * 0.08; o.glow = 0.95 - q * 0.4; o.kind = q < 0.04 ? 1 : 0;
          break;
        case 3:                                        // allergies first: the ones with a warning stand out, and nothing moves
          col = i % 12; row = Math.floor(i / 12); k = i % 11 === 4 && !tk(i);
          local(o, 2, -0.8 + col * (1.6 / 11), k ? 0.2 : 0.04, -0.6 + row * 0.2);
          o.size = k ? 0.19 : 0.105; o.glow = k ? 1 : 0.62; o.kind = k ? 2 : 0;
          break;
        case 4:                                        // pharmacy: stock on three shelves; some go to the counter
          if (tk(i)) { local(o, 3, 0, 0.06, 0.9); o.size = 0.22; break; }
          row = i % 3; col = Math.floor(i / 3); u = -0.82 + col * (1.64 / 27); v = -0.8 + row * 0.33;
          if (i % 7 === 3) {
            q = (t * 0.2 + i * 0.173) % 1; k = ease(q * 1.6);
            local(o, 3, lerp(u, ((i * 37) % 9 - 4) * 0.1, k), 0.04 + Math.sin(k * Math.PI) * 0.16, lerp(v, 0.7, k));
            o.kind = k > 0.4 ? 1 : 0; o.size = 0.13 + k * 0.04; o.glow = 1 - smooth(0.82, 1, q);
          } else { local(o, 3, u, 0.04, v); o.size = 0.1; o.glow = 0.6; }
          break;
        case 5:                                        // cashier: every line of every invoice in its row; the last is the total
          row = Math.floor(i / 14); col = i % 14; k = Math.floor(t * 0.7) % 6 === row;
          local(o, 4, -0.86 + col * 0.118 + (col === 13 ? 0.12 : 0), 0.04, -0.7 + row * 0.28);
          o.size = col === 13 ? 0.16 : 0.105; o.glow = k ? 1 : 0.6; o.kind = k || col === 13 ? 1 : 0;
          break;
        case 6:                                        // the owner's reports: the same lights, as bars
          col = barCol[i]; row = barLvl[i]; k = row === barH[col] - 1 || tk(i);
          local(o, 5, -0.78 + col * 0.26, 0.1 + row * 0.125, 0.05);
          o.size = k ? 0.17 : 0.11; o.kind = k ? 1 : 0; o.glow = k ? 1 : 0.7;
          break;
        default:                                       // the close: one road around the three buildings
          q = TAU * (i / N) + t * 0.1 * side;
          u = Math.cos(q) * 3.3; v = Math.sin(q) * 1.35;
          o.x = Rx * u + Fx * v; o.y = -0.62; o.z = Rz * u + Fz * v;
          o.size = 0.1; o.kind = i % 2; o.glow = 0.85;
      }
    };

    return function (f, p) {
      var ctx = f.ctx, w = f.w, h = f.h, t = f.t, st = stateAt(p);
      var wS = 1 - st.open, wA = st.open * (1 - st.shut), wT = st.shut;
      var sf = Math.min(5, Math.max(0, st.stage - 1));           // the floor in view, 0 to 5, moving
      var n, c, a, b, d, x, y;

      // floors: one stack (hero), apart (the stops), three buildings (the close)
      for (i = 0; i < 6; i++) {
        var near = 1 - clamp01(Math.abs(i - sf));
        b = building[i];
        var tx = side * (b - 1) * 2.2;
        c = C[i];
        c[0] = wT * Rx * tx; c[2] = wT * Rz * tx;
        c[1] = wS * (2.5 - i) * 0.36 + wA * (2.5 - i) * G + wT * (-0.5 + level[i] * 0.3);
        c[3] = wS + wA * (1 + near * 0.05) + wT * 0.52;
        c[4] = wS * (i ? 0.62 : 0.95) + wA * (near > 0 ? lerp(0.3, 1, near) : i < sf ? 0.16 : 0.3) + wT * (level[i] === floors[b] - 1 ? 0.95 : 0.6);
      }
      // camera: closer and more from above while the floors are apart, and it travels down with the lights
      var yaw = BASE + Math.sin(t * 0.22) * 0.15 * (1 - 0.55 * wA) + f.px * 0.13;
      var el = wS * 0.5 + wA * 0.68 + wT * 0.44 + f.py * 0.05;
      cam.cyaw = Math.cos(yaw); cam.syaw = Math.sin(yaw); cam.ce = Math.cos(el); cam.se = Math.sin(el);
      cam.fy = wA * ((2.5 - sf) * G + 0.5 * smooth(5.4, 6, st.stage)) - wT * 0.15;
      cam.unit = Math.min(w, h * 1.12) / 6.5 * (wS + wA * 1.22 + wT * 0.88);
      cam.cx = w / 2; cam.cy = h * (0.53 + wA * 0.03);

      ctx.globalCompositeOperation = "lighter";
      ctx.lineJoin = "round"; ctx.lineCap = "round";

      // light on the ground under the building
      proj(0, wS * -1.35 + wA * -3.4 + wT * -0.8, 0);
      a = (wS + wT) * 0.5 + wA * 0.12;
      if (a > 0.01) {
        ctx.save();
        ctx.translate(P[0], P[1]); ctx.scale(1, 0.42);
        var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, cam.unit * (2.6 + wT * 1.6));
        gr.addColorStop(0, rgba(MINT, 0.2 * a)); gr.addColorStop(0.55, rgba([15, 143, 152], 0.09 * a)); gr.addColorStop(1, rgba(MINT, 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, cam.unit * (2.6 + wT * 1.6), 0, TAU); ctx.fill();
        ctx.restore();
      }
      // dust
      ctx.fillStyle = rgba(PALE, 0.5);
      for (n = 0; n < dust.length; n++) {
        d = dust[n]; a = t * 0.02;
        proj(d[0] * Math.cos(a) - d[2] * Math.sin(a), d[1] + cam.fy, d[0] * Math.sin(a) + d[2] * Math.cos(a));
        ctx.globalAlpha = d[3] * 0.5; ctx.fillRect(P[0], P[1], 1.6, 1.6);
      }
      ctx.globalAlpha = 1;

      var path = function (fl, dy, sc) {
        c = C[fl]; ctx.beginPath();
        for (n = 0; n < plate.length; n++) {
          proj(c[0] + plate[n][0] * H * c[3] * sc, c[1] + dy, c[2] + plate[n][1] * H * c[3] * sc);
          if (n) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]);
        }
        ctx.closePath();
      };
      var glow = function (col, al, lw) {
        ctx.lineWidth = lw * 7; ctx.strokeStyle = rgba(col, al * 0.045); ctx.stroke();
        ctx.lineWidth = lw * 2.8; ctx.strokeStyle = rgba(col, al * 0.13); ctx.stroke();
        ctx.lineWidth = lw; ctx.strokeStyle = rgba(col, al); ctx.stroke();
      };
      var seg = function (fl, u0, v0, u1, v1, hh) {
        c = C[fl];
        proj(c[0] + u0 * H * c[3], c[1] + hh, c[2] + v0 * H * c[3]); ctx.moveTo(P[0], P[1]);
        proj(c[0] + u1 * H * c[3], c[1] + hh, c[2] + v1 * H * c[3]); ctx.lineTo(P[0], P[1]);
      };
      var lw = Math.max(1, cam.unit / 80);

      // the columns of a building (hero and close), and the route through the floors (apart)
      for (i = 1; i < 6; i++) {
        a = wS * 0.34 + (building[i] === building[i - 1] ? wT * 0.34 : 0);
        if (a < 0.01) continue;
        ctx.beginPath();
        for (n = 0; n < 4; n++) {
          x = (n % 2 ? -1 : 1) * 0.93; y = (n < 2 ? -1 : 1) * 0.93;
          proj(C[i][0] + x * H * C[i][3], C[i][1], C[i][2] + y * H * C[i][3]); ctx.moveTo(P[0], P[1]);
          proj(C[i - 1][0] + x * H * C[i - 1][3], C[i - 1][1], C[i - 1][2] + y * H * C[i - 1][3]); ctx.lineTo(P[0], P[1]);
        }
        ctx.lineWidth = lw; ctx.strokeStyle = rgba(MINT, a); ctx.stroke();
      }
      if (wA > 0.01) {
        ctx.beginPath();
        proj(C[0][0], C[0][1], C[0][2]); ctx.moveTo(P[0], P[1]);
        proj(C[5][0], C[5][1], C[5][2]); ctx.lineTo(P[0], P[1]);
        ctx.setLineDash([lw * 2, lw * 7]); ctx.lineWidth = lw * 1.4; ctx.strokeStyle = rgba(GOLD, wA * 0.4); ctx.stroke(); ctx.setLineDash([]);
      }
      // the floors, lowest first
      for (i = 5; i >= 0; i--) {
        var lit = C[i][4];
        path(i, -0.1 * C[i][3], 1);
        ctx.lineWidth = lw * 0.8; ctx.strokeStyle = rgba(MINT, lit * 0.3); ctx.stroke();
        path(i, 0, 1);
        ctx.fillStyle = rgba(MINT, 0.03 + lit * 0.07); ctx.fill();
        glow(lit > 0.9 ? PALE : MINT, 0.25 + lit * 0.7, lw * (1 + lit * 0.5));
        path(i, 0, 0.86);
        ctx.lineWidth = lw * 0.6; ctx.strokeStyle = rgba(MINT, lit * 0.16); ctx.stroke();
        // what this floor is, drawn on it while it is in view
        var gA = wA * (1 - clamp01(Math.abs(i - sf) * 1.6));
        if (gA > 0.02) {
          ctx.beginPath();
          if (i === 0) {
            for (n = 0; n <= 60; n++) {
              proj(C[0][0] + Math.sin(Math.PI * (n / 60 * 5 - 0.5)) * 0.8 * H * C[0][3], C[0][1], C[0][2] + (-0.82 + 1.64 * n / 60) * H * C[0][3]);
              if (n) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]);
            }
          } else if (i === 1) {
            for (j = 0; j < 2; j++) for (n = 0; n <= 40; n++) {
              a = -Math.PI / 2 + n / 40 * TAU * (j ? 1 : 0.88); b = j ? 0.2 + Math.sin(t * 2) * 0.03 : 0.84;
              proj(C[1][0] + Math.cos(a) * b * H * C[1][3], C[1][1], C[1][2] + Math.sin(a) * b * H * C[1][3]);
              if (n) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]);
            }
          } else if (i === 3) {
            for (n = 0; n < 3; n++) seg(3, -0.88, -0.8 + n * 0.33, 0.88, -0.8 + n * 0.33, 0);
            seg(3, -0.55, 0.78, 0.55, 0.78, 0);
          } else if (i === 4) {
            for (n = 0; n < 6; n++) seg(4, -0.92, -0.7 + n * 0.28, 0.92, -0.7 + n * 0.28, 0);
            seg(4, 0.73, -0.8, 0.73, 0.8, 0);
          } else if (i === 5) {
            seg(5, -0.95, 0.05, 0.95, 0.05, 0.02);
            for (n = 0; n < 7; n++) seg(5, -0.78 + n * 0.26, 0.05, -0.78 + n * 0.26, 0.05, 0.1 + barH[n] * 0.125);
          }
          ctx.lineWidth = lw * 0.9; ctx.strokeStyle = rgba(MINT, gA * 0.34); ctx.stroke();
          if (i === 2) {                               // a ring around every warning
            for (n = 0; n < N; n++) {
              if (n % 11 !== 4 || n === TICKET) continue;
              ctx.beginPath();
              for (j = 0; j <= 16; j++) {
                a = j / 16 * TAU;
                proj(C[2][0] + (-0.8 + (n % 12) * (1.6 / 11) + Math.cos(a) * 0.1) * H * C[2][3], C[2][1], C[2][2] + (-0.6 + Math.floor(n / 12) * 0.2 + Math.sin(a) * 0.1) * H * C[2][3]);
                if (j) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]);
              }
              ctx.lineWidth = lw * 1.3; ctx.strokeStyle = rgba(RED, gA * 0.8); ctx.stroke();
            }
          }
        }
      }
      // the road around the three buildings
      if (wT > 0.01) {
        ctx.beginPath();
        for (n = 0; n <= 72; n++) {
          a = n / 72 * TAU; x = Math.cos(a) * 3.3; y = Math.sin(a) * 1.35;
          proj(Rx * x + Fx * y, -0.62, Rz * x + Fz * y);
          if (n) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]);
        }
        ctx.lineWidth = lw; ctx.strokeStyle = rgba(MINT, wT * 0.28); ctx.stroke();
      }

      // the lights
      var from = Math.floor(Math.min(6.9999, Math.max(0, st.stage))), frac = st.stage - from, tag = null;
      for (i = 0; i < N; i++) {
        var k = ease(frac * 1.5 - (i / N) * 0.5);        // the first ones move first, so a change of shape reads as a stream
        look(A, from, i, t); look(B, from + 1, i, t);
        proj(lerp(A.x, B.x, k), lerp(A.y, B.y, k), lerp(A.z, B.z, k));
        var px = lerp(A.size, B.size, k) * cam.unit * P[2] * 2.3;
        if (tk(i)) {
          px *= 1.25; ctx.globalAlpha = 1;
          ctx.drawImage(SPR[3], P[0] - px / 2, P[1] - px / 2, px, px);
          tag = [P[0], P[1], px];
        } else if (A.kind === B.kind) {
          ctx.globalAlpha = clamp01(lerp(A.glow, B.glow, k));
          ctx.drawImage(SPR[A.kind], P[0] - px / 2, P[1] - px / 2, px, px);
        } else {
          ctx.globalAlpha = clamp01(A.glow * (1 - k)); ctx.drawImage(SPR[A.kind], P[0] - px / 2, P[1] - px / 2, px, px);
          ctx.globalAlpha = clamp01(B.glow * k); ctx.drawImage(SPR[B.kind], P[0] - px / 2, P[1] - px / 2, px, px);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // the ticket's number, and the three names at the close
      var ta = smooth(0.35, 0.9, st.stage) * (1 - smooth(6.25, 6.8, st.stage));
      if (tag && ta > 0.02) {
        var fs = Math.max(11, Math.min(14, cam.unit / 9)), tw = fs * 3.5, th = fs * 1.7;
        x = tag[0] + tag[2] * 0.3; y = tag[1] - tag[2] * 0.3 - th;
        ctx.globalAlpha = ta;
        ctx.fillStyle = "#0f2a3f"; ctx.strokeStyle = "rgba(255,209,102,.55)"; ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, tw, th, th / 3); else ctx.rect(x, y, tw, th);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffd166"; ctx.font = "700 " + fs + "px Plex, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.direction = "ltr"; ctx.fillText("A-07", x + tw / 2, y + th / 2 + 1);
        ctx.globalAlpha = 1;
      }
      if (wT > 0.5 && names.length === 3) {
        ctx.globalAlpha = smooth(0.5, 1, wT);
        ctx.fillStyle = "#e8f0f5"; ctx.font = "600 " + Math.max(12, Math.min(16, cam.unit / 7.5)) + "px Plex, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.direction = rtl ? "rtl" : "ltr";
        for (b = 0; b < 3; b++) {
          var bx = side * (b - 1) * 2.2;
          proj(Rx * bx + Fx * -1.62, -0.62, Rz * bx + Fz * -1.62);     // in front of the road, clear of its lights
          ctx.fillText(names[b], P[0], P[1] + cam.unit * 0.1);
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  function film() {
    var el = document.getElementById("film"), canvas = document.getElementById("scene");
    if (!el || !canvas) return;
    var scene = makeScene(canvas);
    if (still) { stage2d(canvas, function (f) { scene(f, 0); }); return; }
    var panels = all(".fp", el).map(function (p) { return { el: p, a: +p.getAttribute("data-start"), b: +p.getAttribute("data-end") }; });
    var dots = all(".steps-nav li", el);
    var target = 0, shown = -1;
    var range = function () { return Math.max(1, el.offsetHeight - window.innerHeight); };
    var top = function () { return el.getBoundingClientRect().top + window.pageYOffset; };
    var text = function (p) {
      panels.forEach(function (x, i) {
        var span = x.b - x.a;
        var o = Math.min(i === 0 ? 1 : smooth(x.a, x.a + span * 0.22, p), i === panels.length - 1 ? 1 : 1 - smooth(x.b - span * 0.22, x.b, p));
        x.el.style.opacity = o.toFixed(3);
        x.el.style.transform = "translateY(" + ((1 - o) * 18).toFixed(1) + "px)";
        x.el.classList.toggle("is-on", o > 0.5);
      });
      root.classList.toggle("film-moved", p > 0.03);
      var step = p >= HERO && p < LAST ? Math.floor(p / HERO) : 0;
      dots.forEach(function (d) { d.classList.toggle("is-on", +d.getAttribute("data-step") === step); });
    };
    var go = function (i) {                              // bring a panel into view: scroll to the middle of its share
      var x = panels[i];
      window.scrollTo(0, top() + (i === 0 ? 0 : x.a + (x.b - x.a) * 0.45) * range());
    };
    // a link inside a panel that is not showing gets the keyboard: show its panel
    panels.forEach(function (x, i) {
      x.el.addEventListener("focusin", function () { if (!x.el.classList.contains("is-on")) go(i); });
    });
    dots.forEach(function (d) { d.addEventListener("click", function () { go(+d.getAttribute("data-step")); }); });
    stage2d(canvas, function (f) {
      target = clamp01(-el.getBoundingClientRect().top / range());
      if (shown < 0) shown = target;
      shown += (target - shown) * (1 - Math.exp(-f.dt * 7));      // the film glides after the scroll
      if (Math.abs(target - shown) < 0.0002) shown = target;
      text(shown);
      scene(f, shown);
    }, el.querySelector(".film-stage"));
    text(clamp01(-el.getBoundingClientRect().top / range()));
    root.classList.add("film-ready");
  }

  /* ---------- the doors lean toward the pointer ---------- */
  function doors() {
    if (still || coarse) return;
    all(".hub-fit .door a").forEach(function (a) {
      a.addEventListener("pointermove", function (ev) {
        var r = a.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        a.style.setProperty("--ry", ((x - 0.5) * 9).toFixed(2) + "deg");
        a.style.setProperty("--rx", ((0.5 - y) * 7).toFixed(2) + "deg");
        a.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); a.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      }, { passive: true });
      a.addEventListener("pointerleave", function () { a.style.setProperty("--ry", "0deg"); a.style.setProperty("--rx", "0deg"); });
    });
  }

  /* ---------- the tour: a camera through the real screens ---------- */
  function tour() {
    var box = document.querySelector(".tour");
    if (!box || still) return;
    var scenes = all(".feature", box).map(function (el) { return { el: el, screen: el.querySelector(".screen"), cap: el.querySelector("figcaption") }; });
    var bars = all(".tour-bars i", box);
    var dir = rtl ? -1 : 1, mx = 0, my = 0, ex = 0, ey = 0, raf = 0, seen = false;
    box.addEventListener("pointermove", function (ev) {
      mx = (ev.clientX / window.innerWidth) * 2 - 1; my = (ev.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    var reset = function () {
      scenes.forEach(function (x) {
        x.el.removeAttribute("style"); x.el.classList.remove("is-on");
        if (x.cap) x.cap.removeAttribute("style");
        if (x.screen) ["transform", "opacity", "--shade", "--k"].forEach(function (pn) { x.screen.style.removeProperty(pn); });
      });
    };
    var paint = function () {
      var r = box.getBoundingClientRect(), n = scenes.length;
      var p = clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      // each screen rests for most of its share, then the camera moves on to the next one
      var raw = Math.min(n - 0.0001, p * n), f = Math.min(n - 1, Math.floor(raw) + ease((raw - Math.floor(raw) - 0.6) / 0.4));
      ex = lerp(ex, mx, 0.07); ey = lerp(ey, my, 0.07);
      scenes.forEach(function (x, i) {
        var d = i - f, near = clamp01(1 - Math.abs(d) * 1.9), hidden = d < -0.98 || d > 2.6;
        x.el.style.visibility = hidden ? "hidden" : "visible";
        x.el.classList.toggle("is-on", Math.abs(d) < 0.5);
        if (hidden) return;
        x.el.style.zIndex = String(20 - i);
        var ahead = Math.max(0, d), past = Math.max(0, -d);
        if (x.screen) {
          x.screen.style.transform = "translate3d(" + (dir * (ahead * 7 + past * 62)).toFixed(2) + "vw," + (-ahead * 5).toFixed(2) + "vh,"
            + (-ahead * 620 - past * 160).toFixed(0) + "px) rotateX(" + (5 - ey * 4).toFixed(2) + "deg) rotateY("
            + (dir * (-14 - past * 34 - ahead * 4) + ex * 5).toFixed(2) + "deg)";
          // opacity below 1 flattens the lifted band, so it is only used while a screen leaves or waits far back
          x.screen.style.opacity = past ? clamp01(1.9 - past * 2).toFixed(3) : ahead > 1.9 ? clamp01((2.6 - ahead) / 0.7).toFixed(3) : "1";
          x.screen.style.setProperty("--shade", clamp01(ahead * 0.86).toFixed(3));
          x.screen.style.setProperty("--k", ease(near * 1.5).toFixed(3));
        }
        if (x.cap) { x.cap.style.opacity = near.toFixed(3); x.cap.style.transform = "translateY(" + (d * 70).toFixed(1) + "px)"; }
      });
      bars.forEach(function (b, i) { b.style.setProperty("--fill", clamp01(raw - i).toFixed(3)); });
    };
    var loop = function () { paint(); raf = window.requestAnimationFrame(loop); };
    var sync = function () {
      window.cancelAnimationFrame(raf);
      if (!wide.matches) reset(); else if (seen) loop(); else paint();
    };
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { seen = en[0].isIntersecting; sync(); }, { rootMargin: "200px" }).observe(box);
    else seen = true;
    if (wide.addEventListener) wide.addEventListener("change", sync); else wide.addListener(sync);
    sync();
  }

  /* ---------- numbers: one ring per number, one mark per item ---------- */
  function numbers() {
    var canvas = document.querySelector("canvas.dial"), items = all(".nums li");
    if (!canvas || !items.length) return;
    var palette = [MINT, BLUE, PALE, GOLD];
    var rings = items.map(function (li, i) {
      return { n: parseInt(li.getAttribute("data-n"), 10) || 0, r: 0, tilt: 0, yaw: 0, spin: 0, color: palette[i % palette.length], glow: 0 };
    });
    rings.slice().sort(function (a, b) { return a.n - b.n; }).forEach(function (ring, i, list) {   // the smallest number sits in the middle
      ring.r = 0.2 + i * 0.145; ring.tilt = 0.5 + i * 0.33; ring.yaw = i * 1.05;
      ring.spin = (i % 2 ? 1 : -1) * (0.035 + 0.02 * (list.length - i));
    });
    var picked = -1;
    var view = stage2d(canvas, function (f) {
      var ctx = f.ctx, w = f.w, h = f.h, size = Math.min(w, h) / 2, cam = 3.4;
      var k = still ? 1 : ease(arrival(canvas, 0.95, 0.15));       // a tangle of rings that settles into one dial
      var tX = lerp(0, 0.5, k) + f.py * 0.28, tY = f.px * 0.36;
      var cx = Math.cos(tX), sx = Math.sin(tX), cy = Math.cos(tY), sy = Math.sin(tY);
      var world = function (x, y, z) { var y1 = y * cx - z * sx, z1 = y * sx + z * cx; return [x * cy + z1 * sy, y1, -x * sy + z1 * cy]; };
      ctx.lineCap = "round";
      rings.forEach(function (ring, idx) {
        ring.glow = still ? (picked === idx ? 1 : 0) : lerp(ring.glow, picked === idx ? 1 : 0, 1 - Math.exp(-f.dt * 9));
        var dim = picked >= 0 && picked !== idx ? 0.28 : 1;
        var a = ring.tilt * (1 - k) * 1.5, b = ring.yaw * (1 - k);
        var u = world(Math.cos(b), 0, -Math.sin(b)), v = world(Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b));
        var at = function (ang, rad) {
          var c = Math.cos(ang) * rad, s = Math.sin(ang) * rad, z = c * u[2] + s * v[2], pp = cam / (cam + z);
          return [w / 2 + (c * u[0] + s * v[0]) * size * pp, h / 2 + (c * u[1] + s * v[1]) * size * pp, z];
        };
        var shown = Math.round(ring.n * (still ? 1 : ease(k * 1.25))), turn = still ? 0.2 : f.t * ring.spin;
        var step = TAU / ring.n, band = ring.n > 30 ? 0.07 : 0, base = band ? 1.6 : ring.n > 10 ? 4 : 5;
        for (var pass = 0; pass < 2; pass++) {                    // marks far from the viewer are fainter
          ctx.beginPath();
          for (var i = 0; i < shown; i++) {
            var ang = turn + i * step - Math.PI / 2, mid = at(ang, ring.r);
            if ((mid[2] <= 0) !== !!pass) continue;
            if (band) {
              var p0 = at(ang, ring.r - band / 2), p1 = at(ang, ring.r + band / 2);
              ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
            } else {                                              // few marks: each one is a piece of the ring
              var len = step * (ring.n > 10 ? 0.5 : 0.84), cuts = Math.max(2, Math.ceil(len / 0.08));
              for (var j = 0; j <= cuts; j++) { var q = at(ang + len * j / cuts, ring.r); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
            }
          }
          if (ring.glow > 0.02) { ctx.lineWidth = base + 7; ctx.strokeStyle = rgba(ring.color, 0.16 * ring.glow); ctx.stroke(); }
          ctx.lineWidth = base + ring.glow * 0.5;
          ctx.strokeStyle = rgba(ring.color, (pass ? 0.95 : 0.5) * dim);
          ctx.stroke();
        }
      });
    });
    var pick = function (i) {
      picked = i;
      items.forEach(function (li, j) { li.classList.toggle("is-on", j === i); });
      if (still && view) view.redraw();
    };
    items.forEach(function (li, i) {
      li.addEventListener("pointerenter", function () { pick(i); });
      li.addEventListener("pointerleave", function (ev) { if (ev.pointerType !== "touch") pick(-1); });
    });
  }

  /* ---------- trust: four plates that come apart as they arrive ---------- */
  function layers() {
    var list = document.querySelector(".layers");
    if (!list || still || !("IntersectionObserver" in window)) return;
    var raf = 0, was = "";
    var frame = function () {
      raf = window.requestAnimationFrame(frame);
      var k = ease(arrival(list, 0.85, 0.25)).toFixed(3);
      if (k !== was) list.style.setProperty("--k", k);            // nothing to redraw while the page stands still
      was = k;
    };
    list.style.setProperty("--k", "0");
    new IntersectionObserver(function (en) {
      window.cancelAnimationFrame(raf);
      if (en[0].isIntersecting) raf = window.requestAnimationFrame(frame);
    }, { rootMargin: "100px" }).observe(list);
  }

  /* ---------- contact: the route line, as a wave that answers the pointer ---------- */
  function wave() {
    var canvas = document.querySelector("canvas.wave");
    if (!canvas) return;
    var LINES = 40;
    stage2d(canvas, function (f) {
      var ctx = f.ctx, w = f.w, h = f.h, time = f.t, pts = Math.max(60, Math.min(170, Math.round(w / 9))), loud = 0.55 + f.over * 0.45;
      ctx.globalCompositeOperation = "lighter";
      for (var l = 0; l < LINES; l++) {
        var q = l / (LINES - 1);
        ctx.beginPath();
        for (var i = 0; i <= pts; i++) {
          var u = (i / pts) * 2 - 1;
          var speak = Math.exp(-Math.pow((u - f.px * f.over * 0.8) * 2.1, 2));
          var env = (0.1 + speak * loud) * (1 - Math.pow(Math.abs(u), 3));
          var y = Math.sin(u * 6 + time * 0.9 + q * 2.4) * 0.6 + Math.sin(u * 13 - time * 1.5 + q * 4.2) * 0.3 * (0.4 + speak)
            + Math.sin(u * 27 + time * 2.6 + q * 1.5) * 0.12 * speak;
          var yy = h / 2 + y * env * h * 0.42 * (0.35 + q * 0.65) + (q - 0.5) * h * 0.05;
          if (i) ctx.lineTo((i / pts) * w, yy); else ctx.moveTo(0, yy);
        }
        ctx.lineWidth = q < 0.04 ? 2.2 : 1;
        ctx.strokeStyle = rgba([lerp(GOLD[0], MINT[0], Math.min(1, q * 6)), lerp(GOLD[1], MINT[1], Math.min(1, q * 6)), lerp(GOLD[2], MINT[2], Math.min(1, q * 6))], q < 0.04 ? 0.95 : 0.3);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    });
  }

  [film, doors, tour, numbers, layers, wave].forEach(function (part) {
    try { part(); } catch (err) { if (window.console) console.warn("A drawing did not start; its text is still on the page", err); }
  });
})();
