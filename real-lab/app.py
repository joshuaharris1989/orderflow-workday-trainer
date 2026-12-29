"""OrderFlow Real-Workstation Companion Lab (real Python + SQLite3 — zero external deps)."""
import sqlite3
from typing import Any


def add_item(item: str, items: list[str] | None = None) -> list[str]:
    if items is None:
        items = []
    items.append(item)
    return items


def verify_jwt_claims(claims: dict[str, Any] | None, now: int) -> tuple[int, dict[str, Any]]:
    if not claims or not claims.get("sub"):
        return 401, {"error": "invalid token"}
    exp = claims.get("exp")
    if exp is None or exp <= now:
        return 401, {"error": "token expired"}
    return 200, claims


def list_orders_page(rows: list[dict[str, Any]], cursor: int = 0, limit: int = 2) -> list[dict[str, Any]]:
    return [r for r in rows if r["id"] > cursor][:limit]


def init_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, locked INTEGER)")
    conn.execute("CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id INTEGER, status TEXT)")
    conn.executemany(
        "INSERT INTO users VALUES (?, ?, ?)",
        [(42, "maya@example.com", 1), (87, "leo@example.com", 0)],
    )
    conn.executemany(
        "INSERT INTO orders VALUES (?, ?, ?)",
        [("A-099", 42, "paid"), ("A-100", 87, "paid"), ("A-101", 87, "shipped")],
    )
    conn.commit()
    return conn


def search_user_by_email(conn: sqlite3.Connection, email: str) -> list[tuple[int, str]]:
    return conn.execute("SELECT id, email FROM users WHERE email = ?", (email,)).fetchall()


def create_orders_index(conn: sqlite3.Connection) -> None:
    conn.execute("CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id)")
    conn.commit()
