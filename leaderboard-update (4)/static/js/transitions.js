// Page transitions: the page eases in on load, and eases out when you click an
// internal link (nav bar, "Back to Home", "Play ..."), then the next page loads.
// The CSS for the animations lives in style.css; this script only adds the
// "page-leaving" class and delays navigation until the exit animation is done.
(function () {
  "use strict";

  var LEAVE_MS = 260; // keep in sync with --page-leave in style.css
  var leaving = false;

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;

  // Coming back via the browser's back/forward cache: undo the leaving state
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) {
      leaving = false;
      document.body.classList.remove("page-leaving");
    }
  });

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;

    var url;
    try { url = new URL(a.href, window.location.href); } catch (err) { return; }
    if (url.origin !== window.location.origin) return;
    // Same page, or just an in-page anchor: nothing to animate
    if (url.pathname === window.location.pathname && url.search === window.location.search) return;

    e.preventDefault();
    if (leaving) return;
    leaving = true;
    document.body.classList.add("page-leaving");
    setTimeout(function () { window.location.href = url.href; }, LEAVE_MS);
  });
})();
