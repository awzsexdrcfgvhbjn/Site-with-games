// Snake: eat apples to grow; don't hit the walls or yourself.
(function () {
  "use strict";

  const canvas = document.getElementById("snake-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 800, H = 600, CELL = 20;
  const COLS = W / CELL, ROWS = H / CELL;
  const START_LEN = 4, START_STEP = 130, MIN_STEP = 60, POINTS = 10;

  let state = "START"; // START, PLAYING, GAMEOVER, WIN
  let snake = [], dir = { x: 1, y: 0 }, queue = [], food = null;
  let score = 0, best = 0, eaten = 0, stepMs = START_STEP, acc = 0, runStart = 0;
  let pops = []; // expanding rings where apples were eaten

  function placeFood() {
    const taken = new Set(snake.map(function (s) { return s.x + "," + s.y; }));
    const free = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!taken.has(x + "," + y)) free.push({ x: x, y: y });
      }
    }
    if (!free.length) { food = null; return false; }
    food = free[Math.floor(Math.random() * free.length)];
    return true;
  }

  function newGame() {
    const cx = Math.floor(COLS / 2), cy = Math.floor(ROWS / 2);
    snake = [];
    for (let i = 0; i < START_LEN; i++) snake.push({ x: cx - i, y: cy });
    dir = { x: 1, y: 0 };
    queue = [];
    score = 0; eaten = 0; acc = 0; pops = [];
    stepMs = START_STEP;
    placeFood();
    runStart = performance.now();
    state = "PLAYING";
  }

  function finish(next) {
    state = next;
    if (score > best) best = score;
    if (window.Leaderboard) {
      window.Leaderboard.offer(score, (performance.now() - runStart) / 1000);
    }
  }

  function turn(dx, dy) {
    // Compare against the last queued turn so quick double-taps work
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (dx === last.x && dy === last.y) return;
    if (dx === -last.x && dy === -last.y) return; // no U-turns
    if (queue.length < 2) queue.push({ x: dx, y: dy });
  }

  function step() {
    if (queue.length) dir = queue.shift();
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) return finish("GAMEOVER");

    const eating = food && head.x === food.x && head.y === food.y;
    // The tail moves out of the way unless we are growing
    const body = eating ? snake : snake.slice(0, -1);
    for (let i = 0; i < body.length; i++) {
      if (body[i].x === head.x && body[i].y === head.y) return finish("GAMEOVER");
    }

    snake.unshift(head);
    if (eating) {
      score += POINTS;
      eaten++;
      pops.push({ x: head.x, y: head.y, t: performance.now() });
      stepMs = Math.max(MIN_STEP, START_STEP - Math.floor(eaten / 3) * 5);
      if (!placeFood()) finish("WIN");
    } else {
      snake.pop();
    }
  }

  // ---------- Input ----------
  const KEYMAP = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0]
  };

  window.addEventListener("keydown", function (e) {
    const k = KEYMAP[e.key];
    if (k || e.key === " ") e.preventDefault();
    if (k && state === "PLAYING") turn(k[0], k[1]);
    else if (e.key === " " && state !== "PLAYING") newGame();
  });

  canvas.addEventListener("pointerdown", function () {
    if (state !== "PLAYING") newGame();
  });

  // Swipe to steer on touch screens
  let touchStart = null;
  canvas.addEventListener("touchstart", function (e) {
    const t = e.touches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  canvas.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
  canvas.addEventListener("touchend", function (e) {
    if (!touchStart || state !== "PLAYING") return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0);
    else turn(0, dy > 0 ? 1 : -1);
  });

  // ---------- Drawing ----------
  function rr(x, y, w, h, r, fill) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function text(str, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || "center";
    ctx.fillText(str, x, y);
  }

  function overlay(title, sub, color, hint) {
    ctx.fillStyle = "rgba(10,14,24,0.62)";
    ctx.fillRect(0, 0, W, H);
    text(title, W / 2, H / 2 - 10, "bold 56px Helvetica, Arial, sans-serif", color);
    text(sub, W / 2, H / 2 + 40, "26px Helvetica, Arial, sans-serif", "#ffffff");
    if (hint) text(hint, W / 2, H / 2 + 75, "18px Helvetica, Arial, sans-serif", "rgb(210,210,225)");
  }

  function draw(now) {
    // Checkerboard
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        ctx.fillStyle = (x + y) % 2 ? "#121827" : "#0f1420";
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // Apple (pulsing)
    if (food) {
      const cx = food.x * CELL + CELL / 2, cy = food.y * CELL + CELL / 2;
      const r = CELL * 0.36 + Math.sin(now / 180) * 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(231,76,60,0.25)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = "#e74c3c";
      ctx.fill();
      rr(cx - 1, cy - r - 4, 2, 5, 1, "#8d6e3f");
    }

    // Eaten-apple rings
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const age = (now - p.t) / 350;
      if (age >= 1) { pops.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(p.x * CELL + CELL / 2, p.y * CELL + CELL / 2, CELL * (0.5 + age * 1.6), 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,224,138," + (1 - age) + ")";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Snake (tail to head so the head is on top)
    const dead = state === "GAMEOVER";
    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i];
      const t = i / Math.max(1, snake.length - 1);
      const color = i === 0
        ? (dead ? "#e74c3c" : "#7dffb0")
        : "hsl(" + (dead ? 5 : 140 - t * 20) + ", 62%, " + (52 - t * 18) + "%)";
      rr(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2, i === 0 ? 8 : 5, color);
    }
    if (snake.length) {
      const h = snake[0];
      const cx = h.x * CELL + CELL / 2, cy = h.y * CELL + CELL / 2;
      const px = -dir.y, py = dir.x; // perpendicular to heading
      [-1, 1].forEach(function (side) {
        const ex = cx + dir.x * 4 + px * side * 4, ey = cy + dir.y * 4 + py * side * 4;
        ctx.beginPath(); ctx.arc(ex, ey, 2.6, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
        ctx.beginPath(); ctx.arc(ex + dir.x, ey + dir.y, 1.2, 0, Math.PI * 2); ctx.fillStyle = "#111"; ctx.fill();
      });
    }

    // HUD
    const font = "bold 24px Helvetica, Arial, sans-serif";
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 4;
    text("Score: " + score, 16, 34, font, "#ffffff", "left");
    text("Best: " + best, W - 16, 34, font, "#f1c40f", "right");
    ctx.restore();

    if (state === "START") {
      overlay("SNAKE", "Press SPACE or tap to Start", "#2ecc71", "Arrow keys / WASD to steer, or swipe");
    } else if (state === "GAMEOVER") {
      overlay("GAME OVER", "Press SPACE or tap to Restart", "#ffffff", "Score: " + score);
    } else if (state === "WIN") {
      overlay("YOU FILLED THE BOARD!", "Press SPACE or tap to Play Again", "#f1c40f", "Score: " + score);
    }
  }

  // ---------- Loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(now - last, 250);
    last = now;
    if (state === "PLAYING") {
      acc += dt;
      while (acc >= stepMs && state === "PLAYING") {
        acc -= stepMs;
        step();
      }
    }
    draw(now);
    requestAnimationFrame(frame);
  }
  snake = [{ x: 20, y: 15 }, { x: 19, y: 15 }, { x: 18, y: 15 }, { x: 17, y: 15 }];
  placeFood();
  requestAnimationFrame(frame);
})();
