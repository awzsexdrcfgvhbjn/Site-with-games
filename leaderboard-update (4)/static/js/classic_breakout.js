// Classic Breakout: one ball, colored rows, 3 lives, ball speeds up as you go.
(function () {
  "use strict";

  const canvas = document.getElementById("classic-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 800, H = 600;

  const ROWS = 8, COLS = 14;
  const BRICK_H = 20, BRICK_GAP = 4, TOP = 80;
  const BRICK_W = (W - 40 - (COLS - 1) * BRICK_GAP) / COLS;
  const LEFT = 20;
  // Classic color bands: red, orange, yellow, green (two rows each)
  const ROW_COLORS = ["#e74c3c", "#e74c3c", "#e67e22", "#e67e22", "#f1c40f", "#f1c40f", "#2ecc71", "#2ecc71"];
  const ROW_POINTS = [7, 7, 5, 5, 3, 3, 1, 1];

  const PADDLE_W = 100, PADDLE_H = 14, PADDLE_Y = H - 36, PADDLE_SPEED = 9;
  const BALL_R = 8;
  const START_SPEED = 5.5, MAX_SPEED = 11;

  let runStart = 0;
  let state = "START"; // START, READY (ball on paddle), PLAYING, GAMEOVER, WIN
  let score = 0, lives = 3, hits = 0;
  let bricks = [];
  const paddle = { x: W / 2 - PADDLE_W / 2, w: PADDLE_W };
  const ball = { x: 0, y: 0, dx: 0, dy: 0, speed: START_SPEED };
  const keys = {};

  function makeBricks() {
    const list = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        list.push({
          x: LEFT + c * (BRICK_W + BRICK_GAP),
          y: TOP + r * (BRICK_H + BRICK_GAP),
          w: BRICK_W, h: BRICK_H, row: r
        });
      }
    }
    return list;
  }

  function placeBallOnPaddle() {
    ball.x = paddle.x + paddle.w / 2;
    ball.y = PADDLE_Y - BALL_R - 1;
    ball.dx = 0;
    ball.dy = 0;
  }

  function newGame() {
    runStart = performance.now();
    score = 0; lives = 3; hits = 0;
    bricks = makeBricks();
    ball.speed = START_SPEED;
    paddle.x = W / 2 - paddle.w / 2;
    placeBallOnPaddle();
    state = "READY";
  }

  function launch() {
    const angle = (Math.random() * 0.8 - 0.4); // slight random angle
    ball.dx = Math.sin(angle) * ball.speed;
    ball.dy = -Math.cos(angle) * ball.speed;
    state = "PLAYING";
  }

  function setSpeed(s) {
    ball.speed = Math.min(MAX_SPEED, s);
    const m = Math.hypot(ball.dx, ball.dy) || 1;
    ball.dx = (ball.dx / m) * ball.speed;
    ball.dy = (ball.dy / m) * ball.speed;
  }

  function action() {
    if (state === "START" || state === "GAMEOVER" || state === "WIN") newGame();
    else if (state === "READY") launch();
  }

  // Input
  const GAME_KEYS = ["ArrowLeft", "ArrowRight", "a", "d", "A", "D", " "];
  window.addEventListener("keydown", function (e) {
    if (GAME_KEYS.indexOf(e.key) !== -1) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (e.key === " ") action();
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });

  function canvasX(clientX) {
    const r = canvas.getBoundingClientRect();
    return ((clientX - r.left) / r.width) * W;
  }
  function movePaddleTo(x) {
    paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
  }
  canvas.addEventListener("mousemove", function (e) {
    if (state === "READY" || state === "PLAYING") movePaddleTo(canvasX(e.clientX));
  });
  canvas.addEventListener("touchmove", function (e) {
    e.preventDefault();
    if (state === "READY" || state === "PLAYING") movePaddleTo(canvasX(e.touches[0].clientX));
  }, { passive: false });
  canvas.addEventListener("pointerdown", action);

  function endGame(next) {
    state = next;
    if (window.Leaderboard) window.Leaderboard.offer(score, (performance.now() - runStart) / 1000);
  }

  function loseLife() {
    lives--;
    if (lives <= 0) {
      endGame("GAMEOVER");
    } else {
      placeBallOnPaddle();
      state = "READY";
    }
  }

  function update() {
    if (state !== "READY" && state !== "PLAYING") return;

    if ((keys["arrowleft"] || keys["a"]) && paddle.x > 0) paddle.x -= PADDLE_SPEED;
    if ((keys["arrowright"] || keys["d"]) && paddle.x + paddle.w < W) paddle.x += PADDLE_SPEED;
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

    if (state === "READY") {
      placeBallOnPaddle();
      return;
    }

    ball.x += ball.dx;
    ball.y += ball.dy;

    // Walls and ceiling
    if (ball.x - BALL_R <= 0) { ball.x = BALL_R; ball.dx = Math.abs(ball.dx); }
    if (ball.x + BALL_R >= W) { ball.x = W - BALL_R; ball.dx = -Math.abs(ball.dx); }
    if (ball.y - BALL_R <= 0) { ball.y = BALL_R; ball.dy = Math.abs(ball.dy); }

    // Paddle: hit position sets the angle
    if (ball.dy > 0 &&
        ball.y + BALL_R >= PADDLE_Y && ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
        ball.x + BALL_R >= paddle.x && ball.x - BALL_R <= paddle.x + paddle.w) {
      const rel = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const angle = Math.max(-1, Math.min(1, rel)) * (Math.PI / 3);
      ball.dx = Math.sin(angle) * ball.speed;
      ball.dy = -Math.cos(angle) * ball.speed;
      ball.y = PADDLE_Y - BALL_R;
    }

    // Bricks
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      if (ball.x + BALL_R > b.x && ball.x - BALL_R < b.x + b.w &&
          ball.y + BALL_R > b.y && ball.y - BALL_R < b.y + b.h) {
        // Bounce on the side with the smaller overlap
        const overlapX = Math.min(ball.x + BALL_R - b.x, b.x + b.w - (ball.x - BALL_R));
        const overlapY = Math.min(ball.y + BALL_R - b.y, b.y + b.h - (ball.y - BALL_R));
        if (overlapX < overlapY) ball.dx = -ball.dx;
        else ball.dy = -ball.dy;

        score += ROW_POINTS[b.row];
        bricks.splice(i, 1);
        hits++;
        // Speed up a little every 8 bricks, and when reaching the top rows
        if (hits % 8 === 0) setSpeed(ball.speed + 0.5);
        break;
      }
    }

    if (ball.y - BALL_R > H) loseLife();
    if (bricks.length === 0) endGame("WIN");
  }

  // Drawing
  function text(str, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || "center";
    ctx.fillText(str, x, y);
  }

  function draw() {
    ctx.fillStyle = "#101522";
    ctx.fillRect(0, 0, W, H);

    bricks.forEach(function (b) {
      ctx.fillStyle = ROW_COLORS[b.row];
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });

    ctx.fillStyle = "#ecf0f1";
    ctx.fillRect(paddle.x, PADDLE_Y, paddle.w, PADDLE_H);

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    text("Score: " + score, 20, 40, "bold 26px Helvetica, Arial, sans-serif", "#ffffff", "left");
    text("Lives: " + lives, W - 20, 40, "bold 26px Helvetica, Arial, sans-serif", "#ffffff", "right");

    if (state === "START") {
      text("CLASSIC BREAKOUT", W / 2, H / 2 + 60, "bold 48px Helvetica, Arial, sans-serif", "#f1c40f");
      text("Press SPACE or tap to Start", W / 2, H / 2 + 105, "24px Helvetica, Arial, sans-serif", "#ffffff");
    } else if (state === "READY") {
      text("Press SPACE or tap to launch the ball", W / 2, H / 2 + 80, "22px Helvetica, Arial, sans-serif", "#ffffff");
    } else if (state === "GAMEOVER") {
      text("GAME OVER", W / 2, H / 2 + 60, "bold 52px Helvetica, Arial, sans-serif", "#ffffff");
      text("Press SPACE or tap to Restart", W / 2, H / 2 + 105, "24px Helvetica, Arial, sans-serif", "#ffffff");
    } else if (state === "WIN") {
      text("YOU WIN!", W / 2, H / 2 + 60, "bold 52px Helvetica, Arial, sans-serif", "#f1c40f");
      text("Press SPACE or tap to Play Again", W / 2, H / 2 + 105, "24px Helvetica, Arial, sans-serif", "#ffffff");
    }
  }

  // Fixed 60 FPS timestep
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(now - last, 250);
    last = now;
    while (acc >= STEP) { update(); acc -= STEP; }
    draw();
    requestAnimationFrame(frame);
  }
  bricks = makeBricks();
  placeBallOnPaddle();
  requestAnimationFrame(frame);
})();
