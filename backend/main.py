import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel

DB = Path(__file__).with_name("ishara.db")
app = FastAPI(title="Ishara Care API")


def query(sql, args=()):
    """Run one SQL statement and return the resulting rows as dictionaries."""
    with closing(sqlite3.connect(DB)) as con, con:
        con.row_factory = sqlite3.Row
        return [dict(row) for row in con.execute(sql, args).fetchall()]


query("""CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent',
    created_at TEXT NOT NULL)""")


class NewRequest(BaseModel):
    kind: Literal["come", "water", "discomfort"]   # anything else is rejected


@app.post("/requests", status_code=201)
def create_request(body: NewRequest):
    now = datetime.now(timezone.utc).isoformat()
    return query("INSERT INTO requests (kind, created_at) VALUES (?, ?) RETURNING *",
                 (body.kind, now))[0]


@app.get("/requests")
def list_requests():
    return query("SELECT * FROM requests ORDER BY id DESC")
