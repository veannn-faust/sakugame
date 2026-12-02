#!/usr/bin/env python3
"""
SakuGame Admin & Management CLI
Usage:
    python manage.py set_password <username>
    python manage.py list_users
    python manage.py reset_streak <username>
"""

import sys
import secrets
import string
from werkzeug.security import generate_password_hash
from auth import read_users, write_users, ensure_user_fields, now_wib


def set_password(username):
    users = read_users()
    key = username.strip().lower()
    if key not in users:
        print(f"Error: User '{username}' tidak ditemukan.")
        sys.exit(1)

    user = ensure_user_fields(users[key])
    # Generate random 10-character password
    alphabet = string.ascii_letters + string.digits
    password = "".join(secrets.choice(alphabet) for _ in range(10))
    user["password_hash"] = generate_password_hash(password)
    user["claimed"] = True
    user["wajib_ganti_password"] = True
    
    # Generate new recovery code as well
    recovery_code = "".join(secrets.choice(alphabet) for _ in range(10))
    user["recovery_code_hash"] = generate_password_hash(recovery_code)

    write_users(users)
    print("=" * 40)
    print(f"Password baru untuk user '{user['username']}':")
    print(f"  Password     : {password}")
    print(f"  Recovery Code: {recovery_code}")
    print("  Status       : Claimed")
    print("=" * 40)


def list_users():
    users = read_users()
    if not users:
        print("Belum ada user terdaftar.")
        return

    print("=" * 90)
    print(f"{'Username':<16} | {'Legacy':<7} | {'Claimed':<8} | {'XP':<6} | {'Lvl':<4} | {'Streak':<7} | {'Games':<6} | {'Badges':<6}")
    print("=" * 90)

    for key, user in sorted(users.items()):
        ensure_user_fields(user)
        uname = user.get("username", key)
        is_leg = "Ya" if user.get("is_legacy") else "Tidak"
        claimed = "Ya" if user.get("claimed") else "Tidak"
        xp = user.get("xp", 0)
        lvl = user.get("level", 0)
        streak = user.get("streak_current", 0)
        games = user.get("games_played", 0)
        badges = len(user.get("achievements", []))
        print(f"{uname:<16} | {is_leg:<7} | {claimed:<8} | {xp:<6} | {lvl:<4} | {streak:<7} | {games:<6} | {badges:<6}")
    print("=" * 90)
    print(f"Total user: {len(users)}")


def reset_streak(username):
    users = read_users()
    key = username.strip().lower()
    if key not in users:
        print(f"Error: User '{username}' tidak ditemukan.")
        sys.exit(1)

    user = ensure_user_fields(users[key])
    old_streak = user.get("streak_current", 0)
    user["streak_current"] = 0
    user["streak_shield"] = 0
    user["last_played_date"] = ""
    write_users(users)
    print(f"Streak user '{user['username']}' berhasil direset dari {old_streak} ke 0.")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(0)

    cmd = sys.argv[1].lower()
    if cmd == "set_password":
        if len(sys.argv) < 3:
            print("Usage: python manage.py set_password <username>")
            sys.exit(1)
        set_password(sys.argv[2])
    elif cmd == "list_users":
        list_users()
    elif cmd == "reset_streak":
        if len(sys.argv) < 3:
            print("Usage: python manage.py reset_streak <username>")
            sys.exit(1)
        reset_streak(sys.argv[2])
    else:
        print(f"Command tidak dikenal: '{cmd}'")
        print(__doc__)
        sys.exit(1)


if __name__ == "__main__":
    main()
