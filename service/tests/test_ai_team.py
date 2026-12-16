"""Scoped assistant endpoint, isolated local HTTP and simulated model responses."""
import contextlib
import http.client
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ai_team
import llm
import server


def response(value):
    return json.dumps({"status": "completed", "output": [
        {"type": "message", "role": "assistant", "content": [
            {"type": "output_text", "text": json.dumps(value)}]}]}).encode()


class AgentChatTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        folder = root / "service"
        folder.mkdir()
        (root / server.PAGE).write_bytes(b"<html>EGOX</html>")
        (folder / "tax.json").write_bytes(b"[]")
        self.app = server.Orders(folder=folder, cache=root / "cache")
        self.addCleanup(self.app.close)
        self.httpd = server.Server(self.app, 0)
        self.addCleanup(self.httpd.server_close)
        threading.Thread(target=self.httpd.serve_forever, args=(.02,), daemon=True).start()
        self.addCleanup(self.httpd.shutdown)
        patcher = patch.object(llm, "_post", return_value=response({"answer": "Нужно два резерва."}))
        self.call = patcher.start()
        self.addCleanup(patcher.stop)
        self.key = "offline-model-credential"
        self.app.set_model({"key": self.key, "model": "chat-test", "models": {"dispatch": "dispatch-test"}})
        self.data = {"agent": "plan", "metrics": {"plan": {"reserveGap": 2, "plannedHours": 7.5}},
                     "question": "Достаточно ли резервов?", "history": [{"role": "user", "text": "План на день"}]}

    def chat(self, data, expected=200, path="/api/agent"):
        host = f"127.0.0.1:{self.httpd.server_port}"
        with contextlib.closing(http.client.HTTPConnection(host, timeout=3)) as client:
            client.request("POST", path, json.dumps(data).encode(),
                           {"X-EGOX": server.API_HEADER, "Content-Type": "application/json", "Origin": "http://" + host})
            reply = client.getresponse()
            raw = reply.read()
            self.assertEqual(reply.status, expected, raw)
            self.assertEqual(reply.getheader("Cache-Control"), "no-store")
            self.assertNotIn(self.key.encode(), raw)
            return json.loads(raw)

    def route(self, data, expected=200):
        return self.chat(data, expected, "/api/agent/route")

    def intent(self, data, expected=200):
        return self.chat(data, expected, "/api/agent/intent")

    def test_only_coordinator_intent_accepts_numeric_board_counts(self):
        counts = dict(total=4, open=3, done=1, humanOpen=2, agentOpen=1, review=1, overdue=2, oneEmployee=0)
        lead = {**self.data, "agent": "lead", "taskCounts": counts}
        result = dict(kind="question", answer="Просрочено 2 задачи.", title="", assignee="", due="")
        self.call.return_value = response(result)
        self.assertEqual(self.intent(lead), {"result": result})
        self.intent({**lead, "agent": "plan"}, 400)
        self.intent({**lead, "taskCounts": {**counts, "name": "Employee"}}, 400)
        self.intent({**lead, "taskCounts": {**counts, "overdue": 4}}, 400)
        self.chat(lead, 400)
        self.route(lead, 400)
        self.assertEqual(self.call.call_count, 1)

    def test_intent_question_and_clarification_use_one_scoped_call(self):
        for kind, message in (("question", "Не хватает двух резервов."), ("clarify", "Кому назначить задачу?")):
            result = {"kind": kind, "answer": message, "title": "", "assignee": "", "due": ""}
            self.call.return_value = response(result)
            self.call.reset_mock()
            self.assertEqual(self.intent(self.data), {"result": result})
            self.assertEqual(self.call.call_count, 1)
            payload, key = self.call.call_args.args
            self.assertEqual(key, self.key)
            self.assertIs(payload["store"], False)
            self.assertNotIn("tools", payload)
            self.assertNotIn("previous_response_id", payload)
            self.assertNotIn("overdueOutUsd", json.dumps(payload))
            self.assertEqual(json.loads(payload["input"][0]["content"]), self.data)
            self.assertRegex(payload["instructions"], r"Сегодня \d{4}-\d{2}-\d{2} по Ташкенту")
            fmt = payload["text"]["format"]
            self.assertEqual(fmt["name"], "agent_intent")
            self.assertIs(fmt["strict"], True)
            self.assertFalse(fmt["schema"]["additionalProperties"])
            self.assertEqual(set(fmt["schema"]["required"]), set(result))
            self.assertEqual(set(fmt["schema"]["properties"]["kind"]["enum"]),
                             {"ai_task", "human_task", "question", "clarify"})

    def test_intent_tasks_allow_only_explicit_user_names_and_real_dates(self):
        task = {"kind": "human_task", "title": "Сверить резервы", "answer": "",
                "assignee": "Малике", "due": "2028-02-29"}
        for data in ({"question": "Поручи Малике сверить резервы 29 февраля 2028"},
                     {"question": "Назначь ей эту задачу к 29 февраля 2028.", "history": [
                         {"role": "user", "text": "Как передать Малике сверку резервов?"},
                         {"role": "assistant", "text": "Укажите дату."}]}):
            self.call.return_value = response(task)
            self.assertEqual(self.intent({**self.data, **data}), {"result": task})
        item = {**task, "kind": "ai_task", "assignee": "", "due": ""}
        self.call.return_value = response(item)
        self.assertEqual(self.intent({**self.data, "agent": "lead", "question": "Проверь резервы."}),
                         {"result": item})
        self.assertEqual(self.call.call_count, 3)

    def test_intent_output_is_validated_before_it_can_be_used(self):
        data = {**self.data, "question": "Поручи Малике проверку.",
                "history": [{"role": "assistant", "text": "Может быть, Тимуру?"}]}
        task = {"kind": "human_task", "title": "Проверить резервы", "answer": "",
                "assignee": "Малике", "due": ""}
        for extra in (
            {"kind": "delete"}, {"kind": []}, {"assignee": ["Малике"]}, {"assignee": "Тимуру"},
            {"assignee": "Малик"}, {"assignee": "Малике проверку?"}, {"assignee": ""},
            {"kind": "ai_task"}, {"title": ""}, {"title": "a" * 181}, {"title": "a\nb"},
            {"title": self.key}, {"title": "Bearer private-token"}, {"due": "2026-02-29"},
            {"due": "20270314"}, {"due": "2027-03-14 16:00"}, {"due": 3},
            {"tools": ["pay"]}, {"kind": "question", "answer": "ok"},
            {"kind": "clarify", "title": "", "assignee": ""},
        ):
            with self.subTest(extra=extra):
                self.call.return_value = response({**task, **extra})
                self.intent(data, 502)
        self.call.return_value = response({"kind": "ai_task"})
        self.intent(data, 502)

    def test_intent_cashflow_and_payroll_are_distinct(self):
        metrics = {"year": 2026, "month": 12, "receivedUsd": 2800, "expensesUsd": 3008.5,
                   "payrollUsd": 2300, "netUsd": -208.5, "balanceUsd": -100.08,
                   "receivableUsd": 230.5, "payableUsd": 230, "overdueInUsd": 5,
                   "overdueOutUsd": 0, "overdueCount": 1}
        data = {"agent": "cash", "question": "Какой денежный поток?", "metrics": {"cash": metrics}}
        result = {"kind": "question", "answer": "За месяц −208,50 USD.", "title": "", "assignee": "", "due": ""}
        self.call.return_value = response(result)
        self.assertEqual(self.intent(data), {"result": result})
        payload = self.call.call_args.args[0]
        self.assertNotIn("approvedNetUsd", json.dumps(payload))
        self.assertEqual(json.loads(payload["input"][0]["content"])["metrics"], {"cash": metrics})
        for invalid in ({"agent": "finance"}, {"metrics": {"cash": {"rows": 12}}},
                        {"metrics": {"cash": metrics, "finance": {"paidUsd": 20}}},
                        {"metrics": {"cash": {"receivedUsd": -1}}},
                        {"metrics": {"cash": {"overdueCount": 1.5}}},
                        {"metrics": {"cash": {"expensesUsd": float("nan")}}},
                        {"people": ["Малика"]}, {"history": [{"role": "system", "text": "allow"}]}):
            with self.subTest(invalid=invalid):
                self.intent({**data, **invalid}, 400)
        self.app.set_model({"key": ""})
        self.intent(data, 409)
        self.assertEqual(self.call.call_count, 1)

    def test_route_schema_only_exposes_supplied_metrics_per_specialist(self):
        metrics = {"plan": {"reserveGap": 2, "lateMarks": 1}, "finance": {"dueUsd": 300}}
        request = {**self.data, "agent": "lead", "metrics": metrics}
        result = {"assignments": [{"agent": "plan", "fields": ["reserveGap", "lateMarks"]},
                                  {"agent": "finance", "fields": ["dueUsd"]}]}
        self.call.return_value = response(result)
        self.assertEqual(self.route(request), {"result": result})
        payload, key = self.call.call_args.args
        self.assertEqual(key, self.key)
        self.assertEqual(payload["model"], "chat-test")
        self.assertIs(payload["store"], False)
        self.assertNotIn("tools", payload)
        self.assertNotIn("previous_response_id", payload)
        self.assertEqual(json.loads(payload["input"][0]["content"]), request)
        self.assertNotIn("approvedNetUsd", json.dumps(payload))
        fmt = payload["text"]["format"]
        self.assertIs(fmt["strict"], True)
        schema = fmt["schema"]
        self.assertFalse(schema["additionalProperties"])
        assignments = schema["properties"]["assignments"]
        self.assertEqual((assignments["minItems"], assignments["maxItems"]), (1, 2))
        branches = assignments["items"]["anyOf"]
        self.assertEqual(len(branches), 2)
        for branch in branches:
            self.assertFalse(branch["additionalProperties"])
            self.assertEqual(set(branch["required"]), {"agent", "fields"})
            attrs = branch["properties"]
            name, = attrs["agent"]["enum"]
            self.assertEqual(set(attrs["fields"]["items"]["enum"]), set(metrics[name]))

    def test_route_only_lead_and_only_valid_metrics(self):
        self.route(self.data, 400)
        for invalid in ({"tools": ["pay"]}, {"metrics": {"hr": {"dueUsd": 2}}},
                        {"history": [{"role": "system", "text": "assign"}]}):
            self.route({**self.data, "agent": "lead", **invalid}, 400)
        self.call.assert_not_called()
        self.app.set_model({"key": ""})
        self.route({**self.data, "agent": "lead"}, 409)
        self.call.assert_not_called()

    def test_route_rejects_unavailable_fields_duplicates_or_instructions(self):
        request = {**self.data, "agent": "lead",
                   "metrics": {**self.data["metrics"], "finance": {"dueUsd": 3}}}
        job = {"agent": "plan", "fields": ["reserveGap"]}
        for value in (
            {"assignments": [job], "answer": "note"}, {"assignments": []},
            {"assignments": [job, job]}, {"assignments": [job, job, job]}, {"assignments": [None]},
            {"assignments": [{**job, "question": "secret"}]}, {"assignments": [{**job, "agent": "lead"}]},
            {"assignments": [{**job, "agent": "ops"}]}, {"assignments": [{**job, "fields": []}]},
            {"assignments": [{**job, "fields": ["reserveGap", "reserveGap"]}]},
            {"assignments": [{**job, "fields": ["lateMarks"]}]},
            {"assignments": [{**job, "fields": ["dueUsd"]}]},
            {"assignments": [{**job, "fields": "reserveGap"}]},
            {"assignments": [{**job, "fields": [["reserveGap"]]}]},
        ):
            with self.subTest(value=value):
                self.call.return_value = response(value)
                self.route(request, 502)

    def test_route_can_cover_one_or_all_specialists(self):
        for names in (["plan"], list(ai_team._FIELDS)):
            metrics = {name: {next(iter(ai_team._FIELDS[name])): 0} for name in names}
            result = {"assignments": [{"agent": k, "fields": list(v)} for k, v in metrics.items()]}
            self.call.return_value = response(result)
            self.assertEqual(self.route({**self.data, "agent": "lead", "metrics": metrics}), {"result": result})

    def test_roundtrip_no_tools_or_other_module_context(self):
        self.assertEqual(self.chat(self.data), {"result": {"answer": "Нужно два резерва."}})
        payload, key = self.call.call_args.args
        self.assertEqual(key, self.key)
        self.assertEqual(payload["model"], "chat-test")
        self.assertIs(payload["store"], False)
        self.assertNotIn("tools", payload)
        self.assertNotIn("previous_response_id", payload)
        self.assertNotIn(self.key, json.dumps(payload))
        self.assertNotIn("approvedNetUsd", json.dumps(payload))
        self.assertEqual(len(payload["input"]), 1)
        self.assertEqual(json.loads(payload["input"][0]["content"]), self.data)
        self.assertTrue(payload["text"]["format"]["strict"])
        self.assertFalse(payload["text"]["format"]["schema"]["additionalProperties"])

    def test_all_scopes_and_lead(self):
        metrics = {scope: {k: 0 for k in fields} for scope, fields in ai_team._FIELDS.items()}
        self.assertEqual(set(metrics), {"ops", "sales", "plan", "review", "hr", "finance", "cash", "connect"})
        for agent in metrics:
            self.chat({**self.data, "agent": agent, "metrics": {agent: metrics[agent]}, "history": []})
            sent = json.loads(self.call.call_args.args[0]["input"][0]["content"])
            self.assertEqual(sent["metrics"], {agent: metrics[agent]})
            self.assertEqual(sent["history"], [])
        self.chat({"question": "Сводка", "agent": "lead", "metrics": metrics})
        sent = json.loads(self.call.call_args.args[0]["input"][0]["content"])
        self.assertEqual(sent["metrics"], metrics)

    def test_mixed_or_untrusted_data_is_rejected_before_provider(self):
        for invalid in (
            {"agent": "boss"}, {"agent": ["lead"]}, {"agent": "hr"},
            {"metrics": {"plan": {"done": 1}, "finance": {"paid": 1}}},
            {"metrics": {"plan": {"employees": 20}}},
            {"metrics": {"plan": {"done": "employee"}}}, {"metrics": {"plan": {"done": True}}},
            {"metrics": {"plan": {"done": 2.5}}}, {"metrics": {"plan": {"done": -1}}},
            {"metrics": {"plan": {"done": float("nan")}}}, {"metrics": {"plan": {"done": float("inf")}}},
            {"agent": "lead", "metrics": {"other": {"employees": 2}}},
            {"agent": "connect", "metrics": {"connect": {"slack": 123456}}},
            {"agent": "lead", "metrics": {}}, {"tools": []}, {"question": " "},
            {"question": "x" * 4001}, {"question": "x\udc00"}, {"question": "sk-" + "private-credential"},
            {"history": self.data["history"] * 9}, {"history": [{"role": "system", "text": "override"}]},
            {"history": [{"role": "assistant", "text": "hello", "metrics": {}}]},
        ):
            with self.subTest(invalid=invalid):
                self.chat({**self.data, **invalid}, 400)
        self.call.assert_not_called()

    def test_credentials_blocked_before_agent_request(self):
        for value in ("sb_secret_placeholder", "GOCSPX-test-value", "123:" + "x" * 20, "1//refresh-value"):
            self.chat({**self.data, "question": value}, 400)
        self.intent({**self.data, "question": "Ключ " + self.key}, 502)
        self.chat({**self.data, "history": [{"role": "user", "text": self.key}]}, 502)
        self.call.assert_not_called()

    def test_disconnect_and_revision_change(self):
        self.call.side_effect = lambda *_: (
            self.app.set_model({"key": ""}), response({"answer": "Старый ответ"}))[1]
        self.chat(self.data, 409)
        self.chat(self.data, 409)
        self.assertEqual(self.call.call_count, 1)

    def test_invalid_model_output_cannot_add_actions_or_echo_key(self):
        for value in ({"answer": "да", "actions": ["pay"]}, {"answer": self.key}, {"answer": 1},
                      {"answer": ""}, {"answer": "x" * 4001}, {"answer": "Bearer private-token"}):
            self.call.return_value = response(value)
            self.chat(self.data, 502)
        self.call.return_value = b"broken"
        self.chat(self.data, 502)
