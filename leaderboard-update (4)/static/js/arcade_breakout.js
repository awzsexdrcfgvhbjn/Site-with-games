// Super Breakout Deluxe: Arcade Mode (browser port of game.py)
(function () {
  "use strict";

  const canvas = document.getElementById("breakout-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const W = 800;
  const H = 600;
  const STATIC_BASE = (canvas.dataset.staticBase || "/static").replace(/\/+$/, "");

  // Colors
  const BG_COLOR = "rgb(20,24,33)";
  const PADDLE_COLOR = "rgb(52,152,219)";
  const WHITE = "#ffffff";
  const GOLD = "rgb(241,196,15)";
  const BRICK_COLORS = [
    "rgb(155,89,182)",
    "rgb(142,68,173)",
    "rgb(108,52,131)",
    "rgb(187,143,206)",
    "rgb(232,218,239)",
  ];
  const POWERUP_COLORS = {
    WIDE: "rgb(52,152,219)",
    SLOW: "rgb(46,204,113)",
    LIFE: "rgb(231,76,60)",
    MULTI: "rgb(155,89,182)",
  };
  const POWERUP_LABELS = { WIDE: "W", SLOW: "S", LIFE: "+", MULTI: "2X" };

  // Music
  const TRACKS = {
    "1": ["Sunny Pixel Overworld", "01_Sunny_Pixel_Overworld.wav"],
    "2": ["Quiet Underground", "02_Quiet_Underground.wav"],
    "3": ["Moonlit Night", "03_Moonlit_Night.wav"],
    "4": ["Crystal Caverns", "04_Crystal_Caverns.wav"],
    "5": ["Adventure Boss", "05_Adventure_Boss.wav"],
  };
  let currentTrackName = "Sunny Pixel Overworld";
  let musicMuted = false;
  let music = null;
  let musicStarted = false; // browsers require a user gesture before audio

  function playMusic(filename, displayName) {
    currentTrackName = displayName;
    if (window.GameMusic) {
      // Shared player: uses the .wav if it loads, otherwise built-in music
      window.GameMusic.playFile(filename);
      window.GameMusic.setMuted(musicMuted);
      return;
    }
    try {
      if (music) music.pause();
      music = new Audio(STATIC_BASE + "/music/" + filename);
      music.loop = true;
      music.volume = musicMuted ? 0 : 0.45;
      const p = music.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {
      /* audio unavailable; game still works */
    }
  }

  function toggleMute() {
    musicMuted = !musicMuted;
    if (window.GameMusic) window.GameMusic.setMuted(musicMuted);
    if (music) music.volume = musicMuted ? 0 : 0.45;
  }

  function startMusicOnce() {
    if (musicStarted) return;
    musicStarted = true;
    playMusic(TRACKS["1"][1], TRACKS["1"][0]);
  }

  // Optional blurred, tinted background (static/images/bg.png)
  let bgCanvas = null;
  (function loadBackground() {
    const img = new Image();
    img.onload = function () {
      const small = document.createElement("canvas");
      small.width = W / 8;
      small.height = H / 8;
      const sctx = small.getContext("2d");
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(img, 0, 0, small.width, small.height);
      bgCanvas = document.createElement("canvas");
      bgCanvas.width = W;
      bgCanvas.height = H;
      const bctx = bgCanvas.getContext("2d");
      bctx.imageSmoothingEnabled = true;
      bctx.drawImage(small, 0, 0, W, H);
      bctx.fillStyle = "rgba(0,0,0,0.47)";
      bctx.fillRect(0, 0, W, H);
    };
    img.onerror = function () {};
    img.src = STATIC_BASE + "/images/bg.png";
  })();

  // Game state
  let score = 0;
  let lives = 3;
  let gameState = "START"; // START, PLAYING, GAMEOVER, WIN

  const PADDLE_BASE_WIDTH = 120;
  const paddle = { x: W / 2 - PADDLE_BASE_WIDTH / 2, y: H - 40, w: PADDLE_BASE_WIDTH, h: 15 };
  const PADDLE_SPEED = 9;

  const BALL_RADIUS = 9;
  const BASE_SPEED = 6;
  let balls = [];
  let powerups = [];
  let particles = [];
  let bricks = [];
  let wideUntil = 0; // timestamp in ms, 0 = inactive

  function resetBalls() {
    balls = [
      {
        x: paddle.x + paddle.w / 2,
        y: H - 60 + BALL_RADIUS,
        dx: BASE_SPEED * (Math.random() < 0.5 ? 1 : -1),
        dy: -BASE_SPEED,
      },
    ];
  }

  function createBricks() {
    const list = [];
    const rows = 5, cols = 10, bw = 70, bh = 20, pad = 8, top = 70;
    const left = (W - (cols * (bw + pad) - pad)) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        list.push({
          x: left + c * (bw + pad),
          y: top + r * (bh + pad),
          w: bw,
          h: bh,
          color: BRICK_COLORS[r % BRICK_COLORS.length],
        });
      }
    }
    return list;
  }

  function addParticles(x, y, color) {
    for (let i = 0; i < 10; i++) {
      particles.push({
        x: x,
        y: y,
        dx: Math.random() * 6 - 3,
        dy: Math.random() * 6 - 3,
        radius: 2 + Math.floor(Math.random() * 3),
        color: color,
        life: 15,
      });
    }
  }

  function overlapCircleRect(b, r) {
    // Ball treated as a bounding square, like the Pygame rect version
    return (
      b.x + BALL_RADIUS > r.x &&
      b.x - BALL_RADIUS < r.x + r.w &&
      b.y + BALL_RADIUS > r.y &&
      b.y - BALL_RADIUS < r.y + r.h
    );
  }

  let runStart = performance.now();

  function startGame() {
    runStart = performance.now();
    score = 0;
    lives = 3;
    bricks = createBricks();
    powerups = [];
    wideUntil = 0;
    paddle.w = PADDLE_BASE_WIDTH;
    paddle.x = W / 2 - paddle.w / 2;
    resetBalls();
    gameState = "PLAYING";
  }

  bricks = createBricks();

  // Input
  const keys = {};
  const GAME_KEYS = [" ", "ArrowLeft", "ArrowRight", "a", "d", "A", "D", "m", "M", "1", "2", "3", "4", "5"];

  window.addEventListener("keydown", function (e) {
    if (GAME_KEYS.indexOf(e.key) !== -1 && document.activeElement === document.body) {
      e.preventDefault();
    }
    keys[e.key.toLowerCase()] = true;

    startMusicOnce();

    if (TRACKS[e.key]) {
      playMusic(TRACKS[e.key][1], TRACKS[e.key][0]);
    } else if (e.key === "m" || e.key === "M") {
      toggleMute();
    }

    if (e.key === " " && gameState !== "PLAYING") {
      startGame();
    }
  });

  window.addEventListener("keyup", function (e) {
    keys[e.key.toLowerCase()] = false;
  });

  // Touch / mouse: drag over the canvas to move the paddle, tap to start
  function canvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * W;
  }
  function movePaddleTo(x) {
    paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
  }
  canvas.addEventListener("mousemove", function (e) {
    if (gameState === "PLAYING") movePaddleTo(canvasX(e.clientX));
  });
  canvas.addEventListener("touchmove", function (e) {
    e.preventDefault();
    if (gameState === "PLAYING") movePaddleTo(canvasX(e.touches[0].clientX));
  }, { passive: false });
  canvas.addEventListener("pointerdown", function () {
    startMusicOnce();
    if (gameState !== "PLAYING") startGame();
  });

  function endGame(state) {
    gameState = state;
    if (window.Leaderboard) window.Leaderboard.offer(score, (performance.now() - runStart) / 1000);
  }

  // Update
  function update(now) {
    if (gameState !== "PLAYING") return;

    if (wideUntil && now > wideUntil) {
      paddle.w = PADDLE_BASE_WIDTH;
      wideUntil = 0;
    }

    if ((keys["arrowleft"] || keys["a"]) && paddle.x > 0) paddle.x -= PADDLE_SPEED;
    if ((keys["arrowright"] || keys["d"]) && paddle.x + paddle.w < W) paddle.x += PADDLE_SPEED;
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

    for (let i = balls.length - 1; i >= 0; i--) {
      const ball = balls[i];
      ball.x += ball.dx;
      ball.y += ball.dy;

      // Walls
      if (ball.x - BALL_RADIUS <= 0) {
        ball.x = BALL_RADIUS;
        ball.dx = -ball.dx;
      }
      if (ball.x + BALL_RADIUS >= W) {
        ball.x = W - BALL_RADIUS;
        ball.dx = -ball.dx;
      }
      if (ball.y - BALL_RADIUS <= 0) {
        ball.y = BALL_RADIUS;
        ball.dy = -ball.dy;
      }

      // Paddle
      if (overlapCircleRect(ball, paddle) && ball.dy > 0) {
        const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        const angle = hitPos * (Math.PI / 3);
        const speed = Math.hypot(ball.dx, ball.dy);
        ball.dx = speed * Math.sin(angle);
        ball.dy = -speed * Math.cos(angle);
      }

      // Bricks
      for (let j = 0; j < bricks.length; j++) {
        const brick = bricks[j];
        if (overlapCircleRect(ball, brick)) {
          addParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color);

          if (Math.random() < 0.3) {
            const types = ["WIDE", "SLOW", "LIFE", "MULTI"];
            powerups.push({
              x: brick.x + brick.w / 2 - 12,
              y: brick.y + brick.h / 2,
              w: 24,
              h: 24,
              type: types[Math.floor(Math.random() * types.length)],
            });
          }

          bricks.splice(j, 1);
          ball.dy = -ball.dy;
          score += 10;
          break;
        }
      }

      // Bottom
      if (ball.y + BALL_RADIUS >= H) {
        balls.splice(i, 1);
      }
    }

    if (balls.length === 0) {
      lives -= 1;
      if (lives <= 0) {
        endGame("GAMEOVER");
      } else {
        resetBalls();
      }
    }

    // Power-ups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.y += 4;
      const hit =
        p.x < paddle.x + paddle.w &&
        p.x + p.w > paddle.x &&
        p.y < paddle.y + paddle.h &&
        p.y + p.h > paddle.y;
      if (hit) {
        if (p.type === "WIDE") {
          paddle.w = 180;
          wideUntil = now + 8000;
        } else if (p.type === "SLOW") {
          balls.forEach(function (b) {
            if (Math.hypot(b.dx, b.dy) > 4) {
              b.dx *= 0.85;
              b.dy *= 0.85;
            }
          });
        } else if (p.type === "LIFE") {
          lives += 1;
        } else if (p.type === "MULTI") {
          const extra = balls.map(function (b) {
            return { x: b.x, y: b.y, dx: -b.dx, dy: b.dy };
          });
          balls = balls.concat(extra);
        }
        powerups.splice(i, 1);
      } else if (p.y > H) {
        powerups.splice(i, 1);
      }
    }

    if (bricks.length === 0) endGame("WIN");
  }

  // Drawing
  function roundRect(x, y, w, h, r, fill) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function centerText(text, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(text, W / 2, y);
  }

  function draw(now) {
    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0);
    } else {
      ctx.fillStyle = BG_COLOR;
      ctx.fillRect(0, 0, W, H);
    }

    bricks.forEach(function (b) {
      roundRect(b.x, b.y, b.w, b.h, 3, b.color);
    });

    powerups.forEach(function (p) {
      roundRect(p.x, p.y, p.w, p.h, 4, POWERUP_COLORS[p.type]);
      ctx.font = "bold 16px Helvetica, Arial, sans-serif";
      ctx.fillStyle = WHITE;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(POWERUP_LABELS[p.type], p.x + p.w / 2, p.y + p.h / 2);
    });
    ctx.textBaseline = "alphabetic";

    roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 5, PADDLE_COLOR);

    balls.forEach(function (b) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = WHITE;
      ctx.fill();
    });

    // Particles (advance and draw)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.dx;
      p.y += p.dy;
      p.life -= 1;
      if (p.life <= 0) {
        particles.splice(i, 1);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
    }

    // HUD
    ctx.font = "28px Helvetica, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = WHITE;
    ctx.fillText("Score: " + score, 20, 38);
    ctx.textAlign = "right";
    ctx.fillText("Lives: " + lives, W - 20, 38);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgb(155,89,182)";
    ctx.fillText("Balls: " + balls.length, W / 2, 38);

    ctx.font = "bold 16px Helvetica, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgb(210,210,225)";
    const status = musicMuted ? "MUTED" : currentTrackName;
    ctx.fillText("Music: " + status + "  |  1-5 change  |  M mute", 20, H - 10);

    if (wideUntil) {
      const left = Math.max(0, Math.floor((wideUntil - now) / 1000));
      ctx.fillStyle = PADDLE_COLOR;
      ctx.fillText("WIDE PADDLE: " + left + "s", 20, 66);
    }

    if (gameState === "START") {
      centerText("SUPER BREAKOUT", H / 2, "bold 50px Helvetica, Arial, sans-serif", GOLD);
      centerText("Press SPACE or tap to Start", H / 2 + 50, "28px Helvetica, Arial, sans-serif", WHITE);
    } else if (gameState === "GAMEOVER") {
      centerText("GAME OVER", H / 2, "bold 50px Helvetica, Arial, sans-serif", WHITE);
      centerText("Press SPACE or tap to Restart", H / 2 + 50, "28px Helvetica, Arial, sans-serif", WHITE);
    } else if (gameState === "WIN") {
      centerText("YOU WIN!", H / 2, "bold 50px Helvetica, Arial, sans-serif", GOLD);
      centerText("Press SPACE or tap to Play Again", H / 2 + 50, "28px Helvetica, Arial, sans-serif", WHITE);
    }
  }

  // Fixed 60 FPS timestep so speed matches the Pygame version on any display
  const STEP = 1000 / 60;
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    acc += Math.min(now - last, 250);
    last = now;
    while (acc >= STEP) {
      update(now);
      acc -= STEP;
    }
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
