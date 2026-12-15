"""End-to-end tests for tools/db.py using disposable folders and no connectors."""
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from service.workspace import WorkspaceStore


def sample(training=False):
    db = {"v": 3, "agents": [], "locs": [], "orders": [], "people": [],
          "customers": [], "contracts": [], "events": []}
    if training:
        db["training16"] = True
    return {"db": db, "reviews": {"entries": {"a": {"note": "private-note"}}}}


class DatabaseToolsTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.data = self.base / "Моя база #1"
        self.file = self.data / "operations.sqlite3"
        self.out = self.base / "Отдельная копия"

    def call(self, *args, fail=False):
        p = subprocess.run([sys.executable, "-B", str(ROOT / "tools/db.py"), *map(str, args)],
                           cwd=self.base, capture_output=True, encoding="utf-8", timeout=15,
                           env=dict(os.environ, HOME=str(self.base), USERPROFILE=str(self.base),
                                    PYTHONIOENCODING="utf-8"))
        self.assertNotIn("Traceback", p.stderr)
        self.assertEqual(p.returncode, 1 if fail else 0, p.stderr)
        if fail:
            self.assertIn("Ошибка", p.stderr)
        return p.stdout

    def test_backup_recover_roundtrip_does_not_touch_source(self):
        original = WorkspaceStore(self.file)
        original.put("live", 0, sample())
        amended = sample()
        amended["reviews"]["entries"]["a"]["status"] = "ack"
        original.put("live", 1, amended)
        original.put("training", 0, sample(True))
        original.put_photo("local-test", "image/png", b"\x89PNG\r\n\x1a\nphoto")
        output = self.call("--data-dir", self.data, "status")
        self.assertIn("версия 2", output)
        self.assertIn("Учебная", output)
        self.assertIn("Фото · 1", output)
        self.assertNotIn("private-note", output)
        self.call("backup", "--data-dir", self.data)
        archive, = (self.data / "backups").iterdir()
        if os.name == "posix":
            archive.chmod(0o400)
        prior = archive.read_bytes(), archive.stat().st_mode, archive.stat().st_mtime_ns
        self.call("--data-dir", self.out, "recover", archive)
        self.assertEqual((archive.read_bytes(), archive.stat().st_mode, archive.stat().st_mtime_ns), prior)
        target = self.out / self.file.name
        if os.name == "posix":
            self.assertEqual(target.stat().st_mode & 0o077, 0)
        self.assertFalse(archive.samefile(target))
        restored = WorkspaceStore(target)
        for scope in ("live", "training"):
            self.assertEqual(restored.history(scope), original.history(scope))
            self.assertEqual(restored.get(scope), original.get(scope))
        self.assertEqual(restored.get("live", 1), original.get("live", 1))
        self.assertEqual(restored.get_photo("local-test"), original.get_photo("local-test"))
        restored.put("live", 2, sample())
        self.assertEqual(original.get("live")["revision"], 2)
        self.assertEqual(archive.read_bytes(), prior[0])

    def test_rejects_nonempty_destination_and_never_overwrites(self):
        original = WorkspaceStore(self.file)
        archive = original.backup()
        self.out.mkdir()
        marker = self.out / "untouched.txt"
        marker.write_text("unchanged")
        self.call("--data-dir", self.out, "recover", archive, fail=True)
        self.assertEqual(marker.read_text(), "unchanged")
        self.assertEqual(list(self.out.iterdir()), [marker])
        marker.unlink()
        self.call("recover", archive, "--data-dir", self.out)
        target = self.out / self.file.name
        prior = target.read_bytes()
        self.call("--data-dir", self.out, "recover", archive, fail=True)
        self.assertEqual(target.read_bytes(), prior)

    def test_unknown_missing_or_corrupt_sources_create_no_database(self):
        self.call("status", fail=True)
        self.call("--data-dir", self.data, "backup", fail=True)
        self.assertFalse(self.data.exists())
        self.assertFalse((self.base / ".egox-orders").exists())
        foreign = self.base / "foreign.sqlite3"
        with closing(sqlite3.connect(foreign)) as conn:
            conn.execute("CREATE TABLE foreign_data(k)")
        self.call("--data-dir", self.out, "recover", foreign, fail=True)
        foreign.write_bytes(b"not sqlite")
        self.call("--data-dir", self.out, "recover", foreign, fail=True)
        self.assertFalse(self.out.exists())

    def test_rejects_invalid_history_photos_and_extra_schema(self):
        store = WorkspaceStore(self.file)
        store.put("live", 0, sample())
        store.put("live", 1, sample())
        store.put_photo("local-f", "image/jpeg", b"\xff\xd8\xffjpeg")
        for sql in ("UPDATE workspace_revisions SET digest=zeroblob(32) WHERE revision=1",
                    "UPDATE workspace_photos SET digest=zeroblob(32)",
                    "CREATE TABLE unexpected(k)",
                    "PRAGMA user_version=77"):
            with self.subTest(sql=sql):
                bad = store.backup()
                with closing(sqlite3.connect(bad)) as db, db:
                    db.execute(sql)
                before = bad.read_bytes()
                self.call("--data-dir", self.out, "recover", bad, fail=True)
                self.assertFalse(self.out.exists())
                self.assertEqual(before, bad.read_bytes())

    def test_recovers_old_format_without_upgrading_source(self):
        store = WorkspaceStore(self.file)
        store.put("live", 0, sample())
        old = store.backup()
        with closing(sqlite3.connect(old)) as db, db:
            db.execute("DROP TABLE workspace_photos")
            db.execute("PRAGMA user_version=1")
        prior = old.read_bytes()
        self.call("--data-dir", self.out, "recover", old)
        migrated = WorkspaceStore(self.out / self.file.name)
        self.assertEqual(migrated.get("live"), store.get("live"))
        self.assertEqual(old.read_bytes(), prior)

    def test_refuses_destination_symlink(self):
        archive = WorkspaceStore(self.file).backup()
        actual = self.base / "separate"
        actual.mkdir()
        try:
            self.out.symlink_to(actual, target_is_directory=True)
        except OSError:
            self.skipTest("Symbolic links unsupported")
        self.call("--data-dir", self.out, "recover", archive, fail=True)
        self.assertEqual(list(actual.iterdir()), [])
