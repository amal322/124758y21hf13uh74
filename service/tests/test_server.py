"""Run python3 -m unittest discover -s service/tests. Only local HTTP and mocked upstreams."""
import contextlib
import http.client
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
import llm
import slack_source as slack


TOKEN = "xoxb-" + "offline-test"
KEY = "sk-" + "offline-test"
TEAM = {"ok": True, "team_id": "T123", "team": "Test workspace",
        "bot_id": "B123", "url": "https://test.slack.com/"}
SYNC = {"token": TOKEN, "channels": ["C12345", "C12345"], "days": 12}
TAX = [["Food", "Bakery"]]
BRIEF = "Пекарня, 10 ч"


class ServiceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        folder = root / "service"
        folder.mkdir()
        (root / server.PAGE).write_bytes(b"<html>Orders</html>")
        (folder / "tax.json").write_text(json.dumps(TAX), encoding="utf-8")
        self.cache = root / "cache"
        self.upstream = patch.object(slack, "_call")
        self.slack_mock = self.upstream.start()
        self.addCleanup(self.upstream.stop)
        self.ai = patch.object(llm, "extract")
        self.ai_mock = self.ai.start()
        self.addCleanup(self.ai.stop)
        self.messages = [{"ts": str(int(time.time())) + ".123456", "text": BRIEF}]
        self.slack_mock.side_effect = lambda op, *a, **kw: (
            TEAM if op == "auth.test" else {"ok": True, "messages": self.messages})
        self.orders = server.Orders(folder=folder, cache=self.cache, slack=slack, llm=llm)
        self.orders.start()
        self.addCleanup(self.orders.close)
        httpd = server.Server(self.orders, 0)
        self.addCleanup(httpd.server_close)
        self.host = "127.0.0.1:" + str(httpd.server_port)
        self.origin = "http://" + self.host
        worker = threading.Thread(target=httpd.serve_forever, args=(.02,), daemon=True)
        worker.start()
        self.addCleanup(httpd.shutdown)

    def http(self, path, data=None, status=200, headers=None):
        reqheaders = {"X-EGOX": "orders-v2", "Origin": self.origin, "Content-Type": "application/json"}
        reqheaders.update(headers or {})
        raw = json.dumps(data).encode() if data is not None else None
        with contextlib.closing(http.client.HTTPConnection(self.host, timeout=5)) as client:
            client.request("POST" if data is not None else "GET", path, body=raw, headers=reqheaders)
            response = client.getresponse()
            content = response.read()
            self.assertEqual(response.status, status, content)
            self.assertIsNone(response.getheader("Access-Control-Allow-Origin"))
            self.assertEqual(response.getheader("Cache-Control"), "no-store")
            self.assertNotIn(TOKEN.encode(), content)
            self.assertNotIn(KEY.encode(), content)
            return content if path in ("/", "/money") else json.loads(content)

    def test_money_page_isolated_sessions_and_money_only_http(self):
        page=self.http('/money')
        self.assertIn('Личный ключ'.encode(),page)
        keys=self.orders.money.keys
        for key in keys.values():self.assertNotIn(key.encode(),page)
        self.http('/api/money',{'op':'list'},403)
        for user,key in keys.items():
            session=self.http('/api/money',{'op':'login','key':key})
            headers={'X-Money-Session':session['token']}
            report=self.http('/api/money',{'op':'list','role':'amal'},headers=headers)
            self.assertEqual(report['role'],user)
            self.assertEqual('payroll' in report['pages'],user in ('amal','islam'))
            self.http('/api/money',{'op':'logout'},headers=headers)
            self.http('/api/money',{'op':'list'},403,headers=headers)
        self.orders.money_only=True
        self.assertEqual(self.http('/'),page)
        self.http('/api/workspace?scope=live',status=404)
        self.http('/api/status',status=404)

    def wait_for_idle(self):
        app = self.orders
        with app.cond:
            self.assertTrue(app.cond.wait_for(lambda: not app.syncing and
                            app.next_run > time.monotonic(), timeout=3))

    def test_slack_worker_pagination_and_disconnect(self):
        start = int(time.time()) - 300
        self.messages[:] = [dict(text=f"запрос {n}", ts=f"{start+n}.100001") for n in range(202)]
        self.assertEqual(self.http("/")[:6], b"<html>")
        self.assertFalse(self.http("/api/status")["connected"])
        self.assertEqual(self.http("/api/messages")["messages"], [])
        self.http("/api/connect", SYNC)
        self.wait_for_idle()
        state = self.http("/api/status")
        self.assertTrue(state["connected"])
        self.assertEqual(state["channels"], ["C12345"])
        self.assertEqual(state["days"], 12)
        self.assertEqual(state["workspace"], TEAM["team"])
        self.assertGreater(state["lastSync"], 0)
        first = self.http("/api/messages")
        self.assertEqual(len(first["messages"]), 200)
        self.assertTrue(first["hasMore"])
        self.assertEqual(first["nextOffset"], 200)
        last = self.http("/api/messages?offset=200")
        self.assertEqual(len(last["messages"]), 2)
        self.assertIsNone(last["nextOffset"])
        self.assertEqual(last["messages"][-1]["text"], "запрос 0")
        self.assertTrue(last["messages"][-1]["url"].startswith(TEAM["url"]))
        self.http("/api/sync", {})
        self.wait_for_idle()
        self.assertEqual(self.http("/api/messages"), first)
        self.http("/api/disconnect", {})
        self.assertFalse(self.http("/api/status")["connected"])
        self.assertEqual(self.http("/api/messages")["messages"], [])
        self.http("/api/sync", {}, 409)
        self.messages.clear()
        self.http("/api/connect", SYNC)
        self.wait_for_idle()
        self.assertEqual(self.http("/api/messages")["messages"], [])

    def test_timer_and_limits(self):
        called = threading.Event()
        with patch.object(server, "POLL_SECONDS", .07):
            self.http("/api/connect", SYNC)
            self.wait_for_idle()
            def throttled(*args, **kwargs):
                called.set()
                raise slack._SlackError("ratelimited", 80)
            self.slack_mock.side_effect = throttled
            self.assertTrue(called.wait(timeout=3))
            self.wait_for_idle()
            self.assertGreater(self.http("/api/status")["retryAfter"], 70)
            self.http("/api/sync", {}, 429)

    def test_model_disabled_until_configured_and_disconnect(self):
        self.http("/api/parse", {"text": BRIEF}, 409)
        self.ai_mock.assert_not_called()
        ready = self.http("/api/model", {"key": KEY})
        self.assertEqual(ready["model"], llm.DEFAULT_MODEL)
        self.assertTrue(ready["llm"])
        self.ai_mock.return_value = {"name": "Пример", "requirements": []}
        self.assertEqual(self.http("/api/parse", {"text": BRIEF}), {"result": self.ai_mock.return_value})
        self.ai_mock.assert_called_once_with(BRIEF, TAX, KEY, llm.DEFAULT_MODEL)
        self.http("/api/parse", {"text": "т" * 100001}, 400)
        self.http("/api/parse", {"text": ""}, 400)
        result = self.http("/api/model", {"key": ""})
        self.assertFalse(result["llm"])

    def test_origin_header_and_input_bounds(self):
        self.http("/api/status", status=403, headers={"X-EGOX": ""})
        self.http("/api/status", status=403, headers={"Host": "unknown.test"})
        self.http("/api/disconnect", {}, 403, headers={"Origin": "https://external.invalid"})
        self.http("/api/connect", SYNC, 415, headers={"Content-Type": "text/plain"})
        self.http("/api/messages?offset=-2", status=400)
        self.http("/api/connect", {**SYNC, "channels": ["D12345"]}, 400)
        self.http("/api/connect", {**SYNC, "days": 366}, 400)
        self.http("/api/model", {"key": KEY, "model": "bad name"}, 400)
        self.http("/api/connect", [], 400)
        self.slack_mock.assert_not_called()

    def test_environment_credentials_redaction(self):
        with contextlib.redirect_stderr(io.StringIO()) as output:
            self.orders.configure_env({"SLACK_BOT_TOKEN": TOKEN, "SLACK_CHANNELS": "C12345 G23456",
                                       "OPENAI_API_KEY": KEY, "OPENAI_MODEL": "model-test"})
            self.wait_for_idle()
            state = self.http("/api/status")
            self.assertEqual(state["channels"], ["C12345", "G23456"])
            self.assertEqual(state["model"], "model-test")
            self.assertTrue(state["llm"])
            self.ai_mock.side_effect = llm.ExtractionError(KEY)
            self.http("/api/parse", {"text": BRIEF}, 502)
            self.slack_mock.side_effect = RuntimeError(TOKEN)
            self.http("/api/connect", SYNC, 502)
            self.http("/api/status")
        self.assertFalse(output.getvalue())
        if os.name == "posix":
            self.assertEqual(self.cache.stat().st_mode & 0o777, 0o700)
            self.assertEqual(self.orders.path.stat().st_mode & 0o777, 0o600)
        for path in self.cache.rglob("*"):
            if not path.is_file(): continue
            self.assertNotIn(KEY.encode(), path.read_bytes())
            self.assertNotIn(TOKEN.encode(), path.read_bytes())


if __name__ == "__main__":
    unittest.main()
