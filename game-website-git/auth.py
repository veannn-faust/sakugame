"""
SakuGame - Authentication & User System (Tahap 4)
Handles: registration, login, sessions, streaks, XP, achievements, notifications, rate limiting
"""
import json
import os
import re
import secrets
import string
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Blueprint, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash

# ── Paths ──
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
USERS_FILE = os.path.join(BASE_DIR, "users.json")
SESSIONS_FILE = os.path.join(BASE_DIR, "sessions.json")
PLAYERS_FILE = os.path.join(BASE_DIR, "players.json")
SCORES_FILE = os.path.join(BASE_DIR, "scores.json")

# ── Config ──
USERNAME_RE = re.compile(r'^[a-zA-Z0-9_]{3,16}$')
MIN_PASSWORD_LEN = 6
MAX_FAILED_LOGINS = 5
MAX_IP_FAILED_LOGINS = 10
LOGIN_WINDOW_SEC = 600  # 10 minutes
REGISTER_WINDOW_SEC = 600  # 10 minutes
MAX_REGISTER_PER_IP = 10
RECOVER_WINDOW_SEC = 600  # 10 minutes
MAX_RECOVER_PER_IP = 5
SKOR_MAX = 2000
SCORE_RATE_LIMIT = 5  # per user per minute
MIN_GAME_DURATIONS = {
    "tic-tac-toe": 10,
    "tebak-kata": 15,
    "memory-card": 15,
    "space-shooter": 15,
}

RESERVED_NAMES = {
    "admin", "system", "root", "mod", "moderator", "administra",
    "server", "api", "null", "undefined", "guest", "tamu", "sakugame"
}

PROFANITY_LIST = [
    "anjing", "anjg", "anj", "bangsat", "bgsat", "bgst", "kontol", "kntl", "memek", "mmk",
    "ngentot", "ngntd", "ngntot", "tai", "t*i", "fuck", "fck", "shit", "sht", "bitch",
    "btch", "asshole", "dick", "dik", "pussy", "pssy", "bastard", "bstrd", "damn",
    "hell", "crap", "slut", "whore", "idiot", "stupid", "moron", "retard",
]

# ── Achievement definitions ──
ACHIEVEMENTS = {
    "first_play": {"name": "🎮 Pertama Kali", "desc": "Main game pertamamu", "req": "Mainkan minimal 1 game apa saja"},
    "all_games": {"name": "🌟 Semua Game", "desc": "Main semua game", "req": "Mainkan keempat game yang tersedia"},
    "streak_3": {"name": "🔥 3 Hari", "desc": "Streak 3 hari berturut-turut", "req": "Pertahankan streak main selama 3 hari"},
    "streak_7": {"name": "🔥 7 Hari", "desc": "Streak 7 hari berturut-turut", "req": "Pertahankan streak main selama 7 hari"},
    "streak_30": {"name": "🔥 30 Hari", "desc": "Streak 30 hari berturut-turut", "req": "Pertahankan streak main selama 30 hari"},
    "score_100": {"name": "💯 Centurion", "desc": "Capai skor 100", "req": "Raih skor minimal 100 di game apapun"},
    "score_500": {"name": "🏆 Legenda Skor", "desc": "Capai skor 500", "req": "Raih skor minimal 500 di game apapun"},
    "new_record": {"name": "🥇 Rekor Baru", "desc": "Pecahkan rekor sendiri", "req": "Pecahkan skor rekor pribadimu sebelumnya"},
    "champion_1": {"name": "👑 Juara 1", "desc": "Jadi juara 1 di leaderboard", "req": "Raih posisi nomor 1 di leaderboard game"},
    "games_10": {"name": "🎯 Pemain Aktif", "desc": "Main 10 game", "req": "Selesaikan total 10 sesi permainan"},
    "games_50": {"name": "⚡ Veteran", "desc": "Main 50 game", "req": "Selesaikan total 50 sesi permainan"},
    "daily_5": {"name": "📅 Rutin", "desc": "Selesaikan 5 tantangan harian", "req": "Selesaikan 5 tantangan harian berbeda"},
}

# ── Level titles ──
LEVEL_TITLES = [
    (0, "Pemula"), (5, "Petualang"), (10, "Jagoan"), (20, "Ahli"), (30, "Legenda"),
]

# ── WIB timezone ──
WIB = timezone(timedelta(hours=7))


def now_wib():
    return datetime.now(WIB)


def today_wib_str():
    return now_wib().strftime("%Y-%m-%d")


def yesterday_wib_str():
    return (now_wib() - timedelta(days=1)).strftime("%Y-%m-%d")


# ════════════════════════════════════════════════
#  JSON file helpers
# ════════════════════════════════════════════════
def _read_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def _write_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def read_users():
    return _read_json(USERS_FILE, {})


def write_users(data):
    _write_json(USERS_FILE, data)


def read_sessions():
    return _read_json(SESSIONS_FILE, {})


def write_sessions(data):
    _write_json(SESSIONS_FILE, data)


def read_players():
    return _read_json(PLAYERS_FILE, {})


# ════════════════════════════════════════════════
#  Client IP & Rate limit trackers (In-memory)
# ════════════════════════════════════════════════
_ip_failed_logins = {}      # ip -> [timestamps]
_ip_register_attempts = {}  # ip -> [timestamps]
_ip_recover_attempts = {}   # ip -> [timestamps]
_score_submissions = {}     # username -> [timestamps]


def get_client_ip():
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.remote_addr or "127.0.0.1"


def check_rate_limit(user=None, ip=None):
    """Return True if login is rate-limited (either by user account or IP)."""
    now = now_wib().timestamp()
    
    if ip:
        failures_ip = [t for t in _ip_failed_logins.get(ip, []) if now - t < LOGIN_WINDOW_SEC]
        _ip_failed_logins[ip] = failures_ip
        if len(failures_ip) >= MAX_IP_FAILED_LOGINS:
            return True

    if user:
        now_dt = now_wib()
        failures_user = []
        for t_str in user.get("failed_logins", []):
            try:
                if (now_dt - datetime.fromisoformat(t_str)).total_seconds() < LOGIN_WINDOW_SEC:
                    failures_user.append(t_str)
            except Exception:
                pass
        user["failed_logins"] = failures_user
        if len(failures_user) >= MAX_FAILED_LOGINS:
            return True

    return False


def record_failed_login(user=None, ip=None):
    now_dt = now_wib()
    if user is not None:
        user.setdefault("failed_logins", []).append(now_dt.isoformat())
    if ip:
        now_ts = now_dt.timestamp()
        _ip_failed_logins.setdefault(ip, []).append(now_ts)


def clear_ip_failed_logins(ip):
    if ip in _ip_failed_logins:
        _ip_failed_logins.pop(ip, None)


def check_register_rate_limit(ip):
    now = now_wib().timestamp()
    attempts = [t for t in _ip_register_attempts.get(ip, []) if now - t < REGISTER_WINDOW_SEC]
    _ip_register_attempts[ip] = attempts
    return len(attempts) >= MAX_REGISTER_PER_IP


def record_register_attempt(ip):
    now = now_wib().timestamp()
    _ip_register_attempts.setdefault(ip, []).append(now)


def check_recover_rate_limit(ip):
    now = now_wib().timestamp()
    attempts = [t for t in _ip_recover_attempts.get(ip, []) if now - t < RECOVER_WINDOW_SEC]
    _ip_recover_attempts[ip] = attempts
    return len(attempts) >= MAX_RECOVER_PER_IP


def record_recover_attempt(ip):
    now = now_wib().timestamp()
    _ip_recover_attempts.setdefault(ip, []).append(now)


def check_score_rate_limit(username):
    """Return True if rate-limited (max SCORE_RATE_LIMIT submissions per minute)."""
    now = now_wib().timestamp()
    timestamps = _score_submissions.get(username.lower(), [])
    timestamps = [t for t in timestamps if now - t < 60]
    _score_submissions[username.lower()] = timestamps
    if len(timestamps) >= SCORE_RATE_LIMIT:
        return True
    timestamps.append(now)
    return False


# ════════════════════════════════════════════════
#  Legacy user import from players.json
# ════════════════════════════════════════════════
def import_legacy_users():
    """Import existing names from players.json and scores.json as legacy (no password) users."""
    users = read_users()
    players = read_players()
    scores = _read_json(SCORES_FILE, {})
    imported = 0
    all_names = set()
    if isinstance(players, dict):
        for game_id, names in players.items():
            for name in names:
                if name and not name.lower().startswith("test-") and name.lower() not in ["testuser", "anonim", "tamu"]:
                    all_names.add(name)
    elif isinstance(players, list):
        for name in players:
            if name and isinstance(name, str) and not name.lower().startswith("test-") and name.lower() not in ["testuser", "anonim", "tamu"]:
                all_names.add(name)
    for game_id, entries in scores.items():
        for entry in entries:
            name = entry.get("nama")
            if name and not name.lower().startswith("test-") and name.lower() not in ["testuser", "anonim", "tamu"]:
                all_names.add(name)

    for name in all_names:
        key = name.lower()
        if key not in users:
            users[key] = {
                "username": name,
                "password_hash": "",
                "recovery_code_hash": "",
                "avatar": None,
                "created_at": now_wib().isoformat(),
                "is_legacy": True,
                "claimed": False,
                "xp": 0,
                "level": 0,
                "streak_current": 0,
                "streak_longest": 0,
                "streak_shield": 0,
                "last_played_date": "",
                "achievements": [],
                "games_played": 0,
                "daily_challenges": 0,
                "daily_challenge": {"date": "", "game": "", "completed": False, "target": 100},
                "notifications": [],
                "failed_logins": [],
            }
            imported += 1
    if imported:
        write_users(users)
    return imported


# ════════════════════════════════════════════════
#  Helpers
# ════════════════════════════════════════════════
def is_profane(text):
    lower = text.lower()
    return any(bad in lower for bad in PROFANITY_LIST)


def calc_level(xp):
    return int((xp / 50) ** 0.5) if xp > 0 else 0


def get_level_title(level):
    title = LEVEL_TITLES[0][1]
    for threshold, t in LEVEL_TITLES:
        if level >= threshold:
            title = t
    return title


def xp_for_next_level(level):
    """XP needed to reach level+1 from level."""
    return 50 * ((level + 1) ** 2)


def xp_in_current_level(xp, level):
    """XP accumulated within current level."""
    return xp - 50 * (level ** 2)


def xp_remaining_in_level(xp, level):
    """XP still needed to reach next level."""
    return xp_for_next_level(level) - xp


def ensure_user_fields(user):
    """Backfill missing fields for older user records."""
    defaults = {
        "xp": 0, "level": 0, "streak_current": 0, "streak_longest": 0,
        "streak_shield": 0, "last_played_date": "", "achievements": [],
        "games_played": 0, "daily_challenges": 0, "avatar": None,
        "is_legacy": False, "claimed": False,
        "daily_challenge": {"date": "", "game": "", "completed": False, "target": 100},
        "notifications": [], "failed_logins": [],
        "recovery_code_hash": "",
    }
    for k, v in defaults.items():
        user.setdefault(k, v)
    return user


# ════════════════════════════════════════════════
#  Streak logic (Strict Server-Side WIB)
# ════════════════════════════════════════════════
def update_streak(user):
    today = today_wib_str()
    yesterday = yesterday_wib_str()
    last = user.get("last_played_date", "")

    if last == today:
        return  # already played today

    if last == yesterday:
        user["streak_current"] = user.get("streak_current", 0) + 1
    elif last:
        try:
            last_date = datetime.strptime(last, "%Y-%m-%d").date()
            today_date = now_wib().date()
            diff_days = (today_date - last_date).days
        except Exception:
            diff_days = 999

        if diff_days == 2 and user.get("streak_shield", 0) > 0:
            # Missed exactly 1 day with shield active
            user["streak_shield"] -= 1
            user["streak_current"] = user.get("streak_current", 0) + 1
        else:
            # Gap > 1 day without shield or gap >= 3 days: reset to 1
            user["streak_current"] = 1
    else:
        user["streak_current"] = 1

    user["last_played_date"] = today
    user["streak_longest"] = max(user.get("streak_longest", 0), user["streak_current"])

    # Streak shield: every 7 days, get 1 shield (max 1)
    if user["streak_current"] > 0 and user["streak_current"] % 7 == 0:
        user["streak_shield"] = 1


# ════════════════════════════════════════════════
#  XP logic
# ════════════════════════════════════════════════
def add_xp(user, skor):
    xp_gain = min(10 + (skor // 10), 50)
    old_level = calc_level(user.get("xp", 0))
    user["xp"] = user.get("xp", 0) + xp_gain
    new_level = calc_level(user["xp"])
    user["level"] = new_level
    return xp_gain, old_level, new_level


# ════════════════════════════════════════════════
#  Achievement logic
# ════════════════════════════════════════════════
def check_achievements(user, game=None, skor=None, is_new_record=False, is_champion=False):
    """Check and award achievements. Returns list of newly unlocked badge ids."""
    new_badges = []
    badges = user.get("achievements", [])

    def _award(badge_id):
        if badge_id not in badges and badge_id in ACHIEVEMENTS:
            badges.append(badge_id)
            new_badges.append(badge_id)

    # first_play
    if user.get("games_played", 0) >= 1:
        _award("first_play")

    # all_games — check scores_log for all 4 games
    if game:
        from app import baca_scores_log
        logs = baca_scores_log()
        games_played_set = set()
        for log in logs:
            if log.get("nama", "").lower() == user.get("username", "").lower():
                games_played_set.add(log.get("game"))
        if len(games_played_set) >= 4:
            _award("all_games")

    # Streak achievements
    streak = user.get("streak_current", 0)
    if streak >= 3: _award("streak_3")
    if streak >= 7: _award("streak_7")
    if streak >= 30: _award("streak_30")

    # Score achievements
    if skor is not None:
        if skor >= 100: _award("score_100")
        if skor >= 500: _award("score_500")

    # New record
    if is_new_record:
        _award("new_record")

    # Champion
    if is_champion:
        _award("champion_1")

    # Games played
    gp = user.get("games_played", 0)
    if gp >= 10: _award("games_10")
    if gp >= 50: _award("games_50")

    # Daily challenges
    dc = user.get("daily_challenges", 0)
    if dc >= 5: _award("daily_5")

    user["achievements"] = badges
    return new_badges


# ════════════════════════════════════════════════
#  Daily challenge logic
# ════════════════════════════════════════════════
GAME_IDS = ["tebak-kata", "memory-card", "tic-tac-toe", "space-shooter"]

def get_daily_challenge_game():
    """Deterministic game per day."""
    today = today_wib_str()
    h = 0
    for c in today:
        h = ((h << 5) - h) + ord(c)
    return GAME_IDS[abs(h) % len(GAME_IDS)]


def update_daily_challenge(user, game, skor):
    today = today_wib_str()
    dc = user.get("daily_challenge", {})
    if dc.get("date") != today:
        dc = {"date": today, "game": get_daily_challenge_game(), "completed": False, "target": 100}
        user["daily_challenge"] = dc

    if dc["game"] == game and not dc.get("completed") and skor >= dc.get("target", 100):
        dc["completed"] = True
        user["daily_challenges"] = user.get("daily_challenges", 0) + 1
        return True  # Bonus XP awarded elsewhere
    return False


# ════════════════════════════════════════════════
#  Notification helpers
# ════════════════════════════════════════════════
def add_notification(user, ntype, text, game=""):
    notifs = user.get("notifications", [])
    notif = {
        "id": secrets.token_hex(6),
        "type": ntype,
        "text": text,
        "game": game,
        "read": False,
        "timestamp": now_wib().isoformat(),
    }
    notifs.insert(0, notif)
    user["notifications"] = notifs[:50]  # keep max 50


# ════════════════════════════════════════════════
#  Session token based game sessions
# ════════════════════════════════════════════════
def create_game_session(username, game):
    token = secrets.token_urlsafe(32)
    all_sessions = read_sessions()
    expires = now_wib() + timedelta(hours=2)
    all_sessions[token] = {
        "username": username,
        "game": game,
        "start_time": now_wib().isoformat(),
        "expires_at": expires.isoformat(),
        "used": False,
    }
    write_sessions(all_sessions)
    return token, expires


def validate_game_session(token, username, game):
    """Validate and return session data, or None."""
    all_sessions = read_sessions()
    s = all_sessions.get(token)
    if not s:
        return None, "Token tidak valid"
    if s["used"]:
        return None, "Token sudah dipakai"
    if s["username"].lower() != username.lower():
        return None, "Token bukan milik user ini"
    if s["game"] != game:
        return None, "Game tidak sesuai"
    expires = datetime.fromisoformat(s["expires_at"])
    if now_wib() > expires:
        return None, "Token sudah kadaluarsa"
    # Check minimum duration
    start = datetime.fromisoformat(s["start_time"])
    min_dur = MIN_GAME_DURATIONS.get(game, 15)
    elapsed = (now_wib() - start).total_seconds()
    if elapsed < min_dur:
        return None, f"Durasi game terlalu singkat (min {min_dur}s)"
    # Mark used
    s["used"] = True
    write_sessions(all_sessions)
    return s, None


def cleanup_expired_sessions():
    """Remove expired sessions."""
    all_sessions = read_sessions()
    now = now_wib()
    to_del = [k for k, v in all_sessions.items()
              if datetime.fromisoformat(v["expires_at"]) < now]
    for k in to_del:
        del all_sessions[k]
    if to_del:
        write_sessions(all_sessions)


def invalidate_other_sessions(username, keep_session=True):
    """Invalidate all game sessions for a user (e.g., after password change).
    Flask cookie sessions can't be invalidated server-side without a session store,
    but game session tokens (sessions.json) can be revoked."""
    all_sessions = read_sessions()
    to_del = [k for k, v in all_sessions.items()
              if v.get("username", "").lower() == username.lower()]
    for k in to_del:
        del all_sessions[k]
    if to_del:
        write_sessions(all_sessions)


# ════════════════════════════════════════════════
#  Login-required decorator
# ════════════════════════════════════════════════
def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "user" not in session:
            return jsonify({"error": "Harus login terlebih dahulu"}), 401
        return f(*args, **kwargs)
    return decorated


# ════════════════════════════════════════════════
#  Blueprint
# ════════════════════════════════════════════════
auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/api/auth/register", methods=["POST"])
def register():
    ip = get_client_ip()
    if check_register_rate_limit(ip):
        return jsonify({"error": "Terlalu banyak pendaftaran akun dari IP ini. Coba lagi dalam 10 menit."}), 429

    body = request.get_json(silent=True) or {}
    username = (body.get("username") or "").strip()
    password = body.get("password") or ""

    # Validate username
    if not USERNAME_RE.match(username):
        return jsonify({"error": "Username 3-16 karakter (huruf, angka, underscore)"}), 400
    if username.lower() in RESERVED_NAMES:
        return jsonify({"error": "Username tidak diizinkan"}), 400
    if is_profane(username):
        return jsonify({"error": "Username mengandung kata terlarang"}), 400
    if len(password) < MIN_PASSWORD_LEN:
        return jsonify({"error": f"Password minimal {MIN_PASSWORD_LEN} karakter"}), 400

    users = read_users()
    key = username.lower()

    # Check legacy
    if key in users:
        u = users[key]
        if u.get("is_legacy") and not u.get("claimed"):
            # DISABLED: Self-claim legacy account is no longer allowed.
            # Akun lama hanya bisa diklaim via admin script (manage.py set_password).
            # Ini untuk mencegah siapa pun mengambil alih akun dan skor pemain lama.
            return jsonify({"error": "Username ini sudah dipakai oleh pemain lama. Hubungi admin untuk mengklaim akun ini."}), 409

        return jsonify({"error": "Username sudah terdaftar"}), 409

    # New user
    recovery_code = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(10))
    users[key] = {
        "username": username,
        "password_hash": generate_password_hash(password),
        "recovery_code_hash": generate_password_hash(recovery_code),
        "avatar": None,
        "created_at": now_wib().isoformat(),
        "is_legacy": False,
        "claimed": True,
        "xp": 0,
        "level": 0,
        "streak_current": 0,
        "streak_longest": 0,
        "streak_shield": 0,
        "last_played_date": "",
        "achievements": [],
        "games_played": 0,
        "daily_challenges": 0,
        "daily_challenge": {"date": "", "game": "", "completed": False, "target": 100},
        "notifications": [],
        "failed_logins": [],
    }
    write_users(users)
    record_register_attempt(ip)
    return jsonify({"status": "ok", "recovery_code": recovery_code})


@auth_bp.route("/api/auth/login", methods=["POST"])
def login():
    ip = get_client_ip()
    body = request.get_json(silent=True) or {}
    username = (body.get("username") or "").strip()
    password = body.get("password") or ""

    users = read_users()
    key = username.lower()
    user = users.get(key)
    if user:
        ensure_user_fields(user)

    # Check rate limit (both IP and User)
    if check_rate_limit(user, ip):
        if user:
            write_users(users)
        return jsonify({"error": "Terlalu banyak percobaan login. Coba lagi dalam 10 menit."}), 429

    if not user:
        record_failed_login(None, ip)
        return jsonify({"error": "Username atau password salah"}), 401

    # Legacy unclaimed account — use generic error to prevent user enumeration
    if user.get("is_legacy") and not user.get("claimed"):
        record_failed_login(user, ip)
        write_users(users)
        return jsonify({"error": "Username atau password salah"}), 401

    # Verify password
    if not user.get("password_hash") or not check_password_hash(user["password_hash"], password):
        record_failed_login(user, ip)
        write_users(users)
        return jsonify({"error": "Username atau password salah"}), 401

    # Success — clear failed logins for user and IP
    user["failed_logins"] = []
    clear_ip_failed_logins(ip)
    write_users(users)

    session["user"] = user["username"]
    avatar = user.get("avatar") or user["username"][0].upper()
    return jsonify({"status": "ok", "user": {"username": user["username"], "avatar": avatar}})


@auth_bp.route("/api/auth/logout", methods=["POST"])
def logout():
    session.pop("user", None)
    return jsonify({"status": "ok"})


@auth_bp.route("/api/auth/me")
def me():
    if "user" not in session:
        return jsonify({"logged_in": False})

    username = session["user"]
    users = read_users()
    key = username.lower()
    if key not in users:
        session.pop("user", None)
        return jsonify({"logged_in": False})

    user = ensure_user_fields(users[key])
    level = calc_level(user.get("xp", 0))
    user["level"] = level
    xp_remain = xp_remaining_in_level(user["xp"], level)
    xp_in_lvl = xp_in_current_level(user["xp"], level)
    xp_needed = xp_for_next_level(level)
    avatar = user.get("avatar") or user["username"][0].upper()

    # Sync daily challenge
    dc = user.get("daily_challenge", {})
    today = today_wib_str()
    if dc.get("date") != today:
        dc = {"date": today, "game": get_daily_challenge_game(), "completed": False, "target": 100}
        user["daily_challenge"] = dc
        write_users(users)

    return jsonify({
        "logged_in": True,
        "username": user["username"],
        "avatar": avatar,
        "wajib_ganti_password": user.get("wajib_ganti_password", False),
        "xp": user.get("xp", 0),
        "level": level,
        "level_title": get_level_title(level),
        "xp_to_next": xp_remain,
        "xp_in_level": xp_in_lvl,
        "xp_needed": xp_needed,
        "streak_current": user.get("streak_current", 0),
        "streak_longest": user.get("streak_longest", 0),
        "streak_shield": user.get("streak_shield", 0),
        "achievements": user.get("achievements", []),
        "games_played": user.get("games_played", 0),
        "daily_challenge": user.get("daily_challenge", {}),
        "daily_challenges": user.get("daily_challenges", 0),
        "unread_notifications": sum(1 for n in user.get("notifications", []) if not n.get("read")),
    })


@auth_bp.route("/api/auth/recover", methods=["POST"])
def recover():
    ip = get_client_ip()
    if check_recover_rate_limit(ip):
        return jsonify({"error": "Terlalu banyak percobaan reset password. Coba lagi dalam 10 menit."}), 429

    body = request.get_json(silent=True) or {}
    username = (body.get("username") or "").strip()
    recovery_code = (body.get("recovery_code") or "").strip()
    new_password = body.get("new_password") or ""

    if len(new_password) < MIN_PASSWORD_LEN:
        return jsonify({"error": f"Password baru minimal {MIN_PASSWORD_LEN} karakter"}), 400

    users = read_users()
    key = username.lower()
    if key not in users:
        record_recover_attempt(ip)
        return jsonify({"error": "Username atau kode recovery salah"}), 401

    user = users[key]
    if not user.get("recovery_code_hash"):
        record_recover_attempt(ip)
        return jsonify({"error": "Username atau kode recovery salah"}), 401

    if not check_password_hash(user["recovery_code_hash"], recovery_code):
        record_recover_attempt(ip)
        return jsonify({"error": "Username atau kode recovery salah"}), 401

    user["password_hash"] = generate_password_hash(new_password)
    # Generate new recovery code
    new_code = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(10))
    user["recovery_code_hash"] = generate_password_hash(new_code)
    user["failed_logins"] = []
    write_users(users)
    return jsonify({"status": "ok", "recovery_code": new_code, "message": "Password berhasil direset. Simpan kode recovery baru ini!"})


@auth_bp.route("/api/auth/check-username", methods=["POST"])
def check_username():
    body = request.get_json(silent=True) or {}
    username = (body.get("username") or "").strip()

    if not USERNAME_RE.match(username):
        return jsonify({"available": False, "reason": "Format tidak valid"})
    if username.lower() in RESERVED_NAMES:
        return jsonify({"available": False, "reason": "Username tidak diizinkan"})
    if is_profane(username):
        return jsonify({"available": False, "reason": "Mengandung kata terlarang"})

    users = read_users()
    key = username.lower()
    if key in users:
        return jsonify({"available": False, "reason": "Sudah terdaftar"})

    return jsonify({"available": True, "reason": "Tersedia"})


# ── Game session endpoint ──
@auth_bp.route("/api/game-session/start", methods=["POST"])
@login_required
def game_session_start():
    body = request.get_json(silent=True) or {}
    game = body.get("game", "")
    if game not in GAME_IDS:
        return jsonify({"error": "Game tidak valid"}), 400

    username = session["user"]
    token, expires = create_game_session(username, game)
    return jsonify({
        "session_token": token,
        "expires_at": expires.isoformat(),
    })


# ── Notifications ──
@auth_bp.route("/api/notifications")
@login_required
def get_notifications():
    username = session["user"]
    users = read_users()
    key = username.lower()
    if key not in users:
        return jsonify([])
    user = ensure_user_fields(users[key])
    return jsonify(user.get("notifications", [])[:20])


@auth_bp.route("/api/notifications/<notif_id>/read", methods=["POST"])
@login_required
def mark_notification_read(notif_id):
    username = session["user"]
    users = read_users()
    key = username.lower()
    if key not in users:
        return jsonify({"error": "User tidak ditemukan"}), 404
    user = ensure_user_fields(users[key])
    for n in user.get("notifications", []):
        if n.get("id") == notif_id:
            n["read"] = True
            break
    write_users(users)
    return jsonify({"status": "ok"})


# ── Profile update (avatar) ──
@auth_bp.route("/api/auth/avatar", methods=["POST"])
@login_required
def set_avatar_route():
    body = request.get_json(silent=True) or {}
    avatar = body.get("avatar", "")
    ALLOWED_AVATARS = ['🎮','🚀','🧠','🐱','🦊','🐼','🤖','👾','🐲','🦄','⚡','🔥']
    if avatar not in ALLOWED_AVATARS:
        return jsonify({"error": "Avatar tidak valid"}), 400

    username = session["user"]
    users = read_users()
    key = username.lower()
    if key not in users:
        return jsonify({"error": "User tidak ditemukan"}), 404
    users[key]["avatar"] = avatar
    write_users(users)
    return jsonify({"status": "ok", "avatar": avatar})


# ── Change password ──
@auth_bp.route("/api/auth/change-password", methods=["POST"])
@login_required
def change_password():
    ip = get_client_ip()
    if check_recover_rate_limit(ip):
        return jsonify({"error": "Terlalu banyak percobaan. Coba lagi dalam 10 menit."}), 429

    body = request.get_json(silent=True) or {}
    old_password = body.get("old_password") or ""
    new_password = body.get("new_password") or ""

    if len(new_password) < MIN_PASSWORD_LEN:
        return jsonify({"error": f"Password baru minimal {MIN_PASSWORD_LEN} karakter"}), 400
    if old_password == new_password:
        return jsonify({"error": "Password baru tidak boleh sama dengan password lama"}), 400

    username = session["user"]
    users = read_users()
    key = username.lower()
    if key not in users:
        return jsonify({"error": "User tidak ditemukan"}), 404

    user = users[key]
    if not user.get("password_hash") or not check_password_hash(user["password_hash"], old_password):
        record_failed_login(user, ip)
        write_users(users)
        return jsonify({"error": "Password lama salah"}), 401

    # Set new password
    user["password_hash"] = generate_password_hash(new_password)
    # Generate new recovery code
    recovery_code = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(10))
    user["recovery_code_hash"] = generate_password_hash(recovery_code)
    # Clear wajib_ganti_password flag
    user["wajib_ganti_password"] = False
    # Invalidate all other sessions (keep current session)
    invalidate_other_sessions(key, keep_session=True)
    write_users(users)

    return jsonify({"status": "ok", "recovery_code": recovery_code, "message": "Password berhasil diganti"})


# ── Import legacy on module load ──
import_legacy_users()
