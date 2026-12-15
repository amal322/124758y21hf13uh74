#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1 || ! python3 -c 'import sqlite3,sys;sys.exit(sys.version_info < (3,10))'; then
  echo 'Для запуска нужен Python 3.10 или новее с SQLite. Инструкция в README.txt.' >&2
  exit 1
fi
umask 077
exec python3 -B -X utf8 service/server.py --open "$@"
