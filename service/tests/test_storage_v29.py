"""Read-only backups, ambiguous input and database replacement regression tests."""
import contextlib
import http.client
import json
import os
from pathlib import Path
import socket
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_db_cli as drive
import test_server as local
from test_workspace import snapshot, ws


class ReadOnlyBackupTests(unittest.TestCase):
    setUp = drive.DatabaseToolsTests.setUp
    call = drive.DatabaseToolsTests.call

    def test_backup_does_not_migrate_or_chmod_old_source(self):
        store = ws.WorkspaceStore(self.file)
        store.put("live", 0, snapshot())
        with contextlib.closing(sqlite3.connect(self.file)) as db:
            db.execute("DROP TABLE workspace_photos")
            db.execute("PRAGMA user_version=1")
        if os.name == "posix":
            self.file.chmod(0o400)
        before = self.file.read_bytes(), self.file.stat().st_mode, self.file.stat().st_mtime_ns
        self.call("--data-dir", self.data, "backup")
        self.assertEqual(before, (self.file.read_bytes(), self.file.stat().st_mode,
                                  self.file.stat().st_mtime_ns))
        archive, = (self.data / "backups").iterdir()
        self.call("--data-dir", self.out, "recover", archive)
        restored = ws.WorkspaceStore(self.out / self.file.name)
        self.assertEqual(restored.get("live")["data"], snapshot())

    def test_no_publication_of_unrecoverable_snapshot(self):
        store = ws.WorkspaceStore(self.file)
        store.put("live", 0, snapshot())
        with contextlib.closing(sqlite3.connect(self.file)) as db:
            db.execute("CREATE TABLE unrelated(id)")
        with self.assertRaises(ws.WorkspaceError):
            store.backup()
        self.assertFalse(list((self.data / "backups").iterdir()))
        with self.assertRaises(ws.WorkspaceError):
            ws.WorkspaceStore(self.file)

    def test_stale_instance_does_not_edit_replaced_database(self):
        store = ws.WorkspaceStore(self.file)
        store.put("live", 0, snapshot())
        spare = ws.WorkspaceStore(self.base / "spare.sqlite3")
        spare.put("live", 0, snapshot(name="Другая база"))
        spare.path.replace(self.file)
        with self.assertRaises(ws.WorkspaceError) as blocked:
            store.put("live", 1, snapshot(name="Старая вкладка"))
        self.assertEqual(blocked.exception.status, 409)
        self.assertEqual(ws.WorkspaceStore(self.file).get("live")["data"], snapshot(name="Другая база"))

    def test_board_sequences_stages_and_payment_identifiers_are_unambiguous(self):
        store = ws.WorkspaceStore(self.file)
        data = snapshot()
        def board(seq=2, stage="later"):
            return {"tasks25": {"rows": [{"id": "a", "seq": 1, "stage": "new"},
                                         {"id": "b", "seq": seq, "stage": stage}],
                                "columns": [{"id": "later"}], "me": "", "next": 3}}
        def documents(payment_id):
            return {"finance25": [{"id": "first", "kind": "income", "payments": [{"id": "one"}]},
                                  {"id": "other", "kind": "expense", "payments": [{"id": payment_id}]}]}
        data["db"].update(board(), **documents("two"))
        store.put("live", 0, data)
        for bad in (board(1), board(3), board(True), board(stage="unknown"), board(stage=[]),
                    documents("one"), documents("first")):
            changed = snapshot()
            changed["db"].update(bad)
            with self.assertRaises(ws.WorkspaceError) as blocked:
                store.put("live", 1, changed)
            self.assertEqual(blocked.exception.status, 400)
        self.assertEqual(store.get("live")["data"], data)

    def test_revision_limit_is_rejected_before_writing_invalid_metadata(self):
        store = ws.WorkspaceStore(self.file)
        store.put("live", 0, snapshot())
        with contextlib.closing(sqlite3.connect(self.file)) as db, db:
            db.execute("UPDATE workspace_revisions SET revision=?", (2**53-1,))
        with self.assertRaises(ws.WorkspaceError) as blocked:
            store.put("live", 2**53-1, snapshot(name="Замена"))
        self.assertEqual(blocked.exception.status, 400)
        self.assertEqual(store.get("live")["data"], snapshot())


class InputTests(unittest.TestCase):
    setUp = local.ServiceTests.setUp
    http = local.ServiceTests.http

    def send(self, body, *, suffix=0):
        headers = {"Origin": self.origin, "X-EGOX": "orders-v2", "Content-Type": "application/json",
                   "Content-Length": str(len(body) + suffix)}
        with contextlib.closing(http.client.HTTPConnection(self.host, timeout=5)) as connection:
            connection.request("POST", "/api/workspace", body=body, headers=headers)
            if suffix:
                connection.sock.shutdown(socket.SHUT_WR)
            response = connection.getresponse()
            self.assertEqual(response.status, 400)
            self.assertIn("error", json.load(response))

    def test_truncated_and_ambiguous_objects_do_not_create_revisions(self):
        data = json.dumps({"scope": "live", "expected": 0, "data": snapshot()}).encode()
        self.send(data, suffix=2)
        self.send(b'{"expected":1,' + data[1:])
        self.send(data.replace(b'"events":', b'"events": [],"events":'))
        self.assertIsNone(self.http("/api/workspace?scope=live")["data"])
        self.http("/api/workspace", {"scope": "live", "expected": 0, "data": snapshot(name="Тест 👋")})
        self.assertEqual(self.http("/api/workspace?scope=live")["data"], snapshot(name="Тест 👋"))

    def test_strict_json_even_for_an_ignored_optional_value(self):
        for invalid in (float("inf"), float("-inf"), float("nan"), "\ud800"):
            self.http("/api/disconnect", {"ignored": invalid}, 400)
        with self.assertRaises(ValueError):
            ws.read_json_bytes(b'{"x":1e1000}')

    def test_invalid_provider_result_returns_sanitized_json(self):
        with patch.object(self.orders, "status", return_value={"hidden": "\ud800"}):
            error = self.http("/api/status", status=500)
            self.assertEqual(set(error), {"error"})
            self.assertNotIn("hidden", error["error"])

    def test_money_only_root_has_the_same_browser_policy_as_money(self):
        self.orders.money_only = True
        policies = []
        for path in ("/", "/money"):
            with contextlib.closing(http.client.HTTPConnection(self.host, timeout=5)) as connection:
                connection.request("GET", path)
                response = connection.getresponse()
                self.assertEqual(response.status, 200)
                policies.append(response.getheader("Content-Security-Policy"))
                response.read()
        self.assertIn("connect-src 'self'", policies[0])
        self.assertEqual(*policies)
