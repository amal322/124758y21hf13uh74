"""Local service for EGOX Operations. Run python3 service/server.py --open."""
from __future__ import annotations

import argparse
import contextlib
import html
import http.client
import json
import math
import os
import re
import sqlite3
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit

if __package__:
    from . import ai_team, workspace_api
    from .workspace import WorkspaceStore, WorkspaceError, read_json_bytes
    from .gmail_source import Gmail, GmailError
    from .telegram_source import Telegram, TelegramError
else:
    import ai_team
    import workspace_api
    from workspace import WorkspaceStore, WorkspaceError, read_json_bytes
    from gmail_source import Gmail, GmailError
    from telegram_source import Telegram, TelegramError

if __package__:
    from .money.api import Money, Forbidden
    from .money.client import money_page
else:
    from money.api import Money, Forbidden
    from money.client import money_page

BASE = Path(__file__).resolve().parent
PAGE = "EGOX-Operations-v29.html"
SERVICE = "egox-operations-v29"
MODEL_TASKS = {"order", "brief", "company", "risks", "contract", "dispatch"}
API_HEADER = "orders-v2"
PAGE_SIZE = 200
MAX_JSON_BYTES = 1_300_000
POLL_SECONDS = 60


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def as_text(value):
    if not isinstance(value, str):
        raise ApiError(400, "Ожидается текстовое значение.")
    try:
        value.encode("utf-8")
    except UnicodeError:
        raise ApiError(400, "Некорректная кодировка текста.") from None
    return value.strip()


def settings(data):
    token = as_text(data.get("token"))
    channels = data.get("channels")
    days = data.get("days", 7)
    if not re.fullmatch(r"xoxb-[A-Za-z0-9_-]{4,1024}", token):
        raise ApiError(400, "Введите токен Slack-бота, который начинается с xoxb-.")
    if not isinstance(channels, list) or not channels:
        raise ApiError(400, "Укажите ID хотя бы одного канала Slack.")
    channels = list(dict.fromkeys(as_text(c).upper() for c in channels))
    if any(not re.fullmatch(r"[CG][A-Z0-9]{2,31}", c) for c in channels):
        raise ApiError(400, "Проверьте ID каналов Slack. Каждый должен начинаться с C или G.")
    if type(days) is not int or not 1 <= days <= 365:
        raise ApiError(400, "Глубина истории должна быть от 1 до 365 дней.")
    return token, channels, days


def _probe_openai(key, selected):
    """Only read model metadata. Never send a prompt, API key in the URL or follow redirects."""
    for model in selected:
        conn = http.client.HTTPSConnection("api.openai.com", timeout=12)
        try:
            conn.request("GET", "/v1/models/" + quote(model, safe=""),
                         headers={"Authorization": "Bearer " + key, "Accept": "application/json"})
            reply = conn.getresponse()
            if reply.status != 200:
                status, message = {
                    401: (401, "Проверьте ключ OpenAI API."),
                    403: (403, f"Нет прав на чтение модели {model}. Проверьте разрешения проекта и ключа."),
                    404: (404, f"Модель {model} недоступна. Проверьте название и доступ проекта."),
                    429: (429, "Достигнут лимит OpenAI API. Повторите проверку позже."),
                }.get(reply.status, (502, "Ошибка проверки моделей OpenAI. Повторите позже."))
                raise ApiError(status, message)
            raw = reply.read(65537)
            if len(raw) > 65536:
                raise ValueError()
            body = json.loads(raw)
            if (not isinstance(body, dict) or body.get("object") != "model"
                    or not isinstance(body.get("id"), str) or not body["id"]):
                raise ValueError()
        except (ValueError, RecursionError):
            raise ApiError(502, "Не удалось проверить ответ OpenAI.") from None
        except (OSError, http.client.HTTPException):
            raise ApiError(502, "Нет ответа от OpenAI. Повторите проверку позже.") from None
        finally:
            conn.close()


class Orders:
    """Local connectors. Slack has a private SQLite cache. Keys live in memory."""

    def __init__(self, folder=BASE, cache=None, slack=None, llm=None):
        if slack is None or llm is None:
            if __package__:
                from . import slack_source as slack_module, llm as llm_module
            else:
                import slack_source as slack_module
                import llm as llm_module
            slack = slack or slack_module
            llm = llm or llm_module
        self.slack, self.llm = slack, llm
        self.gmail = Gmail()
        self.telegram = Telegram()
        self.tax = json.loads((Path(folder) / "tax.json").read_text("utf-8"))
        self.page = (Path(folder).parent / PAGE).read_bytes()
        directory = Path(cache) if cache is not None else Path.home() / ".egox-orders"
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        if directory.is_symlink():
            raise OSError("Некорректная папка для кэша.")
        # Never change permissions on an existing directory chosen by the user.
        self.store = WorkspaceStore(directory / "operations.sqlite3")
        self.money_only = False
        self.money = None
        self.money_error = ''
        try:
            self.money = Money(directory,self.store)
            self.telegram.money_card = self.money.card
        except (ValueError,OSError,sqlite3.Error):
            self.money_error = "Закрытый модуль недоступен. Проверьте настройки доступа в MONEY.md."
        # An exported standalone HTML never activates this bridge on a static host.
        self.page = self.page.replace(b'<meta charset="UTF-8">', b'<meta charset="UTF-8"><meta name="egox-store" content="sqlite-v1">', 1)
        self.path = directory / "slack.sqlite3"
        if self.path.is_symlink():
            raise OSError("Некорректный путь базы.")
        self.path.touch(mode=0o600, exist_ok=True)
        if os.name == "posix":
            self.path.chmod(0o600)
        with self.db() as db:
            slack.init(db)
        self.cond = threading.Condition()
        self.changing = self.syncing = self.stopped = False
        self.pending = False
        self.next_run = self.retry_at = self.verify_after = 0.0
        self.token = self.workspace = self.key = ""
        self.slack_identity = None
        self.model_revision = 0
        self.model_error = ""
        self.days = 7
        self.channels = []
        self.errors = []
        self.last_success = 0
        self.model = llm.DEFAULT_MODEL
        self.models = {}
        self.parse_slots = threading.BoundedSemaphore(2)
        self.worker = threading.Thread(target=self._loop, name="slack-sync", daemon=True)

    def db(self):
        return contextlib.closing(sqlite3.connect(self.path, timeout=10))

    def configure_env(self, env):
        # Explicit env credentials are never persisted to the cache or sent to HTML.
        if env.get("OPENAI_API_KEY"):
            try:
                self.set_model({"key": env["OPENAI_API_KEY"], "model": env.get("OPENAI_MODEL", "")})
            except ApiError as error:
                self.model_error = str(error)
        raw = env.get("SLACK_CHANNELS", "").strip()
        if env.get("SLACK_BOT_TOKEN") or raw:
            try:
                self.connect({"token": env.get("SLACK_BOT_TOKEN", ""),
                              "channels": re.split(r"[\s,;]+", raw) if raw else []})
            except ApiError as error:
                with self.cond:
                    self.errors = [str(error)]

    def start(self):
        self.worker.start()
        if self.money: self.money.bot.start()

    def close(self):
        if self.money: self.money.bot.close()
        self.telegram.disconnect()
        self.gmail.disconnect()
        with self.cond:
            self.stopped = True
            self.token = self.key = ""
            self.model_revision += 1
            self.cond.notify_all()
        if self.worker.is_alive():
            self.worker.join(timeout=3)

    def status(self):
        with self.cond:
            return {"service": SERVICE, "connected": bool(self.token), "workspace": self.workspace,
                    "channels": list(self.channels), "days": self.days, "lastSync": self.last_success,
                    "errors": list(self.errors), "pending": self.pending,
                    "busy": self.syncing or self.changing,
                    "retryAfter": max(0, math.ceil(self.retry_at - time.monotonic())),
                    "llm": bool(self.key), "model": self.model, "models": dict(self.models),
                    "modelError": self.model_error,
                    **self.gmail.status(), **self.telegram.status()}

    def messages(self, offset):
        with self.cond:
            if not self.token:
                return {"messages": [], "hasMore": False, "nextOffset": None}
            with self.db() as db:
                rows = self.slack.list_messages(db, self.channels, limit=PAGE_SIZE + 1, offset=offset)
            more = len(rows) > PAGE_SIZE
            return {"messages": rows[:PAGE_SIZE], "hasMore": more,
                    "nextOffset": offset + PAGE_SIZE if more else None}

    @staticmethod
    def safe_error(message, *secrets):
        s = str(message)
        for item in secrets:
            if item:
                s = s.replace(item, "•••")
        return re.sub(r"(?i)\b(?:xox[a-z]-|sk-|ya29\.|bearer\s+)\S+", "•••", s)[:500]

    def _verify_slack(self, token, channels, *, current):
        identity = self.slack.verify(token)
        result = identity
        with self.db() as db:
            if identity.get("ok"):
                if current and (identity["team_id"], identity["bot_id"]) != self.slack_identity:
                    self.slack.hide_history(db)
                    raise ApiError(409, "Изменился аккаунт Slack. Подключите его заново.")
                result = self.slack.verify_channels(db, token, identity, channels, current=current)
            elif current and identity.get("code") in {"invalid_auth", "token_expired", "token_revoked",
                                                     "account_inactive", "not_authed", "not_allowed_token_type"}:
                self.slack.hide_history(db)
        if not result.get("ok"):
            retry = int(result.get("retry_after") or 0)
            if retry:
                with self.cond:
                    wait = time.monotonic() + retry
                    if result is identity:
                        self.verify_after = wait
                    elif current:
                        self.retry_at = self.next_run = wait
            code = result.get("code")
            status = 429 if retry else 502 if code in {"network", "bad_response"} else 400
            raise ApiError(status, self.safe_error(result.get("error") or "Не удалось проверить Slack.", token))
        return identity

    def connect(self, data):
        with self.cond:
            if data.get("keepToken") is True and "token" not in data:
                if not self.token:
                    raise ApiError(400, "Укажите токен бота Slack.")
                data = {**data, "token": self.token}
            token, channels, days = settings(data)
            if self.changing or self.syncing:
                raise ApiError(409, "Дождитесь завершения обновления Slack.")
            if self.verify_after > time.monotonic():
                raise ApiError(429, "Slack временно ограничил проверку. Повторите попытку позже.")
            self.changing = True
        try:
            identity = self._verify_slack(token, channels, current=False)
            with self.cond:
                if self.stopped:
                    raise ApiError(409, "Локальный сервис остановлен.")
                with self.db() as db:
                    self.slack.bind(db, identity)
                self.token = token
                self.slack_identity = (identity["team_id"], identity["bot_id"])
                self.workspace = self.safe_error(identity.get("team") or identity["team_id"], token)
                self.retry_at = 0
                self.channels = channels
                self.days = days
                self.last_success = 0
                self.errors = []
                self.pending = True
                self.next_run = self.retry_at
        except ApiError:
            raise
        except Exception:
            raise ApiError(502, "Не удалось проверить подключение к Slack.") from None
        finally:
            with self.cond:
                self.changing = False
                self.cond.notify_all()
        return self.status()

    def disconnect(self):
        with self.cond:
            if self.changing:
                raise ApiError(409, "Дождитесь завершения настройки Slack.")
            self.changing = True
            self.token = self.workspace = ""
            self.slack_identity = None
            self.days = 7
            self.channels = []
            self.last_success = 0
            self.errors = []
            self.pending = False
            try:
                # No in-flight fetch can write data after cache removal.
                self.cond.wait_for(lambda: not self.syncing)
                with self.db() as db:
                    self.slack.clear(db)
                self.retry_at = self.next_run = 0
            finally:
                self.changing = False
                self.cond.notify_all()
        return self.status()

    def request_sync(self):
        with self.cond:
            if not self.token:
                raise ApiError(409, "Сначала подключите Slack.")
            if self.changing or self.syncing:
                return self.status()
            wait = math.ceil(self.retry_at - time.monotonic())
            if wait > 0:
                raise ApiError(429, f"Следующее обновление возможно через {wait} с.")
            self.next_run = 0
            self.pending = True
            self.cond.notify_all()
            return self.status()

    def _loop(self):
        while True:
            with self.cond:
                if self.stopped:
                    return
                if not self.token or self.changing:
                    self.cond.wait()
                    continue
                wait = self.next_run - time.monotonic()
                if wait > 0:
                    self.cond.wait(timeout=wait)
                    continue
                self.syncing = True
                token, channels, days = self.token, list(self.channels), self.days
            try:
                with self.db() as db:
                    result = self.slack.sync(db, token, channels, days=days,
                                             cancelled=lambda: self.stopped or not self.token)
                retry = max(0, int(result.get("retry_after") or 0))
                errors = [self.safe_error(s, token) for s in result.get("errors", [])]
                success = bool(result.get("ok") or result.get("pages"))
                pending = bool(result.get("pending"))
            except Exception:
                retry, success, pending = 0, False, True
                errors = ["Не удалось обновить Slack. Повторим попытку автоматически."]
            with self.cond:
                self.syncing = False
                now = time.monotonic()
                self.retry_at = now + retry
                self.next_run = max(now + POLL_SECONDS, self.retry_at)
                if self.token and not self.stopped:
                    self.errors = errors
                    self.pending = pending
                    if success:
                        self.last_success = int(time.time())
                self.cond.notify_all()
            del token

    def _check_slack(self):
        with self.cond:
            if self.syncing and not self.changing:
                self.cond.wait_for(lambda: not self.syncing or self.changing, timeout=3)
            if self.changing or self.syncing:
                raise ApiError(409, "Дождитесь завершения обновления Slack.")
            if not self.token:
                raise ApiError(409, "Сначала подключите Slack.")
            retry = math.ceil(max(self.retry_at, self.verify_after) - time.monotonic())
            if retry > 0:
                raise ApiError(429, f"Повторите проверку Slack через {retry} с.")
            self.changing = True
            token, channels = self.token, list(self.channels)
        try:
            self._verify_slack(token, channels, current=True)
            with self.cond:
                if self.stopped:
                    raise ApiError(409, "Локальный сервис остановлен.")
                if self.errors:
                    # Some channels may have been hidden after an earlier failure.
                    self.errors = []
                    self.pending = True
                    self.next_run = 0
            return f"Slack отвечает. Проверено каналов — {len(channels)}."
        except ApiError as exc:
            with self.cond:
                self.errors = [str(exc)]
            raise
        except Exception:
            raise ApiError(502, "Не удалось проверить подключение к Slack.") from None
        finally:
            with self.cond:
                self.changing = False
                self.cond.notify_all()

    def _check_models(self, key, model, overrides):
        if not key:
            raise ApiError(409, "Сначала подключите OpenAI.")
        selected = list(dict.fromkeys([model, *overrides.values()]))
        if not self.parse_slots.acquire(blocking=False):
            raise ApiError(429, "Дождитесь завершения текущего запроса к модели.")
        try:
            _probe_openai(key, selected)
        except ApiError as exc:
            raise ApiError(exc.status, self.safe_error(exc, key)) from None
        except Exception:
            raise ApiError(502, "Не удалось проверить доступ к моделям OpenAI.") from None
        finally:
            self.parse_slots.release()
        return f"OpenAI отвечает. Доступно моделей — {len(selected)}. Проверены только метаданные."

    def check(self, data):
        provider = as_text(data.get("provider"))
        if provider == "gmail":
            self.gmail.fetch("check", {})
            message = "Gmail отвечает. Доступ к профилю подтверждён."
        elif provider == "telegram":
            message = self.telegram.check()
        elif provider == "slack":
            message = self._check_slack()
        elif provider == "openai":
            with self.cond:
                key, model, overrides = self.key, self.model, self.models.copy()
                revision = self.model_revision
            message = self._check_models(key, model, overrides)
            with self.cond:
                if revision != self.model_revision:
                    raise ApiError(409, "Настройки OpenAI изменились. Повторите проверку.")
        else:
            raise ApiError(400, "Выберите Gmail, Slack, Telegram или OpenAI.")
        return {**self.status(), "provider": provider, "ok": True,
                "message": message, "checkedAt": int(time.time())}

    def set_model(self, data):
        reuse = data.get("keepKey") is True and "key" not in data
        key = "" if reuse else as_text(data.get("key"))
        if key and not re.fullmatch(r"[!-~]{1,1024}", key):
            raise ApiError(400, "Проверьте формат ключа OpenAI.")
        with self.cond:
            revision = self.model_revision
            if reuse:
                key = self.key
                if not key:
                    raise ApiError(400, "Введите ключ OpenAI API для подключения моделей.")
            if key:
                model = as_text(data.get("model", self.model)) or self.llm.DEFAULT_MODEL
                models = data.get("models", self.models)
                if not isinstance(models, dict) or not models.keys() <= MODEL_TASKS:
                    raise ApiError(400, "Проверьте задачи для моделей.")
                overrides = {name: as_text(value) for name, value in models.items()}
                overrides = {name: v for name, v in overrides.items() if v}
                for name in (model, *overrides.values()):
                    if (not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}", name)
                            or self.safe_error(name) != name or name in (key, self.key, self.token)
                            or any(len(secret) > 8 and secret in name for secret in (key, self.key, self.token))):
                        raise ApiError(400, "Проверьте названия моделей. Не вводите в эти поля ключи доступа.")
            else:
                model, overrides = self.llm.DEFAULT_MODEL, {}
        message = self._check_models(key, model, overrides) if key and data.get("verify") is True else ""
        with self.cond:
            if revision != self.model_revision or self.stopped:
                raise ApiError(409, "Настройки OpenAI изменились. Повторите сохранение.")
            self.key, self.model, self.models = key, model, overrides
            self.model_error = ""
            self.model_revision += 1
            if message:
                return {**self.status(), "ok": True, "provider": "openai",
                        "message": message, "checkedAt": int(time.time())}
            return self.status()

    def parse(self, data):
        text = as_text(data.get("text"))
        if not text or len(text) > 100_000:
            raise ApiError(400, "Для разбора нужен текст до 100 000 символов.")
        return self._run_model("order", self.llm.extract, text, self.tax)

    def assist(self, data):
        task = as_text(data.get("kind"))
        # Dispatch tuning uses the same configured model as live rerouting.
        # Keep the request's kind unchanged so the provider uses a closed,
        # advisory-only response schema.
        if task == "tune":
            task = "dispatch"
        if task not in MODEL_TASKS - {"order"}:
            raise ApiError(400, "Неизвестная задача для модели.")
        return self._run_model(task, self.llm.assist, data)

    def agent(self, data, *, operation="answer"):
        # The agent does not receive the workspace, connector objects or their configuration.
        try:
            source = ai_team.prepare(data, intent_only=operation == "intent")
        except ValueError as exc:
            raise ApiError(400, str(exc)) from None
        if operation == "route" and source["agent"] != "lead":
            raise ApiError(400, "Распределять задачи может только координатор.")
        handler = {"answer": ai_team.answer, "route": ai_team.route, "intent": ai_team.intent}[operation]
        return self._run_model("agent", handler, source, self.llm)

    def _run_model(self, task, func, *args):
        with self.cond:
            key, model = self.key, self.models.get(task, self.model)
            revision = self.model_revision
        if not key:
            raise ApiError(409, "Подключите ключ OpenAI в разделе «Подключения».")
        if not self.parse_slots.acquire(blocking=False):
            raise ApiError(429, "Дождитесь завершения текущего разбора.")
        try:
            result = func(*args, key, model)
            with self.cond:
                if revision != self.model_revision:
                    raise ApiError(409, "Настройки OpenAI изменились. Повторите запрос.")
            return {"result": result}
        except ApiError:
            raise
        except self.llm.ExtractionError as exc:
            raise ApiError(502, self.safe_error(exc, key)) from None
        except Exception:
            raise ApiError(502, "Ошибка обращения к модели. Проверьте подключение.") from None
        finally:
            self.parse_slots.release()


class Server(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(self, orders, port=8868):
        self.orders = orders
        super().__init__(("127.0.0.1", port), Handler)

    def handle_error(self, request, client_address):
        # Never log request lines, bodies, credentials, or upstream exception details.
        pass


class Handler(BaseHTTPRequestHandler):
    server_version = "EGOX"
    sys_version = ""
    timeout = 30

    def log_message(self, *args):
        pass

    def reply(self, status, body):
        html = isinstance(body, bytes)
        if not html:
            try:
                body = json.dumps(body, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
            except (ValueError, TypeError, OverflowError, RecursionError):
                # Do not drop the socket on an invalid connector result.
                status = 500
                body = json.dumps({"error": "Не удалось подготовить ответ сервера."}).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", ("text/html" if html else "application/json") + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        if html and (self.server.orders.money_only or self.path.split("?")[0] == "/money"):
            policy = "frame-ancestors 'self'; object-src 'none'; base-uri 'none'; connect-src 'self'; img-src data:; form-action 'none'"
        else:
            policy = "frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
        self.send_header("Content-Security-Policy", policy)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def body(self, limit=MAX_JSON_BYTES):
        if len(self.headers.get_all("Content-Type") or []) != 1 or self.headers.get_content_type() != "application/json":
            raise ApiError(415, "Требуется JSON.")
        lengths = self.headers.get_all("Content-Length") or []
        if (len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,10}", lengths[0])
                or "Transfer-Encoding" in self.headers):
            raise ApiError(400, "Некорректный запрос.")
        n = int(lengths[0])
        if n > limit:
            raise ApiError(413, "Слишком большой запрос.")
        try:
            raw = self.rfile.read(n)
            if len(raw) != n:
                raise ApiError(400, "Запрос передан не полностью.")
            data = read_json_bytes(raw)
        except (ValueError, RecursionError, UnicodeError):
            raise ApiError(400, "Невозможно прочитать JSON.") from None
        if not isinstance(data, dict):
            raise ApiError(400, "Ожидается объект JSON.")
        return data

    def route(self):
        port = self.server.server_port
        hosts = self.headers.get_all("Host") or []
        if len(hosts) != 1 or hosts[0] not in {f"127.0.0.1:{port}", f"localhost:{port}"}:
            raise ApiError(403, "Только локальный доступ.")
        origins = self.headers.get_all("Origin") or []
        if (origins or self.command == "POST") and origins != ["http://" + hosts[0]]:
            raise ApiError(403, "Недопустимый источник запроса.")
        u = urlsplit(self.path)
        app = self.server.orders
        if self.command=="GET" and (u.path=="/money" or (app.money_only and u.path=="/")):
            return money_page(False)
        if u.path=="/api/money" and self.command=="POST" and self.headers.get_all("X-EGOX")==[API_HEADER]:
            if not app.money:
                raise ApiError(503,app.money_error)
            try:
                return app.money.handle(self.body(23*1024*1024),self.headers.get('X-Money-Session',''))
            except Forbidden:
                raise ApiError(403,"Проверьте ключ входа и права доступа.")
            except ValueError as err:
                raise ApiError(400,str(err)[:400])
            except (TypeError,KeyError,IndexError,AttributeError,ArithmeticError,OverflowError):
                raise ApiError(400,"Проверьте формат полей и исходные данные.")
        if app.money_only:
            raise ApiError(404,"Этот сервер обслуживает только модуль денег.")
        if u.path == "/" and self.command == "GET":
            query = parse_qs(u.query, keep_blank_values=True)
            if "state" in query and ("code" in query or "error" in query):
                try:
                    app.gmail.callback(query)
                    message = "Gmail подключён"
                except GmailError as exc:
                    message = str(exc)
                return ("""<!doctype html><html lang="ru"><meta charset="utf-8">
                        <meta name="viewport" content="width=device-width,initial-scale=1">
                        <title>Gmail · EGOX</title><script>history.replaceState(null,'','/')</script>
                        <style>body{margin:14vh auto;max-width:480px;background:#131314;color:#eee;
                        font:16px system-ui;padding:24px}h1{font-size:22px}p{color:#aaa}
                        a{color:#b9bdfc}</style><h1>""" + html.escape(message) +
                        '</h1><p>Закройте эту вкладку и вернитесь к заказу.</p>'
                        '<a href="/">Открыть EGOX</a></html>').encode("utf-8")
            return app.page
        if not u.path.startswith("/api/"):
            raise ApiError(404, "Страница не найдена.")
        if self.headers.get_all("X-EGOX") != [API_HEADER]:
            raise ApiError(403, "Откройте EGOX в локальном приложении.")
        if u.path == "/api/workspace" or u.path.startswith("/api/workspace/"):
            return workspace_api.route(app.store, self.command, u, self.body)
        if self.command == "GET":
            if u.path == "/api/health":
                app.store.history("live")
                app.store.history("training")
                return {"ok": True, "service": SERVICE, "storage": "sqlite"}
            if u.path == "/api/status":
                return app.status()
            if u.path == "/api/telegram/events":
                return app.telegram.events()
            if u.path == "/api/messages":
                offset = parse_qs(u.query).get("offset", ["0"])[0]
                if not re.fullmatch(r"[0-9]{1,9}", offset):
                    raise ApiError(400, "Некорректная позиция в ленте.")
                return app.messages(int(offset))
        if self.command == "POST":
            args = self.body()
            if u.path == "/api/check":
                return app.check(args)
            if u.path == "/api/connect":
                return app.connect(args)
            if u.path == "/api/disconnect":
                return app.disconnect()
            if u.path == "/api/sync":
                return app.request_sync()
            if u.path == "/api/model":
                return app.set_model(args)
            if u.path == "/api/parse":
                return app.parse(args)
            if u.path == "/api/assist":
                return app.assist(args)
            if u.path == "/api/agent":
                return app.agent(args)
            if u.path == "/api/agent/intent":
                return app.agent(args, operation="intent")
            if u.path == "/api/agent/route":
                return app.agent(args, operation="route")
            if u.path == "/api/telegram/connect":
                app.telegram.connect(args)
                return app.status()
            if u.path == "/api/telegram/disconnect":
                app.telegram.disconnect()
                return app.status()
            if u.path == "/api/telegram/pair":
                invite = app.telegram.pair(args)
                return {**app.status(), **invite}
            if u.path == "/api/telegram/unpair":
                app.telegram.unpair(args)
                return app.status()
            if u.path == "/api/telegram/work":
                return app.telegram.work(args)
            if u.path == "/api/telegram/sync":
                return app.telegram.sync(args)
            if u.path == "/api/telegram/brief":
                return app.telegram.brief(args)
            if u.path == "/api/telegram/brief-status":
                return app.telegram.brief_status(args)
            if u.path == "/api/telegram/withdraw":
                return app.telegram.brief(args, withdraw=True)
            if u.path == "/api/telegram/ack":
                return app.telegram.ack(args)
            if u.path == "/api/telegram/photo":
                return app.telegram.photo(args)
            if u.path == "/api/gmail/connect":
                return app.gmail.connect(args, port)
            if u.path == "/api/gmail/disconnect":
                app.gmail.disconnect()
                return app.status()
            if u.path.startswith("/api/gmail/"):
                return app.gmail.fetch(u.path[len("/api/gmail/"):], args)
        raise ApiError(404, "Метод не найден.")

    def do_GET(self):
        try:
            result = self.route()
        except (ApiError, GmailError, TelegramError, WorkspaceError) as e:
            self.reply(e.status, {"error": str(e)})
        except Exception:
            self.reply(500, {"error": "Ошибка локального сервиса."})
        else:
            self.reply(200, result)

    do_POST = do_GET


def main():
    parser = argparse.ArgumentParser(description="EGOX Operations")
    parser.add_argument("--port", type=int, default=8868)
    parser.add_argument("--open", action="store_true", help="Открыть браузер")
    parser.add_argument("--data-dir", type=Path, help="Отдельный каталог для базы, копий и кэша")
    parser.add_argument('--money-only', action='store_true', help='Открывать только закрытый финансовый модуль')
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("Некорректный порт")
    try:
        app = Orders(cache=args.data_dir.expanduser().absolute() if args.data_dir else None)
    except (OSError, ValueError, sqlite3.Error, ImportError, WorkspaceError):
        raise SystemExit("Не удалось запустить EGOX. Распакуйте архив целиком и проверьте папку данных.") from None
    try:
        app.money_only = args.money_only
        server = Server(app, args.port)
    except OSError:
        raise SystemExit(f"Локальный порт {args.port} занят или недоступен. Выберите другой через --port.") from None
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"EGOX Operations  {url}\nSQLite  {app.path.parent / 'operations.sqlite3'}\nДля остановки нажмите Ctrl+C.", flush=True)
        try:
            if app.money_error:
                print(app.money_error,flush=True)
            elif (app.money.folder/'access.json').exists() and app.money.store.name.startswith('Локальная'):
                print('Деньги · личные ключи у администратора',app.money.folder/'access.json',flush=True)
            if not args.money_only:
                app.configure_env(os.environ)
            app.start()
            if args.open:
                import webbrowser
                webbrowser.open(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            app.close()


if __name__ == "__main__":
    main()
