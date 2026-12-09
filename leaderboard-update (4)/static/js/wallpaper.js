// Wallpaper picker: choice is remembered across pages in this browser.
(function () {
  "use strict";

  var WALLPAPERS = [
    ["default", "Default"],
    ["sunset", "Sunset"],
    ["ocean", "Ocean"],
    ["forest", "Forest"],
    ["midnight", "Midnight Stars"],
    ["neon", "Neon Grid"],
    ["aurora", "Aurora"]
  ];
  var KEY = "site-wallpaper";

  function apply(name) {
    WALLPAPERS.forEach(function (w) { document.body.classList.remove("wp-" + w[0]); });
    document.body.classList.add("wp-" + name);
  }

  var saved = "default";
  try {
    var s = localStorage.getItem(KEY);
    if (s && WALLPAPERS.some(function (w) { return w[0] === s; })) saved = s;
  } catch (e) {}
  apply(saved);

  var box = document.createElement("div");
  box.className = "wallpaper-picker";

  var label = document.createElement("label");
  label.textContent = "Wallpaper: ";
  label.setAttribute("for", "wallpaper-select");

  var select = document.createElement("select");
  select.id = "wallpaper-select";
  WALLPAPERS.forEach(function (w) {
    var opt = document.createElement("option");
    opt.value = w[0];
    opt.textContent = w[1];
    if (w[0] === saved) opt.selected = true;
    select.appendChild(opt);
  });
  select.addEventListener("change", function () {
    apply(select.value);
    try { localStorage.setItem(KEY, select.value); } catch (e) {}
    select.blur(); // keep game keys (like Space) from toggling the dropdown
  });

  box.appendChild(label);
  box.appendChild(select);
  document.body.appendChild(box);
})();
