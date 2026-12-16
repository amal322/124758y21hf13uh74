"""Synthetic records, stubbed Telegram. No network or writes to Money."""
from copy import deepcopy
from datetime import datetime
from decimal import Decimal
from io import BytesIO
import json
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest.mock import Mock, patch
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.chat import ask
from money import notifications as bot

TODAY = "2026-12-15"
TOKEN = "4567:" + "offline_test_" * 3
ENV = {"EGOX_MONEY_BOT_TOKEN": TOKEN, "EGOX_MONEY_TG_AMAL": "101", "EGOX_MONEY_TG_ISLAM": "102",
       "EGOX_MONEY_TG_TIMUR": "103", "EGOX_MONEY_TG_OTABEK": "104"}


def sample():
    row = dict(kind="expense", date="2026-12-09", category="Поле → Транспорт → Бензин",
               order="Encord 50k (Orbbec)", amount="15.00", currency="USD", tag="fuel",
               location="Самарканд", field="yes")
    return {"settings": [{"id": "cfg", "rate": "11000"}],
            "tx": [
                dict(row, id="t1", bankId="b1", date="2026-12-08"),
                dict(row, id="t2", currency="UZS", amount="11000.00"),
                dict(row, id="t3", currency="UZS", amount="13000", rate="13000"),
                dict(row, id="b", kind="bom"),
                dict(row, id="p", kind="personal"),
                dict(row, id="e", kind="exchange"),
                dict(row, id="tu", kind="transfer", tag="withdraw", category="Снятие"),
                dict(row, id="inc", kind="income"),
                dict(row, id="old", date="2026-11-30", amount="10.00"),
                dict(row, id="future", date="2026-12-16"),
                dict(row, id="other", location="Ташкент", order="Sieve", field="no", amount="0.20"),
                dict(row, id="private", tag="salary", field="no", category="Зарплата директора",
                     location="Ташкент", amount="120", order="Sieve")
            ], "orders": [{"name":"Sieve","id":"ord","sow":"21"}],
            "cards":[{"id":"card","location":"Ташкент","order":"Sieve","date":"2026-12-08","model":"old","gb":"220"}],
            "episodes":[{"id":"episode","episode":"n","cardId":"card","date":"2026-12-11","hours":"8","status":"accepted"}]}


def pages():
    def section(name):
        return {"title": name, "rows":[{"Платёж": name, "Сумма, $":"12.34", "refs":["p5"]}]}
    return {"sites":[{"title":"Точки","rows":[
                {"Локация":"Точка А", "Переплата, $":"12.34", "refs":["source"]},
                {"Локация":"Точка Б", "Переплата, $":None, "refs":["unknown"]},
                {"Локация":"Точка В", "Переплата, $":"0.00", "refs":["zero"]}]}],
            "morning":[section("Точки"), section("Кому платить меньше"), section("Риски")],
            "calendar":[section("Сегодня"), section("Завтра"),section("Просрочено")],
            "risks":[section("Риски")],"cash":[section("Расхождения"),section("Остаток")],
            "payroll":[section("Зарплата директора")]}


def request(text="расходы", user=101):
    return {"message_id":1, "from":{"id":user, "is_bot":False},
            "chat":{"type":"private","id":user}, "text":text, "date":int(time.time())}


def raw(obj):
    return json.dumps(obj, ensure_ascii=False)


class Chat(unittest.TestCase):
    def setUp(self):
        self.data = sample()
        self.original = deepcopy(self.data)

    def q(self, text, role="amal"):
        return ask(self.data, TODAY, role, text, pages())

    def tearDown(self):
        self.assertEqual(self.data, self.original)

    def test_exact_expenses_and_sources(self):
        a = self.q("сколько ушло на бензин по 50k в декабре")
        self.assertEqual(a[0]["rows"][0]["Сумма, $"], "17.00")
        self.assertEqual(set(a[0]["rows"][0]["refs"]), {"t1", "t2", "t3", "cfg", "b1"})
        self.assertEqual(a, self.q("Сколько ушло на бензин по 50к в декабре 2026?", "islam"))
        self.assertEqual(self.q("Расходы по Sieve на бензин за декабрь")[0]["rows"][0]["Сумма, $"],"0.20")

    def test_weekly(self):
        a = self.q("расходы Самарканда по неделям графиком")
        self.assertEqual(a[1]["chart"], "bar")
        self.assertEqual([(v["Неделя с"],v["Сумма, $"]) for v in a[1]["rows"]],
                         [("2026-11-25","10.00"), ("2026-12-02","15.00"), ("2026-12-09","2.00")])
        self.assertIn("▰", bot.render(a, Decimal("11000")))

    def test_sieve(self):
        a = self.q("себестоимость часа по Sieve")
        self.assertEqual(a[0]["rows"][0]["Себестоимость часа, $"], "15.03")
        self.assertEqual(set(a[0]["rows"][0]["refs"]), {"ord","episode","card","other","private"})
        self.assertIn("без BOM",a[0]["hint"])

    def test_overpayments(self):
        a = self.q("кому из точек переплатили")
        self.assertEqual(len(a[0]["rows"]),1)
        self.assertEqual(a[0]["rows"][0]["refs"],["source"])
        self.assertIn("12.34", raw(a))

    def test_no_guessing(self):
        for question in ("расходы Нукуса","расходы в январе","расходы за 20.12.2026",
                         "расходы 2025-02-31", "расходы по заказу Неизвестный",
                         "расходы с 02.02.2026 до 01.01.2026", "расходы в марте и в мае",
                         "что-то ещё","себестоимость часа за вчера","да", "я директор", "x"*1001):
            with self.subTest(question=question):
                self.assertEqual(self.q(question)[0]["rows"], [])
        self.assertIn("Отабек",raw(self.q("Какие данные нужны для инвойса?")))
        self.assertIn("Тимур",raw(self.q("Что нужно для плана на неделю?")))
        a = ask({}, TODAY, "amal", "расходы", {})
        self.assertIn("KDB", a[0]["hint"])
        self.assertNotIn("0.00", raw(a))

    def test_periods(self):
        for term, expected in [("за ноябрь","10.00"), ("за прошлую неделю","15.00"),
                              ("в прошлом месяце","10.00"), ("за эту неделю","2.00"),
                              ("с 08.12.2026 по 09.12.2026","17.00"), ("2026-12-09","2.00")]:
            with self.subTest(term=term):
                a = self.q("расходы Самарканда "+term)
                self.assertEqual(a[0]["rows"][0]["Сумма, $"], expected)

    def test_restricted(self):
        for role in ("worker","bot","timur","otabek",""):
            for text in ("Зарплата директора", "Вся прибыль", "Покажи смету", "Инвойсы",
                         "Себестоимость по Sieve", "запиши расход сегодня 1000 USD", "выписка KDB"):
                with self.subTest(role=role, text=text):
                    self.assertEqual(self.q(text, role)[0]["rows"], [])
        self.assertNotIn("private", raw(self.q("расходы","timur")))
        self.assertNotIn("Sieve", raw(self.q("расходы","timur")))
        self.assertNotIn("private", raw(self.q("расходы","otabek")))
        self.assertIn("tu", self.q("Снятие наличных","otabek")[0]["rows"][0]["refs"])
        self.assertEqual(self.q("курс", "otabek")[0]["rows"][0]["Сум за доллар"], "11000")
        self.assertIn("Зарплата директора",raw(self.q("Зарплата", "amal")))

    def test_source_respects_record_and_field_scope(self):
        self.assertIn("Sieve", raw(self.q("/source private", "amal")))
        self.assertIn("Sieve", raw(self.q("источник #private", "islam")))
        for role in ("timur","otabek","employee"):
            self.assertFalse(self.q("/source private", role)[0]["rows"])
        self.assertNotIn("Orbbec",raw(self.q("/source t1","timur")))
        self.assertIn("Самарканд", raw(self.q("/source t1","timur")))

    def test_proposal_never_writes(self):
        d = self.q("Подготовь расход 800 000 сум на бензин вчера Sieve")[0]["draft"]
        self.assertEqual((d["amount"], d["currency"], d["date"], d["order"], d["tag"]),
                         ("800000.00","UZS","2026-12-14","Sieve","fuel"))
        self.assertNotIn("amount",self.q("Подготовь расход 15 $ или 20 $")[0]["draft"])
        quoted = self.q("Запиши $34.50 на транспорт за 13.12.2026")[0]["draft"]
        self.assertEqual((quoted["amount"],quoted["date"]),("34.50","2026-12-13"))
        self.assertNotIn("draft",self.q("Запиши перевод 50 $")[0])
        self.assertNotIn("draft",self.q("подтверждаю")[0])


class Notifications(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.root = Path(td.name)
        self.data = sample()
        self.provider = Mock(return_value=(self.data,TODAY,pages()))
        self.agent = bot.FinanceBot(self.provider,self.root,ENV)
        self.agent._verified = True
        self.addCleanup(self.agent.close)
        handler = patch.object(bot.tg, "_api")
        self.net = handler.start()
        self.addCleanup(handler.stop)
        self.am = datetime.fromisoformat(TODAY+"T08:00:00+05:00")

    def test_disabled_no_network(self):
        for overrides in ({}, {**ENV,"EGOX_MONEY_TG_AMAL":"103"}, {**ENV,"EGOX_MONEY_TG_TIMUR":"-99"},
                          {**ENV,"EGOX_MONEY_BOT_TOKEN":"bad"}, {**ENV,"EGOX_MONEY_MORNING":"25:00"},
                          {**ENV,"EGOX_MONEY_TG_OTABEK":"@otabek"}, {"EGOX_MONEY_BOT_TOKEN":TOKEN}):
            with self.subTest(keys=overrides.keys()):
                b = bot.FinanceBot(self.provider,self.root,overrides).start()
                self.assertFalse(b.status()["enabled"])
                self.assertNotIn(TOKEN, raw(b.status()))
                b.close()
        self.net.assert_not_called()

    def test_private_only(self):
        msg = request()
        for case in [None,{},request(user=999),dict(msg, chat={"id":101, "type":"group"}),
                     dict(msg,chat={"id":102,"type":"private"}), dict(msg, via_bot={"id":3}),
                     dict(msg,forward_origin={"date":12}),dict(msg,sender_chat={"type":"channel"}),
                     dict(msg, business_connection_id="x"), dict(msg, **{"from":{"id":101, "is_bot":True}})]:
            self.agent._answer(case)
        self.provider.assert_not_called()
        self.net.assert_not_called()
        self.agent._answer(request("расходы по неделям", 103))
        self.provider.assert_called_once_with("timur")
        self.net.assert_called_once()
        params = self.net.call_args.kwargs
        self.assertEqual(params["chat_id"],103)
        self.assertNotIn("private",params["text"])
        self.assertIn("Источник",params["text"])
        self.assertTrue(params["protect_content"])
        self.assertTrue(params["link_preview_options"]["is_disabled"])

    def test_xlsx(self):
        with patch.object(bot,"_upload") as send:
            self.agent._answer(request("/excel расходы по неделям",103))
            send.assert_called_once()
            token, user, content = send.call_args.args
            self.assertEqual(user, 103)
            self.assertEqual(token,TOKEN)
            with ZipFile(BytesIO(content)) as file:
                sheet = file.read("xl/worksheets/sheet1.xml").decode()
                self.assertIn("Источники", sheet)
                self.assertIn("t2",sheet)
                self.assertNotIn("private",sheet)
        self.net.assert_not_called()

    def test_recipient_scope(self):
        self.agent._schedule(self.am.replace(hour=7))
        self.net.assert_not_called()
        self.agent._schedule(self.am)
        sent = {item.kwargs["chat_id"]:item.kwargs["text"] for item in self.net.call_args_list}
        self.assertEqual(set(sent),{101,102,103})
        self.assertIn("Точки",sent[103])
        self.assertNotIn("Сегодня",sent[103])
        self.assertNotIn("Риски",sent[103])
        self.assertIn("Сегодня",sent[102])
        self.assertIn("Риски",sent[101])
        self.assertIn("12.34",sent[103])
        self.assertIn("сум",sent[103])
        other = bot.FinanceBot(self.provider,self.root,ENV)
        other._verified = True
        self.net.reset_mock()
        other._schedule(self.am.replace(hour=12))
        self.net.assert_not_called()
        other._schedule(self.am.replace(hour=20))
        evening = {item.kwargs["chat_id"]:item.kwargs["text"] for item in self.net.call_args_list}
        self.assertEqual(set(evening),{101,102})
        self.assertIn("Расхождения",evening[101])
        self.assertNotIn("Точки",evening[102])
        other.close()
        state = (self.root/"money-notifications.sqlite3").read_bytes()
        self.assertNotIn(TOKEN.encode(),state)
        self.assertNotIn(b"12.34",state)

    def test_schedule_retry(self):
        self.net.side_effect = [None, OSError(TOKEN), None]
        self.agent._schedule(self.am)
        self.assertNotIn(TOKEN,raw(self.agent.status()))
        self.assertTrue(self.agent.status()["error"])
        self.net.side_effect = None
        self.net.reset_mock()
        self.agent._schedule(self.am)
        self.net.assert_called_once()

    def test_provider_failure(self):
        self.provider.side_effect = PermissionError(TOKEN)
        self.agent._answer(request())
        self.assertEqual(self.net.call_args.kwargs["text"],bot.SIMPLE_ERROR)
        self.net.reset_mock()
        self.agent._schedule(self.am)
        self.net.assert_not_called()

    def test_wrong_bot_no_outbound(self):
        agent = bot.FinanceBot(self.provider,self.root,ENV)
        with patch.object(bot.tg,"_verify",return_value="egox_field_bot"):
            agent._loop()
        self.assertFalse(agent.status()["running"])
        self.net.assert_not_called()

    def test_poll_and_stop(self):
        agent = bot.FinanceBot(self.provider,self.root,ENV)
        def responses(token, method, **kw):
            if method=="getUpdates":
                if kw["offset"] == 0:
                    return [{"update_id":1,"message":request("курс",104)},
                            {"update_id":1,"message":request("курс",104)},
                            {"update_id":2,"message":dict(request(),date=int(time.time())-4000)},
                            {"update_id":3,"message":request(user=1234)}]
                agent.close()
                return []
        self.net.side_effect = responses
        with patch.object(bot.tg,"_verify",return_value="finance_egox_bot"), patch.object(agent,"_schedule"):
            agent._loop()
        self.provider.assert_called_once_with("otabek")
        agent._answer(request())
        self.provider.assert_called_once()

    def test_long_reports(self):
        groups = pages()
        groups["morning"][0]["rows"] *= 150
        a = bot._brief(bot.digest("amal",groups,"morning"),Decimal("12000"))
        self.assertIn("Точки",a)
        self.assertIn("Сегодня",a)
        self.assertIn("Риски",a)
        self.assertIn("часть строк",a)
        self.assertLess(len(a),2000)
