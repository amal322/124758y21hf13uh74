"""Storage tests use only temporary files. No credentials or live databases."""
import json
import os
import sqlite3
import sys
import tempfile
import unittest
import zlib
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from threading import Barrier
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import workspace as ws


def snapshot(scope="live", name="Сотрудник"):
    db = dict(v=3, agents=[], orders=[], locs=[], people=[{"name": name, "id": "operator"}],
              customers=[], contracts=[], events=[], payroll21=[], runs15=[])
    if scope == "training":
        db["training16"] = True
    return {"db": db, "reviews": {"entries": {"case": {"status": "ack", "note": "Тест"}}}}


class StorageTests(unittest.TestCase):
    png = b"\x89PNG\r\n\x1a\n" + b"test"
    jpeg = b"\xff\xd8\xff\xe0" + b"test"
    webp = b"RIFF\x04\x00\x00\x00WEBP" + b"test"

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "Данные #1" / "operations.sqlite3"
        self.store = ws.WorkspaceStore(self.path)

    def sql(self, query, params=()):
        with closing(sqlite3.connect(self.path)) as con, con:
            return con.execute(query, params).fetchall()

    def rejects(self, status, function, *args):
        with self.assertRaises(ws.WorkspaceError) as error:
            function(*args)
        self.assertEqual(error.exception.status, status)
        self.assertTrue(error.exception.message)

    def test_extensions_cannot_corrupt_older_revisions(self):
        data = snapshot()
        self.store.put("live", 0, data)
        for bad in ({"tasks25": []}, {"ai24": None}, {"finance25": {}},
                    {"finance25": [{"id": "doc", "kind": "expense", "payments": [None]}]},
                    {"ai24": {"tasks": [{"id": "x"}], "threads": [], "seen": []},
                     "tasks25": {"rows": [{"id": "x"}], "next": 2, "me": "", "columns": []}}):
            change = snapshot()
            change["db"].update(bad)
            self.rejects(400, self.store.put, "live", 1, change)
        self.assertEqual(self.store.get("live")["data"], data)

    def test_independent_scopes_persistence_and_order(self):
        for scope in ("training", "live"):
            self.assertEqual(self.store.get(scope), {"revision": 0, "updatedAt": 0, "data": None})
            self.assertEqual(self.store.history(scope), {"versions": []})
            data = snapshot(scope)
            meta = self.store.put(scope, 0, data)
            self.assertEqual(meta["revision"], 1)
            self.assertGreater(meta["updatedAt"], 10**12)
            read = ws.WorkspaceStore(self.path).get(scope)
            self.assertEqual(read, {**meta, "data": data})
            # JS checksums of shift and payroll structures depend on insertion order.
            self.assertEqual(json.dumps(read["data"]), json.dumps(data))
            read["data"]["db"]["people"].clear()
            self.assertEqual(self.store.get(scope, 1)["data"], data)
            raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
            self.assertEqual(self.store.history(scope), {"versions": [{**meta, "bytes": len(raw)}]})

    def test_stale_write_never_partially_applies(self):
        first, second = snapshot(), snapshot(name="Замена")
        self.store.put("live", 0, first)
        second["reviews"]["entries"]["case"]["status"] = "resolved"
        self.rejects(409, self.store.put, "live", 0, second)
        self.assertEqual(self.store.get("live")["data"], first)
        self.assertEqual(self.store.put("live", 1, second)["revision"], 2)
        self.assertEqual(self.store.get("live")["data"], second)
        self.assertEqual(self.store.get("live", 1)["data"], first)

    def test_parallel_writers_have_single_winner(self):
        gate = Barrier(6)

        def save(index):
            store = ws.WorkspaceStore(self.path)
            gate.wait(timeout=10)
            try:
                return store.put("live", 0, snapshot(name=str(index)))["revision"]
            except ws.WorkspaceError as exc:
                return exc.status

        with ThreadPoolExecutor(6) as pool:
            result = list(pool.map(save, range(6)))
        self.assertEqual(sorted(result), [1] + [409] * 5)
        self.assertEqual(self.store.get("live")["data"], snapshot(name=str(result.index(1))))

    def test_history_is_bounded_and_restore_creates_new_version(self):
        self.store.put("training", 0, snapshot("training"))
        for index in range(20):
            self.store.put("live", index, snapshot(name=str(index)))
        versions = self.store.history("live")["versions"]
        self.assertEqual([v["revision"] for v in versions], list(range(20, 5, -1)))
        self.assertEqual(len(self.store.history("training")["versions"]), 1)
        self.rejects(404, self.store.get, "live", 5)
        self.rejects(404, self.store.get, "training", 6)
        old = self.store.get("live", 10)["data"]
        self.assertEqual(self.store.put("live", 20, old)["revision"], 21)
        self.assertEqual(self.store.get("live")["data"], snapshot(name="9"))
        self.assertEqual(self.store.get("live", 20)["data"], snapshot(name="19"))

    def test_failure_during_prune_rolls_back_write(self):
        for i in range(ws.KEEP_VERSIONS):
            self.store.put("live", i, snapshot())
        self.sql("CREATE TRIGGER prevent_delete BEFORE DELETE ON workspace_revisions "
                 "BEGIN SELECT RAISE(ABORT, 'test'); END")
        self.rejects(503, self.store.put, "live", ws.KEEP_VERSIONS, snapshot(name="Отмена"))
        self.assertEqual(self.store.get("live")["revision"], ws.KEEP_VERSIONS)
        self.assertEqual(self.store.get("live", 1)["data"], snapshot())

    def test_validation_rejects_cross_scope_stale_or_malformed_data(self):
        for scope in (None, 0, ["live"], "LIVE", "../", "both"):
            self.rejects(400, self.store.put, scope, 0, snapshot())
            self.rejects(400, self.store.get, scope)
            self.rejects(400, self.store.history, scope)
        for revision in (True, "", "1", 1.5, -1, 2**63):
            self.rejects(400, self.store.put, "live", revision, snapshot())
            self.rejects(400, self.store.get, "live", revision)
        self.rejects(400, self.store.put, "training", 0, snapshot())
        self.rejects(400, self.store.put, "live", 0, snapshot("training"))
        self.rejects(400, self.store.put, "live", 0, {**snapshot(), "token": "not-allowed"})
        for db in ({"v": 2}, {"locs": None}, {"payroll21": {}}, {"training16": False},
                   {"events": [None]}, {"people": [{"id": "a"}, {"id": "a"}]},
                   {"customers": [{}]}, {"bad": float("inf")}, {"bad": "\ud800"}):
            data = snapshot()
            data["db"].update(db)
            self.rejects(400, self.store.put, "live", 0, data)
        for reviews in (None, [], {}, {"entries": []}, {"entries": {"x": "wrong"}}):
            self.rejects(400, self.store.put, "live", 0, {**snapshot(), "reviews": reviews})
        self.assertEqual(self.store.history("live")["versions"], [])

    def test_size_limit_is_uncompressed_utf8_bytes(self):
        self.assertEqual(ws.MAX_DATA, 32 * 1024 * 1024)
        with patch.object(ws, "MAX_DATA", 1024):
            data = snapshot(name="Я" * 600)
            self.rejects(413, self.store.put, "live", 0, data)
        self.assertIsNone(self.store.get("live")["data"])

    def test_does_not_reset_truncated_or_unrelated_databases(self):
        other = self.path.with_name("foreign.sqlite3")
        with closing(sqlite3.connect(other)) as con, con:
            con.execute("CREATE TABLE unrelated (id INTEGER PRIMARY KEY)")
        original = other.read_bytes()
        self.rejects(500, ws.WorkspaceStore, other)
        self.assertEqual(other.read_bytes(), original)
        self.path.write_bytes(b"")
        self.rejects(500, ws.WorkspaceStore, self.path)
        self.assertEqual(self.path.stat().st_size, 0)
        self.path.unlink()
        self.rejects(503, self.store.get, "live")
        self.assertFalse(self.path.exists())

    def test_corrupt_payload_is_not_returned_or_backed_up(self):
        self.store.put("live", 0, snapshot())
        self.store.put("live", 1, snapshot(name="Другое имя"))
        for payload in (b"bad", zlib.compress(b"x" * 100000), zlib.compress(b"{}")):
            self.sql("UPDATE workspace_revisions SET payload=? WHERE revision=2", (payload,))
            self.rejects(500, self.store.get, "live")
            self.rejects(500, self.store.backup)
            self.assertEqual(list((self.path.parent / "backups").iterdir()), [])
            self.assertEqual(self.store.get("live", 1)["data"], snapshot())
            self.assertEqual(self.store.history("live")["versions"][0]["revision"], 2)

    def test_corrupt_metadata_refused(self):
        self.store.put("live", 0, snapshot())
        for invalid in (-1, 253402300800000, "not-a-time", 1200.25):
            self.sql("UPDATE workspace_revisions SET updated_ms=?", (invalid,))
            self.rejects(500, self.store.history, "live")
            self.rejects(500, self.store.get, "live")
            self.rejects(500, self.store.backup)

    def test_backup_with_photos_is_private_verified_and_independent(self):
        for scope in ("live", "training"):
            self.store.put(scope, 0, snapshot(scope))
        self.store.put_photo("local-p", "image/png", self.png)
        copies = [self.store.backup(), self.store.backup()]
        self.assertNotEqual(*copies)
        self.store.put("live", 1, snapshot(name="Позже"))
        for path in copies:
            self.assertEqual(path.parent, self.path.parent / "backups")
            if os.name != "nt":
                self.assertEqual(path.stat().st_mode & 0o077, 0)
                self.assertEqual(self.path.stat().st_mode & 0o077, 0)
            other = ws.WorkspaceStore(path)
            self.assertEqual(other.get("live")["data"], snapshot())
            self.assertEqual(other.get("training")["data"], snapshot("training"))
            self.assertEqual(other.get_photo("local-p"), ("image/png", self.png))

    def test_photo_idempotency_and_corruption(self):
        self.rejects(404, self.store.get_photo, "local-unknown")
        for kind in ("jpeg", "png", "webp"):
            k, mime, data = "local-" + kind, "image/" + kind, getattr(self, kind)
            for _ in range(2):
                self.assertEqual(self.store.put_photo(k, mime, data), {"stored": True})
            self.rejects(409, self.store.put_photo, k, mime, data + b"other")
            self.assertEqual(self.store.get_photo(k), (mime, data))
        self.assertEqual(self.sql("SELECT count(*) FROM workspace_photos"), [(3,)])
        self.sql("UPDATE workspace_photos SET digest = zeroblob(32)")
        self.rejects(500, self.store.get_photo, "local-png")
        self.rejects(500, self.store.backup)

    def test_photo_key_mime_and_length_limits(self):
        for k in (None, "../test", "local-", "local-../file", "local-" + "a"*121, "sample"):
            self.rejects(400, self.store.put_photo, k, "image/jpeg", self.jpeg)
            self.rejects(400, self.store.get_photo, k)
        for mime, payload in (("image/png", self.jpeg), ("image/svg+xml", self.png),
                              ("image/webp", b"RIFF"), ("image/jpeg", b""), ("image/jpeg", 12)):
            self.rejects(400, self.store.put_photo, "local-1", mime, payload)
        data = self.jpeg.ljust(6_000_000, b"X")
        self.rejects(413, self.store.put_photo, "local-1", "image/jpeg", data+b"!")
        self.assertTrue(self.store.put_photo("local-1", "image/jpeg", data)["stored"])

    def test_v1_upgrade_preserves_history(self):
        self.store.put("live", 0, snapshot())
        self.sql("DROP TABLE workspace_photos")
        self.sql("PRAGMA user_version=1")
        with closing(sqlite3.connect(self.path)) as con:
            ws.verify_snapshot(con)
        upgraded = ws.WorkspaceStore(self.path)
        self.assertEqual(upgraded.get("live")["data"], snapshot())
        self.assertTrue(upgraded.put_photo("local-upgrade", "image/jpeg", self.jpeg)["stored"])
        self.sql("PRAGMA user_version=100")
        self.rejects(500, ws.WorkspaceStore, self.path)


if __name__ == "__main__":
    unittest.main()
