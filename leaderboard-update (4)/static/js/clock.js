// Live clock pinned to the top-left corner of every page (uses the visitor's local time).
(function () {
  "use strict";

  var box = document.createElement("div");
  box.className = "site-clock";
  box.setAttribute("aria-label", "Current time");

  var dot = document.createElement("span");
  dot.className = "clock-dot";
  var date = document.createElement("span");
  date.className = "clock-date";
  var time = document.createElement("strong");
  time.className = "clock-time";
  box.appendChild(dot);
  box.appendChild(date);
  box.appendChild(time);
  document.body.appendChild(box);

  function update() {
    var now = new Date();
    date.textContent = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
    time.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
  }

  // Re-sync to the start of each second so the display never lags
  function loop() {
    update();
    setTimeout(loop, 1000 - (Date.now() % 1000) + 5);
  }
  loop();
  document.addEventListener("visibilitychange", update);
})();
