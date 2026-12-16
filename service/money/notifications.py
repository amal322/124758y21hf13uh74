"""Single-process Telegram reader for the dedicated EGOX Money bot.

Only explicitly enrolled numeric Telegram users in their own private chat
can query the sanitized snapshot. There is deliberately no commit callback.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import urllib.request
from contextlib import closing
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from .chat import ask, HELP, OWNERS, ROLES
from .common import cfg, dec, fmt, shift

if __package__.startswith("service."):
    from .. import telegram_source as tg
else:
    import telegram_source as tg

TASHKENT = timezone(timedelta(hours=5))
BOT_NAME = "finance_egox_bot"
SIMPLE_ERROR = "Временно нет доступа к данным. Повторите запрос позже."


def digest(role, pages, slot):
    """Select only the sections suitable for this role and notification."""
    if slot == "evening":
        if role not in OWNERS:
            return []
        return pages.get("cash", [])[:1] + pages.get("risks", [])[:1]
    if slot != "morning":
        return []
    if role == "timur":
        return pages.get("morning", [])[:1]
    if role in OWNERS:
        return (pages.get("morning", [])[:1] + pages.get("calendar", [])[:3]
                + pages.get("risks", [])[:1])
    return []


def _short(value, n):
    text = " ".join(str(value).split())
    return text if len(text) <= n else text[:n-1] + "…"


def _source(row, full=False):
    refs = row.get("refs") or []
    if not refs:
        return ""
    shown = refs if full else refs[:3]
    return ", ".join(map(str, shown)) + (f" и ещё {len(refs)-3}" if len(refs) > len(shown) else "")


def _value(key, val, rate):
    if val is None or val == "":
        return "—"
    if "$" in key and rate and rate > 0 and dec(val) is not None:
        return f"{val} / {fmt(dec(val)*rate)} сум"
    return str(val)


def render(sections, rate, *, limit=1820, compact=False):
    """Plain text, UTF-16 safe. Include source identifiers for each row."""
    if not sections:
        return "Нет отчёта. Проверьте загрузку исходных данных."
    parts = []
    omitted = False
    for section in sections:
        rows = section.get("rows", [])
        title = _short(section.get("title", "Деньги"), 110)
        if not compact and section.get("hint"):
            title += "\n" + _short(section["hint"], 240)
        if not rows:
            title += "\nНет строк." if compact else ""
        parts.append(title)
        series = (section.get("series") or [None])[0] if section.get("chart") else None
        top = max((dec(row.get(series)) or Decimal(0) for row in rows), default=Decimal(0))
        for i, row in enumerate(rows):
            if i >= (5 if compact else 12):
                omitted = True
                break
            cells = [f"{_short(k, 42)} · {_short(_value(k, v, rate), 110)}"
                     for k, v in row.items() if k not in {"refs", "level"}]
            line = "⁃ " + "  ".join(cells)
            if not compact and series and top > 0 and dec(row.get(series)) is not None:
                value = max(Decimal(0), dec(row[series]))
                line += "\n" + ("▰" * max(1, int(value*12/top)) if value else "·")
            if row.get("refs"):
                line += "\nИсточник · " + _source(row)
            if sum(map(len, parts)) + len(line) + len(parts) >= limit - 130:
                omitted = True
                break
            parts.append(line)
        if len("\n".join(parts)) >= limit - 130:
            omitted = True
            break
    suffix = "\nПоказана часть данных. Полный отчёт доступен в «Деньгах»." if omitted else ""
    return "\n".join(parts)[:limit-len(suffix)] + suffix


def _brief(sections, rate):
    """A long list of site payments must never obscure overdue invoices."""
    if not sections:
        return "Нет отчёта. Проверьте загрузку данных."
    # Always indicate incomplete output. Use a single message per slot and
    # point to the source report instead of silently losing later sections.
    total = 1800
    active = [s for s in sections if s.get("rows")]
    if not active:
        return "По загрузке в «Деньгах» пока нет строк. Проверьте актуальность исходных данных."
    summary = []
    clipped = False
    for index, section in enumerate(active):
        title = _short(section["title"], 70)
        budget = (total - 120 - len("\n".join(summary))) // (len(active)-index) - len(title) - 3
        summary.append(title)
        for row in section["rows"]:
            cells = []
            for k, v in row.items():
                if k in ("refs", "level", "Заказ", "По правилу, $", "Зачёт, $") or v in ("", None):
                    continue
                part = _short(_value(k, v, rate), 58)
                cells.append((part + " USD" if "сум" not in part else "$ " + part) if "$" in k else part)
            line = " · ".join(cells)
            first = (row.get("refs") or [None])[0]
            if first:
                line += "  #" + str(first)
            if len(line) + 1 > budget:
                clipped = True
                break
            summary.append(line)
            budget -= len(line) + 1
    if clipped:
        summary.append("Показана часть строк. Проверьте все суммы в «Деньгах» перед выплатой.")
    return "\n".join(summary)


def _excel(sections, rate):
    from .bank import xlsx
    cells = []
    for s in sections:
        cells.append([s.get("title", "Деньги")])
        if s.get("hint"):
            cells.append([s["hint"]])
        rows = s.get("rows", [])
        keys = list(dict.fromkeys(k for row in rows for k in row if k not in {"level", "refs"}))
        columns = [item for k in keys for item in ([k, k.replace("$", "сум")] if "$" in k else [k])]
        cells.append(columns + ["Источники"])
        for row in rows:
            record = []
            for k in keys:
                val = row.get(k)
                record.append(str(val) if val is not None else "")
                if "$" in k:
                    amount = dec(val)
                    record.append(fmt(amount*rate) if amount is not None and rate and rate > 0 else "")
            ids = _source(row, True)
            cells.append(record + [ids[:30000]])
            for start in range(30000, len(ids), 30000):
                cells.append([""]*len(record) + [ids[start:start+30000]])
        cells.append([])
    return xlsx(cells)


def _upload(token, user, content):
    if len(content) > 12_000_000:
        raise ValueError("Сузьте период для выгрузки.")
    boundary = "egox_" + secrets.token_hex(20)
    data = bytearray()
    for field, val in [("chat_id", str(user)), ("protect_content", "true")]:
        data.extend((f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"\r\n\r\n'
                     f'{val}\r\n').encode())
    data.extend((f'--{boundary}\r\nContent-Disposition: form-data; name="document"; filename="EGOX.xlsx"\r\n'
                 'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n').encode())
    data.extend(content)
    data.extend(f"\r\n--{boundary}--\r\n".encode())
    req = urllib.request.Request("https://api.telegram.org/bot" + token + "/sendDocument",
                                 data=bytes(data), headers={"Content-Type": "multipart/form-data; boundary=" + boundary})
    with urllib.request.build_opener(tg._NoRedirect()).open(req, timeout=20) as response:
        if json.loads(response.read(65536)).get("ok") is not True:
            raise ValueError("Не удалось передать отчёт.")


class FinanceBot:
    """The provider returns (role-filtered d, ISO date, role-filtered pages)."""

    def __init__(self, provider, state_dir, env=None):
        self._provider = provider
        self._file = Path(state_dir) / "money-notifications.sqlite3"
        self._exit = threading.Event()
        self._thread = None
        self._verified = False
        self._error = ""
        env = os.environ if env is None else env
        self._token = env.get("EGOX_MONEY_BOT_TOKEN", "").strip()
        self._users = {}
        self._morning = env.get("EGOX_MONEY_MORNING", "08:00")
        self._evening = env.get("EGOX_MONEY_EVENING", "20:00")
        if not self._token:
            return
        try:
            if not tg.TOKEN_RE.fullmatch(self._token):
                raise ValueError()
            for role in sorted(ROLES):
                value = env.get("EGOX_MONEY_TG_" + role.upper(), "").strip()
                if not value:
                    continue
                if not re.fullmatch(r"[1-9]\d{0,15}", value) or int(value) in self._users:
                    raise ValueError()
                self._users[int(value)] = role
            if not self._users or self._morning >= self._evening or not all(
                    re.fullmatch(r"(?:0\d|1\d|2[0-3]):[0-5]\d", s) for s in (self._morning, self._evening)):
                raise ValueError()
        except ValueError:
            self._users.clear()
            self._error = "Проверьте токен, часы рассылки и уникальные личные ID для бота «Деньги»."

    def status(self):
        return {"enabled": bool(self._users),
                "running": bool(self._verified and self._thread and self._thread.is_alive() and not self._exit.is_set()),
                "error": self._error}

    def start(self):
        if self._users and self._thread is None and not self._exit.is_set():
            self._thread = threading.Thread(target=self._loop, name="money-telegram", daemon=True)
            self._thread.start()
        return self

    def close(self):
        self._exit.set()
        if self._thread:
            self._thread.join(2)

    def _send(self, user, text):
        if not self._exit.is_set() and self._verified and user in self._users:
            tg._api(self._token, "sendMessage", chat_id=user, text=text,
                    protect_content=True, link_preview_options={"is_disabled": True})

    def _answer(self, message):
        if not self._verified or self._exit.is_set() or not isinstance(message, dict):
            return
        user = message.get("from") or {}
        chat = message.get("chat") or {}
        user_id = user.get("id")
        text = message.get("text")
        if (type(user_id) is not int or user_id not in self._users or user.get("is_bot") is not False
                or chat.get("type") != "private" or chat.get("id") != user_id
                or message.get("sender_chat") or message.get("business_connection_id")
                or message.get("forward_origin") or message.get("via_bot")
                or not isinstance(text, str) or not text.strip()):
            return
        role = self._users[user_id]
        command, _, args = text.strip().partition(" ")
        if command in {"/start", "/help", "/excel"} and not args:
            commands = "\n/morning — план выплат." if role != "otabek" else ""
            if role in OWNERS:
                commands += " /evening — расхождения и риски."
            self._send(user_id, "EGOX · Деньги\n" + HELP.get(role, HELP["owner"]) + commands +
                       "\n/excel и вопрос — файл с источниками. /source и ID — исходная запись. Подтверждение операций только в приложении.")
            return
        try:
            d, today, pages = self._provider(role)
            if command in {"/утро", "/morning", "/вечер", "/evening"}:
                sections = digest(role, pages, "morning" if command in {"/утро", "/morning"} else "evening")
            else:
                sections = ask(d, today, role, args if command == "/excel" else text, pages)
            rate = dec(cfg(d).get("rate"))
            if command == "/excel" and any(s.get("rows") for s in sections):
                file = _excel(sections, rate)
                if not self._exit.is_set() and self._verified:
                    _upload(self._token, user_id, file)
                return
            output = render(sections, rate)
        except Exception:
            # API errors can contain URLs or values which must not leave the server.
            output = SIMPLE_ERROR
        self._send(user_id, output)

    def _schedule(self, now):
        if not self._verified or self._exit.is_set():
            return
        now = now.astimezone(TASHKENT)
        clock = now.strftime("%H:%M")
        if clock < self._morning:
            return
        slot = "evening" if clock >= self._evening else "morning"
        today = now.date().isoformat()
        self._file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with closing(sqlite3.connect(self._file)) as store:
            store.execute("CREATE TABLE IF NOT EXISTS delivery (day TEXT, slot TEXT, recipient TEXT, "
                          "PRIMARY KEY(day,slot,recipient))")
            store.execute("DELETE FROM delivery WHERE day < ?", (shift(today, -14),))
            store.commit()
            failed = False
            for user, role in self._users.items():
                if self._exit.is_set() or role == "otabek" or slot == "evening" and role not in OWNERS:
                    continue
                who = hashlib.sha256(f"{self._token.split(':')[0]}:{user}:{role}".encode()).hexdigest()
                if store.execute("SELECT 1 FROM delivery WHERE day=? AND slot=? AND recipient=?",
                                 (today, slot, who)).fetchone():
                    continue
                try:
                    d, asof, pages = self._provider(role)
                    if asof != today:
                        raise ValueError()
                    sections = digest(role, pages, slot)
                    title = "Утро · выплаты" if slot == "morning" else "Вечер · сверка"
                    report = title + " · " + today + "\n" + _brief(sections, dec(cfg(d).get("rate")))
                    if self._exit.is_set():
                        return
                    self._send(user, report)
                except Exception:
                    failed = True
                    continue
                store.execute("INSERT OR IGNORE INTO delivery VALUES (?,?,?)", (today, slot, who))
                store.commit()
            self._error = "Не все получатели получили сводку. Проверьте личные ID и доступ к данным." if failed else ""

    def _loop(self):
        retry, offset, planned = 0, None, 0
        while not self._exit.is_set():
            try:
                if not self._verified:
                    if tg._verify(self._token).lower() != BOT_NAME:
                        self._error = "Указан другой бот. Требуется @finance_egox_bot."
                        return
                    self._verified = True
                    self._error = ""
                if time.monotonic() >= planned:
                    self._schedule(datetime.now(TASHKENT))
                    planned = time.monotonic() + 60
                updates = tg._api(self._token, "getUpdates", offset=offset or 0,
                                  timeout=12, limit=25, allowed_updates=["message"])
                for event in updates:
                    if self._exit.is_set():
                        return
                    candidate = event.get("update_id")
                    if type(candidate) is not int or (offset and candidate < offset):
                        continue
                    offset = candidate + 1
                    msg = event.get("message") or {}
                    timestamp = msg.get("date")
                    if type(timestamp) is int and -60 < time.time()-timestamp < 3600:
                        self._answer(msg)
                retry = 0
            except Exception as exc:
                self._error = "Не удалось синхронизировать финансового бота. Проверьте доступ и настройки."
                retry = max(getattr(exc, "retry", 0) or 0, min(120, max(5, retry*2)))
                self._exit.wait(retry)

