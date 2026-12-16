"""Session-scoped Telegram connector for a dedicated EGOX operations bot.

Only the server knows bot credentials, Telegram user ids and file ids. All
network operations run outside the state lock. A generation counter fences
off replies from a stopped session, including an in-flight getUpdates call.
"""
from __future__ import annotations

import base64
from datetime import date, timedelta
import hashlib
import http.client
import json
import re
import secrets
import threading
import time
import urllib.error
import urllib.request

PHOTO_LIMIT = 4 * 1024 * 1024
TOKEN_RE = re.compile(r"[0-9]{3,20}:[a-zA-Z0-9_-]{20,120}")
PERSON_RE = re.compile(r"[a-zA-Z0-9_-]{1,80}")
WORK_ID_RE = re.compile(r"[a-zA-Z0-9_-]{1,100}")
INVITE_TTL = 900


class TelegramError(Exception):
    def __init__(self, status, message, retry=0):
        super().__init__(message)
        self.status = status
        self.retry = retry


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _request(path, payload=None, timeout=12):
    # Never interpolate errors into messages or follow a redirect: the bot
    # token is part of Telegram's URL. Only requests to Telegram are allowed.
    download = payload is None
    try:
        if download:
            req = urllib.request.Request("https://api.telegram.org/" + path)
        else:
            req = urllib.request.Request("https://api.telegram.org/" + path,
                                         data=json.dumps(payload, allow_nan=False).encode(),
                                         headers={"Content-Type": "application/json"})
        opener = urllib.request.build_opener(_NoRedirect)
        with opener.open(req, timeout=timeout) as raw:
            body = raw.read(PHOTO_LIMIT + 1)
            if len(body) > PHOTO_LIMIT:
                raise TelegramError(413, "Слишком большой ответ Telegram.")
            if download:
                if not body.startswith(b"\xff\xd8\xff"):
                    raise TelegramError(502, "Telegram не вернул фотографию JPEG.")
                return body
            result = json.loads(body)
            if not isinstance(result, dict) or result.get("ok") is not True or "result" not in result:
                raise TelegramError(502, "Неожиданный ответ Telegram.")
            return result["result"]
    except urllib.error.HTTPError as exc:
        retry = 0
        with exc:
            if exc.code == 429:
                try:
                    retry = min(int(threading.TIMEOUT_MAX / 2),
                                max(1, int(json.loads(exc.read(8192))["parameters"]["retry_after"])))
                except (KeyError, TypeError, ValueError, OSError, OverflowError, RecursionError, http.client.HTTPException):
                    retry = 30
        status, text = {
            400: (400, "Telegram отклонил запрос. Проверьте права бота и доступ к чату."),
            401: (401, "Telegram не подтвердил токен. Проверьте его у BotFather."),
            403: (403, "Нет доступа к чату. Проверьте, не заблокирован ли бот у оператора."),
            404: (400, "Проверьте токен Telegram и повторите подключение."),
            409: (409, "Обновления получает другой сервис. Остановите его или выберите отдельного бота."),
            429: (429, f"Telegram ограничил запросы на {retry} с.")
        }.get(exc.code, (502, "Ошибка Telegram. Повторите позже."))
        raise TelegramError(status, text, retry) from None
    except (OSError, ValueError, RecursionError, http.client.HTTPException):
        raise TelegramError(502, "Не удалось получить ответ Telegram. Проверьте сеть.") from None


def _api(token, method, **fields):
    return _request(f"bot{token}/{method}", fields, timeout=35 if method == "getUpdates" else 12)


def _verify(token):
    profile = _api(token, "getMe")
    if (not isinstance(profile, dict) or profile.get("is_bot") is not True or
            not isinstance(profile.get("username"), str) or
            not re.fullmatch(r"[a-zA-Z0-9_]{3,64}", profile["username"])):
        raise TelegramError(502, "Не удалось получить имя бота.")
    hook = _api(token, "getWebhookInfo")
    if not isinstance(hook, dict) or "url" not in hook:
        raise TelegramError(502, "Не удалось проверить режим обновлений Telegram.")
    if hook["url"]:
        raise TelegramError(409, "Бот уже использует webhook. Подключите отдельного бота без webhook.")
    return profile["username"]


def _person(data):
    person = data.get("personId")
    if not isinstance(person, str) or not PERSON_RE.fullmatch(person):
        raise TelegramError(400, "Выберите сотрудника из HR.")
    return person


class Telegram:
    def __init__(self):
        self.cv = threading.Condition()
        self.revision = 0
        self.changing = False
        self.money_card = None  # Optional local approval-queue callback. No ledger writes.
        self._reset()

    def _reset(self):
        self.token = self.name = ""
        self.last = self.offset = 0
        self.poll_error = ""
        self.failed = {}
        self.invitations = {}
        self.people = {}
        self.assigned = {}
        self.versions = {}
        self.work_tasks = {}
        self.work_buttons = {}
        self.work_versions = set()
        self.briefs = {}
        self.launched = set()
        self.withdrawn = {}
        self.buttons = {}
        self.prompts = {}
        self.inbox = {}
        self.photos = {}
        self.outbox = []
        self.chat_ready = {}
        self.send_ready = 0.

    def _need(self):
        if not self.token:
            raise TelegramError(409, "Сначала подключите Telegram.")

    def status(self):
        with self.cv:
            self._prune_failed()
            self.outbox = [a for a in self.outbox if self._relevant(a)]
            error = next((msg for msg, _ in self.failed.values()), "")
            return {"telegram": bool(self.token), "telegramBot": self.name,
                    "telegramPaired": sorted(self.people), "telegramLastSync": self.last,
                    "telegramError": self.poll_error or error,
                    "telegramPending": len(self.inbox), "telegramQueue": len(self.outbox)}

    def connect(self, data):
        raw = data.get("token")
        token = raw.strip() if isinstance(raw, str) else ""
        if not TOKEN_RE.fullmatch(token):
            raise TelegramError(400, "Введите токен бота Telegram, полученный у BotFather.")
        with self.cv:
            if self.token or self.changing:
                raise TelegramError(409, "Для смены бота сначала отключите текущее подключение.")
            rev = self.revision
            self.changing = True
        try:
            name = _verify(token)
            with self.cv:
                if rev != self.revision:
                    raise TelegramError(409, "Подключение отменено.")
                self.token, self.name = token, name
                for worker in (self._poll, self._deliver):
                    threading.Thread(target=worker, name="telegram-" + worker.__name__,
                                     args=(rev,), daemon=True).start()
        finally:
            with self.cv:
                self.changing = False

    def check(self):
        with self.cv:
            self._need()
            token, rev = self.token, self.revision
        name = _verify(token)
        with self.cv:
            if rev != self.revision:
                raise TelegramError(409, "Подключение Telegram изменилось.")
            self.name = name
            return f"Telegram отвечает. Бот @{name}, привязано сотрудников — {len(self.people)}."

    def disconnect(self):
        with self.cv:
            self.revision += 1
            self._reset()
            self.cv.notify_all()

    def _revoke(self, person):
        now = time.time()
        self.invitations = {k: (p, exp) for k, (p, exp) in self.invitations.items() if p != person and exp > now}

    def pair(self, data):
        person = _person(data)
        with self.cv:
            self._need()
            if person in self.people:
                raise TelegramError(409, "Сотрудник уже привязан к Telegram.")
            self._revoke(person)
            secret = secrets.token_urlsafe(24)
            expires = int(time.time()) + INVITE_TTL
            self.invitations[secret] = (person, expires)
            return {"url": f"https://t.me/{self.name}?start={secret}", "expires": expires}

    def unpair(self, data):
        person = _person(data)
        with self.cv:
            self._need()
            self._revoke(person)
            chat = self.people.pop(person, None)
            if chat is None:
                return
            self.prompts.pop(chat, None)
            self.outbox = [item for item in self.outbox if item["chat"] != chat]
            for job, task in list(self.work_tasks.items()):
                if task["personId"] == person:
                    self._drop_work(job)
            for batch in self.briefs.values():
                row = batch["rows"].get(person)
                if row:
                    # Never forward the itinerary or a cancellation for one
                    # account to a different account bound to this HR record.
                    if row["state"] == "withdrawn":
                        row.update(chat=None, touched=False, parts=[], progress=0)
                        continue
                    lost = row.get("lost") or row["touched"]
                    row.update(chat=None, state="unpaired", error="Нет привязки к Telegram.",
                               progress=0, touched=False, lost=lost, parts=[])
                    if lost:
                        row["error"] = "Прежний чат недоступен. Предупредите получателя лично."
            led = {k[:2] for k, row in self.assigned.items() if k[2] == person and row["task"]["lead"]}
            for key in list(self.assigned):
                if key[2] == person or key[:2] in led:
                    self._withdraw(key)

    def events(self):
        with self.cv:
            return {**self.status(), "events": list(self.inbox.values())[:200]}

    def work(self, data):
        """Dispatch or revoke a single human task, independent of any shift."""
        job, token = data.get("id"), data.get("token")
        withdraw = data.get("withdraw", False)
        if (not all(isinstance(s, str) and WORK_ID_RE.fullmatch(s) for s in (job, token))
                or type(withdraw) is not bool):
            raise TelegramError(400, "Проверьте номер и версию задачи.")
        if not withdraw:
            person, stage = _person(data), data.get("stage")
            title, due = data.get("title"), data.get("due")
            if (stage not in ("new", "work") or not isinstance(title, str) or not title.strip()
                    or len(title) > 500 or not isinstance(due, str)):
                raise TelegramError(400, "Проверьте название, срок и статус задачи.")
            try:
                title.encode()
                if due and date.fromisoformat(due).isoformat() != due:
                    raise ValueError()
            except ValueError:
                raise TelegramError(400, "Проверьте кодировку названия и дату задачи.") from None
        with self.cv:
            self._need()
            if data.get("demo") or data.get("training"):
                raise TelegramError(409, "В учебном режиме рассылка недоступна.")
            if withdraw:
                # Remember a withdrawal even if the send request is delayed.
                self.work_versions.add((job, token))
                if self.work_tasks.get(job, {}).get("token") == token:
                    self._drop_work(job)
                return {"queued": 0}
            if (job, token) in self.work_versions:
                return {"queued": 0}
            if person not in self.people:
                raise TelegramError(409, "Сначала привяжите сотрудника к Telegram.")
            self._drop_work(job)
            self.work_versions.add((job, token))
            self.work_tasks[job] = dict(personId=person, token=token, stage=stage,
                                        title=title.strip(), due=due)
            self._work_card(job)
            return {"queued": 1}

    def _drop_work(self, job):
        task = self.work_tasks.pop(job, None)
        if task:
            self._expire_work_button(task)

    def _expire_work_button(self, task):
        nonce = task.get("nonce")
        if nonce:
            self.work_buttons.pop(nonce, None)
            self.outbox = [item for item in self.outbox if item["nonce"] != nonce]

    def _work_card(self, job, at=None):
        task = self.work_tasks[job]
        self._expire_work_button(task)
        # The dispatch token stays in EGOX. A one-use nonce identifies the
        # current button and has a prefix that a visit nonce cannot contain.
        nonce = task["nonce"] = "w." + secrets.token_urlsafe(12)
        self.work_buttons[nonce] = job
        pending = task["stage"] == "new"
        action, label = ("taskStart", "Начать работу") if pending else ("taskEnd", "Завершить задачу")
        header = "Новая задача" if pending else "Задача в работе"
        if at is not None:
            header += " · " + self._clock(at)
        due = "Срок · " + date.fromisoformat(task["due"]).strftime("%d.%m.%Y") if task["due"] else "Без срока"
        self._say(task["personId"], f"{header}\n\n{task['title']}\n\n{due}",
                  [[{"text": label, "callback_data": nonce + ":" + action}]], nonce=nonce)

    def _work_action(self, nonce, action, person, at):
        job = self.work_buttons.get(nonce)
        task = self.work_tasks.get(job)
        if not task or task["personId"] != person or task["nonce"] != nonce:
            return "Задача недоступна. Откройте /plan."
        if action != ("taskStart" if task["stage"] == "new" else "taskEnd"):
            return "Действие недоступно. Откройте /plan."
        event_id = secrets.token_hex(16)
        self.inbox[event_id] = dict(id=event_id, scope="work_" + job, jobId=job, personId=person,
                                    token=task["token"], type=action, source="telegram", at=at)
        if action == "taskStart":
            task["stage"] = "work"
            self._work_card(job, at)
            return "Начало работы отмечено"
        self._drop_work(job)
        return "Задача завершена · " + self._clock(at)

    def ack(self, data):
        ids = data.get("ids")
        if not isinstance(ids, list) or len(ids) > 1000 or any(not isinstance(i, str) for i in ids):
            raise TelegramError(400, "Некорректное подтверждение событий.")
        with self.cv:
            for i in ids:
                self.inbox.pop(i, None)
            return {"pending": len(self.inbox)}

    def photo(self, data):
        ref = data.get("photo")
        with self.cv:
            self._need()
            if not isinstance(ref, str) or ref not in self.photos:
                raise TelegramError(404, "Фото недоступно в текущем сеансе Telegram.")
            token, rev, fid = self.token, self.revision, self.photos[ref]
        meta = _api(token, "getFile", file_id=fid)
        path = meta.get("file_path") if isinstance(meta, dict) else None
        if not isinstance(path, str) or not re.fullmatch(r"(?:[\w-]+/)*[\w-]+\.jpe?g", path, re.ASCII | re.I):
            raise TelegramError(502, "Неожиданный формат файла Telegram.")
        raw = _request("file/bot" + token + "/" + path)
        with self.cv:
            if rev != self.revision:
                raise TelegramError(409, "Сеанс Telegram завершён.")
            return {"data": "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")}

    _stages = ("planned", "enroute", "arrived", "ready", "recording", "done", "issue", "cancelled")
    _terminal = frozenset(("done", "issue", "cancelled"))

    @staticmethod
    def _id(v):
        if not isinstance(v, str) or not re.fullmatch(r"[a-zA-Z0-9.:_-]{1,180}", v):
            raise TelegramError(400, "Некорректный идентификатор смены или выезда.")
        return v

    def _task(self, raw):
        if not isinstance(raw, dict):
            raise TelegramError(400, "Проверьте формат выезда.")
        person, job = _person(raw), self._id(raw.get("id"))
        text, status = raw.get("text"), raw.get("status")
        count, lead = raw.get("devices"), raw.get("lead", True)
        if (not isinstance(text, str) or not text.strip() or len(text) > 3000 or
                status not in self._stages or type(lead) is not bool or
                type(count) is not int or count < (0 if status in self._terminal else 1) or count > 1_000_000):
            raise TelegramError(400, "Проверьте статус, текст и число устройств в задании.")
        notice = raw.get("notice", "")
        if not isinstance(notice, str) or len(notice) > 600:
            raise TelegramError(400, "Уведомление должно содержать не более 600 символов.")
        try:
            text.encode()
            notice.encode()
        except UnicodeError:
            raise TelegramError(400, "Неверная кодировка задания.") from None
        task = dict(id=job, personId=person, text=text.strip(), status=status, devices=count, lead=lead,
                    notice=notice.strip())
        # These fields come solely from the dispatch, never from /card text.
        # Older clients may omit them. Preserve the rest of the shift flow.
        for name in ("order", "location", "operator"):
            value = raw.get(name)
            if isinstance(value, str) and 0 < len(value.strip()) <= 180:
                task[name] = value.strip()
        # Older shifts do not require personal setup confirmations. Keep
        # absence distinct from 0 (a tracked setup that has not begun).
        if "setup25" in raw:
            setup = raw["setup25"]
            if (type(setup) is not int or not 0 <= setup <= 2
                    or (status in ("planned", "enroute") and setup != 0)
                    or (lead and status in ("ready", "recording", "done") and setup != 2)):
                raise TelegramError(400, "Проверьте личные отметки настройки и этап выезда.")
            task["setup25"] = setup
        if "date" in raw:
            try:
                day = date.fromisoformat(raw["date"])
                if raw["date"] != day.isoformat():
                    raise ValueError()
            except (TypeError, ValueError):
                raise TelegramError(400, "Проверьте дату смены.") from None
            task["date"] = raw["date"]
        before, assisted = raw.get("waitFor", []), raw.get("assisted", False)
        if not isinstance(before, list) or len(before) > 2000 or job in before or type(assisted) is not bool:
            raise TelegramError(400, "Проверьте очерёдность выездов и режим сопровождения.")
        task["waitFor"] = list(dict.fromkeys(self._id(i) for i in before))
        task["assisted"] = assisted
        # Legacy clients omit times. New dispatches include local departure
        # minutes for cross-order sequencing without sharing other jobs.
        if "depart" in raw:
            if type(raw["depart"]) is not int or not 0 <= raw["depart"] < 1440:
                raise TelegramError(400, "Проверьте время выезда.")
            task["depart"] = raw["depart"]
        if type(raw.get("waitExternal", False)) is not bool:
            raise TelegramError(400, "Проверьте очерёдность смен.")
        task["waitExternal"] = raw.get("waitExternal", False)
        for name, lo, hi in (("lat", -90, 90), ("lng", -180, 180), ("hours", 0, 1_000_000)):
            n = raw.get(name)
            if n is not None:
                if type(n) not in (int, float) or not lo <= n <= hi:
                    raise TelegramError(400, "Проверьте координаты и плановые часы.")
                task[name] = n
        return task

    @staticmethod
    def _today():
        return date.fromisoformat(time.strftime("%Y-%m-%d", time.gmtime(time.time() + 18000)))

    def _brief_target(self, data):
        scope = self._id(data.get("scope"))
        day = data.get("date")
        try:
            if date.fromisoformat(day).isoformat() != day:
                raise ValueError()
        except (TypeError, ValueError):
            raise TelegramError(400, "Проверьте дату маршрута.") from None
        if data.get("training") or data.get("demo"):
            raise TelegramError(409, "В учебном режиме рассылка недоступна.")
        return scope, day

    def _itineraries(self, data, day):
        tasks = data.get("tasks")
        if (data.get("confirmed") is not True or data.get("started") is not False
                or data.get("blocked") or not isinstance(tasks, list) or not 1 <= len(tasks) <= 2000):
            raise TelegramError(400, "Нужен подтверждённый план до запуска смены без блокировок.")
        seen, groups = set(), {}
        for item in tasks:
            task = self._task(item)
            person, job = task["personId"], task["id"]
            if (task["status"] != "planned" or task.get("date", day) != day
                    or (person, job) in seen or item.get("training") or item.get("demo")):
                raise TelegramError(400, "Проверьте дату, статусы и повторы назначений.")
            seen.add((person, job))
            depart = item.get("depart")
            if depart is None:
                mt = re.search(r"(?<![0-9])([01]?[0-9]|2[0-3]):([0-5][0-9])", task["text"])
                depart = 60 * int(mt[1]) + int(mt[2]) if mt else 1439
            if type(depart) is not int or not 0 <= depart < 1440:
                raise TelegramError(400, "Проверьте время выезда.")
            # The same input is used for live dispatch, where the last line
            # asks for a photo. A preview must not invite immediate action.
            lines = [ln for ln in task["text"].splitlines() if not ln.startswith(
                ("Пришлите фото готовой площадки", "Подтвердите выезд и прибытие"))]
            if "lat" in task and "lng" in task:
                lines.append(f"https://www.openstreetmap.org/?mlat={task['lat']}&mlon={task['lng']}")
            groups.setdefault(person, []).append((depart, job, "\n".join(lines)))
        return {person: [text for _, _, text in sorted(rows)] for person, rows in groups.items()}

    @staticmethod
    def _brief_parts(day, stops, update, previous=""):
        if not stops:
            # An operator can have several projects and shifts on that day.
            # Only the named itinerary was recalled.
            context = f"\n{previous}" if previous else ""
            return [f"Маршрут на {day} отозван.{context}\nНе выезжайте по этому расписанию. Остальные назначения в силе."]
        title = "Маршрут обновлён. Предыдущая версия отменена." if update else "Ваш маршрут"
        header = f"{title} · {day} · Ташкент\nСмена ещё не запущена. Дождитесь заданий с кнопками для отметок."
        chunks = []
        for i, text in enumerate(stops, 1):
            block = f"Выезд {i} из {len(stops)}\n{text}"
            if not chunks or len(chunks[-1]) + len(block) > 3700:
                chunks.append(block)
            else:
                chunks[-1] += "\n\n" + block
        return [header + (f" Часть {i} из {len(chunks)}." if len(chunks) > 1 else "") +
                "\n\n" + chunk for i, chunk in enumerate(chunks, 1)]

    def _brief_queue(self, scope, person, row):
        row.update(state="pending", error="")
        self._say(person, row["parts"][row["progress"]], brief=(scope, row["generation"]))

    def _brief_result(self, scope, day, queued=0, unchanged=0):
        batch = self.briefs.get(scope, {})
        if batch and batch["date"] != day:
            raise TelegramError(409, "Дата не соответствует ранее отправленному плану.")
        people = []
        for person, row in batch.get("rows", {}).items():
            people.append({"personId": person, "status": row["state"], "error": row["error"],
                           "count": row["count"], "partsSent": row["progress"],
                           "parts": len(row["parts"]), "withdrawal": not row["count"]})
        return {"scope": scope, "date": day, "operators": people, "queued": queued, "unchanged": unchanged,
                "unpaired": [p["personId"] for p in people if p["status"] == "unpaired"],
                **{s: sum(p["status"] == s for p in people) for s in ("sent", "pending", "failed", "withdrawn")}}

    def brief_status(self, data):
        scope, day = self._brief_target(data)
        with self.cv:
            self._need()
            return self._brief_result(scope, day)

    def brief(self, data, withdraw=False):
        """Read-only itineraries. They never populate assigned/buttons/inbox.
        Each person has one delivery cursor, retained across explicit retries.
        """
        scope, day = self._brief_target(data)
        groups = {} if withdraw else self._itineraries(data, day)
        revision = data.get("revision")
        if revision is not None and (type(revision) is not int or not 0 <= revision <= 2**53 - 1):
            raise TelegramError(400, "Некорректная версия плана.")
        digest = hashlib.sha256(json.dumps(groups, sort_keys=True).encode()).digest()
        with self.cv:
            self._need()
            today = self._today()
            if day not in (today.isoformat(), (today + timedelta(days=1)).isoformat()):
                raise TelegramError(409, "Расписание можно отправить на сегодня или завтра по Ташкенту.")
            if scope in self.launched:
                raise TelegramError(409, "Смена уже запущена. Используйте действующие задания.")
            batch = self.briefs.get(scope)
            if batch and batch["date"] != day:
                raise TelegramError(409, "Дата не соответствует ранее отправленному плану.")
            if batch and batch["revision"] is not None:
                old = batch["revision"]
                if revision is None or revision < old or (revision == old and batch["digest"] != digest):
                    raise TelegramError(409, "Расписание уже изменилось. Проверьте последнюю версию.")
                if revision == old:
                    return self._brief_result(scope, day, unchanged=len(batch["rows"]))
            rows = batch["rows"] if batch else {}
            self.briefs[scope] = {"date": day, "revision": revision, "digest": digest, "rows": rows}
            queued = unchanged = 0
            for person in dict.fromkeys([*groups, *rows]):
                stops, prior, chat = groups.get(person, []), rows.get(person), self.people.get(person)
                fingerprint = hashlib.sha256(json.dumps(stops).encode()).digest()
                same = prior and prior["digest"] == fingerprint and prior["chat"] == chat
                if same and (prior["state"] != "failed" or not prior["parts"]):
                    unchanged += 1
                    continue
                if same:
                    row = prior
                else:
                    touched = bool(prior and prior["chat"] == chat and prior["touched"])
                    row = rows[person] = dict(chat=chat, generation=secrets.token_hex(12), count=len(stops),
                                              digest=fingerprint, progress=0, touched=touched, prior_delivery=touched,
                                              error="", parts=[])
                    if not stops and prior and prior.get("lost"):
                        row.update(state="failed", lost=True, error="Прежний чат недоступен. Предупредите получателя лично.")
                        continue
                    if not stops and not touched:
                        row["state"] = "withdrawn"
                        continue
                    if chat is None:
                        row.update(state="unpaired", error="Нет привязки к Telegram.")
                        continue
                    row["summary"] = stops[0].partition("\n")[0][:200] if stops else ""
                    row["parts"] = self._brief_parts(day, stops, touched, (prior or {}).get("summary", ""))
                self._brief_queue(scope, person, row)
                queued += 1
            self.outbox = [x for x in self.outbox if self._relevant(x)]
            return self._brief_result(scope, day, queued, unchanged)

    def _brief_row(self, item):
        scope, generation = item["brief"]
        batch = self.briefs.get(scope)
        row = batch and batch["rows"].get(item["person"])
        if row and row["generation"] == generation and row["state"] == "pending":
            if batch["date"] < self._today().isoformat():
                row.update(state="failed", error="Дата смены уже прошла.")
                return None
            return row
        return None

    def sync(self, data):
        """Authoritative set for one browser run. Diff per job and operator.
        Local progress precedes browser acknowledgement: resubmission of an
        older snapshot must never unlock the same action a second time.
        """
        scope = self._id(data.get("scope"))
        raw, version = data.get("tasks"), data.get("revision")
        if version is not None and (type(version) is not int or not 0 <= version <= 2**53 - 1):
            raise TelegramError(400, "Некорректная версия маршрута.")
        if not isinstance(raw, list) or len(raw) > 2000:
            raise TelegramError(400, "Ожидается список до 2000 заданий.")
        incoming, leaders = {}, {}
        for item in raw:
            task = self._task(item)
            key = (scope, task["id"], task["personId"])
            if key in incoming:
                raise TelegramError(400, "Два одинаковых назначения на выезд.")
            if task["lead"]:
                if key[1] in leaders:
                    raise TelegramError(400, "На выезд можно назначить только одного старшего.")
                leaders[key[1]] = key
            incoming[key] = task
        for key, task in incoming.items():
            lead = incoming.get(leaders.get(key[1]))
            if not lead or any(task.get(k) != lead.get(k) for k in ("devices", "date", "assisted", "order", "location")):
                raise TelegramError(400, "Проверьте старшего, дату, устройства и режим выезда у всей бригады.")
        digest = hashlib.sha256(json.dumps(list(incoming.values()), sort_keys=True).encode()).digest() if version is not None else None
        with self.cv:
            self._need()
            if data.get("demo") or data.get("training"):
                raise TelegramError(409, "В учебном режиме рассылка недоступна.")
            if incoming and (scope in self.briefs or "started" in data):
                today = self._today().isoformat()
                if (data.get("started") is not True or data.get("confirmed")
                        or (scope in self.briefs and self.briefs[scope]["date"] != today)
                        or any(t.get("date") != today for t in incoming.values())):
                    raise TelegramError(409, "Рабочие задания доступны только после запуска сегодняшней смены.")
            prior = self.versions.get(scope)
            if prior:
                if version is None or version < prior[0] or (version == prior[0] and digest != prior[1]):
                    raise TelegramError(409, "Бот уже получил более новую версию маршрута. Обновите смену.")
                if version == prior[0]:
                    return {"queued": 0, "unchanged": len(incoming), "removed": 0, "unpaired": prior[2]}
            queued = unchanged = removed = 0
            unpaired = sorted({k[2] for k, t in incoming.items()
                               if k[2] not in self.people and t["status"] not in self._terminal})
            for k, row in self.assigned.items():
                if k[0] != scope or k[1] not in leaders or not row["task"]["lead"]:
                    continue
                if k != leaders[k[1]] and (row.get("hold") or row["task"]["status"] != "planned"):
                    raise TelegramError(409, "Нельзя заменить старшего после начала выезда. Проверьте актуальный план.")
            # A partial shortage is locally pending until the dispatcher
            # returns the reduced device count. A slow, older sync cannot
            # unfreeze the crew or undo an acknowledged reduction.
            frozen = set()
            for job, key in leaders.items():
                old = self.assigned.get(key) or self.withdrawn.get(key)
                proposed = incoming[key]
                if proposed["status"] in self._terminal:
                    continue
                if not old:
                    continue
                current = old["task"]
                if (current["status"] in self._terminal or proposed["devices"] > current["devices"]
                        or ("remaining" in old and proposed["devices"] != old["remaining"])
                        or (key in self.withdrawn and self._stages.index(proposed["status"]) < self._stages.index(current["status"]))):
                    frozen.add(job)
            if incoming:
                self.launched.add(scope)
                # A delayed preview must never follow a live dispatch.
                self.briefs.pop(scope, None)
            for key in list(self.assigned):
                if key[0] != scope or key[1] in frozen:
                    continue
                if key in incoming and leaders[key[1]][2] in self.people:
                    continue
                self._withdraw(key)
                removed += 1
            # A helper may miss a message while the lead starts or finishes
            # the group. Never issue a new travel card for such a helper.
            for key, task in sorted(incoming.items(), key=lambda row: not row[1]["lead"]):
                if key[1] in frozen:
                    unchanged += 1
                    continue
                if key[2] not in self.people or leaders[key[1]][2] not in self.people:
                    continue
                if not task["lead"]:
                    state = self.assigned[leaders[key[1]]]["task"]["status"]
                    if state in self._terminal or state == "recording":
                        task["status"] = state
                entry, new = self.assigned.get(key), task["status"]
                progress = entry or self.withdrawn.get(key)
                if progress:
                    previous = progress["task"]
                    if new not in self._terminal and self._stages.index(new) < self._stages.index(previous["status"]):
                        unchanged += 1
                        continue
                    # Both personal confirmations keep the status "arrived".
                    # A delayed browser snapshot may update e.g. the device
                    # count, but must not re-enable an already used button.
                    if "setup25" in previous:
                        task["setup25"] = max(previous["setup25"], task.get("setup25", 0))
                self.withdrawn.pop(key, None)
                if entry:
                    current = entry["task"]
                    closed = current["status"] in self._terminal
                    changed_notice = task["notice"] and current["notice"] != task["notice"]
                    if closed and (new != current["status"] or not (entry.get("hold") or changed_notice)):
                        unchanged += 1
                        continue
                    # A resolved dependency alone must not invalidate a pending
                    # photo/actual-hours prompt or duplicate an assignment.
                    dependencies = {k: task[k] for k in ("waitFor", "waitExternal")}
                    if not entry.get("hold") and {**current, **dependencies} == task:
                        current.update(dependencies)
                        unchanged += 1
                        continue
                    self._remove(key)
                elif new in self._terminal:
                    # A resumed run can reference a finished predecessor.
                    self.assigned[key] = {"task": task, "nonce": ""}
                    continue
                self.assigned[key] = {"task": task, "nonce": ""}
                self._card(key, "Маршрут обновлён" if entry else "Новое задание", update=True)
                queued += 1
            if version is not None:
                self.versions[scope] = (version, digest, unpaired)
            self.outbox = [a for a in self.outbox if self._relevant(a)]
            # An acknowledged sync is not a delivery receipt. A fresh sync
            # retries just the failed, still-current cards, never the entire
            # crew or a message from a prior route.
            self._prune_failed()
            for failed_id, (_, item) in list(self.failed.items()):
                key = self.buttons.get(item["nonce"]) or item["withdrawn"]
                if key and key[0] == scope:
                    self.failed.pop(failed_id)
                    self.outbox.append({**item, "attempt": 0})
                    queued += 1
                    if key in incoming:
                        unchanged = max(0, unchanged - 1)
                    self.cv.notify_all()
            return {"queued": queued, "unchanged": unchanged, "removed": removed, "unpaired": unpaired}

    def _withdraw(self, key):
        entry = self.assigned[key]
        old = self._remove(key)
        # Keep only the progress fence, never chat data or the destination.
        # Reopening an out-of-date browser after a withdrawal must not
        # duplicate a departure or a completed assignment.
        if (old["lead"] or "setup25" in old) and (old["status"] != "planned" or entry.get("hold")):
            fence = self.withdrawn[key] = {"task": {k: old[k] for k in ("devices", "status", "setup25") if k in old}}
            if "remaining" in entry:
                fence["remaining"] = entry["remaining"]
        if old["status"] not in self._terminal:
            self._say(key[2], "Задание снято с маршрута. Проверьте /plan.\n\n" +
                      self._summary(old), withdrawn=key)

    @staticmethod
    def _summary(task):
        return "\n".join(task["text"].splitlines()[:3 if "depart" in task else 2])

    def _remove(self, key):
        entry = self.assigned.pop(key)
        self.buttons.pop(entry["nonce"], None)
        chat = self.people.get(key[2])
        if self.prompts.get(chat, (None,))[0] == key:
            self.prompts.pop(chat, None)
        return entry["task"]

    def _say(self, person, text, keyboard=None, nonce=None, withdrawn=None, brief=None):
        chat = self.people.get(person)
        if chat is None:
            return
        args = {"chat_id": chat, "text": text.replace(self.token, "[скрыто]"), "link_preview_options": {"is_disabled": True},
                "protect_content": True}
        if keyboard:
            args["reply_markup"] = {"inline_keyboard": keyboard}
        self.outbox.append({"chat": chat, "person": person, "args": args, "nonce": nonce,
                            "withdrawn": withdrawn, "attempt": 0, "brief": brief})
        self.cv.notify_all()

    def _allowed(self, task):
        stage = task["status"]
        if stage in self._terminal:
            return []
        if stage == "planned":
            buttons = [("depart", "Начать работу · выезжаю")]
        elif stage == "enroute":
            buttons = [("arrive", "Я на месте")]
        elif stage == "arrived" and task.get("setup25") == 0:
            buttons = [("setupStart", "Начать настройку")]
        elif stage == "arrived" and task.get("setup25") == 1:
            buttons = [("setupEnd", "Завершить настройку")]
        elif not task["lead"]:
            return []
        elif stage == "arrived":
            buttons = [("photo", "Прикрепить фото")]
        elif stage == "ready":
            buttons = [("start", "Старт записи")]
        else:
            buttons = [("done", "Завершить и указать часы")]
        if task["lead"] and stage != "recording":
            buttons.append(("issue", "Проблема · сообщить о нехватке"))
        return buttons

    def _card(self, key, title, update=False):
        entry = self.assigned[key]
        self.buttons.pop(entry["nonce"], None)
        task = entry["task"]
        nonce = entry["nonce"] = secrets.token_urlsafe(12)
        self.buttons[nonce] = key
        labels = {
            "planned": "Перед выездом отметьте начало работы.",
            "enroute": "В пути. По прибытии отметьте, что вы на месте.",
            "arrived": "На месте. После настройки пришлите фото без лиц и личных данных.",
            "ready": "Фото получено. Включите запись на устройствах. «Старт» только фиксирует время запуска.",
            "recording": "Идёт сбор. По завершении укажите суммарные часы записи со всех устройств.",
            "done": "Сбор завершён. Часы переданы диспетчеру.",
            "issue": "Запуск отменён. Проверьте /plan. Если замены нет, свяжитесь с диспетчером.",
            "cancelled": "Задание отменено. Проверьте /plan."
        }
        note = labels[task["status"]]
        if not task["lead"] and task["status"] in ("arrived", "ready"):
            note = "Вы на месте. Фото, запуск и часы подтверждает старший выезда."
        if task["status"] == "arrived" and "setup25" in task:
            note = (
                "Нажмите «Начать настройку», когда приступите к работе с устройствами.",
                "Настройка начата. Как закончите свою часть, нажмите «Завершить настройку».",
                "Ваша часть готова. Проверьте готовность бригады и пришлите фото без лиц и личных данных."
                if task["lead"] else "Ваша часть готова. Дождитесь подтверждения записи старшим."
            )[task["setup25"]]
        if task["status"] == "ready" and task["lead"] and "setup25" in task:
            note += " Уточните, все ли отметили настройку. После старта личные отметки закроются."
        if not task["lead"] and task["status"] == "recording":
            note = "Старший подтвердил начало записи. " + (
                "Оставайтесь до окончания сопровождения." if task["assisted"]
                else "Переходите к следующему заданию по маршруту.")
        if (callable(self.money_card) and task["status"] in ("recording", "done")
                and task.get("date") and task.get("order") and task.get("location")):
            note += "\nПередайте объём каждой карты отдельно. Инструкция — /card."
        if task["status"] == "issue" and task["notice"] and not entry.get("hold"):
            note = "Этот выезд отменён. Проверьте актуальные назначения через /plan."
        if entry.get("hold"):
            note = "Дождитесь обновлённого задания."
        rows = [[{"text": label, "callback_data": nonce + ":" + action}]
                for action, label in self._allowed(task)] if not entry.get("hold") else []
        if (all(k in task for k in ("lat", "lng")) and task["status"] not in self._terminal
                and not entry.get("hold") and not (not task["lead"] and task["status"] == "recording")):
            lat, lng = task["lat"], task["lng"]
            rows.append([{"text": "Открыть точку", "url": f"https://www.openstreetmap.org/?mlat={lat}&mlon={lng}#map=18/{lat}/{lng}"}])
        compact = task["status"] in self._terminal or entry.get("hold") or (
            not task["lead"] and task["status"] == "recording")
        body = self._summary(task) if compact else task["text"]
        notice = f"Изменение маршрута\n{task['notice']}\n\n" if update and task["notice"] else ""
        self._say(key[2], f"{notice}{title}\n\n{body}\n\n{note}", rows, nonce)

    def _crew_update(self, key):
        # A group confirmation is not an individual arrival event. Invalidate
        # the old buttons immediately, even while the browser is offline.
        lead = self.assigned[key]
        state = lead["task"]["status"]
        for other, row in self.assigned.items():
            if other[:2] != key[:2] or other == key or row["task"]["status"] in self._terminal:
                continue
            if lead.get("hold"):
                row["hold"] = True
            if state in self._terminal or state == "recording":
                row["task"]["status"] = state
            self._card(other, "Изменение по выезду")

    def _progress(self, key, kind, at, **fields):
        entry = self.assigned[key]
        task = entry["task"]
        state = {"depart": "enroute", "arrive": "arrived", "photo": "ready",
                 "start": "recording", "issue": "issue", "done": "done"}
        if kind == "issue":
            entry["hold"] = True
            entry["remaining"] = task["devices"] - fields["free"]
        if kind in ("setupStart", "setupEnd"):
            task["setup25"] = 1 if kind == "setupStart" else 2
        elif kind != "issue" or entry["remaining"] == 0:
            task["status"] = state[kind]
        event_id = secrets.token_hex(16)
        self.inbox[event_id] = {"id": event_id, "scope": key[0], "jobId": key[1], "personId": key[2],
                                "type": kind, "at": at, "source": "telegram", **fields}
        self.prompts.pop(self.people[key[2]], None)
        title = {"depart": "Выезд отмечен", "arrive": "Прибытие отмечено", "photo": "Настройка",
                 "setupStart": "Настройка начата", "setupEnd": "Настройка завершена",
                 "start": "Старт зафиксирован", "issue": "Проблема зарегистрирована",
                 "done": f"Факт · {fields.get('hours', 0):g} ч"}[kind]
        if "setup25" in task:
            title += " · " + self._clock(at)
        self._card(key, title)
        if kind in ("issue", "start", "done"):
            self._crew_update(key)

    @staticmethod
    def _clock(at):
        return time.strftime("%H:%M", time.gmtime(at / 1000 + 18000))

    @staticmethod
    def _on_date(task, at):
        # Same civil day and UTC+5 offset as opDay15 in the dispatcher.
        return "date" not in task or task["date"] == time.strftime("%Y-%m-%d", time.gmtime(at / 1000 + 18000))

    def _guard(self, key, kind, at):
        scope, job, person = key
        task = self.assigned[key]["task"]
        if not self._on_date(task, at):
            return "Дата задания не совпадает с сегодняшней по Ташкенту. Откройте /plan."
        if kind == "depart" and task.get("waitExternal"):
            return "Завершите предыдущий выезд в другом плане или уточните доступность устройств. Затем повторите отметку."
        leads, waiting = {}, {(scope, site) for site in task["waitFor"]}
        for (run, site, member), entry in self.assigned.items():
            other = entry["task"]
            if other["lead"]:
                leads[run, site] = entry
            earlier = (run != scope and other["status"] == "planned" and
                       other.get("depart", 1440) < task.get("depart", -1))
            if ((run, site) != (scope, job) and member == person and self._on_date(other, at)
                    and (earlier or entry.get("hold") or other["status"] in ("enroute", "arrived", "ready", "recording"))):
                waiting.add((run, site))
        if (scope, job) not in leads:
            return "Свяжитесь с диспетчером. У выезда нет старшего."
        if leads[scope, job]["task"]["status"] in self._terminal:
            return "Выезд закрыт старшим. Откройте /plan."
        if kind == "depart":
            for site in waiting:
                row = leads.get(site)
                if not row:
                    return "Сверьте предыдущее задание с диспетчером."
                if row.get("hold"):
                    return "Дождитесь обновления маршрута после сообщения о проблеме."
                leader = row["task"]
                if leader["status"] in self._terminal:
                    continue
                if leader["assisted"]:
                    return "Сначала завершите сбор с сопровождением на предыдущей площадке."
                if leader["status"] != "recording":
                    return "Дождитесь, пока старший подтвердит старт на предыдущей площадке."
        return ""

    def _action(self, query, person, chat, at):
        data = query.get("data", "")
        nonce, _, kind = data.partition(":")
        if nonce.startswith("w."):
            return self._work_action(nonce, kind, person, at)
        key = self.buttons.get(nonce)
        if not key or key[2] != person:
            return "Задание недоступно. Откройте /plan."
        entry = self.assigned[key]
        task = entry["task"]
        if entry.get("hold") or kind not in dict(self._allowed(task)):
            return "Действие недоступно. Откройте /plan."
        blocked = self._guard(key, kind, at)
        if blocked:
            return blocked
        if chat in self.prompts:
            pending = self.prompts[chat]
            if pending[3] > time.monotonic() and self.buttons.get(pending[1]) == pending[0]:
                return "Завершите текущий ввод или отправьте /cancel."
            self.prompts.pop(chat, None)
        if kind in ("photo", "done", "issue"):
            # The start of the prompt is the stop time, but only a valid
            # report commits it. A retry must not extend the recording.
            finished = at if kind == "done" and "setup25" in task else None
            self.prompts[chat] = (key, nonce, kind, time.monotonic() + 900, finished)
            n = task["devices"]
            text = {"photo": "Отправьте одно фото настройки как фотографию. Не включайте в кадр лица и личные данные.",
                    "done": "Введите суммарные часы записи за выезд одним числом. Например, 12,5. Для остановки без данных введите 0.",
                    "issue": f"Сколько устройств освободилось? Если запуск невозможен, введите {n}. Если есть 15 из 20 работников, введите 5. Можно добавить причину после числа."}[kind]
            if finished is not None:
                text = f"Окончание записи в {self._clock(finished)} сохранится после ввода часов. " + text
            self._say(person, task["text"] + "\n\n" + text + "\nДля отмены ввода отправьте /cancel.", nonce=nonce)
            return "Ответьте в чате."
        self._progress(key, kind, at)
        return "Отмечено"

    def _reply(self, person, chat, message, at):
        key, nonce, kind, expiry, finished = self.prompts[chat]
        if time.monotonic() >= expiry or self.buttons.get(nonce) != key:
            self.prompts.pop(chat, None)
            self._say(person, "Запрос устарел. Нажмите кнопку ещё раз или откройте /plan.")
            return
        blocked = self._guard(key, kind, at)
        if blocked:
            self.prompts.pop(chat, None)
            self._say(person, blocked)
            return
        task = self.assigned[key]["task"]
        text = message.get("text", "").strip()
        if kind == "photo":
            sizes = message.get("photo") or []
            files = [p for p in sizes if isinstance(p, dict) and isinstance(p.get("file_id"), str) and p.get("file_id")
                     and (p.get("file_size") or 0) <= PHOTO_LIMIT]
            if not files or any(k in message for k in ("forward_origin", "forward_date", "forward_from")):
                self._say(person, "Отправьте новое фото в чат как фотографию, без пересылки.")
                return
            ref = secrets.token_hex(16)
            self.photos[ref] = files[-1]["file_id"]
            self._progress(key, kind, at, photo=ref)
        elif kind == "issue":
            match = re.fullmatch(r"(\d{1,7})(?:\s+(.{1,300}))?", text, re.S)
            if not match or not 1 <= int(match[1]) <= task["devices"]:
                self._say(person, f"Введите число от 1 до {task['devices']}. После числа можно указать причину до 300 символов.")
                return
            self._progress(key, kind, at, phase=task["status"], free=int(match[1]),
                           note=(match[2] or "").strip().replace(self.token, "[скрыто]"))
        else:
            value = text.replace(",", ".")
            maximum = task.get("hours", min(1_000_000, task["devices"] * 24))
            if not re.fullmatch(r"\d{1,7}(?:\.\d{1,2})?", value) or not 0 <= float(value) <= maximum:
                self._say(person, f"Укажите число от 0 до {maximum:g} с точностью до сотых долей часа.")
                return
            if finished is not None:
                self._progress(key, kind, finished, hours=float(value), reportedAt=at)
            else:
                self._progress(key, kind, at, hours=float(value))

    def _handle(self, update):
        query = update.get("callback_query")
        message = query.get("message") if query else update.get("message")
        if not message:
            return
        user = (query or message).get("from", {})
        recipient = message.get("chat", {})
        chat = recipient.get("id")
        if (recipient.get("type") != "private" or type(chat) is not int or chat <= 0 or
                user.get("id") != chat or user.get("is_bot")):
            return
        text = message.get("text", "").strip()
        person = next((p for p, c in self.people.items() if c == chat), None)
        if not query and not person and text.startswith("/start "):
            secret = text[7:].strip()
            invited = self.invitations.pop(secret, None)
            if invited and invited[1] > time.time():
                person = invited[0]
                self.people[person] = chat
                self._say(person, "Подключено к EGOX. Ваши задания придут сюда. Для просмотра плана отправьте /plan.")
                return
        if not person:
            return "Нет привязки сотрудника."
        at = int(time.time() * 1000)
        if query:
            return self._action(query, person, chat, at)
        if text.lower().startswith("/card"):
            from money import field
            if field.COMMAND.match(text):
                self._say(person, field.handle(self, person, message, text))
                return
        if text.split("@")[0] in ("/plan", "/start", "/cancel", "/help"):
            self.prompts.pop(chat, None)
            jobs = [k for k, e in self.assigned.items() if k[2] == person
                    and e["task"]["status"] not in self._terminal and self._on_date(e["task"], at)]
            work = [job for job, task in self.work_tasks.items() if task["personId"] == person]
            if jobs or work:
                jobs.sort(key=lambda k: self.assigned[k]["task"].get("depart", 1440))
                for key in jobs:
                    self._card(key, "Ваш план")
                for job in sorted(work, key=lambda k: self.work_tasks[k]["due"] or "9999-12-31"):
                    self._work_card(job)
            elif any(b["rows"].get(person, {}).get("state") == "sent" and b["date"] >= self._today().isoformat()
                     for b in self.briefs.values()):
                self._say(person, "Расписание уже отправлено. Отметки откроются после запуска смены диспетчером.")
            else:
                self._say(person, "Активных заданий пока нет. Получить план повторно — /plan.")
            return
        if chat in self.prompts:
            self._reply(person, chat, message, at)
        else:
            self._say(person, "Сначала выберите действие в задании. Список заданий — /plan.")

    def _poll(self, rev):
        delay = 1
        while True:
            with self.cv:
                if rev != self.revision:
                    return
                token, offset = self.token, self.offset
            try:
                updates = _api(token, "getUpdates", offset=offset, timeout=20, limit=25,
                               allowed_updates=["message", "callback_query"])
                if not isinstance(updates, list):
                    raise TelegramError(502, "Telegram вернул некорректный формат событий.")
                with self.cv:
                    if rev != self.revision:
                        return
                    self.last, self.poll_error = int(time.time()), ""
                delay = 1
                for update in updates:
                    uid = update.get("update_id") if isinstance(update, dict) else None
                    with self.cv:
                        if rev != self.revision:
                            return
                        if type(uid) is not int or uid < self.offset:
                            continue
                        self.offset = uid + 1
                        try:
                            answer = self._handle(update)
                        except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
                            self.poll_error = "Не удалось разобрать событие Telegram."
                            continue
                    query = update.get("callback_query")
                    if isinstance(query, dict) and query.get("id"):
                        try:
                            _api(token, "answerCallbackQuery", callback_query_id=query["id"], text=answer or "Недоступно")
                        except TelegramError:
                            # Task state was committed before answering the UI.
                            pass
            except TelegramError as exc:
                with self.cv:
                    if rev != self.revision:
                        return
                    self.poll_error = str(exc).replace(token, "[скрыто]")
                    self.cv.wait_for(lambda: rev != self.revision, timeout=exc.retry or delay)
                    delay = min(delay * 2, 60)

    def _relevant(self, item):
        # A route delayed by an outage can be stale even if no newer
        # revision was published. Leave undated work and recalls intact.
        key = self.buttons.get(item["nonce"])
        if key:
            task = self.assigned[key]["task"]
            if "date" in task and task["date"] < self._today().isoformat():
                return False
        return (self.people.get(item["person"]) == item["chat"]
                and (not item.get("brief") or self._brief_row(item) is not None)
                and (not item["nonce"] or item["nonce"] in self.buttons or item["nonce"] in self.work_buttons)
                and item["withdrawn"] not in self.assigned)

    def _prune_failed(self):
        self.failed = {k: v for k, v in self.failed.items() if self._relevant(v[1])}

    def _next(self):
        # Coalesce replaced messages while respecting chat and global limits.
        now = time.monotonic()
        self.outbox = [a for a in self.outbox if self._relevant(a)]
        if self.outbox and self.send_ready > now:
            self.cv.wait(timeout=self.send_ready - now)
            return None
        for i, item in enumerate(self.outbox):
            if self.chat_ready.get(item["chat"], 0) <= now:
                return self.outbox.pop(i)
        wait = min((self.chat_ready[a["chat"]] - now for a in self.outbox), default=None)
        self.cv.wait(timeout=wait)
        return None

    def _deliver(self, rev):
        while True:
            with self.cv:
                if rev != self.revision:
                    return
                item = self._next()
                if item is None:
                    continue
                token = self.token
                chat = item["chat"]
                if item["brief"]:
                    row = self._brief_row(item)
                    if not row:
                        continue
                    row["touched"] = True
                self.chat_ready[chat] = time.monotonic() + 1.04
            pause = .043
            try:
                result = _api(token, "sendMessage", **item["args"])
                if item["brief"] and (not isinstance(result, dict) or type(result.get("message_id")) is not int
                                      or result["message_id"] <= 0):
                    raise TelegramError(502, "Telegram не подтвердил отправку. Перед повтором проверьте чат.")
            except TelegramError as exc:
                with self.cv:
                    if rev != self.revision:
                        return
                    # Even a superseded card or a final failed retry can
                    # trigger the provider's global sending limit.
                    if exc.status == 429:
                        self.send_ready = time.monotonic() + (exc.retry or 30)
                    if not self._relevant(item):
                        continue
                    if item["brief"] and exc.status in (400, 401, 403, 404, 429):
                        row = self._brief_row(item)
                        if not row:
                            continue
                        row["touched"] = bool(row["progress"] or row["prior_delivery"])
                    item["attempt"] += 1
                    if (exc.status == 429 or exc.status == 502 and not item["brief"]) and item["attempt"] < 6:
                        self.outbox.insert(0, item)
                        self.chat_ready[chat] = time.monotonic() + (exc.retry or 2 ** item["attempt"])
                    elif item["brief"]:
                        row = self._brief_row(item)
                        if row:
                            row.update(state="failed", error=str(exc).replace(token, "[скрыто]"))
                    else:
                        msg = ("Не удалось доставить сообщение. " + str(exc).replace(token, "[скрыто]")
                               + " Проверьте /plan у оператора и повторите отправку.")
                        self.failed[chat, item["nonce"], item["withdrawn"]] = (msg, item)
            else:
                with self.cv:
                    if rev != self.revision:
                        return
                    if item["brief"]:
                        row = self._brief_row(item)
                        if row:
                            row["progress"] += 1
                            if row["progress"] < len(row["parts"]):
                                self._brief_queue(item["brief"][0], item["person"], row)
                            else:
                                row["state"] = "sent" if row["count"] else "withdrawn"
                    self.failed.pop((chat, None, None), None)
                    self.failed.pop((chat, item["nonce"], item["withdrawn"]), None)
            with self.cv:
                self.cv.wait_for(lambda: rev != self.revision, timeout=pause)
