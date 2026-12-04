// Clinora edition pages (Hospital "the night shift", Clinic "morning to closing", Department "one request"): reveals,
// real counters, the story's active chapter (lit in the side drawing and the side buttons), the hero paused off-screen,
// the one-record map and the feature index filter. Everything reads without this script; with reduced motion nothing
// moves and every element shows its final state.
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.add("js");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var IO = "IntersectionObserver" in window;
  var all = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  // reveals (once)
  var reveal = all(".rv, .eye, .map");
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

  // the story: the active chapter lights its part of the side drawing, moves the marker and marks its side button
  var chapters = all(".chapter[data-floor]");
  var side = document.querySelector(".floors-side");
  var parts = all(".side-art [data-floor]");
  var tower = document.querySelector(".t-side");
  var buttons = all(".lift-btn");
  var fh = tower ? parseFloat(tower.style.getPropertyValue("--fh")) || 56 : 56;
  var current = -1;
  var setFloor = function (i) {
    if (i === current) return;
    current = i;
    var col = null;
    chapters.forEach(function (c) {
      var on = +c.getAttribute("data-floor") === i;
      c.classList.toggle("on", on);
      if (on) col = c.getAttribute("data-col");
    });
    parts.forEach(function (f) {
      var k = +f.getAttribute("data-floor");
      f.classList.toggle("on", k === i);
      f.classList.toggle("past", k < i);
    });
    if (side) { side.style.setProperty("--i", String(i)); if (col !== null) side.style.setProperty("--col", col); }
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
    // the active chapter is the last one whose top has passed the middle of the screen (works for fast jumps too)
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

  // the main page's chooser: "which edition fits you?" lights the matching door (the doors work without it)
  var fits = all(".fit-btn");
  var doorList = document.querySelector(".hub-fit .doors");
  fits.forEach(function (b) {
    b.addEventListener("click", function () {
      var ed = b.getAttribute("data-ed");
      fits.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (!doorList) return;
      doorList.classList.add("picking");
      all(".door", doorList).forEach(function (d) { d.classList.toggle("pick", d.getAttribute("data-ed") === ed); });
      var door = doorList.querySelector('.door[data-ed="' + ed + '"] a');
      if (door && window.innerWidth < 900) door.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    });
  });

  // the feature index: filter by area (every feature is listed without the script)
  var filters = all(".ix-filter");
  var groups = all(".ix-group");
  filters.forEach(function (b) {
    b.addEventListener("click", function () {
      var area = b.getAttribute("data-area");
      filters.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      groups.forEach(function (g) { g.hidden = area !== "all" && g.getAttribute("data-area") !== area; });
    });
  });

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
