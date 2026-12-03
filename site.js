// Clinora website and the app's front page (tools/landing_page.py): the ticket line fills as you read and its ticket
// rides along; the rooms of the building (and the room chips) open their panel. Everything shows without this script,
// and with reduced motion the line is simply full.
(function () {
  "use strict";
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");

  var wrap = document.querySelector(".track-wrap");
  if (wrap) {
    var stops = Array.prototype.slice.call(wrap.querySelectorAll(".stop"));
    var ticking = false;
    var update = function () {
      ticking = false;
      var box = wrap.getBoundingClientRect();
      var mark = window.innerHeight * 0.55;
      var p = still ? 1 : Math.min(1, Math.max(0, (mark - box.top) / box.height));
      wrap.style.setProperty("--p", p.toFixed(4));
      stops.forEach(function (s) {
        var d = s.querySelector(".dot").getBoundingClientRect();
        if (still || d.top + d.height / 2 < mark) s.classList.add("lit");   // a stop once reached stays lit
      });
    };
    var ask = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } };
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    update();
  }

  var rooms = Array.prototype.slice.call(document.querySelectorAll(".building .room"));
  if (!rooms.length) return;
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var panels = Array.prototype.slice.call(document.querySelectorAll(".panels .panel"));
  var cards = document.querySelector(".cards");
  var pick = function (key, scroll) {
    rooms.forEach(function (r) { r.classList.toggle("on", r.getAttribute("data-room") === key); });
    chips.forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-room") === key ? "true" : "false"); });
    panels.forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== key; });
    if (scroll && cards && window.getComputedStyle(cards).display !== "none") {
      var card = cards.querySelector('[data-panel="' + key + '"]');
      if (card) card.scrollIntoView({ block: "nearest", inline: "center", behavior: still ? "auto" : "smooth" });
    }
  };
  rooms.forEach(function (r) {
    r.addEventListener("click", function () { pick(r.getAttribute("data-room"), true); });
    r.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(r.getAttribute("data-room"), true); }
    });
  });
  chips.forEach(function (c) { c.addEventListener("click", function () { pick(c.getAttribute("data-room"), false); }); });
  pick(rooms[0].getAttribute("data-room"), false);
})();
