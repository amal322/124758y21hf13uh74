"""Revisioned local snapshots. One short-lived SQLite connection per operation.

The browser still checks business rules and references before importing a
snapshot. Here we check the envelope, collections, scope and persisted bytes.
Only a compare-and-swap write can advance a workspace, including a restoration.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import tempfile
import threading
import time
import zlib
from contextlib import closing, contextmanager
from pathlib import Path

MAX_DATA = 32 * 1024 * 1024
MAX_PHOTO = 6_000_000
KEEP_VERSIONS = 15
_APPLICATION = int.from_bytes(b"EGOX", "big")
_INIT = threading.Lock()
_BAD_DB = "База EGOX повреждена или имеет другой формат. Проверьте резервную копию."
_BAD_DATA = "Некорректный формат данных EGOX. Проверьте исходную копию."


class WorkspaceError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _check_scope(scope):
    if scope not in ("live", "training"):
        raise WorkspaceError(400, "Выберите рабочую или учебную базу.")


def _revision(value, minimum):
    if type(value) is not int or not minimum <= value < 2**53:
        raise WorkspaceError(400, "Неверный номер версии.")


def _metadata(revision, updated, size):
    if not (type(revision) is int and 0 < revision < 2**53
            and type(updated) is int and 0 <= updated <= 253402300799999
            and type(size) is int and 0 < size <= MAX_DATA):
        raise WorkspaceError(500, _BAD_DB)
    return {"revision": revision, "updatedAt": updated, "bytes": size}


def _validate(scope, data):
    if not isinstance(data, dict) or set(data) != {"db", "reviews"}:
        raise WorkspaceError(400, _BAD_DATA)
    db, reviews = data["db"], data["reviews"]
    if not isinstance(db, dict) or db.get("v") != 3:
        raise WorkspaceError(400, _BAD_DATA)
    if ("training16" in db if scope == "live" else db.get("training16") is not True):
        raise WorkspaceError(400, "Учебные и рабочие данные должны храниться отдельно.")
    for key in ("agents", "locs", "orders", "people", "customers", "contracts"):
        rows = db.get(key)
        if not isinstance(rows, list):
            raise WorkspaceError(400, _BAD_DATA)
        ids = set()
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get("id"), str):
                raise WorkspaceError(400, _BAD_DATA)
            if not row["id"] or row["id"] in ids:
                raise WorkspaceError(400, _BAD_DATA)
            ids.add(row["id"])
    for key in ("events", "runs15", "proposals16", "drafts12", "scenarios15", "payroll21", "shiftConfig15"):
        rows = db.get(key, [] if key != "events" else None)
        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            raise WorkspaceError(400, _BAD_DATA)
    if not isinstance(reviews, dict) or not isinstance(reviews.get("entries"), dict):
        raise WorkspaceError(400, _BAD_DATA)
    if any(not isinstance(v, dict) for v in reviews["entries"].values()):
        raise WorkspaceError(400, _BAD_DATA)
    if set(reviews) - {"entries", "enabled", "critical"} or any(
        type(reviews.get(k, False)) is not bool for k in ("enabled", "critical")
    ):
        raise WorkspaceError(400, _BAD_DATA)


def _encode(scope, data):
    _validate(scope, data)
    try:
        raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
    except (TypeError, ValueError, RecursionError):
        raise WorkspaceError(400, _BAD_DATA) from None
    if len(raw) > MAX_DATA:
        raise WorkspaceError(413, "Размер базы превышает 32 МиБ.")
    return len(raw), hashlib.sha256(raw).digest(), zlib.compress(raw, 3)


def _decode(scope, row):
    rev, updated, size, digest, payload = row
    _metadata(rev, updated, size)
    try:
        codec = zlib.decompressobj()
        raw = codec.decompress(payload, size + 1)
        if not codec.eof or codec.unused_data or len(raw) != size or hashlib.sha256(raw).digest() != digest:
            raise ValueError
        data = json.loads(raw.decode())
        _validate(scope, data)
        return data
    except (WorkspaceError, zlib.error, ValueError, TypeError, RecursionError):
        raise WorkspaceError(500, "Версия базы повреждена. Выберите исправную копию из истории.") from None


def _photo_key(key):
    if not isinstance(key, str) or not re.fullmatch(r"local-[A-Za-z0-9_-]{1,120}", key):
        raise WorkspaceError(400, "Неверный идентификатор фотографии.")


def _check_photo(key, mime, blob):
    _photo_key(key)
    if not isinstance(blob, bytes):
        raise WorkspaceError(400, "Передайте фотографию в двоичном формате.")
    if len(blob) > MAX_PHOTO:
        raise WorkspaceError(413, "Размер фотографии превышает 6 МБ.")
    if not (mime == "image/jpeg" and blob.startswith(b"\xff\xd8\xff")
            or mime == "image/png" and blob.startswith(b"\x89PNG\r\n\x1a\n")
            or mime == "image/webp" and blob.startswith(b"RIFF") and blob[8:12] == b"WEBP"):
        raise WorkspaceError(400, "Приложите фото JPG, PNG или WebP с верным типом файла.")


def _photo(key, mime, digest, payload):
    try:
        _check_photo(key, mime, payload)
        if hashlib.sha256(payload).digest() == digest:
            return mime, payload
    except WorkspaceError:
        pass
    raise WorkspaceError(500, "Фотография повреждена. Проверьте резервную копию.")


@contextmanager
def _storage():
    try:
        yield
    except (sqlite3.DatabaseError, OSError, OverflowError):
        raise WorkspaceError(503, "Не удалось открыть или записать базу EGOX. Проверьте файл и место на диске.") from None


def verify_snapshot(conn):
    """Check a consistent SQLite snapshot without changing its contents."""
    with _storage():
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if (conn.execute("PRAGMA application_id").fetchone()[0] != _APPLICATION
                or version not in (1, 2)
                or tuple(conn.execute("PRAGMA quick_check").fetchone()) != ("ok",)):
            raise WorkspaceError(500, _BAD_DB)
        for scope, *row in conn.execute(
            "SELECT scope,revision,updated_ms,raw_bytes,digest,payload FROM workspace_revisions"
        ):
            _check_scope(scope)
            _decode(scope, row)
        if version == 1:
            return
        for row in conn.execute("SELECT key,mime,digest,payload FROM workspace_photos"):
            _photo(*row)


class WorkspaceStore:
    def __init__(self, path: Path):
        self.path = Path(path).absolute()
        with _INIT, _storage():
            self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            try:
                fd = os.open(self.path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            except FileExistsError:
                if self.path.is_symlink() or not self.path.is_file() or self.path.stat().st_size == 0:
                    raise WorkspaceError(500, _BAD_DB)
                new_db = False
            else:
                os.close(fd)
                new_db = True
            with self._connection(initializing=True) as conn:
                conn.execute("BEGIN IMMEDIATE")
                version = conn.execute("PRAGMA user_version").fetchone()[0]
                if new_db:
                    conn.execute("""CREATE TABLE workspace_revisions (
                        scope TEXT NOT NULL CHECK(scope IN ('live', 'training')),
                        revision INTEGER NOT NULL CHECK(revision > 0),
                        updated_ms INTEGER NOT NULL,
                        raw_bytes INTEGER NOT NULL CHECK(raw_bytes > 0),
                        digest BLOB NOT NULL,
                        payload BLOB NOT NULL,
                        PRIMARY KEY(scope, revision)
                    ) WITHOUT ROWID""")
                    conn.execute(f"PRAGMA application_id = {_APPLICATION}")
                elif (conn.execute("PRAGMA application_id").fetchone() != (_APPLICATION,)
                      or version not in (1, 2) or conn.execute("PRAGMA quick_check").fetchone() != ("ok",)):
                    raise WorkspaceError(500, _BAD_DB)
                if version < 2:
                    conn.execute("""CREATE TABLE workspace_photos (
                        key TEXT NOT NULL PRIMARY KEY,
                        mime TEXT NOT NULL,
                        digest BLOB NOT NULL,
                        payload BLOB NOT NULL
                    ) WITHOUT ROWID""")
                    conn.execute("PRAGMA user_version = 2")
                conn.commit()
            if os.name != "nt":
                self.path.chmod(0o600)

    @contextmanager
    def _connection(self, initializing=False):
        # Never silently recreate a deleted or replaced database.
        uri = self.path.as_uri() + "?mode=rw"
        with _storage(), closing(sqlite3.connect(uri, timeout=8, uri=True)) as conn:
            if not initializing:
                if (conn.execute("PRAGMA application_id").fetchone() != (_APPLICATION,)
                        or conn.execute("PRAGMA user_version").fetchone() != (2,)):
                    raise WorkspaceError(500, _BAD_DB)
            yield conn

    def get(self, scope, revision=None):
        _check_scope(scope)
        query = ("SELECT revision,updated_ms,raw_bytes,digest,payload "
                 "FROM workspace_revisions WHERE scope=?")
        args = [scope]
        if revision is not None:
            _revision(revision, 1)
            query += " AND revision=?"
            args.append(revision)
        with self._connection() as conn:
            row = conn.execute(query + " ORDER BY revision DESC LIMIT 1", args).fetchone()
        if row is None:
            if revision is not None:
                raise WorkspaceError(404, "Версия не найдена в истории этой базы.")
            return {"revision": 0, "updatedAt": 0, "data": None}
        return {"revision": row[0], "updatedAt": row[1], "data": _decode(scope, row)}

    def put(self, scope, expected, data):
        _check_scope(scope)
        _revision(expected, 0)
        encoded = _encode(scope, data)
        with self._connection() as conn:
            # A single write lock covers checking the head, appending and pruning.
            # Closing on error rolls back both changes.
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                "SELECT revision FROM workspace_revisions WHERE scope=? ORDER BY revision DESC LIMIT 1",
                (scope,),
            ).fetchone()
            if expected != (row[0] if row else 0):
                raise WorkspaceError(409, "На сервере уже есть другая версия. Сохраните локальную копию и обновите страницу.")
            revision = expected + 1
            updated = time.time_ns() // 1_000_000
            conn.execute("INSERT INTO workspace_revisions VALUES (?,?,?,?,?,?)",
                         (scope, revision, updated, *encoded))
            conn.execute("DELETE FROM workspace_revisions WHERE scope=? AND revision<=?",
                         (scope, revision - KEEP_VERSIONS))
            conn.commit()
        return {"revision": revision, "updatedAt": updated}

    def history(self, scope):
        _check_scope(scope)
        with self._connection() as conn:
            rows = conn.execute(
                "SELECT revision,updated_ms,raw_bytes FROM workspace_revisions WHERE scope=? ORDER BY revision DESC",
                (scope,),
            ).fetchall()
        return {"versions": [_metadata(*row) for row in rows]}

    def put_photo(self, key, mime, blob):
        """Immutable evidence for real field visits. The training app uses placeholders."""
        _check_photo(key, mime, blob)
        digest = hashlib.sha256(blob).digest()
        with self._connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute("SELECT mime,digest,payload FROM workspace_photos WHERE key=?", (key,)).fetchone()
            if row is None:
                conn.execute("INSERT INTO workspace_photos VALUES (?,?,?,?)", (key, mime, digest, blob))
            elif _photo(key, *row) != (mime, blob):
                raise WorkspaceError(409, "Этот идентификатор занят другой фотографией.")
            conn.commit()
        return {"stored": True}

    def get_photo(self, key):
        _photo_key(key)
        with self._connection() as conn:
            row = conn.execute("SELECT mime,digest,payload FROM workspace_photos WHERE key=?", (key,)).fetchone()
        if row is None:
            raise WorkspaceError(404, "Фотография не найдена на сервере.")
        return _photo(key, *row)

    def backup(self) -> Path:
        """Publish a consistent private copy of both workspaces after checking it."""
        folder = self.path.parent / "backups"
        with _storage(), self._connection() as source:
            folder.mkdir(mode=0o700, exist_ok=True)
            if folder.is_symlink():
                raise WorkspaceError(500, "Выберите обычную папку для резервных копий.")
            fd, name = tempfile.mkstemp(prefix=time.strftime("egox-%Y%m%d-%H%M%S-"), suffix=".tmp", dir=folder)
            os.close(fd)
            partial = Path(name)
            target = partial.with_suffix(".sqlite3")
            try:
                with closing(sqlite3.connect(partial)) as dest:
                    source.backup(dest)
                    verify_snapshot(dest)
                partial.replace(target)
                return target
            finally:
                partial.unlink(missing_ok=True)
