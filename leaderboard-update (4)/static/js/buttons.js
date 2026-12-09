// Click ripple for every <button> and .btn link. All other button motion
// (hover lift, press squish) is plain CSS in style.css.
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;

  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("button, .btn");
    if (!el || el.disabled || el.hasAttribute("data-no-ripple")) return;
    var r = el.getBoundingClientRect();
    var size = Math.max(r.width, r.height);
    // Keyboard "clicks" (detail 0) ripple from the center
    var x = e.detail > 0 ? e.clientX - r.left : r.width / 2;
    var y = e.detail > 0 ? e.clientY - r.top : r.height / 2;
    var s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = (x - size / 2) + "px";
    s.style.top = (y - size / 2) + "px";
    el.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 600);
  });
})();
