// Pong: you (left) vs the computer (right). First to 7 wins.
(function () {
  "use strict";

  const canvas = document.getElementById("pong-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 800, H = 600;

  const WIN_SCORE = 7;
  const PADDLE_W = 14, PADDLE_H = 100;
  const PLAYER_SPEED = 8;
  const AI_SPEED = 5.2;
  const BALL_SIZE = 14;
  const START_SPEED = 6;
  const MAX_SPEED = 14;

  let runStart = 0;
  let state = "START"; // START, PLAYING, SCORED, OVER
  let playerScore = 0, aiScore = 0;
  let message = "";
  let resumeAt = 0;

  const player = { x: 24, y: H / 2 - PADDLE_H / 2, vy: 0, flash: 0 };
  const ai = { x: W - 24 - PADDLE_W, y: H / 2 - PADDLE_H / 2, vy: 0, flash: 0 };
  const ball = { x: W / 2, y: H / 2, dx: 0, dy: 0 };
  const keys = {};

  function serve(direction) {
    ball.x = W / 2;
    ball.y = H / 2;
    const angle = (Math.random() * 0.8 - 0.4); // radians off horizontal
    ball.dx = Math.cos(angle) * START_SPEED * direction;
    ball.dy = Math.sin(angle) * START_SPEED;
  }

  function newGame() {
    runStart = performance.now();
    playerScore = 0;
    aiScore = 0;
    player.y = H / 2 - PADDLE_H / 2;
    ai.y = H / 2 - PADDLE_H / 2;
    serve(Math.random() < 0.5 ? 1 : -1);
    state = "PLAYING";
  }

  function clampPaddle(p) {
    p.y = Math.max(0, Math.min(H - PADDLE_H, p.y));
  }

  function hitPaddle(p, towardRight) {
    const within =
      ball.x + BALL_SIZE / 2 > p.x &&
      ball.x - BALL_SIZE / 2 < p.x + PADDLE_W &&
      ball.y + BALL_SIZE / 2 > p.y &&
      ball.y - BALL_SIZE / 2 < p.y + PADDLE_H;
    if (!within) return;
    if (towardRight ? ball.dx > 0 : ball.dx < 0) return; // already moving away

    // Deflection: where the ball lands on the paddle sets the angle
    // (center = straight back, edges = sharp angle), and the paddle's own
    // movement adds spin so you can "slice" the ball.
    let rel = (ball.y - (p.y + PADDLE_H / 2)) / (PADDLE_H / 2); // -1..1
    rel = Math.max(-1, Math.min(1, rel));
    const speed = Math.min(MAX_SPEED, Math.hypot(ball.dx, ball.dy) * 1.06);
    const dir = towardRight ? 1 : -1;
    const angle = rel * (Math.PI / 3); // up to 60 degrees
    let vx = Math.cos(angle) * speed * dir;
    let vy = Math.sin(angle) * speed + p.vy * 0.35;

    // Rescale to keep the speed, and never let the ball go near-vertical
    const minX = speed * 0.35;
    let mag = Math.hypot(vx, vy) || 1;
    vx = (vx / mag) * speed;
    vy = (vy / mag) * speed;
    if (Math.abs(vx) < minX) {
      vx = minX * dir;
      vy = Math.sign(vy || 1) * Math.sqrt(Math.max(0, speed * speed - vx * vx));
    }
    ball.dx = vx;
    ball.dy = vy;
    ball.x = towardRight ? p.x + PADDLE_W + BALL_SIZE / 2 : p.x - BALL_SIZE / 2;
    p.flash = 8;
  }

  function update(now) {
    if (state === "SCORED") {
      if (now >= resumeAt) state = "PLAYING";
      return;
    }
    if (state !== "PLAYING") return;

    const playerPrev = player.y, aiPrev = ai.y;
    if (player.flash > 0) player.flash--;
    if (ai.flash > 0) ai.flash--;

    // Player
    if (keys["w"] || keys["arrowup"]) player.y -= PLAYER_SPEED;
    if (keys["s"] || keys["arrowdown"]) player.y += PLAYER_SPEED;
    clampPaddle(player);

    // AI: follows the ball with limited speed and a small dead zone
    const target = ball.y - PADDLE_H / 2;
    const diff = target - ai.y;
    if (ball.dx > 0 || Math.abs(diff) > 150) {
      if (Math.abs(diff) > 10) ai.y += Math.sign(diff) * Math.min(AI_SPEED, Math.abs(diff));
    }
    clampPaddle(ai);
    player.vy = player.y - playerPrev;
    ai.vy = ai.y - aiPrev;

    // Ball
    ball.x += ball.dx;
    ball.y += ball.dy;

    if (ball.y - BALL_SIZE / 2 <= 0) { ball.y = BALL_SIZE / 2; ball.dy = Math.abs(ball.dy); }
    if (ball.y + BALL_SIZE / 2 >= H) { ball.y = H - BALL_SIZE / 2; ball.dy = -Math.abs(ball.dy); }

    hitPaddle(player, true);
    hitPaddle(ai, false);

    // Scoring
    if (ball.x < -BALL_SIZE) {
      aiScore++;
      afterPoint(1);
    } else if (ball.x > W + BALL_SIZE) {
      playerScore++;
      afterPoint(-1);
    }
  }

  function afterPoint(nextDirection) {
    if (playerScore >= WIN_SCORE || aiScore >= WIN_SCORE) {
      state = "OVER";
      const won = playerScore >= WIN_SCORE;
      message = won ? "YOU WIN!" : "COMPUTER WINS";
      // Leaderboard score (wins only): 500 bonus + 100 per point of winning margin
      if (won && window.Leaderboard) {
        window.Leaderboard.offer(500 + (playerScore - aiScore) * 100, (performance.now() - runStart) / 1000);
      }
      return;
    }
    serve(nextDirection);
    state = "SCORED";
    resumeAt = performance.now() + 800;
  }

  // Input
  const GAME_KEYS = ["w", "s", "W", "S", "ArrowUp", "ArrowDown", " "];
  window.addEventListener("keydown", function (e) {
    if (GAME_KEYS.indexOf(e.key) !== -1) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (e.key === " " && (state === "START" || state === "OVER")) newGame();
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });

  function canvasY(clientY) {
    const r = canvas.getBoundingClientRect();
    return ((clientY - r.top) / r.height) * H;
  }
  function movePlayerTo(y) {
    player.y = y - PADDLE_H / 2;
    clampPaddle(player);
  }
  canvas.addEventListener("mousemove", function (e) {
    if (state === "PLAYING" || state === "SCORED") movePlayerTo(canvasY(e.clientY));
  });
  canvas.addEventListener("touchmove", function (e) {
    e.preventDefault();
    if (state === "PLAYING" || state === "SCORED") movePlayerTo(canvasY(e.touches[0].clientY));
  }, { passive: false });
  canvas.addEventListener("pointerdown", function () {
    if (state === "START" || state === "OVER") newGame();
  });

  // Drawing
  function text(str, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || "center";
    ctx.fillText(str, x, y);
  }

  function draw() {
    ctx.fillStyle = "#141821";
    ctx.fillRect(0, 0, W, H);

    // Center line
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    for (let y = 10; y < H; y += 30) ctx.fillRect(W / 2 - 2, y, 4, 16);

    // Paddles
    ctx.fillStyle = player.flash > 0 ? "#9fd0ff" : "#4a90e2";
    ctx.fillRect(player.x, player.y, PADDLE_W, PADDLE_H);
    ctx.fillStyle = ai.flash > 0 ? "#ffb3aa" : "#e67e73";
    ctx.fillRect(ai.x, ai.y, PADDLE_W, PADDLE_H);

    // Ball
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ball.x - BALL_SIZE / 2, ball.y - BALL_SIZE / 2, BALL_SIZE, BALL_SIZE);

    // Scores
    text(String(playerScore), W / 2 - 80, 70, "bold 56px Helvetica, Arial, sans-serif", "#ffffff");
    text(String(aiScore), W / 2 + 80, 70, "bold 56px Helvetica, Arial, sans-serif", "#ffffff");
    text("You", W / 2 - 80, 100, "16px Helvetica, Arial, sans-serif", "#4a90e2");
    text("CPU", W / 2 + 80, 100, "16px Helvetica, Arial, sans-serif", "#e67e73");

    if (state === "START") {
      text("PONG", W / 2, H / 2 - 20, "bold 64px Helvetica, Arial, sans-serif", "#f1c40f");
      text("Press SPACE or tap to Start", W / 2, H / 2 + 35, "26px Helvetica, Arial, sans-serif", "#ffffff");
      text("First to " + WIN_SCORE + " wins", W / 2, H / 2 + 70, "18px Helvetica, Arial, sans-serif", "rgb(210,210,225)");
    } else if (state === "OVER") {
      text(message, W / 2, H / 2 - 20, "bold 56px Helvetica, Arial, sans-serif", "#f1c40f");
      text("Press SPACE or tap to Play Again", W / 2, H / 2 + 35, "26px Helvetica, Arial, sans-serif", "#ffffff");
    }
  }

  // Fixed 60 FPS timestep
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(now - last, 250);
    last = now;
    while (acc >= STEP) { update(now); acc -= STEP; }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
