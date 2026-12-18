"""Manage local administrator accounts using the same SQLite auth records as HeyBunny."""
import argparse
from contextlib import closing
import base64
import getpass
import hashlib
import json
import pathlib
import re
import secrets
import sqlite3
import uuid

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def email_address(value):
    value = value.strip().lower()
    if len(value) > 254 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
        raise argparse.ArgumentTypeError("Enter a valid email address.")
    return value


def password_fields(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 210000, 32)
    return {"salt": base64.b64encode(salt).decode(), "password": base64.b64encode(digest).decode()}


def prompt_password():
    password = getpass.getpass("New password (8–128 characters): ")
    if not 8 <= len(password) <= 128:
        raise SystemExit("Password must contain 8–128 characters.")
    if password != getpass.getpass("Confirm password: "):
        raise SystemExit("Passwords do not match.")
    return password


def find_user(db, email):
    row = db.execute(
        "SELECT id, payload FROM records WHERE kind='user' AND json_extract(payload, '$.email')=?", (email,)
    ).fetchone()
    return (row[0], json.loads(row[1])) if row else (None, None)


def save_user(db, user_id, payload):
    db.execute("INSERT INTO records VALUES (?, ?, 'user', ?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
               (user_id, user_id, json.dumps(payload)))


def run(args, data_dir=DATA):
    data_dir.mkdir(parents=True, exist_ok=True)
    credentials = data_dir / "admin-credentials.txt"
    primary = dict(line.split(": ", 1) for line in credentials.read_text(encoding="utf-8").splitlines()
                   if ": " in line) if credentials.exists() else {}
    updated_credentials = None
    password = prompt_password() if args.command == "create" or (args.command == "change" and args.password) else None

    with closing(sqlite3.connect(data_dir / "auth.db", timeout=10)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL)")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS user_email ON records(json_extract(payload, '$.email')) WHERE kind='user'")
        db.execute("BEGIN IMMEDIATE")
        if args.command == "init":
            admin = db.execute("SELECT 1 FROM records WHERE kind='user' AND json_extract(payload, '$.role')='admin'").fetchone()
            if admin:
                print("Admin account already exists.")
                return
            email = "ari@admin.com"
            if find_user(db, email)[0]:
                raise SystemExit("Default email belongs to a customer. Use the grant command.")
            password = secrets.token_urlsafe(20)
            save_user(db, uuid.uuid4().hex, {"email": email, "name": "HeyBunny Admin", "role": "admin", **password_fields(password)})
            updated_credentials = {"Email": email, "Password": password}
        elif args.command == "list":
            for (payload,) in db.execute("SELECT payload FROM records WHERE kind='user' AND json_extract(payload, '$.role')='admin'"):
                print(json.loads(payload)["email"])
            return
        else:
            user_id, user = find_user(db, args.email)
            if args.command == "create":
                if user:
                    raise SystemExit("Account already exists. Use grant for an existing customer.")
                save_user(db, uuid.uuid4().hex, {"email": args.email, "name": args.name, "role": "admin", **password_fields(password)})
            elif args.command == "grant":
                if not user:
                    raise SystemExit("Account not found. Use create for a new administrator.")
                user["role"] = "admin"
                save_user(db, user_id, user)
                db.execute("DELETE FROM records WHERE kind='session' AND owner=?", (user_id,))
            elif args.command == "change":
                if not user or user.get("role") != "admin":
                    raise SystemExit("Administrator not found.")
                new_email = args.new_email or args.email
                if new_email != args.email and find_user(db, new_email)[0]:
                    raise SystemExit("New email is already registered.")
                user["email"] = new_email
                if password:
                    user.update(password_fields(password))
                save_user(db, user_id, user)
                db.execute("DELETE FROM records WHERE kind='session' AND owner=?", (user_id,))
                if primary.get("Email") == args.email:
                    updated_credentials = {**primary, "Email": new_email}
                    if password:
                        updated_credentials["Password"] = password

    if updated_credentials:
        temporary = credentials.with_suffix(".tmp")
        temporary.write_text("".join(f"{k}: {v}\n" for k, v in updated_credentials.items()), encoding="utf-8")
        temporary.replace(credentials)
    print("Admin setup complete." if args.command == "init" else "Administrator updated successfully.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command")
    sub.add_parser("list", help="List administrator email addresses")
    for command in ("create", "grant", "change"):
        option = sub.add_parser(command)
        option.add_argument("--email", required=True, type=email_address)
        if command == "create":
            option.add_argument("--name", default="HeyBunny Admin")
        if command == "change":
            option.add_argument("--new-email", type=email_address)
            option.add_argument("--password", action="store_true", help="Prompt for a new password")
    args = parser.parse_args()
    args.command = args.command or "init"
    if args.command == "change" and not (args.new_email or args.password):
        parser.error("change requires --new-email or --password")
    run(args)


if __name__ == "__main__":
    main()
