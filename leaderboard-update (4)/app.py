import os
import re
import sqlite3

from flask import Flask, g, jsonify, render_template, request

app = Flask(__name__)

DB_PATH = os.path.join(app.root_path, "leaderboard.db")

# game slug -> display name
GAMES = {
    "arcade": "Arcade Breakout",
    "classic": "Classic Breakout",
    "pong": "Pong",
    "snake": "Snake",
    "clicker": "Click Rush",
}

MAX_SCORE = 1_000_000
MAX_TIME_MS = 24 * 60 * 60 * 1000  # one day
TOP_N = 10


# ---------- Database ----------
def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    with sqlite3.connect(DB_PATH) as db:
        db.execute(
            """CREATE TABLE IF NOT EXISTS scores (
                   id INTEGER PRIMARY KEY AUTOINCREMENT,
                   game TEXT NOT NULL,
                   name TEXT NOT NULL,
                   score INTEGER NOT NULL,
                   time_ms INTEGER,
                   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
               )"""
        )
        # Upgrade databases created before run times were recorded
        cols = [r[1] for r in db.execute("PRAGMA table_info(scores)")]
        if "time_ms" not in cols:
            db.execute("ALTER TABLE scores ADD COLUMN time_ms INTEGER")
        db.execute("CREATE INDEX IF NOT EXISTS idx_scores_game_score ON scores (game, score DESC)")


def top_scores(game, limit=TOP_N):
    rows = get_db().execute(
        "SELECT name, score, time_ms, created_at FROM scores WHERE game = ? "
        "ORDER BY score DESC, COALESCE(time_ms, 2000000000) ASC, created_at ASC LIMIT ?",
        (game, limit),
    ).fetchall()
    return [dict(r) for r in rows]


@app.template_filter("mmss")
def format_time(ms):
    """Milliseconds -> m:ss (or h:mm:ss); blank when there is no time."""
    if ms is None:
        return "-"
    total = int(ms) // 1000
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def clean_name(raw):
    name = re.sub(r"[^\w .\-]", "", str(raw or ""), flags=re.UNICODE).strip()
    return name[:12] or "Anonymous"


# ---------- Pages ----------
@app.route("/")
def home():
    return render_template("index.html")


@app.route("/about")
def about():
    return render_template("about.html")


@app.route("/game/arcade")
def game_arcade():
    return render_template("game_arcade.html")


@app.route("/game/classic")
def game_classic():
    return render_template("game_classic.html")


@app.route("/game/pong")
def game_pong():
    return render_template("game_pong.html")


@app.route("/game/snake")
def game_snake():
    return render_template("game_snake.html")


@app.route("/game/clicker")
def game_clicker():
    return render_template("game_clicker.html")


@app.route("/leaderboard")
def leaderboard():
    boards = [
        {"slug": slug, "title": title, "scores": top_scores(slug)}
        for slug, title in GAMES.items()
    ]
    return render_template("leaderboard.html", boards=boards)


# ---------- API ----------
@app.route("/api/scores/<game>", methods=["GET"])
def api_get_scores(game):
    if game not in GAMES:
        return jsonify(error="Unknown game"), 404
    return jsonify(game=game, scores=top_scores(game))


@app.route("/api/scores/<game>", methods=["POST"])
def api_post_score(game):
    if game not in GAMES:
        return jsonify(error="Unknown game"), 404

    data = request.get_json(silent=True) or {}
    try:
        score = int(data.get("score"))
    except (TypeError, ValueError):
        return jsonify(error="Score must be a number"), 400
    if score < 0 or score > MAX_SCORE:
        return jsonify(error="Score out of range"), 400

    # Run time in seconds is optional
    time_ms = None
    if data.get("time") is not None:
        try:
            time_ms = int(round(float(data["time"]) * 1000))
        except (TypeError, ValueError):
            return jsonify(error="Time must be a number"), 400
        if time_ms < 0 or time_ms > MAX_TIME_MS:
            return jsonify(error="Time out of range"), 400

    name = clean_name(data.get("name"))
    db = get_db()
    db.execute(
        "INSERT INTO scores (game, name, score, time_ms) VALUES (?, ?, ?, ?)",
        (game, name, score, time_ms),
    )
    db.commit()
    return jsonify(game=game, scores=top_scores(game)), 201


init_db()

if __name__ == "__main__":
    app.run(debug=True)
