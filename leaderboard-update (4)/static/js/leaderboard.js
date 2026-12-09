// Leaderboard widget shared by all games.
// Put <div id="leaderboard" data-game="arcade|classic|pong"></div> on a page.
// Games call window.Leaderboard.offer(score) when a run ends.
(function () {
  "use strict";

  var root = document.getElementById("leaderboard");
  if (!root) return;

  var game = root.dataset.game;
  var API = "/api/scores/" + encodeURIComponent(game);
  var NAME_KEY = "leaderboard-name";

  root.classList.add("leaderboard");

  var title = document.createElement("h2");
  title.textContent = "Top 10";

  var form = document.createElement("form");
  form.className = "leaderboard-form";
  form.hidden = true;
  form.autocomplete = "off";

  var msg = document.createElement("span");
  msg.className = "leaderboard-msg";

  var input = document.createElement("input");
  input.type = "text";
  input.maxLength = 12;
  input.placeholder = "Your name";
  input.setAttribute("aria-label", "Your name");

  var btn = document.createElement("button");
  btn.type = "submit";
  btn.textContent = "Save score";

  var skip = document.createElement("button");
  skip.type = "button";
  skip.textContent = "Skip";

  form.appendChild(msg);
  form.appendChild(input);
  form.appendChild(btn);
  form.appendChild(skip);

  var list = document.createElement("ol");
  list.className = "leaderboard-list";

  root.appendChild(title);
  root.appendChild(form);
  root.appendChild(list);

  // Typing a name must not reach the games' window-level key handlers
  // (they would block letters like A/D and restart the game on Space).
  ["keydown", "keyup", "keypress"].forEach(function (type) {
    form.addEventListener(type, function (e) { e.stopPropagation(); });
  });

  var pendingScore = 0;
  var pendingTime = null; // seconds
  var highlight = null;

  function fmtTime(ms) {
    if (ms === null || ms === undefined) return "-";
    var total = Math.floor(ms / 1000);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var ss = (s < 10 ? "0" : "") + s;
    if (h) return h + ":" + (m < 10 ? "0" : "") + m + ":" + ss;
    return m + ":" + ss;
  }

  function render(scores) {
    list.innerHTML = "";
    if (!scores || !scores.length) {
      var empty = document.createElement("li");
      empty.className = "leaderboard-empty";
      empty.textContent = "No scores yet. Be the first!";
      list.appendChild(empty);
      return;
    }
    scores.forEach(function (s) {
      var li = document.createElement("li");
      var name = document.createElement("span");
      name.className = "lb-name";
      name.textContent = s.name;
      var pts = document.createElement("span");
      pts.className = "lb-score";
      pts.textContent = s.score;
      var tm = document.createElement("span");
      tm.className = "lb-time";
      tm.textContent = fmtTime(s.time_ms);
      li.appendChild(name);
      li.appendChild(pts);
      li.appendChild(tm);
      if (highlight && s.name === highlight.name && s.score === highlight.score) {
        li.className = "lb-me";
        highlight = null; // only mark the first match
      }
      list.appendChild(li);
    });
  }

  function load() {
    return fetch(API)
      .then(function (r) { return r.json(); })
      .then(function (d) { render(d.scores); })
      .catch(function () {
        list.innerHTML = "";
        var li = document.createElement("li");
        li.className = "leaderboard-empty";
        li.textContent = "Leaderboard unavailable.";
        list.appendChild(li);
      });
  }

  function hideForm() {
    form.hidden = true;
    pendingScore = 0;
    pendingTime = null;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!pendingScore) return;
    var name = input.value.trim() || "Anonymous";
    try { localStorage.setItem(NAME_KEY, name); } catch (err) {}
    btn.disabled = true;
    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name, score: pendingScore, time: pendingTime })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || "Could not save");
        // Mirror the server's name cleanup so we can highlight the new row
        highlight = { name: name.replace(/[^\w .\-]/g, "").trim().slice(0, 12) || "Anonymous", score: pendingScore };
        render(res.d.scores);
        hideForm();
      })
      .catch(function (err) { msg.textContent = err.message + ". Try again."; })
      .then(function () { btn.disabled = false; });
  });

  skip.addEventListener("click", hideForm);

  window.Leaderboard = {
    // Show the "save your score" form for a finished run.
    // seconds = how long the run took (optional).
    offer: function (score, seconds) {
      score = Math.floor(Number(score) || 0);
      if (score <= 0) return;
      pendingScore = score;
      pendingTime = (typeof seconds === "number" && isFinite(seconds) && seconds >= 0) ? seconds : null;
      msg.textContent = "Your score: " + score +
        (pendingTime !== null ? "  |  Time: " + fmtTime(pendingTime * 1000) : "");
      try { input.value = localStorage.getItem(NAME_KEY) || input.value; } catch (err) {}
      form.hidden = false;
      load();
    },
    refresh: load
  };

  load();
})();
