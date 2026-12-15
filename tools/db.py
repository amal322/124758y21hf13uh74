#!/usr/bin/env python3
"""Проверка, резервное копирование и безопасное восстановление EGOX."""
from __future__ import annotations

import argparse
from contextlib import closing, contextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import sqlite3
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from service.workspace import WorkspaceError, WorkspaceStore, verify_snapshot


NAME = "operations.sqlite3"
# name, SQLite type, position within primary key. All columns are NOT NULL.
REVISIONS = (("scope", "TEXT", 1), ("revision", "INTEGER", 2), ("updated_ms", "INTEGER", 0),
             ("raw_bytes", "INTEGER", 0), ("digest", "BLOB", 0), ("payload", "BLOB", 0))
PHOTOS = (("key", "TEXT", 1), ("mime", "TEXT", 0), ("digest", "BLOB", 0), ("payload", "BLOB", 0))
INVALID = "Выберите резервную копию базы EGOX в формате SQLite."
OCCUPIED = "Для восстановления укажите через --data-dir новую или пустую папку без ссылок."


@contextmanager
def checked(path: Path, *, standalone=False):
    """Прочитать все версии, не открывая оригинал через конструктор с миграциями."""
    if path.is_symlink() or not path.is_file():
        raise ValueError("Файл базы не найден. Укажите обычный файл SQLite.")
    if standalone and any(os.path.lexists(str(path) + x) for x in ("-wal", "-shm", "-journal")):
        raise ValueError("У исходной базы есть журнал. Сначала создайте отдельную копию командой backup.")
    uri = path.absolute().as_uri() + "?mode=ro" + ("&immutable=1" if standalone else "")
    with closing(sqlite3.connect(uri, uri=True, timeout=8)) as db:
        db.execute("PRAGMA query_only=ON")
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("BEGIN")
        version, = db.execute("PRAGMA user_version").fetchone()
        if (db.execute("PRAGMA application_id").fetchone() != (int.from_bytes(b"EGOX", "big"),)
                or version not in (1, 2)):
            raise ValueError(INVALID)
        tables = {"workspace_revisions": REVISIONS}
        if version == 2:
            tables["workspace_photos"] = PHOTOS
        objects = set(db.execute("SELECT type, name FROM sqlite_master"))
        if objects != {("table", table) for table in tables}:
            raise ValueError(INVALID)
        for table, expected in tables.items():
            columns = list(db.execute(f"PRAGMA table_info({table})"))
            actual = tuple((row[1], row[2], row[5]) for row in columns)
            if actual != expected or not all(row[3] for row in columns):
                raise ValueError(INVALID)
        verify_snapshot(db)
        yield db


def status(path: Path):
    # Не выводить поля заказов, ФИО сотрудников или содержимое фотографий.
    with checked(path) as db:
        print(f"База проверена · {path}")
        for scope, label in (("live", "Рабочая"), ("training", "Учебная")):
            versions = list(db.execute(
                "SELECT revision, updated_ms FROM workspace_revisions WHERE scope=? ORDER BY revision DESC",
                (scope,),
            ))
            if versions:
                rev, ms = versions[0]
                stamp = datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
                print(f"{label} · версия {rev} · сохранено версий {len(versions)} · {stamp}")
            else:
                print(f"{label} · нет сохранённых версий")
        if db.execute("PRAGMA user_version").fetchone()[0] == 2:
            count, = db.execute("SELECT count(*) FROM workspace_photos").fetchone()
            print(f"Фото · {count}")


def recover(source: Path, folder: Path):
    """Подготовить и проверить копию перед публикацией без замены файлов."""
    if folder.is_symlink() or (folder.exists() and (not folder.is_dir() or any(folder.iterdir()))):
        raise ValueError(OCCUPIED)
    target = folder / NAME
    with checked(source, standalone=True) as db:
        folder.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        # Расположить временный файл на той же файловой системе. SQLite
        # создаёт согласованный снимок. Перед публикацией закрыть все дескрипторы.
        with tempfile.TemporaryDirectory(prefix=".egox-restore-", dir=folder.parent) as tmp:
            staged = Path(tmp) / NAME
            staged.touch(mode=0o600, exist_ok=False)
            with closing(sqlite3.connect(staged)) as dest:
                db.backup(dest)
            with checked(staged, standalone=True):
                pass
            folder.mkdir(mode=0o700, exist_ok=True)
            if folder.is_symlink() or any(folder.iterdir()):
                raise ValueError(OCCUPIED)
            # В отличие от replace/rename, link никогда не заменяет существующую базу.
            os.link(staged, target)
    print(f"Копия восстановлена · {target}")
    print("Исходный файл сохранён. Для запуска сервера укажите эту папку через --data-dir.")


def cli(argv=None):
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--data-dir", metavar="ПАПКА", type=Path, default=argparse.SUPPRESS,
                        help="Папка данных EGOX. По умолчанию ~/.egox-orders.")
    parser = argparse.ArgumentParser(description=__doc__, parents=[common],
                                     formatter_class=argparse.RawDescriptionHelpFormatter,
                                     epilog="Пример восстановления в отдельную папку\n"
                                            "  python3 tools/db.py --data-dir ./recovered recover copy.sqlite3")
    commands = parser.add_subparsers(dest="cmd", required=True, title="Команды")
    commands.add_parser("status", parents=[common], help="Проверить базу и показать версии.")
    commands.add_parser("backup", parents=[common], help="Создать проверенную копию в папке backups.")
    restore = commands.add_parser("recover", parents=[common], help="Восстановить в новую или пустую папку.")
    restore.add_argument("source", metavar="КОПИЯ", type=Path, help="Файл резервной копии SQLite.")
    args = parser.parse_args(argv)
    try:
        folder = getattr(args, "data_dir", Path.home() / ".egox-orders").expanduser().absolute()
        path = folder / NAME
        if args.cmd == "recover":
            recover(args.source.expanduser(), folder)
        elif folder.is_symlink():
            raise ValueError("Выберите папку данных без символической ссылки.")
        elif args.cmd == "status":
            status(path)
        else:
            with checked(path):
                pass
            print(f"Резервная копия проверена · {WorkspaceStore(path).backup()}")
    except (WorkspaceError, ValueError) as exc:
        print(f"Ошибка. {exc}", file=sys.stderr)
        return 1
    except (OSError, sqlite3.Error, OverflowError, RuntimeError):
        print("Ошибка. Проверьте формат копии, доступ к файлам, место на диске и поддержку жёстких ссылок.",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(cli())
