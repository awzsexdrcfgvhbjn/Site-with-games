// Shared background music for all games.
// Tries the real tracks in static/music/*.wav first. If a file is missing or
// can't be decoded, it falls back to a built-in chiptune version generated with
// the Web Audio API, so there is always music. Keys 1-5 switch tracks, M mutes.
// Audio only starts after the first key press or tap (browser autoplay rules).
//
// Options (data attributes on the <script> tag):
//   data-static-base  URL of the static folder (from url_for)
//   data-keys="off"   don't listen for keys/taps; the game calls GameMusic itself
(function () {
  "use strict";

  var script = document.currentScript;
  var BASE = ((script && script.dataset.staticBase) || "/static").replace(/\/+$/, "");
  var AUTO_KEYS = !(script && script.dataset.keys === "off");

  var FILE_VOLUME = 0.45;
  var SYNTH_VOLUME = 0.35;

  var TRACKS = {
    "1": { name: "Sunny Pixel Overworld", file: "01_Sunny_Pixel_Overworld.wav",
      synth: { bpm: 140, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3],
               lead: "square", leadVol: 0.10, density: 0.8, bassSteps: [0, 4], seed: 11 } },
    "2": { name: "Quiet Underground", file: "02_Quiet_Underground.wav",
      synth: { bpm: 88, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4],
               lead: "triangle", leadVol: 0.22, density: 0.45, bassSteps: [0], seed: 22 } },
    "3": { name: "Moonlit Night", file: "03_Moonlit_Night.wav",
      synth: { bpm: 100, root: 62, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 0, 4],
               lead: "sine", leadVol: 0.28, density: 0.55, bassSteps: [0, 4], seed: 33 } },
    "4": { name: "Crystal Caverns", file: "04_Crystal_Caverns.wav",
      synth: { bpm: 112, root: 64, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 4, 3],
               lead: "triangle", leadVol: 0.2, density: 0.7, bassSteps: [0, 4], seed: 44, lift: true } },
    "5": { name: "Adventure Boss", file: "05_Adventure_Boss.wav",
      synth: { bpm: 160, root: 52, scale: [0, 1, 4, 5, 7, 8, 11], prog: [0, 0, 5, 4],
               lead: "sawtooth", leadVol: 0.07, density: 0.85, bassSteps: [0, 2, 4, 6], seed: 55 } }
  };

  var current = "1";
  var muted = false;
  var token = 0;          // bumped on every track change so stale callbacks do nothing
  var audio = null;       // HTMLAudioElement for the .wav file
  var ctx = null, master = null, timer = null, nextTime = 0, stepIndex = 0, synthKey = null;
  var label = document.getElementById("music-status");

  function updateLabel() {
    if (label) label.textContent = muted ? "MUTED" : TRACKS[current].name;
  }

  function applyVolume() {
    if (audio) audio.volume = muted ? 0 : FILE_VOLUME;
    if (master) master.gain.value = muted ? 0 : SYNTH_VOLUME;
  }

  // ---------- built-in synth ----------
  function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function seeded(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function scaleNote(t, degree) {
    var n = t.scale.length;
    var oct = Math.floor(degree / n);
    var idx = ((degree % n) + n) % n;
    return t.root + t.scale[idx] + 12 * oct;
  }

  function tone(freq, time, dur, type, vol) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(master);
    o.start(time);
    o.stop(time + dur + 0.02);
  }

  var MELODY_OFFSETS = [0, 2, 4, 2, 7, 4, 9, 5];

  function scheduleStep(t, idx, time, stepDur) {
    var bar = Math.floor(idx / 8) % t.prog.length;
    var inBar = idx % 8;
    var chord = t.prog[bar];
    if (t.bassSteps.indexOf(inBar) !== -1) {
      tone(midiFreq(scaleNote(t, chord) - 12), time, stepDur * 1.8, "triangle", 0.5);
    }
    var r = seeded(t.seed + bar * 97 + inBar * 13);
    if (r() < t.density) {
      var degree = chord + MELODY_OFFSETS[Math.floor(r() * MELODY_OFFSETS.length)];
      var note = scaleNote(t, degree) + (t.lift ? 12 : 0);
      tone(midiFreq(note), time, stepDur * 0.9, t.lead, t.leadVol);
    }
  }

  function stopSynth() {
    if (timer) { clearInterval(timer); timer = null; }
    synthKey = null;
  }

  function startSynth(key) {
    var t = TRACKS[key].synth;
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
    } catch (e) { return; }
    stopSynth();
    synthKey = key;
    applyVolume();
    stepIndex = 0;
    nextTime = ctx.currentTime + 0.05;
    var stepDur = 60 / t.bpm / 2; // eighth notes
    timer = setInterval(function () {
      while (nextTime < ctx.currentTime + 0.2) {
        scheduleStep(t, stepIndex, nextTime, stepDur);
        nextTime += stepDur;
        stepIndex++;
      }
    }, 30);
  }

  // ---------- playback ----------
  function stopAll() {
    token++;
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    stopSynth();
  }

  function play(key) {
    if (!TRACKS[key]) return;
    current = key;
    stopAll();
    var my = token;
    updateLabel();

    var a;
    try { a = new Audio(BASE + "/music/" + TRACKS[key].file); }
    catch (e) { startSynth(key); return; }
    audio = a;
    a.loop = true;
    a.volume = muted ? 0 : FILE_VOLUME;

    function fallback() {
      if (my !== token || synthKey !== null) return;
      if (audio === a) { try { a.pause(); } catch (e) {} audio = null; }
      startSynth(key);
    }
    a.addEventListener("error", fallback);
    var p;
    try { p = a.play(); } catch (e) { fallback(); return; }
    if (p && p.catch) {
      p.catch(function (err) {
        if (err && err.name === "NotAllowedError") return; // needs a user gesture
        fallback();
      });
    }
    // File never started loading (e.g. 404 that didn't raise an error)
    setTimeout(function () {
      if (my === token && audio === a && a.paused && a.readyState === 0) fallback();
    }, 2000);
  }

  function setMuted(v) {
    muted = !!v;
    applyVolume();
    updateLabel();
  }

  function keyForFile(filename) {
    for (var k in TRACKS) if (TRACKS[k].file === filename) return k;
    return null;
  }

  window.GameMusic = {
    play: play,
    playFile: function (filename) { var k = keyForFile(filename); if (k) play(k); },
    setMuted: setMuted,
    toggleMute: function () { setMuted(!muted); },
    usingBuiltIn: function () { return synthKey !== null; }
  };

  if (AUTO_KEYS) {
    var started = false;
    var startOnce = function () {
      if (started) return;
      started = true;
      play(current);
    };
    window.addEventListener("keydown", function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      startOnce();
      if (TRACKS[e.key]) play(e.key);
      else if (e.key === "m" || e.key === "M") setMuted(!muted);
    });
    window.addEventListener("pointerdown", startOnce);
  }

  updateLabel();
})();
