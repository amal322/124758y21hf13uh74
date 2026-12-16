#!/bin/sh
cd "$(dirname "$0")" || exit 1
sh ./Start.sh "$@" || { printf '\nДля выхода нажмите Enter. '; read -r _; exit 1; }
