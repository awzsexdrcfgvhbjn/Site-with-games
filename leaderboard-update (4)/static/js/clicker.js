// Click Rush: 60 seconds to earn as many coins as you can.
// Click the big button, and spend coins on upgrades that earn more.
// Score = total coins earned (spending doesn't lower it).
(function () {
  "use strict";

  var root = document.getElementById("clicker");
  if (!root) return;

  var ROUND_MS = 60000;
  var UPGRADES = [
    { id: "finger", name: "Strong Finger", desc: "+1 coin per click",   base: 15,  growth: 1.5,  click: 1, auto: 0 },
    { id: "auto",   name: "Auto-Clicker",  desc: "+1 coin per second",  base: 40,  growth: 1.45, click: 0, auto: 1 },
    { id: "gloves", name: "Power Gloves",  desc: "+5 coins per click",  base: 400, growth: 1.6,  click: 5, auto: 0 },
    { id: "drone",  name: "Click Drone",   desc: "+5 coins per second", base: 250, growth: 1.5,  click: 0, auto: 5 }
  ];

  function $(id) { return document.getElementById(id); }
  var big = $("ck-big"), bigLabel = $("ck-big-label"), wrap = $("ck-wrap"), fx = $("ck-fx");
  var shop = $("ck-shop"), timeEl = $("ck-time"), timeBox = $("ck-time-box");
  var coinsEl = $("ck-coins"), perClickEl = $("ck-per-click"), perSecEl = $("ck-per-sec");
  var msg = $("ck-msg"), again = $("ck-again");

  var INTRO = "Click the big button to start the 60-second round!";
  var state = "idle"; // idle, playing, over
  var coins = 0, earned = 0, clicks = 0, owned = {};
  var startAt = 0, lastTick = 0, timer = null;

  function fmt(n) { return Math.floor(n).toLocaleString(); }
  function cost(u) { return Math.ceil(u.base * Math.pow(u.growth, owned[u.id] || 0)); }
  function perClick() {
    return UPGRADES.reduce(function (s, u) { return s + u.click * (owned[u.id] || 0); }, 1);
  }
  function perSec() {
    return UPGRADES.reduce(function (s, u) { return s + u.auto * (owned[u.id] || 0); }, 0);
  }

  function buildShop() {
    shop.innerHTML = "";
    UPGRADES.forEach(function (u) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ck-upgrade";
      b.innerHTML =
        '<span class="u-top"><span class="u-name"></span><span class="u-owned"></span></span>' +
        '<span class="u-desc"></span><span class="u-cost"></span>';
      b.querySelector(".u-name").textContent = u.name;
      b.querySelector(".u-desc").textContent = u.desc;
      b.addEventListener("click", function () { buy(u, b); });
      u.el = b;
      shop.appendChild(b);
    });
  }

  function render() {
    var remaining = state === "playing" ? Math.max(0, ROUND_MS - (performance.now() - startAt)) : (state === "idle" ? ROUND_MS : 0);
    timeEl.textContent = Math.ceil(remaining / 1000);
    timeBox.classList.toggle("low", state === "playing" && remaining <= 10000);
    coinsEl.textContent = fmt(coins);
    perClickEl.textContent = fmt(perClick());
    perSecEl.textContent = fmt(perSec());

    UPGRADES.forEach(function (u) {
      var c = cost(u), b = u.el;
      b.querySelector(".u-owned").textContent = owned[u.id] ? "x" + owned[u.id] : "";
      b.querySelector(".u-cost").textContent = "Cost: " + fmt(c);
      b.disabled = state !== "playing" || coins < c;
      b.classList.toggle("affordable", state === "playing" && coins >= c);
    });

    wrap.classList.toggle("idle", state === "idle");
    bigLabel.textContent = state === "idle" ? "Click to start" : (state === "playing" ? "CLICK!" : "Time's up");
    big.disabled = state === "over";
  }

  function startRound() {
    state = "playing";
    startAt = lastTick = performance.now();
    msg.textContent = "Go go go!";
    again.hidden = true;
    timer = setInterval(tick, 100);
  }

  function tick() {
    var now = performance.now();
    var gain = perSec() * (now - lastTick) / 1000;
    lastTick = now;
    coins += gain;
    earned += gain;
    if (now - startAt >= ROUND_MS) { endRound(); return; }
    render();
  }

  function endRound() {
    clearInterval(timer);
    timer = null;
    state = "over";
    msg.textContent = "Time's up! You earned " + fmt(earned) + " coins with " + clicks + " clicks.";
    again.hidden = false;
    render();
    if (window.Leaderboard) window.Leaderboard.offer(Math.floor(earned));
  }

  function reset() {
    state = "idle";
    coins = earned = clicks = 0;
    owned = {};
    msg.textContent = INTRO;
    again.hidden = true;
    fx.innerHTML = "";
    render();
  }

  function buy(u, b) {
    if (state !== "playing") return;
    var c = cost(u);
    if (coins < c) return;
    coins -= c;
    owned[u.id] = (owned[u.id] || 0) + 1;
    b.classList.remove("bought");
    void b.offsetWidth; // restart the CSS animation
    b.classList.add("bought");
    render();
  }

  function spawnFloat(text, e) {
    var r = wrap.getBoundingClientRect();
    var x = e.detail > 0 ? e.clientX - r.left : r.width / 2;
    var y = e.detail > 0 ? e.clientY - r.top : r.height / 2;
    var s = document.createElement("span");
    s.className = "ck-float";
    s.textContent = text;
    s.style.left = (x + (Math.random() * 30 - 15)) + "px";
    s.style.top = y + "px";
    if (fx.children.length > 30) fx.removeChild(fx.firstChild);
    fx.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 900);
  }

  big.addEventListener("click", function (e) {
    if (state === "over") return;
    if (state === "idle") startRound();
    var n = perClick();
    coins += n;
    earned += n;
    clicks++;
    spawnFloat("+" + fmt(n), e);
    render();
  });

  again.addEventListener("click", reset);

  buildShop();
  reset();
})();
