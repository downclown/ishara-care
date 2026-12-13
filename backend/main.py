import hashlib, secrets, sqlite3, time
from contextlib import closing
from pathlib import Path
from typing import Literal

from fastapi import Cookie, Depends, FastAPI, HTTPException, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

HERE = Path(__file__).parent
DB = HERE / "app.db"
app = FastAPI(title="Ishara Care")


def query(sql, args=()):
    with closing(sqlite3.connect(DB)) as con, con:
        con.row_factory = sqlite3.Row
        return [dict(r) for r in con.execute(sql, args).fetchall()]


query("""CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
    salt BLOB NOT NULL, hash BLOB NOT NULL, role TEXT NOT NULL, caregiver_id INTEGER)""")
query("CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER, expires REAL)")
query("""CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY, client_id TEXT NOT NULL,
    patient_id INTEGER NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'sent',
    created REAL NOT NULL, acknowledged REAL, resolved REAL, UNIQUE (patient_id, client_id))""")


def hash_password(password, salt):
    """Passwords are never stored, only a slow salted hash of them."""
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


class Login(BaseModel):
    username: str = Field(min_length=3, max_length=30, pattern="^[A-Za-z0-9_]+$")
    password: str = Field(min_length=8, max_length=100)


class Register(Login):
    role: Literal["patient", "caregiver"]
    caregiver: str = ""           # patients name their caregiver's username


class NewRequest(BaseModel):
    kind: Literal["come", "water", "discomfort", "toilet", "hungry", "pain", "medicine"]
    client_id: str = Field(min_length=8, max_length=64)


def start_session(user, response):
    token = secrets.token_urlsafe(32)
    query("INSERT INTO sessions VALUES (?, ?, ?)", (token, user["id"], time.time() + 7 * 86400))
    # Add secure=True when the site is served over HTTPS.
    response.set_cookie("session", token, httponly=True, samesite="lax", max_age=7 * 86400)
    return {"username": user["username"], "role": user["role"]}


def current_user(session: str = Cookie("")):
    rows = query("""SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
                    WHERE token = ? AND expires > ?""", (session, time.time()))
    if not rows:
        raise HTTPException(401, "Please log in")
    return rows[0]


@app.post("/api/register", status_code=201)
def register(body: Register, response: Response):
    caregiver_id = None
    if body.role == "patient":
        found = query("SELECT id FROM users WHERE username = ? AND role = 'caregiver'",
                      (body.caregiver.strip().lower(),))
        if not found:
            raise HTTPException(400, "No caregiver has that username. Register the caregiver first.")
        caregiver_id = found[0]["id"]
    salt = secrets.token_bytes(16)
    try:
        user = query("""INSERT INTO users (username, salt, hash, role, caregiver_id)
                        VALUES (?, ?, ?, ?, ?) RETURNING *""",
                     (body.username.lower(), salt, hash_password(body.password, salt),
                      body.role, caregiver_id))[0]
    except sqlite3.IntegrityError:
        raise HTTPException(409, "That username is taken")
    return start_session(user, response)


@app.post("/api/login")
def login(body: Login, response: Response):
    rows = query("SELECT * FROM users WHERE username = ?", (body.username.lower(),))
    if not rows or not secrets.compare_digest(rows[0]["hash"], hash_password(body.password, rows[0]["salt"])):
        raise HTTPException(401, "Wrong username or password")
    return start_session(rows[0], response)


@app.post("/api/logout")
def logout(response: Response, session: str = Cookie("")):
    query("DELETE FROM sessions WHERE token = ?", (session,))
    response.delete_cookie("session")
    return {}


@app.get("/api/me")
def me(user=Depends(current_user)):
    return {"username": user["username"], "role": user["role"]}


@app.post("/api/requests", status_code=201)
def create_request(body: NewRequest, user=Depends(current_user)):
    if user["role"] != "patient":
        raise HTTPException(403, "Only patients can send requests")
    # A retry with the same client_id does not create a second request.
    query("INSERT OR IGNORE INTO requests (client_id, patient_id, kind, created) VALUES (?, ?, ?, ?)",
          (body.client_id, user["id"], body.kind, time.time()))
    return query("SELECT * FROM requests WHERE patient_id = ? AND client_id = ?",
                 (user["id"], body.client_id))[0]


@app.get("/api/requests")
def list_requests(user=Depends(current_user)):
    column = "patient_id" if user["role"] == "patient" else "caregiver_id"
    return query(f"""SELECT requests.*, users.username AS patient FROM requests
        JOIN users ON users.id = requests.patient_id WHERE {column} = ?
        ORDER BY requests.id DESC LIMIT 200""", (user["id"],))


@app.post("/api/requests/{request_id}/{action}")
def update_request(request_id: int, action: Literal["acknowledge", "resolve"], user=Depends(current_user)):
    old, new, column = {"acknowledge": ("sent", "acknowledged", "acknowledged"),
                        "resolve": ("acknowledged", "resolved", "resolved")}[action]
    rows = query(f"""UPDATE requests SET status = ?, {column} = ? WHERE id = ? AND status = ?
        AND patient_id IN (SELECT id FROM users WHERE caregiver_id = ?) RETURNING *""",
                 (new, time.time(), request_id, old, user["id"]))
    if not rows:
        raise HTTPException(409, "Request not found or already updated")
    return rows[0]


# Keep this last: it serves the web pages for every other address.
app.mount("/", StaticFiles(directory=HERE.parent / "frontend", html=True))
