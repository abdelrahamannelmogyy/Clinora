// Clinora Hospital page ("the night shift"): reveals, real counters, the active floor in the tower and the lift panel,
// the hero paused off-screen, and the one-record map. Everything reads without this script; with reduced motion nothing
// moves and every element shows its final state.
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.add("js");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var IO = "IntersectionObserver" in window;
  var all = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  // reveals (once)
  var reveal = all(".hosp .rv, .hosp .eye, .hosp .map");
  if (!IO || still) { reveal.forEach(function (el) { el.classList.add("in"); }); }
  else {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); ro.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -12% 0px" });
    reveal.forEach(function (el) { ro.observe(el); });
  }

  // counters: real numbers only, counted up once
  var counters = all(".count[data-to]");
  var run = function (el) {
    var to = parseInt(el.getAttribute("data-to"), 10), t0 = null;
    if (still || !to) { el.textContent = to; return; }
    var step = function (t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / 900);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  };
  if (!IO) counters.forEach(run);
  else {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { run(en.target); co.unobserve(en.target); } });
    }, { threshold: .6 });
    counters.forEach(function (el) { co.observe(el); });
  }

  // the hero's windows rest when the hero is off-screen
  var hero = document.querySelector(".h-hero");
  if (hero && IO) new IntersectionObserver(function (entries) {
    hero.classList.toggle("off", !entries[0].isIntersecting);
  }).observe(hero);

  // floors: the active chapter lights its floor, moves the record and marks the lift button
  var chapters = all(".chapter[data-floor]");
  var tower = document.querySelector(".t-side");
  var floors = tower ? all(".fl", tower) : [];
  var buttons = all(".lift-btn");
  var fh = tower ? parseFloat(tower.style.getPropertyValue("--fh")) || 56 : 56;
  var current = -1;
  var setFloor = function (i) {
    if (i === current) return;
    current = i;
    chapters.forEach(function (c) { c.classList.toggle("on", +c.getAttribute("data-floor") === i); });
    floors.forEach(function (f) {
      var k = +f.getAttribute("data-floor");
      f.classList.toggle("on", k === i);
      f.classList.toggle("past", k < i);
    });
    if (tower) tower.style.setProperty("--ry", String(-i * fh));
    buttons.forEach(function (b) {
      var on = +b.getAttribute("data-floor") === i;
      if (on) {
        b.setAttribute("aria-current", "step");
        var strip = b.closest("ol");
        if (strip && strip.scrollWidth > strip.clientWidth) b.scrollIntoView({ block: "nearest", inline: "center", behavior: still ? "auto" : "smooth" });
      } else b.removeAttribute("aria-current");
    });
  };
  if (chapters.length) {
    // the active floor is the last chapter whose top has passed the middle of the screen (works for fast jumps too)
    var ticking = false;
    var measure = function () {
      ticking = false;
      var mid = window.innerHeight * 0.5, i = 0;
      chapters.forEach(function (c) { if (c.getBoundingClientRect().top < mid) i = +c.getAttribute("data-floor"); });
      setFloor(i);
    };
    var ask = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(measure); } };
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    measure();
  }

  // the one-record map: a node lights its spoke and explains itself
  var nodes = all(".map .node");
  var spokes = all(".map .spoke");
  var cap = document.getElementById("map-cap");
  var pick = function (i) {
    nodes.forEach(function (n) { n.setAttribute("aria-pressed", +n.getAttribute("data-i") === i ? "true" : "false"); });
    spokes.forEach(function (s) { s.classList.toggle("on", +s.getAttribute("data-i") === i); });
    if (cap && nodes[i]) cap.textContent = nodes[i].getAttribute("data-cap");
  };
  nodes.forEach(function (n) {
    var i = +n.getAttribute("data-i");
    n.addEventListener("click", function () { pick(i); });
    n.addEventListener("focus", function () { pick(i); });
    n.addEventListener("mouseenter", function () { pick(i); });
  });
  if (nodes.length) pick(0);
})();
