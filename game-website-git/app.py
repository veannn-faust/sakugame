from flask import Flask, render_template, jsonify, request, session
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
import datetime as dt_module

from auth import (
    auth_bp, read_users, write_users, ensure_user_fields,
    validate_game_session, update_streak, add_xp,
    check_achievements, update_daily_challenge, add_notification,
    check_score_rate_limit, now_wib, today_wib_str, import_legacy_users
)

app = Flask(__name__)

# ── Secret Key Setup ──
SECRET_KEY_FILE = os.path.join(os.path.dirname(__file__), ".secret_key")
secret_key = os.environ.get("SAKUGAME_SECRET_KEY")
if not secret_key:
    if os.path.exists(SECRET_KEY_FILE):
        try:
            with open(SECRET_KEY_FILE, "r", encoding="utf-8") as f:
                secret_key = f.read().strip()
        except Exception:
            secret_key = None
    if not secret_key:
        secret_key = secrets.token_hex(32)
        try:
            with open(SECRET_KEY_FILE, "w", encoding="utf-8") as f:
                f.write(secret_key)
        except Exception:
            pass

app.secret_key = secret_key
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=30)

# Register blueprint
app.register_blueprint(auth_bp)

# Path ke file penyimpanan skor
SCORES_FILE = os.path.join(os.path.dirname(__file__), "scores.json")
SCORES_LOG_FILE = os.path.join(os.path.dirname(__file__), "scores_log.json")
PLAYERS_FILE = os.path.join(os.path.dirname(__file__), "players.json")
CONFIG_GAMES_IDS = ["tebak-kata", "memory-card", "tic-tac-toe", "space-shooter"]


def baca_scores():
    """Baca isi scores.json. Kalau file belum ada/rusak, kembalikan struktur kosong."""
    if not os.path.exists(SCORES_FILE):
        return {gid: [] for gid in CONFIG_GAMES_IDS}
    try:
        with open(SCORES_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {gid: [] for gid in CONFIG_GAMES_IDS}


def baca_scores_log():
    """Baca isi scores_log.json. Kalau file belum ada/rusak, kembalikan struktur kosong."""
    if not os.path.exists(SCORES_LOG_FILE):
        return []
    try:
        with open(SCORES_LOG_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def tulis_scores_log(data):
    """Tambahkan satu entry log ke scores_log.json."""
    logs = baca_scores_log()
    logs.append(data)
    with open(SCORES_LOG_FILE, "w", encoding="utf-8") as f:
        json.dump(logs, f, indent=2, ensure_ascii=False)


def tulis_scores(data):
    """Tulis ulang scores.json dengan data terbaru."""
    with open(SCORES_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def baca_players():
    """Baca daftar nama pemain per game."""
    if not os.path.exists(PLAYERS_FILE):
        return {gid: [] for gid in CONFIG_GAMES_IDS}
    try:
        with open(PLAYERS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {gid: [] for gid in CONFIG_GAMES_IDS}


def tulis_players(data):
    """Tulis ulang players.json dengan daftar nama terbaru."""
    with open(PLAYERS_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def hitung_juara_minggu_lalu():
    """Hitung juara minggu lalu per game dari scores_log.json."""
    logs = baca_scores_log()
    if not logs:
        return {}
    
    wib_offset = dt_module.timedelta(hours=7)
    sekarang_wib = datetime.now(timezone.utc) + wib_offset
    
    # Senin minggu ini
    senin_minggu_ini = sekarang_wib - dt_module.timedelta(days=sekarang_wib.weekday())
    senin_minggu_ini = dt_module.datetime.combine(
        senin_minggu_ini.date(), dt_module.time(0, 0, 0), tzinfo=timezone(wib_offset)
    )
    
    # Senin & Minggu minggu lalu
    senin_minggu_lalu = senin_minggu_ini - dt_module.timedelta(days=7)
    minggu_lalu_end = senin_minggu_ini
    
    juara_per_game = {}
    for gid in CONFIG_GAMES_IDS:
        game_logs = []
        for log in logs:
            if log.get("game") == gid and log.get("skor", 0) >= 0 and not log.get("is_guest"):
                try:
                    ts = datetime.fromisoformat(log["timestamp"]).astimezone(timezone(wib_offset))
                    if senin_minggu_lalu <= ts < minggu_lalu_end:
                        game_logs.append(log)
                except Exception:
                    pass
        if game_logs:
            top = max(game_logs, key=lambda x: x["skor"])
            juara_per_game[gid] = {"nama": top["nama"], "skor": top["skor"]}
    return juara_per_game


# ---------- ROUTE HALAMAN ----------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/tebak-kata")
def tebak_kata():
    return render_template("tebak-kata.html")


@app.route("/memory-card")
def memory_card():
    return render_template("memory-card.html")


@app.route("/tic-tac-toe")
def tic_tac_toe():
    return render_template("tic-tac-toe.html")


@app.route("/space-shooter")
def space_shooter():
    return render_template("space-shooter.html")


# ---------- ROUTE API ----------

@app.route("/api/leaderboard/<game>")
def get_leaderboard(game):
    """Endpoint leaderboard dengan filter periode dan pencarian user."""
    periode = request.args.get("periode", "semua")
    
    # User strictly derived from session (or query if searching)
    logged_user = session.get("user")
    nama_user = logged_user.lower() if logged_user else ""
    
    if periode == "semua":
        data = baca_scores()
        if game not in data:
            return jsonify({"top10": [], "user": None, "total": 0})
        semua_skor = data[game]
        filtered = [e for e in semua_skor if e.get("skor", 0) >= 0]
    else:
        logs = baca_scores_log()
        if not logs:
            return jsonify({"top10": [], "user": None, "total": 0})
        
        utc_now = datetime.now(timezone.utc)
        wib_offset = dt_module.timedelta(hours=7)
        sekarang_wib = utc_now + wib_offset
        
        if periode == "hari":
            today_start = dt_module.datetime.combine(
                sekarang_wib.date(), 
                dt_module.time(0, 0, 0),
                tzinfo=timezone(wib_offset)
            )
            filtered_logs = [
                log for log in logs 
                if log.get("game") == game and 
                log.get("skor", 0) >= 0 and
                not log.get("is_guest") and
                datetime.fromisoformat(log["timestamp"]).astimezone(timezone.utc) >= today_start.astimezone(timezone.utc)
            ]
        elif periode == "minggu":
            days_since_monday = sekarang_wib.weekday()
            monday_start = sekarang_wib - dt_module.timedelta(days=days_since_monday)
            monday_start = dt_module.datetime.combine(
                monday_start.date(),
                dt_module.time(0, 0, 0),
                tzinfo=timezone(wib_offset)
            )
            filtered_logs = [
                log for log in logs 
                if log.get("game") == game and 
                log.get("skor", 0) >= 0 and
                not log.get("is_guest") and
                datetime.fromisoformat(log["timestamp"]).astimezone(timezone.utc) >= monday_start.astimezone(timezone.utc)
            ]
        else:
            filtered_logs = []
        
        best_by_name = {}
        for log in filtered_logs:
            nama = log["nama"]
            skor = log["skor"]
            if nama not in best_by_name or skor > best_by_name[nama]["skor"]:
                best_by_name[nama] = {"nama": nama, "skor": skor}
        
        filtered = list(best_by_name.values())
    
    sorted_skor = sorted(filtered, key=lambda x: x["skor"], reverse=True)
    top10 = sorted_skor[:10]

    user_info = None
    if nama_user:
        for i, entri in enumerate(sorted_skor):
            if entri["nama"].lower() == nama_user:
                user_info = {
                    "rank": i + 1,
                    "nama": entri["nama"],
                    "skor": entri["skor"],
                    "diff_next": (sorted_skor[i-1]["skor"] - entri["skor"]) if i > 0 else 0
                }
                break

    return jsonify({
        "top10": top10,
        "user": user_info,
        "total": len(sorted_skor)
    })


@app.route("/api/scores/<nama_game>")
def get_scores(nama_game):
    """Kompatibilitas lama."""
    data = baca_scores()
    if nama_game not in data:
        return jsonify([])
    filtered = [e for e in data[nama_game] if e.get("skor", 0) >= 0]
    return jsonify(sorted(filtered, key=lambda x: x["skor"], reverse=True))


@app.route("/api/scores/memory-card/<level>")
def get_scores_by_level(level):
    """Leaderboard per level untuk memory-card."""
    if level not in ["mudah", "sedang", "sulit"]:
        return jsonify({"error": "Level tidak valid"}), 400
    
    logs = baca_scores_log()
    level_logs = [
        log for log in logs 
        if log.get("game") == "memory-card" and log.get("level") == level and not log.get("is_guest")
    ]
    
    best_by_name = {}
    for log in level_logs:
        nama = log["nama"]
        skor = log["skor"]
        waktu = log.get("waktu", 9999)
        
        if nama not in best_by_name or skor > best_by_name[nama]["skor"]:
            best_by_name[nama] = {
                "nama": nama,
                "skor": skor,
                "waktu": waktu,
                "level": level,
                "tema": log.get("tema", "Hewan"),
                "mode_acak": log.get("mode_acak", False)
            }
        elif skor == best_by_name[nama]["skor"] and waktu < best_by_name[nama]["waktu"]:
            best_by_name[nama] = {
                "nama": nama,
                "skor": skor,
                "waktu": waktu,
                "level": level,
                "tema": log.get("tema", "Hewan"),
                "mode_acak": log.get("mode_acak", False)
            }
    
    sorted_list = sorted(
        best_by_name.values(),
        key=lambda x: (-x["skor"], x["waktu"])
    )
    return jsonify(sorted_list[:10])


@app.route("/api/save-score", methods=["POST"])
def save_score():
    body = request.get_json(silent=True) or {}
    game = body.get("game")
    skor_raw = body.get("skor")
    session_token = body.get("session_token")
    is_guest = body.get("guest", False)
    nama_guest = (body.get("nama") or "").strip()

    if game is None or skor_raw is None:
        return jsonify({"error": "Data tidak lengkap"}), 400

    if game not in CONFIG_GAMES_IDS:
        return jsonify({"error": "Game tidak valid"}), 400

    try:
        skor = int(skor_raw)
    except (ValueError, TypeError):
        return jsonify({"error": "Skor harus berupa angka"}), 400

    if skor < 0 or skor > 2000:
        return jsonify({"error": "Skor tidak valid (0 - 2000)"}), 400

    level = body.get("level", "mudah")
    tema = body.get("tema", "Hewan")
    mode_acak = body.get("mode_acak", False)
    waktu_main = body.get("waktu", 0)
    if game == "memory-card" and level not in ["mudah", "sedang", "sulit"]:
        level = "mudah"

    timestamp_wib = now_wib().isoformat()
    logged_user = session.get("user")

    # If unauthenticated client tries to submit without guest flag: reject 401
    if not logged_user and not is_guest:
        return jsonify({"error": "Harus login terlebih dahulu"}), 401

    # ── GUEST MODE ──
    if not logged_user or is_guest:
        # Standardize guest name format
        if not nama_guest or not nama_guest.startswith("Tamu-"):
            nama_guest = f"Tamu-{secrets.randbelow(9000) + 1000}"

        log_data = {
            "game": game,
            "nama": nama_guest,
            "skor": skor,
            "timestamp": timestamp_wib,
            "is_guest": True,
        }
        if game == "memory-card":
            log_data.update({"level": level, "tema": tema, "mode_acak": mode_acak, "waktu": waktu_main})
        tulis_scores_log(log_data)
        return jsonify({
            "status": "ok",
            "is_guest": True,
            "xp_gained": 0,
            "streak": 0,
            "message": "Skor tamu dicatat (tidak masuk leaderboard)"
        })

    # ── AUTHENTICATED SESSION INTEGRITY ──
    if not session_token:
        return jsonify({"error": "Session token diperlukan. Silakan mulai sesi game baru."}), 400

    session_info, err = validate_game_session(session_token, logged_user, game)
    if err:
        return jsonify({"error": err}), 400

    username = logged_user

    # Rate limiting score submissions per user
    if check_score_rate_limit(username):
        return jsonify({"error": "Terlalu banyak pengiriman skor. Tunggu sebentar."}), 429

    # 1. Catat ke log riwayat
    log_data = {
        "game": game,
        "nama": username,
        "skor": skor,
        "timestamp": timestamp_wib,
    }
    if game == "memory-card":
        log_data.update({"level": level, "tema": tema, "mode_acak": mode_acak, "waktu": waktu_main})
    tulis_scores_log(log_data)

    # 2. Update scores.json (Leaderboard)
    data = baca_scores()
    if game not in data:
        data[game] = []

    daftar = data[game]
    
    # Check old top 1 player before updating to notify if beaten
    top_player_before = max(daftar, key=lambda x: x["skor"]) if daftar else None
    
    entri_lama = next((e for e in daftar if e["nama"].lower() == username.lower()), None)
    is_new_record = False
    if entri_lama:
        if skor > entri_lama["skor"]:
            is_new_record = True
            entri_lama["skor"] = skor
            entri_lama["timestamp"] = timestamp_wib
    else:
        is_new_record = True
        daftar.append({
            "nama": username,
            "skor": skor,
            "timestamp": timestamp_wib
        })

    tulis_scores(data)

    # Check if champion (rank 1 global for this game)
    is_champion = False
    current_top = max(daftar, key=lambda x: x["skor"]) if daftar else None
    if current_top and current_top["nama"].lower() == username.lower() and current_top["skor"] == skor:
        is_champion = True

    # 3. Notify previously beaten top player
    users = read_users()
    if top_player_before and top_player_before["nama"].lower() != username.lower():
        if skor > top_player_before["skor"]:
            beaten_user_key = top_player_before["nama"].lower()
            if beaten_user_key in users:
                beaten_user = ensure_user_fields(users[beaten_user_key])
                add_notification(
                    beaten_user,
                    "record_broken",
                    f"Rekormu di {game} dikalahkan oleh {username} dengan skor {skor}!",
                    game=game
                )

    # 4. Update user profile (XP, level, streak, achievements, daily challenge)
    user_key = username.lower()
    user = ensure_user_fields(users.get(user_key, {}))
    user["username"] = username

    user["games_played"] = user.get("games_played", 0) + 1
    update_streak(user)
    xp_gain, old_lvl, new_lvl = add_xp(user, skor)

    # Daily challenge
    completed_daily = update_daily_challenge(user, game, skor)
    if completed_daily:
        user["xp"] = user.get("xp", 0) + 50
        xp_gain += 50
        add_notification(
            user,
            "daily_complete",
            f"Selamat! Kamu menyelesaikan tantangan harian di {game} (+50 XP)!",
            game=game
        )

    new_badges = check_achievements(
        user,
        game=game,
        skor=skor,
        is_new_record=is_new_record,
        is_champion=is_champion
    )

    if new_lvl > old_lvl:
        add_notification(
            user,
            "level_up",
            f"🎉 Selamat! Kamu naik ke Level {new_lvl}!",
            game=game
        )

    for b in new_badges:
        add_notification(
            user,
            "achievement",
            f"🏆 Lencana Baru Diraih: {b}!",
            game=game
        )

    users[user_key] = user
    write_users(users)

    return jsonify({
        "status": "ok",
        "xp_gained": xp_gain,
        "old_level": old_lvl,
        "new_level": new_lvl if new_lvl > old_lvl else None,
        "new_badges": new_badges,
        "streak": user.get("streak_current", 0),
        "is_new_record": is_new_record,
        "is_champion": is_champion,
        "daily_challenge_completed": completed_daily,
    })


@app.route("/api/daftar-nama", methods=["POST"])
def daftar_nama():
    body = request.get_json(silent=True) or {}
    nama = (body.get("nama") or "").strip()
    game = body.get("game")
    if not nama: return jsonify({"status": "gagal"}), 400
    players = baca_players()
    if game not in players: players[game] = []
    if any(p.lower() == nama.lower() for p in players[game]):
        return jsonify({"status": "gagal", "pesan": "Nama sudah dipakai"}), 409
    players[game].append(nama)
    tulis_players(players)
    return jsonify({"status": "ok"})


@app.route("/api/profil/<nama>")
def get_profil(nama):
    """Ambil data profil pemain (personal data strictly bound to server session)."""
    logged_user = session.get("user")
    if not logged_user:
        return jsonify({
            "error": "Harus login terlebih dahulu",
            "logged_in": False,
            "nama": "Tamu",
            "avatar": None,
            "skor_per_game": {g: None for g in CONFIG_GAMES_IDS},
            "total_games_played": 0,
            "total_games": len(CONFIG_GAMES_IDS),
            "streak": 0,
            "xp": 0,
            "level": 0,
            "achievements": [],
        }), 401
    
    nama_clean = logged_user
    data = baca_scores()
    skor_per_game = {}
    total_games_played = 0
    
    for game_id in CONFIG_GAMES_IDS:
        scores = data.get(game_id, [])
        player_entries = [e for e in scores if e.get("nama", "").lower() == nama_clean.lower()]
        if player_entries:
            best = max(player_entries, key=lambda e: e.get("skor", 0))
            if best.get("skor", 0) > 0:
                skor_per_game[game_id] = best["skor"]
                total_games_played += 1
            else:
                skor_per_game[game_id] = None
        else:
            skor_per_game[game_id] = None

    users = read_users()
    user = users.get(nama_clean.lower())
    streak = user.get("streak_current", 0) if user else 0
    xp = user.get("xp", 0) if user else 0
    level = user.get("level", 0) if user else 0
    achievements = user.get("achievements", []) if user else []
    avatar = user.get("avatar") if user else None

    return jsonify({
        "logged_in": True,
        "nama": nama_clean,
        "avatar": avatar,
        "skor_per_game": skor_per_game,
        "total_games_played": total_games_played,
        "total_games": len(CONFIG_GAMES_IDS),
        "streak": streak,
        "xp": xp,
        "level": level,
        "achievements": achievements,
    })


@app.route("/api/statistik")
def statistik():
    scores = baca_scores()
    players = baca_players()
    
    nama_unik = set()
    if isinstance(players, dict):
        for d in players.values():
            for n in d:
                if n and not n.lower().startswith("test-") and n.lower() not in ["testuser", "anonim", "tamu"] and not n.lower().startswith("zz_"):
                    nama_unik.add(n.lower())
    elif isinstance(players, list):
        for n in players:
            if n and isinstance(n, str) and not n.lower().startswith("test-") and n.lower() not in ["testuser", "anonim", "tamu"] and not n.lower().startswith("zz_"):
                nama_unik.add(n.lower())
    for g, scs in scores.items():
        for s in scs:
            n = s.get("nama")
            if n and not n.lower().startswith("test-") and n.lower() not in ["testuser", "anonim", "tamu"]:
                nama_unik.add(n.lower())
    
    total_rekor = sum(len(d) for d in scores.values())
    juara = None
    top_per_game = {}
    
    for g, d in scores.items():
        if not d: continue
        valid_scores = [e for e in d if e.get("skor", 0) >= 0]
        if not valid_scores: continue
        top = max(valid_scores, key=lambda e: e["skor"])
        top_per_game[g] = {"nama": top["nama"], "skor": top["skor"]}
        if juara is None or top["skor"] > juara["skor"]:
            juara = {"nama": top["nama"], "skor": top["skor"], "game": g}

    weekly_champions = hitung_juara_minggu_lalu()

    return jsonify({
        "total_game": len(CONFIG_GAMES_IDS),
        "total_pemain": len(nama_unik),
        "total_rekor": total_rekor,
        "juara": juara,
        "top_per_game": top_per_game,
        "weekly_champions": weekly_champions,
    })


if __name__ == "__main__":
    app.run(debug=True, host='127.0.0.1', port=5001)
