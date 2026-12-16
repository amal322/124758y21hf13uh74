"""Read-only Slack intake. The caller serializes sync / bind / clear on its worker."""

import http.client
import json
import math
import re
import sqlite3
import time
from urllib.parse import urlencode

_MICROS = 1_000_000
_MAX_PAGES = 10
_PAGE_SIZE = 100
_MAX_BYTES = 10_000_000
_TOKEN = re.compile(r"xoxb-[A-Za-z0-9_-]{4,1024}")
_CHANNEL = re.compile(r"[CG][A-Z0-9]{2,31}")
_TEAM = re.compile(r"T[A-Z0-9]{2,31}")
_BOT = re.compile(r"B[A-Z0-9]{2,31}")
_ORIGIN = re.compile(r"https://[a-z0-9-]{1,63}\.slack\.com/?")
_ERRORS = {
    "invalid_auth": "Проверьте токен бота Slack.",
    "not_authed": "Укажите токен бота Slack.",
    "token_revoked": "Токен Slack отозван. Подключите приложение заново.",
    "token_expired": "Срок действия токена Slack истёк.",
    "account_inactive": "Приложение Slack отключено.",
    "not_allowed_token_type": "Нужен токен бота Slack с префиксом xoxb-.",
    "channel_not_found": "Проверьте ID канала и доступ бота.",
    "not_in_channel": "Пригласите бота в этот канал.",
    "missing_scope": "Проверьте права channels:history или groups:history и переустановите приложение в Slack.",
    "restricted_action": "Доступ ограничен настройками Slack.",
    "invalid_cursor": "Срок действия страницы истёк. Загрузка продолжится с сохранённой позиции.",
    "ratelimited": "Slack временно ограничил частоту запросов.",
    "network": "Не удалось подключиться к Slack. Повторите синхронизацию позже.",
    "bad_response": "Slack вернул неожиданный ответ. Позиция чтения сохранена.",
    "not_linked": "Сначала подключите рабочее пространство Slack.",
    "invalid_channels": "Укажите ID каналов Slack, начинающиеся с C или G.",
    "invalid_days": "Глубина первой загрузки должна быть от 1 до 365 дней.",
}
_AUTH_ERRORS = {"not_authed", "invalid_auth", "token_revoked", "token_expired",
                "account_inactive", "not_allowed_token_type"}


class _SlackError(Exception):
    def __init__(self, code, wait=0):
        self.code = code if isinstance(code, str) and code in _ERRORS else "bad_response"
        self.wait = wait
        super().__init__(_ERRORS[self.code])


def _call(method, token, **params):
    """Fixed HTTPS origin, no redirects. Never put the bot token in a URL."""
    if not isinstance(token, str) or not _TOKEN.fullmatch(token):
        raise _SlackError("not_allowed_token_type")
    assert method in {"auth.test", "conversations.history"}
    path = "/api/" + method + ("?" + urlencode(params) if params else "")
    conn = http.client.HTTPSConnection("slack.com", timeout=12)
    try:
        conn.request("POST" if method == "auth.test" else "GET", path,
                     headers={"Authorization": "Bearer " + token,
                              "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
                              "Accept": "application/json"})
        res = conn.getresponse()
        if res.status == 429:
            retry = res.getheader("Retry-After", "60").strip()
            secs = int(retry) if re.fullmatch(r"[0-9]{1,9}", retry) else 60
            raise _SlackError("ratelimited", max(1, secs))
        if res.status != 200:
            raise _SlackError("invalid_auth" if res.status == 401 else "network")
        raw = res.read(_MAX_BYTES + 1)
        if len(raw) > _MAX_BYTES:
            raise _SlackError("bad_response")
        data = json.loads(raw.decode("utf-8"))
    except (OSError, http.client.HTTPException):
        raise _SlackError("network") from None
    except (ValueError, RecursionError):
        raise _SlackError("bad_response") from None
    finally:
        conn.close()
    if not isinstance(data, dict):
        raise _SlackError("bad_response")
    if data.get("ok") is not True:
        if data.get("error") in ("rate_limited", "ratelimited"):
            raise _SlackError("ratelimited", 60)
        raise _SlackError(data.get("error"))
    return data


def _scope(identity):
    if not isinstance(identity, dict) or identity.get("ok") is not True:
        raise _SlackError("invalid_auth")
    team = str(identity.get("team_id", ""))
    origin = str(identity.get("url", ""))
    if not _TEAM.fullmatch(team) or not _ORIGIN.fullmatch(origin):
        raise _SlackError("bad_response")
    bot = str(identity.get("bot_id", ""))
    if not _BOT.fullmatch(bot):
        raise _SlackError("not_allowed_token_type")
    return team, origin.rstrip("/"), bot


def verify(token: str) -> dict:
    try:
        reply = _call("auth.test", token)
        team, origin, bot = _scope(reply)
        return {"ok": True, "team_id": team, "bot_id": bot, "team": str(reply.get("team") or team),
                "url": origin + "/"}
    except _SlackError as error:
        return {"ok": False, "error": str(error), "code": error.code, "retry_after": error.wait}


def verify_channels(db, token, identity, channels, *, current=False):
    """Check history permission, without fetching recent messages or moving checkpoints."""
    team, _, bot = _scope(identity)
    scope = team + ":" + bot
    wait = db.execute("SELECT until FROM slack8_wait WHERE team=?", (team,)).fetchone()
    if wait and wait[0] > time.time():
        return dict(ok=False, code="ratelimited", error=_ERRORS["ratelimited"],
                    retry_after=max(1, math.ceil(wait[0] - time.time())))
    for channel in _channels(channels):
        try:
            # This bound predates Slack. A bot still needs the exact history permission.
            data = _call("conversations.history", token, channel=channel, limit=1, latest="1.000000")
            if not isinstance(data.get("messages"), list):
                raise _SlackError("bad_response")
        except _SlackError as error:
            with db:
                if error.wait:
                    db.execute("INSERT OR REPLACE INTO slack8_wait VALUES(?,?)",
                               (team, time.time() + error.wait))
                elif current and error.code in _AUTH_ERRORS | {"missing_scope"}:
                    db.execute("UPDATE slack8_access SET allowed=0 WHERE scope=?", (scope,))
                elif current and error.code in {"channel_not_found", "not_in_channel", "restricted_action"}:
                    db.execute("UPDATE slack8_access SET allowed=0 WHERE scope=? AND channel=?", (scope, channel))
            return dict(ok=False, code=error.code, error=channel + " · " + str(error), retry_after=error.wait)
    return {"ok": True}


def hide_history(db):
    with db:
        db.execute("UPDATE slack8_access SET allowed=0")


def init(db: sqlite3.Connection):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS slack8_team (
            id INTEGER PRIMARY KEY CHECK(id=1), team TEXT NOT NULL, origin TEXT NOT NULL, scope TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS slack8_wait (
            team TEXT PRIMARY KEY, until REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS slack8_access (
            scope TEXT, channel TEXT, allowed INTEGER, attempted REAL,
            PRIMARY KEY (scope,channel));
        CREATE TABLE IF NOT EXISTS slack8_checkpoint (
            scope TEXT, channel TEXT, floor INTEGER, high INTEGER, oldest INTEGER,
            latest INTEGER, cursor TEXT, before_ts INTEGER,
            PRIMARY KEY (scope,channel));
        CREATE TABLE IF NOT EXISTS slack8_message (
            scope TEXT, channel TEXT, ts INTEGER, body TEXT, author TEXT, edited TEXT,
            PRIMARY KEY (scope,channel,ts));
        CREATE INDEX IF NOT EXISTS slack8_recent ON slack8_message(scope,ts DESC);
    """)


def bind(db: sqlite3.Connection, identity: dict):
    """Select a verified workspace. Never store token data in these tables."""
    team, origin, bot = _scope(identity)
    with db:
        # A fresh token must establish access before cached history becomes visible again.
        db.execute("UPDATE slack8_access SET allowed=0")
        db.execute("INSERT OR REPLACE INTO slack8_team VALUES (1,?,?,?)", (team, origin, team+":"+bot))


def clear(db: sqlite3.Connection):
    """Forget all cached messages and checkpoints. Retain API throttling deadlines."""
    with db:
        for name in ("slack8_message", "slack8_checkpoint", "slack8_access", "slack8_team"):
            db.execute("DELETE FROM " + name)


def _micros(ts):
    if not isinstance(ts, str) or not re.fullmatch(r"\d{1,11}(?:\.\d{1,6})?", ts, re.ASCII):
        raise _SlackError("bad_response")
    seconds, _, fraction = ts.partition(".")
    return int(seconds) * _MICROS + int(fraction.ljust(6, "0"))


def _stamp(micros):
    return "%d.%06d" % divmod(micros, _MICROS)


def _plain(value, depth=0):
    """Flatten the text of Block Kit objects, not URLs or interactive payloads."""
    if depth > 12:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "\n".join(filter(None, (_plain(item, depth+1) for item in value)))
    if not isinstance(value, dict):
        return ""
    elements = value.get("elements")
    if isinstance(elements, list):
        joiner = "" if value.get("type") == "rich_text_section" else "\n"
        return joiner.join(_plain(e, depth+1) for e in elements)
    return "\n".join(filter(None, (_plain(value.get(k), depth+1) for k in
                                     ("title", "text", "value", "fields", "blocks"))))


def _message_body(message):
    # A visual block and the accessibility fallback often contain the same order.
    # Prefer the complete block over a shorter fallback, avoiding duplicate hours.
    def clean(raw):
        s = re.sub(r"<(?:https?://[^>|]+|[#@!][^>|]*)\|([^>]+)>", r"\1", raw)
        return s.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&").strip()

    def key(s):
        return re.sub(r"[\s_*~\x60]+", "", s).casefold()

    content = clean(_plain(message.get("blocks")))
    fallback = clean(_plain(message.get("text")))
    if not content or key(content) in key(fallback):
        content = fallback
    elif fallback and key(fallback) not in key(content):
        content = fallback + "\n" + content
    attachments = message.get("attachments")
    for item in attachments if isinstance(attachments, list) else []:
        if isinstance(item, dict):
            part = clean(_plain(item) or _plain(item.get("fallback")))
            if part and key(part) not in key(content):
                content += "\n" + part
    # Equal hour values on separate lines may refer to different environments.
    return content.strip()


def _store(db, scope, channel, ts, entry):
    if entry.get("type", "message") != "message":
        return 0, 0

    def forget(target):
        # Only remove a cached message on explicit evidence. Its absence
        # from a partial history page is not evidence of deletion.
        return 0, db.execute("DELETE FROM slack8_message WHERE scope=? AND channel=? AND ts=?",
                             (scope, channel, target)).rowcount

    subtype = entry.get("subtype")
    if subtype == "tombstone":
        return forget(ts)
    if subtype == "message_deleted":
        return forget(_micros(entry.get("deleted_ts")))
    if entry.get("hidden"):
        return 0, 0
    if entry.get("subtype") not in (None, "bot_message", "thread_broadcast", "file_share", "me_message"):
        return 0, 0
    body = _message_body(entry)
    author = str(entry.get("user") or entry.get("bot_id") or "")
    edited = entry.get("edited")
    stamp = str(edited.get("ts", "")) if isinstance(edited, dict) else ""
    if not body:
        if stamp and isinstance(entry.get("text"), str):
            _micros(stamp)
            return forget(ts)
        return 0, 0
    try:
        for value in (body, author, stamp):
            value.encode("utf-8")
    except UnicodeError:
        raise _SlackError("bad_response") from None
    row = db.execute("SELECT body,author,edited FROM slack8_message WHERE scope=? AND channel=? AND ts=?",
                     (scope, channel, ts)).fetchone()
    if row and tuple(row) == (body, author, stamp):
        return 0, 0
    db.execute("INSERT OR REPLACE INTO slack8_message VALUES(?,?,?,?,?,?)",
               (scope, channel, ts, body, author, stamp))
    return (0, 1) if row else (1, 0)


def _fetch_page(db, scope, token, channel, days):
    row = db.execute("""SELECT floor,high,oldest,latest,cursor,before_ts FROM slack8_checkpoint
                        WHERE scope=? AND channel=?""", (scope, channel)).fetchone()
    if row:
        floor, high, oldest, latest, cursor, before = row
    else:
        floor = high = max(0, int((time.time() - days * 86400) * _MICROS))
        oldest, latest, cursor, before = None, None, "", None
    if oldest is None:
        oldest = max(floor, high - 120 * _MICROS)
    args = {"channel": channel, "limit": _PAGE_SIZE, "oldest": _stamp(oldest)}
    if cursor:
        args["cursor"] = cursor
    if latest:
        args["latest"] = _stamp(latest)
    try:
        data = _call("conversations.history", token, **args)
    except _SlackError as error:
        if error.code == "invalid_cursor" and cursor:
            # Continue from the last committed message even after a long outage.
            with db:
                db.execute("""UPDATE slack8_checkpoint SET cursor='', latest=coalesce(before_ts,latest)
                              WHERE scope=? AND channel=?""", (scope, channel))
            return 0, 0, True
        raise
    messages = data.get("messages")
    meta = data.get("response_metadata") or {}
    if not isinstance(messages, list) or not isinstance(meta, dict):
        raise _SlackError("bad_response")
    if any(not isinstance(m, dict) for m in messages):
        raise _SlackError("bad_response")
    times = [_micros(m.get("ts")) for m in messages]
    if times:
        high = max(high, max(times))
    next_cursor = meta.get("next_cursor") or ""
    if not isinstance(next_cursor, str) or len(next_cursor) > 8192:
        raise _SlackError("bad_response")
    more = bool(next_cursor or data.get("has_more"))
    if more:
        boundary = min(times) if times else before
        if not next_cursor or cursor == next_cursor:
            if not boundary or boundary <= oldest or (latest and boundary >= latest):
                raise _SlackError("bad_response")
            next_cursor, latest = "", boundary
        before = boundary
    else:
        oldest = latest = before = None

    # Data and checkpoint advance in the same transaction, never across a request.
    added = changed = 0
    with db:
        for ts, message in zip(times, messages):
            a, c = _store(db, scope, channel, ts, message)
            added += a
            changed += c
        db.execute("INSERT OR REPLACE INTO slack8_checkpoint VALUES (?,?,?,?,?,?,?,?)",
                   (scope, channel, floor, high, oldest, latest, next_cursor, before))
        db.execute("INSERT OR REPLACE INTO slack8_access VALUES (?,?,1,?)", (scope, channel, time.time()))
    return added, changed, more


def _channels(ids):
    if not isinstance(ids, (list, tuple)) or not ids or not all(
            isinstance(c, str) and _CHANNEL.fullmatch(c) for c in ids):
        raise _SlackError("invalid_channels")
    return list(dict.fromkeys(ids))


def sync(db: sqlite3.Connection, token: str, channels: list, days: int = 7, *,
         cancelled=lambda: False) -> dict:
    """Read selected channels fairly, keeping the high-water mark across restarts."""
    result = dict(ok=True, added=0, updated=0, pages=0, pending=False, errors=[], retry_after=0)
    try:
        queue = _channels(channels)
        if type(days) is not int or not 1 <= days <= 365:
            raise _SlackError("invalid_days")
        linked = db.execute("SELECT team,scope FROM slack8_team").fetchone()
        if not linked:
            raise _SlackError("not_linked")
        team, scope = linked
        wait = db.execute("SELECT until FROM slack8_wait WHERE team=?", (team,)).fetchone()
        if wait and wait[0] > time.time():
            raise _SlackError("ratelimited", max(1, math.ceil(wait[0] - time.time())))
    except _SlackError as exc:
        result.update(ok=False, errors=[str(exc)], retry_after=exc.wait, pending=bool(exc.wait))
        return result

    # Round-robin is essential on installations limited to one call per minute.
    last = dict(db.execute("SELECT channel,attempted FROM slack8_access WHERE scope=?", (scope,)))
    queue.sort(key=lambda channel: last.get(channel, 0))
    for index in range(_MAX_PAGES):
        if not queue or cancelled():
            break
        if index:
            time.sleep(1)
            if cancelled():
                break
        channel = queue.pop(0)
        try:
            added, changed, more = _fetch_page(db, scope, token, channel, days)
        except _SlackError as exc:
            result["errors"].append(channel + " · " + str(exc))
            if exc.wait:
                with db:
                    db.execute("INSERT OR REPLACE INTO slack8_wait VALUES(?,?)",
                               (team, time.time()+exc.wait))
                result.update(retry_after=exc.wait, pending=True)
                break
            if exc.code in _AUTH_ERRORS:
                with db:
                    db.execute("UPDATE slack8_access SET allowed=0 WHERE scope=?", (scope,))
                break
            if exc.code == "network":
                break
            # Permanently invalid channels must not starve the others.
            with db:
                db.execute("INSERT OR REPLACE INTO slack8_access VALUES (?,?,0,?)", (scope, channel, time.time()))
            continue
        result["pages"] += 1
        result["added"] += added
        result["updated"] += changed
        if more:
            queue.append(channel)
    result.update(ok=not result["errors"], pending=result["pending"] or bool(queue))
    return result


def list_messages(db: sqlite3.Connection, channels: list, limit: int = 200, offset: int = 0) -> list:
    linked = db.execute("SELECT team,origin,scope FROM slack8_team").fetchone()
    if not linked or not channels:
        return []
    ids = _channels(channels)
    team, origin, scope = linked
    placeholders = ",".join("?" for _ in ids)
    rows = db.execute("SELECT channel,ts,body,author,edited FROM slack8_message JOIN slack8_access USING (scope,channel) WHERE allowed=1 AND scope=? "
                      f"AND channel IN ({placeholders}) ORDER BY ts DESC,channel LIMIT ? OFFSET ?",
                      [scope, *ids, max(0, int(limit)), max(0, int(offset))])
    return [{"id": f"{team}:{channel}:{_stamp(ts)}", "channel": channel, "ts": _stamp(ts),
             "text": body, "user": author, "edited": edited,
             "url": f"{origin}/archives/{channel}/p{ts}"}
            for channel, ts, body, author, edited in rows]
