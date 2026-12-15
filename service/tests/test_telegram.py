"""Offline API tests. No bot connection, real account or messages required."""
import io
import json
import queue
import sys
import time
import threading
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_server as fixture
import telegram_source as tg

TOKEN = "123456:" + "fakeBotForOfflineTests_" * 2
TASK = dict(id="abc", personId="p1", text="Пекарня · 08:30", devices=20, hours=100,
            status="planned", lead=True, lat=39.7, lng=66.7)


def update(chat=100, text="", *, photos=None, cb="", private=True, owner=None):
    msg = {"chat": {"id": chat, "type": "private" if private else "group"}, "text": text}
    if photos:
        msg["photo"] = photos
    user = {"id": owner or chat, "is_bot": False}
    if cb:
        return {"callback_query": {"from": user, "message": msg, "data": cb, "id": "cb"}}
    msg["from"] = user
    return {"message": msg}


def upstream(token, method, **kwargs):
    if token != TOKEN:
        raise AssertionError("Wrong token")
    return {"getMe": {"is_bot": True, "username": "egox_tests"}, "getWebhookInfo": {"url": ""},
            "getFile": {"file_path": "photos/one.jpg"}}[method]


class TelegramTests(unittest.TestCase):
    http = fixture.ServiceTests.http

    def setUp(self):
        fixture.ServiceTests.setUp(self)
        self.bot = self.orders.telegram
        for attr in ("_poll", "_deliver"):
            stub = patch.object(self.bot, attr, new=lambda rev: None)
            stub.start()
            self.addCleanup(stub.stop)
        mock = patch.object(tg, "_api", side_effect=upstream)
        self.api = mock.start()
        self.addCleanup(mock.stop)

    def connect(self):
        state = self.http("/api/telegram/connect", {"token": TOKEN})
        self.assertTrue(state["telegram"])
        self.assertNotIn(TOKEN, json.dumps(state))
        return state

    def process(self, **opts):
        with self.bot.cv:
            return self.bot._handle(update(**opts))

    def invite(self, person="p1"):
        invite = self.http("/api/telegram/pair", {"personId": person})
        self.assertRegex(invite["url"], r"^https://t.me/egox_tests\?start=[a-zA-Z0-9_-]{32}$")
        return "/start " + invite["url"].split("=")[-1]

    def bind(self):
        self.connect()
        self.process(text=self.invite())
        self.assertEqual(self.bot.status()["telegramPaired"], ["p1"])

    def sync(self, *tasks, status=200):
        return self.http("/api/telegram/sync", {"scope": "day-one", "tasks": tasks}, status)

    def click(self, action, job="abc", person="p1", chat=100):
        tag = self.bot.assigned[("day-one", job, person)]["nonce"]
        return self.process(chat=chat, cb=tag + ":" + action)

    def events(self):
        return self.http("/api/telegram/events")["events"]

    def test_unavailable_and_webhook(self):
        self.http("/api/check", {"provider": "telegram"}, 409)
        self.http("/api/telegram/connect", {"token": "invalid"}, 400)
        self.http("/api/telegram/pair", {"personId": "p1"}, 409)
        self.assertFalse(self.api.called)
        self.api.side_effect = lambda t, m: {"url": "https://test.invalid/"} if m == "getWebhookInfo" else upstream(t, m)
        self.http("/api/telegram/connect", {"token": TOKEN}, 409)
        self.assertFalse(self.bot.status()["telegram"])

    def test_private_pairing_revoke_expire_and_replay(self):
        self.connect()
        self.assertTrue(self.http("/api/check", {"provider": "telegram"})["ok"])
        expired = self.invite()
        with patch.object(tg.time, "time", return_value=time.time() + 1000):
            self.process(text=expired)
        old, new = self.invite(), self.invite()
        self.process(text=old)
        self.process(text=new, private=False)
        self.process(text=new, owner=999)
        self.assertFalse(self.bot.status()["telegramPaired"])
        self.process(text=new)
        self.process(text=new, chat=999)
        self.assertEqual(self.bot.people, {"p1": 100})
        self.http("/api/telegram/pair", {"personId": "p1"}, 409)
        self.sync(TASK)
        self.http("/api/telegram/unpair", {"personId": "p1"})
        self.assertFalse(self.bot.assigned)
        self.assertFalse(self.bot.outbox)
        self.process(text=new)
        self.assertFalse(self.bot.people)

    def test_photo_required_before_start_and_delivery(self):
        self.bind()
        self.assertEqual(self.sync(TASK)["queued"], 1)
        self.assertEqual(self.sync(TASK)["unchanged"], 1)
        self.assertIn("openstreetmap.org", str(self.bot.outbox[-1]))
        old = self.bot.assigned[("day-one", "abc", "p1")]["nonce"]
        self.click("start")
        self.click("depart", chat=999)
        self.assertFalse(self.events())
        self.click("depart")
        self.process(cb=old + ":depart")
        self.sync(TASK)
        self.click("arrive")
        self.click("start")
        self.click("photo")
        self.process(text="фото")
        self.assertEqual([e["type"] for e in self.events()], ["depart", "arrive"])
        self.process(photos=[{"file_id": "private-id"}])
        self.process(photos=[{"file_id": "private-id"}])
        self.click("start")
        self.click("done")
        self.process(text="101")
        self.process(text="65,5")
        events = self.events()
        self.assertEqual([e["type"] for e in events], ["depart", "arrive", "photo", "start", "done"])
        self.assertEqual(events[-1]["hours"], 65.5)
        self.assertNotIn("private-id", str(events))
        self.assertEqual(self.events(), events)
        for e in events:
            self.assertEqual((e["scope"], e["jobId"], e["personId"]), ("day-one", "abc", "p1"))
        with patch.object(tg, "_request", return_value=b"abc"):
            data = self.http("/api/telegram/photo", {"photo": events[2]["photo"]})
            self.assertEqual(data["data"], "data:image/jpeg;base64,YWJj")
        self.http("/api/telegram/photo", {"photo": "forged"}, 404)
        for _ in range(2):
            self.http("/api/telegram/ack", {"ids": [e["id"] for e in events]})
            self.assertFalse(self.events())
        self.http("/api/telegram/disconnect", {})
        self.assertFalse(self.bot.photos)
        self.assertFalse(self.bot.token)
        self.assertFalse(self.bot.people)

    def test_shortage_invalidate_old_keyboard_and_change_route(self):
        self.bind()
        self.sync(TASK)
        self.click("depart")
        self.click("arrive")
        self.click("issue")
        self.process(text="0")
        self.process(text="21")
        self.assertEqual(len(self.events()), 2)
        self.process(text="5 Нет людей")
        self.assertEqual(self.events()[-1]["free"], 5)
        self.assertEqual(self.events()[-1]["phase"], "arrived")
        self.assertEqual(self.events()[-1]["note"], "Нет людей")
        self.click("issue")
        self.process(text="20")
        self.assertEqual(len(self.events()), 3)
        reduced = dict(TASK, status="arrived", devices=15, hours=75)
        extra = dict(TASK, id="def", text="Резерв", devices=5, hours=25)
        self.assertEqual(self.sync(reduced, extra)["queued"], 2)
        self.click("issue", job="def")
        self.process(text="5")
        self.assertEqual(self.events()[-1]["jobId"], "def")
        self.assertEqual(self.events()[-1]["phase"], "planned")
        self.assertEqual(self.sync(reduced)["removed"], 1)
        self.assertEqual(self.sync()["removed"], 1)

    def test_assistant_is_not_lead(self):
        self.bind()
        self.process(text=self.invite("p2"), chat=200)
        self.assertEqual(self.sync(TASK, dict(TASK, personId="p2", lead=False))["queued"], 2)
        self.click("depart", chat=200)
        self.assertFalse(self.events())
        for action in ("depart", "arrive", "photo", "start", "issue", "done"):
            self.click(action, person="p2", chat=200)
        self.assertEqual([e["type"] for e in self.events()], ["depart", "arrive"])
        self.assertTrue(all(e["personId"] == "p2" for e in self.events()))

    def test_tashkent_date_blocks_late_button_and_reply(self):
        self.bind()
        with patch.object(tg.time, "time", return_value=1735757999):   # Jan 1, 2025 23:59:59 UTC+5
            self.sync(dict(TASK, date="2025-01-01"), dict(TASK, id="def", date="2025-01-02"))
            self.assertIn("Дата", self.click("depart", job="def"))
            self.click("depart")
            self.click("arrive")
            self.click("photo")
        with patch.object(tg.time, "time", return_value=1735758000):
            self.process(photos=[{"file_id": "expired"}])
            self.assertIn("Дата", self.click("photo"))
            self.assertEqual([e["type"] for e in self.events()], ["depart", "arrive"])
            self.assertFalse(self.bot.photos)

    def test_travel_requires_previous_lead_approval(self):
        self.bind()
        self.process(text=self.invite("p2"), chat=200)
        b = dict(TASK, id="def", personId="p2", waitFor=["abc"], assisted=True)
        c = dict(TASK, id="ghi", personId="p2", waitFor=["def"])
        self.sync(TASK, dict(TASK, personId="p2", lead=False), b, c)
        self.assertIn("старший", self.click("depart", job="def", person="p2", chat=200))
        self.click("depart")
        self.click("arrive")
        self.click("photo")
        self.process(photos=[{"file_id": "id"}])
        self.assertIn("старший", self.click("depart", job="def", person="p2", chat=200))
        self.click("start")
        self.assertEqual(self.click("depart", job="def", person="p2", chat=200), "Отмечено")
        self.click("arrive", job="def", person="p2", chat=200)
        self.click("photo", job="def", person="p2", chat=200)
        self.process(chat=200, photos=[{"file_id": "id2"}])
        self.click("start", job="def", person="p2", chat=200)
        self.assertIn("сопровождением", self.click("depart", job="ghi", person="p2", chat=200))
        self.click("done", job="def", person="p2", chat=200)
        self.process(chat=200, text="10")
        self.assertEqual(self.click("depart", job="ghi", person="p2", chat=200), "Отмечено")

    def test_restored_closed_stop_and_implicit_busy_guard(self):
        self.bind()
        self.sync(dict(TASK, status="done"), dict(TASK, id="def", waitFor=["abc"]), dict(TASK, id="ghi"))
        self.assertEqual(self.click("depart", job="def"), "Отмечено")
        self.assertIn("старший", self.click("depart", job="ghi"))
        self.assertEqual(len(self.events()), 1)

    def test_two_projects_and_second_shift_same_person(self):
        self.bind()
        day = self.bot._today().isoformat()
        first = dict(TASK, date=day, depart=480, text="Первый · Смена 1 · 08:00–14:00\nУтро")
        second = dict(TASK, date=day, depart=840, text="Второй · Смена 2 · 14:00–20:00\nВечер")
        # Intentionally publish in reverse order; job IDs may coincide.
        def afternoon(task):
            self.http("/api/telegram/sync", {"scope": "day-two", "tasks": [task]})

        def leave():
            tag = self.bot.assigned["day-two", "abc", "p1"]["nonce"]
            return self.process(cb=tag + ":depart")

        afternoon(second)
        self.sync(first)
        self.process(text="/plan")
        self.assertIn("Первый", self.bot.outbox[-2]["args"]["text"])
        self.assertIn("Второй", self.bot.outbox[-1]["args"]["text"])
        self.assertIn("предыдущ", leave())
        self.assertEqual(self.events(), [])
        self.sync(dict(first, status="recording", assisted=True))
        self.assertIn("сопровождением", leave())
        self.sync(dict(first, status="done", assisted=True))
        nonce = self.bot.assigned["day-two", "abc", "p1"]["nonce"]
        afternoon(dict(second, waitExternal=True))
        self.assertIn("другом плане", leave())
        afternoon(second)
        self.assertEqual(self.bot.assigned["day-two", "abc", "p1"]["nonce"], nonce)
        self.assertEqual(leave(), "Отмечено")
        self.assertEqual([e["scope"] for e in self.events()], ["day-two"])
        self.assertEqual(self.bot.assigned["day-one", "abc", "p1"]["task"]["status"], "done")
        self.sync(dict(first, depart=1440), status=400)
        self.sync(dict(first, waitExternal=1), status=400)

    def test_autonomous_recording_permits_next_project(self):
        self.bind()
        self.sync(dict(TASK, status="recording", assisted=False, depart=480))
        self.http("/api/telegram/sync", {"scope": "next", "tasks": [dict(TASK, depart=510)]})
        tag = self.bot.assigned["next", "abc", "p1"]["nonce"]
        self.assertEqual(self.process(cb=tag + ":depart"), "Отмечено")
        self.assertEqual([e["scope"] for e in self.events()], ["next"])

    def test_night_recall_is_limited_to_named_shift(self):
        self.bind()
        sent = []

        def send(data):
            sent.append(data["text"])
            return {"message_id": len(sent)}

        self.start_delivery(send)
        morning = self.itinerary(dict(TASK, text="Заказ A · Смена 1 · 08:00–14:00\nТочка А"), scope="s1")
        late = self.itinerary(dict(TASK, text="Заказ Б · Смена 2 · 14:00–20:00\nТочка Б"), scope="s2")
        for body in (morning, late):
            self.http("/api/telegram/brief", body)
            self.wait_brief(body, sent=1)
        self.http("/api/telegram/withdraw", late)
        self.wait_brief(late, withdrawn=1)
        self.assertIn("Заказ Б · Смена 2 · 14:00–20:00", sent[-1])
        self.assertNotIn("Заказ A", sent[-1])
        self.wait_brief(morning, sent=1)

    def test_partial_shortage_freezes_crew_until_reduction(self):
        self.bind()
        self.process(text=self.invite("p2"), chat=200)
        helper = dict(TASK, personId="p2", lead=False)
        self.sync(TASK, helper)
        self.click("issue")
        self.process(text="5 болеют")
        for n in (20, 19, 24):
            self.assertEqual(self.sync(dict(TASK, devices=n), dict(helper, devices=n))["queued"], 0)
            self.click("depart")
            self.click("depart", person="p2", chat=200)
            self.assertEqual(len(self.events()), 1)
        change = dict(devices=15, hours=75, notice="Свободно 5 устройств. Замена пока не найдена.")
        revised = dict(TASK, **change), dict(helper, **change)
        self.assertEqual(self.sync(*revised)["queued"], 2)
        self.assertIn(change["notice"], self.bot.outbox[-1]["args"]["text"])
        self.assertEqual(self.sync(*revised)["queued"], 0)
        self.assertEqual(self.sync(TASK, helper)["queued"], 0)
        self.assertEqual(self.bot.assigned["day-one", "abc", "p1"]["task"]["devices"], 15)
        self.assertEqual(self.click("depart", person="p2", chat=200), "Отмечено")
        self.assertEqual(self.click("depart"), "Отмечено")

    def test_full_issue_notice_closes_team_without_old_instructions(self):
        self.bind()
        self.process(text=self.invite("p2"), chat=200)
        first = dict(TASK, text="08:00\nПекарня\nВключите устройства")
        helper = dict(first, personId="p2", lead=False)
        after = dict(TASK, id="next", waitFor=["abc"])
        self.sync(first, helper, after)
        tag = self.bot.assigned["day-one", "abc", "p2"]["nonce"]
        self.click("issue")
        self.process(text="20 закрыто")
        self.assertIn("обновления", self.click("depart", job="next"))
        self.process(cb=tag+":depart", chat=200)
        self.assertEqual(len(self.events()), 1)
        result = dict(status="issue", devices=0, hours=0, notice="Замена не найдена. Свяжитесь с диспетчером.")
        closed = dict(first, **result), dict(helper, **result), after
        self.assertEqual(self.sync(*closed)["queued"], 2)
        for item in self.bot.outbox[-2:]:
            self.assertIn(result["notice"], item["args"]["text"])
            self.assertNotIn("Включите устройства", item["args"]["text"])
            self.assertNotIn("reply_markup", item["args"])
        self.assertEqual(self.sync(*closed)["queued"], 0)
        self.assertEqual(self.click("depart", job="next"), "Отмечено")
        self.process(chat=200, text="/plan")
        self.assertIn("Активных заданий пока нет", self.bot.outbox[-1]["args"]["text"])

    def test_no_second_departure_in_another_order_even_for_identical_ids(self):
        self.bind()
        self.sync(TASK)
        payload = {"scope": "other-order", "tasks": [TASK]}
        self.http("/api/telegram/sync", payload)
        tag = self.bot.assigned["other-order", "abc", "p1"]["nonce"]
        self.click("depart")
        self.assertIn("старший", self.process(cb=tag+":depart"))
        self.click("arrive")
        self.click("photo")
        self.process(photos=[{"file_id": "proof"}])
        self.click("start")
        self.assertEqual(self.process(cb=tag+":depart"), "Отмечено")
        self.assertEqual([e["scope"] for e in self.events() if e["type"] == "depart"], ["day-one", "other-order"])

    def test_unreported_helper_cannot_reopen_after_lead_start_or_completion(self):
        self.bind()
        self.process(text=self.invite("p2"), chat=200)
        helper = dict(TASK, personId="p2", lead=False)
        self.sync(TASK, helper)
        tag = self.bot.assigned["day-one", "abc", "p2"]["nonce"]
        self.click("depart")
        self.click("arrive")
        self.click("photo")
        self.process(photos=[{"file_id":"photo"}])
        self.click("start")
        self.sync(dict(TASK, status="recording"), helper)
        self.process(cb=tag+":depart", chat=200)
        self.click("depart", person="p2", chat=200)
        self.assertEqual(len(self.events()), 4)
        self.click("done")
        self.process(text="100")
        self.process(text="/plan", chat=200)
        self.assertIn("Активных заданий пока нет", self.bot.outbox[-1]["args"]["text"])
        self.assertEqual(self.sync(TASK, helper)["queued"], 0)
        self.assertEqual([e["personId"] for e in self.events()], ["p1"]*5)
        self.assertEqual(self.bot.assigned["day-one", "abc", "p2"]["task"]["status"], "done")

    def test_late_sync_cannot_revive_withdrawn_route(self):
        self.bind()
        def publish(rev, tasks, status=200):
            return self.http("/api/telegram/sync", {"scope":"day-one", "tasks":tasks, "revision":rev}, status)
        self.assertEqual(publish(10, [TASK])["queued"], 1)
        self.assertEqual(publish(10, [TASK])["queued"], 0)
        old = self.bot.assigned["day-one", "abc", "p1"]["nonce"]
        self.click("issue")
        self.assertEqual(publish(12, [])["removed"], 1)
        self.process(text="20")
        self.process(cb=old+":depart")
        self.assertFalse(self.events())
        publish(11, [TASK], 409)
        publish(12, [TASK], 409)
        self.sync(TASK, status=409)
        self.assertFalse(self.bot.assigned)
        self.assertEqual(publish(13, [dict(TASK, text="Текущая площадка")])["queued"], 1)
        self.assertNotIn("Задание снято", str(self.bot.outbox))
        self.assertNotIn("Пекарня", str(self.bot.outbox))
        self.assertIn("Текущая площадка", str(self.bot.outbox))

    def test_withdraw_and_restore_requires_up_to_date_status(self):
        self.bind()
        self.sync(TASK)
        self.click("depart")
        self.sync()
        self.assertEqual(self.sync(TASK)["queued"], 0)
        self.assertFalse(self.bot.assigned)
        self.assertEqual(self.sync(dict(TASK,status="enroute"))["queued"], 1)
        self.click("arrive")
        self.click("issue")
        self.process(text="5")
        self.sync()
        self.assertEqual(self.sync(dict(TASK,status="arrived"))["queued"], 0)
        reduced = dict(TASK,status="arrived",devices=15,hours=75)
        self.assertEqual(self.sync(reduced)["queued"], 1)
        self.sync(dict(reduced,status="done"))
        self.sync()
        self.assertEqual(self.sync(reduced)["queued"], 0)
        self.assertFalse(self.bot.assigned)
        self.assertEqual([e["type"] for e in self.events()],["depart","arrive","issue"])

    def test_unpair_lead_and_malformed_replacement(self):
        self.bind()
        self.process(text=self.invite("p2"), chat=200)
        helper = dict(TASK, personId="p2", lead=False)
        self.sync(TASK, helper)
        self.sync(helper, status=400)
        self.sync(TASK, dict(helper, lead=True), status=400)
        self.sync(TASK, dict(helper, devices=19), status=400)
        self.assertEqual(len(self.bot.assigned), 2)
        self.click("depart")
        self.sync(dict(helper, lead=True), dict(TASK, lead=False), status=409)
        self.http("/api/telegram/unpair", {"personId":"p1"})
        self.assertFalse(self.bot.assigned)
        self.assertEqual(self.sync(TASK, helper)["unpaired"], ["p1"])
        self.assertFalse(self.bot.assigned)
        self.assertIn("снято", self.bot.outbox[-1]["args"]["text"])

    def test_prompt_is_not_lost_to_unrelated_dependency_or_other_task(self):
        self.bind()
        first = dict(TASK, status="arrived", waitFor=["early"])
        second = dict(TASK, id="next")
        early = dict(TASK, id="early", status="done")
        self.sync(early, first, second)
        self.click("photo")
        self.assertIn("/cancel", self.click("issue", job="next"))
        self.sync(early, dict(first, waitFor=[]), second)
        self.process(photos=[{"file_id":"proof-test"}])
        self.assertEqual([e["type"] for e in self.events()], ["photo"])

    def test_accidental_token_is_redacted(self):
        self.bind()
        self.sync(dict(TASK, notice="Тест " + TOKEN, text=TOKEN))
        self.click("issue")
        self.process(text="5 " + TOKEN)
        self.assertNotIn(TOKEN, str(self.bot.outbox))
        self.assertNotIn(TOKEN, str(self.events()))
        self.assertNotIn(TOKEN, str(self.bot.status()))

    def itinerary(self, *tasks, **patches):
        return {"scope":"night", "date":self.bot._today().isoformat(), "confirmed":True, "started":False,
                "tasks":list(tasks) or [TASK], **patches}

    def start_delivery(self, send):
        self.bot.outbox.clear()
        def api(token, method, **data):
            if method != "sendMessage":
                return upstream(token, method, **data)
            with self.bot.cv:
                self.bot.chat_ready.clear()
            return send(data)
        self.api.side_effect = api
        worker = threading.Thread(target=tg.Telegram._deliver, args=(self.bot,self.bot.revision), daemon=True)
        worker.start()
        self.addCleanup(worker.join, 3)
        self.addCleanup(self.bot.disconnect)

    def wait_brief(self, body, **expected):
        deadline = time.monotonic()+3
        while True:
            result=self.http("/api/telegram/brief-status", {"scope":body["scope"], "date":body["date"]})
            if all(result[k]==n for k,n in expected.items()):
                return result
            if time.monotonic()>=deadline:
                self.fail(str(result))
            time.sleep(.02)

    def test_preview_auth_date_confirmation_and_no_live_controls(self):
        self.http("/api/telegram/brief", self.itinerary(), 409)
        self.bind()
        self.http("/api/telegram/brief", self.itinerary(), 403, {"Origin":"https://invalid.example"})
        with patch.object(tg.time,"time",return_value=1735757999):
            a=self.itinerary(date="2025-01-01")
            b=self.itinerary(date="2025-01-02",scope="future")
            for changes, code in (({"date":"2025-01-03"},409),({"date":"2024-12-31"},409),
                                  ({"confirmed":False},400),({"started":True},400),({"training":True},409),
                                  ({"date":"x"},400),({"tasks":[dict(TASK,status="arrived")]},400),
                                  ({"tasks":[TASK,TASK]},400),({"tasks":[]},400)):
                self.http("/api/telegram/brief",{**a,**changes},code)
            self.assertEqual(self.http("/api/telegram/brief",a)["pending"],1)
            self.assertEqual(self.http("/api/telegram/brief",b)["pending"],1)
            self.assertNotIn("reply_markup",str(self.bot.outbox))
            self.assertFalse(self.bot.buttons or self.bot.assigned or self.events())
            sync = {"scope":"future","tasks":[dict(TASK,date=b["date"])],"started":True}
            self.http("/api/telegram/sync", sync,409)
        with patch.object(tg.time,"time",return_value=1735758000):
            self.http("/api/telegram/brief",a,409)
            self.http("/api/telegram/sync",dict(sync,started=False),409)
            self.assertEqual(self.http("/api/telegram/sync",sync)["queued"],1)
            self.assertTrue(self.bot.buttons)
            self.http("/api/telegram/brief",b,409)

    def test_preview_personal_sequence_real_receipt_retry_and_recall(self):
        self.bind()
        self.process(text=self.invite("p2"),chat=200)
        sent = []
        def send(data):
            sent.append(data)
            if data["chat_id"]==200 and sum(m["chat_id"]==200 for m in sent)==1:
                raise tg.TelegramError(403, "Ошибка " + TOKEN)
            return {"message_id":len(sent)}
        self.start_delivery(send)
        data=self.itinerary(dict(TASK,text="10:00 Б"),dict(TASK,id="a",text="08:00 А"),
                            dict(TASK,id="c",personId="p2",text="09:00 С"),
                            dict(TASK,id="d",personId="p3",text="11:00 Д"))
        initial=self.http("/api/telegram/brief",data)
        self.assertEqual((initial["queued"],initial["pending"],initial["sent"]),(2,2,0))
        status=self.wait_brief(data,sent=1,failed=1,pending=0)
        self.assertEqual(status["unpaired"],["p3"])
        self.assertNotIn(TOKEN,str(status))
        self.assertNotIn("chat_id",str(status))
        self.assertNotIn("reply_markup",str(sent))
        self.assertEqual([m["chat_id"] for m in sent],[100,200])
        text=sent[0]["text"]
        self.assertLess(text.index("08:00 А"),text.index("10:00 Б"))
        self.assertNotIn("09:00 С",text)
        self.assertNotIn("11:00 Д",str(sent))
        self.assertEqual(self.http("/api/telegram/brief",data)["queued"],1)
        self.wait_brief(data,sent=2,failed=0,pending=0)
        self.assertEqual(self.http("/api/telegram/brief",data)["queued"],0)
        self.assertEqual([m["chat_id"] for m in sent],[100,200,200])
        data["tasks"][0]["text"]="10:30 Новая точка"
        self.assertEqual(self.http("/api/telegram/brief",data)["queued"],1)
        self.wait_brief(data,sent=2,pending=0)
        self.assertIn("предыдущая версия отменена",sent[-1]["text"].lower())
        self.assertIn("Новая точка",sent[-1]["text"])
        self.assertEqual(self.http("/api/telegram/withdraw",data)["queued"],2)
        self.wait_brief(data,withdrawn=3,pending=0)
        self.assertTrue(all("отозван" in m["text"] for m in sent[-2:]))
        self.assertEqual(self.http("/api/telegram/withdraw",data)["queued"],0)
        self.assertFalse(self.bot.buttons or self.bot.assigned or self.events())

    def test_preview_withdraw_while_inflight_fences_old_response(self):
        self.bind()
        sent, gate, release=[],threading.Event(),threading.Event()
        def send(data):
            sent.append(data)
            if len(sent)==1:
                gate.set()
                release.wait(3)
            return {"message_id":len(sent)}
        self.start_delivery(send)
        data=self.itinerary(revision=1)
        self.http("/api/telegram/brief",data)
        self.assertTrue(gate.wait(2))
        self.assertEqual(self.http("/api/telegram/brief",dict(data,revision=2))["queued"],0)
        self.http("/api/telegram/withdraw",dict(data,revision=3))
        self.http("/api/telegram/brief",data,409)
        release.set()
        self.wait_brief(data,withdrawn=1,pending=0,sent=0)
        self.assertEqual(len(sent),2)
        self.assertIn("отозван",sent[-1]["text"])

    def test_preview_never_replays_queued_or_revoked_message_after_unpair(self):
        self.bind()
        data=self.itinerary()
        self.http("/api/telegram/brief",data)
        self.http("/api/telegram/unpair",{"personId":"p1"})
        self.assertFalse(self.bot.outbox)
        self.assertEqual(self.wait_brief(data,pending=0)["unpaired"],["p1"])
        self.process(text=self.invite(),chat=300)
        self.assertNotIn("Пекарня",str(self.bot.outbox))
        self.assertEqual(self.http("/api/telegram/brief",data)["queued"],1)
        self.assertEqual(self.http("/api/telegram/withdraw",data)["queued"],0)
        self.assertNotIn("Пекарня",str(self.bot.outbox))

    def test_preview_unpair_after_receipt_requires_personal_recall(self):
        self.bind()
        self.start_delivery(lambda _: {"message_id":123})
        data = self.itinerary()
        self.http("/api/telegram/brief", data)
        self.wait_brief(data, sent=1)
        self.http("/api/telegram/unpair", {"personId":"p1"})
        for _ in range(2):
            status = self.http("/api/telegram/withdraw", data)
            self.assertEqual((status["withdrawn"],status["failed"],status["queued"]), (0,1,0))
            self.assertIn("лично",status["operators"][0]["error"])

    def test_preview_multipart_resume_only_missing_part_and_missing_receipt(self):
        self.bind()
        sent=[]
        def send(data):
            sent.append(data)
            return {} if len(sent)==2 else {"message_id":len(sent)}
        self.start_delivery(send)
        data=self.itinerary(dict(TASK,id="a",text="08:00 A"+"a"*2420),dict(TASK,id="b",text="10:00 B"+"b"*2420))
        self.http("/api/telegram/brief",data)
        initial=self.wait_brief(data,failed=1,sent=0)
        self.assertEqual(initial["operators"][0]["partsSent"],1)
        self.http("/api/telegram/brief",data)
        self.wait_brief(data,sent=1,failed=0)
        self.assertEqual(len(sent),3)
        self.assertTrue(all(len(m["text"])<=4096 for m in sent))
        self.assertEqual(sent[1],sent[2])
        self.assertNotEqual(sent[0],sent[2])

    def test_sync_validation(self):
        self.bind()
        self.assertEqual(self.sync(dict(TASK, personId="p2"))["unpaired"], ["p2"])
        self.sync(TASK)
        self.sync(TASK, TASK, status=400)
        for change in ({"id": "bad id"}, {"personId": False}, {"devices": -2}, {"lat": 100},
                       {"date": "2026-02-30"}, {"date": 1}, {"assisted": "false"},
                       {"waitFor": ["abc"]}, {"waitFor": [1]}, {"waitFor": "abc"},
                       {"hours": "9"}, {"text": ""}, {"status": "bad"}, {"notice": None}, {"notice": "x"*601}):
            self.sync(dict(TASK, **change), status=400)
        self.assertEqual(self.sync(TASK)["unchanged"], 1)


class WorkerTests(unittest.TestCase):
    def test_transmission_with_fakes(self):
        bot = tg.Telegram()
        updates, sent, replied = queue.Queue(), queue.Queue(), queue.Queue()

        def call(token, method, **data):
            if method == "getUpdates":
                try:
                    return updates.get(timeout=.2)
                except queue.Empty:
                    return []
            if method == "sendMessage":
                sent.put(data)
                return {}
            if method == "answerCallbackQuery":
                replied.put(data)
                return True
            return upstream(token, method)
        with patch.object(tg, "_api", side_effect=call):
            try:
                bot.connect({"token": TOKEN})
                secret = bot.pair({"personId": "p1"})["url"].split("=")[-1]
                updates.put([dict(update(text="/start " + secret), update_id=1)])
                self.assertEqual(sent.get(timeout=3)["chat_id"], 100)
                bot.sync({"scope": "r", "tasks": [TASK]})
                msg = sent.get(timeout=3)
                self.assertIn("Пекарня", msg["text"])
                data = msg["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
                action = dict(update(cb=data), update_id=2)
                updates.put([action, action])
                self.assertEqual(replied.get(timeout=3)["callback_query_id"], "cb")
                self.assertEqual(len(bot.events()["events"]), 1)
            finally:
                bot.disconnect()
        self.assertEqual(bot.events()["events"], [])

    def test_ambiguous_delivery_retry_does_not_replay_stale_route(self):
        bot = tg.Telegram()
        pending, release = threading.Event(), threading.Event()
        sent = queue.Queue()

        def call(token, method, **data):
            self.assertEqual(method, "sendMessage")
            sent.put(data["text"])
            if "Пекарня" in data["text"]:
                pending.set()
                release.wait(timeout=3)
                raise tg.TelegramError(502, "Old message " + TOKEN)
            return {}

        with patch.object(tg, "_api", side_effect=call):
            bot.token, bot.people["p1"] = TOKEN, 100
            bot.sync({"scope":"run", "revision":1, "tasks":[TASK]})
            worker = threading.Thread(target=bot._deliver, args=(bot.revision,), daemon=True)
            worker.start()
            try:
                self.assertTrue(pending.wait(timeout=3))
                self.assertIn("Пекарня", sent.get_nowait())
                bot.sync({"scope":"run", "revision":2, "tasks":[]})
                bot.sync({"scope":"run", "revision":3, "tasks":[dict(TASK, text="Мастерская")]})
                with bot.cv:
                    bot.chat_ready.clear()
                release.set()
                self.assertIn("Мастерская", sent.get(timeout=3))
                self.assertTrue(sent.empty())
                self.assertEqual(bot.status()["telegramQueue"], 0)
                self.assertEqual(bot.status()["telegramError"], "")
            finally:
                release.set()
                bot.disconnect()
                worker.join(timeout=3)
                self.assertFalse(worker.is_alive())

    def test_repeat_sync_only_redelivers_failed_current_assignment(self):
        bot = tg.Telegram()
        deliveries = []
        def call(token, method, **data):
            self.assertEqual(method, "sendMessage")
            deliveries.append(data["chat_id"])
            if deliveries == [100]:
                raise tg.TelegramError(403, "Access denied " + TOKEN)
            return {}
        with patch.object(tg, "_api", side_effect=call):
            bot.token, bot.people = TOKEN, {"p1":100, "p2":200}
            snap = {"scope":"run", "revision":1, "tasks":[TASK, dict(TASK, id="second", personId="p2")]}
            bot.sync(snap)
            worker = threading.Thread(target=bot._deliver, args=(bot.revision,), daemon=True)
            worker.start()
            try:
                limit = time.monotonic()+3
                while len(deliveries)<2 and time.monotonic()<limit:
                    time.sleep(.01)
                status = bot.status()
                self.assertIn("Access denied", status["telegramError"])
                self.assertNotIn(TOKEN, str(status))
                self.assertEqual(bot.sync(snap)["queued"], 0)
                with bot.cv:
                    bot.chat_ready.clear()
                result = bot.sync(dict(snap, revision=2))
                self.assertEqual((result["queued"], result["unchanged"]), (1, 1))
                while len(deliveries)<3 and time.monotonic()<limit:
                    time.sleep(.01)
                self.assertEqual(deliveries,[100,200,100])
                self.assertEqual(bot.status()["telegramError"],"")
            finally:
                bot.disconnect()
                worker.join(timeout=3)
                self.assertFalse(worker.is_alive())

    def test_transport_never_exposes_credentials(self):
        err = urllib.error.HTTPError("https://test.invalid/" + TOKEN, 429, TOKEN, {}, io.BytesIO(b'{"parameters":{"retry_after":12}}'))
        with patch.object(tg.urllib.request, "build_opener") as mock:
            mock.return_value.open.side_effect = err
            with self.assertRaises(tg.TelegramError) as raised:
                tg._api(TOKEN, "getMe")
            self.assertEqual(raised.exception.retry, 12)
            self.assertNotIn(TOKEN, str(raised.exception))
