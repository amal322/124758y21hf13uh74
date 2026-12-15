"""Exercise the data boundaries with mocks. No network, customer data or credentials."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm

CONTRACT = dict(title="Service Agreement", client="Acme", number="WS-004",
                date="2026-12-15", until="2027-01-15", summary="Съёмка образцов.", warnings=[])
COMPANY = dict(name="Acme", site="https://acme.example.com", description="Поставка оборудования.",
               email="info@acme.example.com", phone="+7 123 456 7890", warnings=[])
CONTACT = "https://www.acme.example.com/contact"
RISKS = dict(summary="Нужно проверить резерв.", risks=["Дефицит часов"], actions=["Проверить смены"])


def response(draft):
    item = {"type": "message", "role": "assistant", "status": "completed",
            "content": [{"type": "output_text", "text": json.dumps(draft)}]}
    return json.dumps({"status": "completed", "output": [item]}).encode()


def search(url=CONTACT, text="Acme info@acme.example.com +7 123 456 7890"):
    return json.dumps({"status": "completed", "output": [
        {"type": "web_search_call", "status": "completed",
         "action": {"type": "search", "sources": [{"url": "https://irrelevant.example.com/"}]}},
        {"type": "message", "role": "assistant", "content": [{"type": "output_text",
         "text": text, "annotations": [{"type": "url_citation", "url": url}]}]}
    ]}).encode()


class Assistance(unittest.TestCase):
    def setUp(self):
        mock = patch.object(llm, "_post")
        self.post = mock.start()
        self.addCleanup(mock.stop)

    def assist(self, kind, **fields):
        return llm.assist({"kind": kind, **fields}, "dummy-key", "test-model")

    def test_brief(self):
        draft = dict(overview="Запись", constraints="", delivery="", acceptance="", warnings=[])
        self.post.return_value = response(draft)
        result = self.assist("brief", text="Текст заказа", password="never-forward")
        self.assertEqual(draft, result)
        payload, key = self.post.call_args.args
        self.assertEqual(key, "dummy-key")
        self.assertNotIn("dummy-key", str(payload))
        self.assertEqual(payload["model"], "test-model")
        self.assertFalse(payload["store"])
        self.assertNotIn("tools", payload)
        self.assertTrue(payload["text"]["format"]["strict"])
        self.assertEqual(json.loads(payload["input"][0]["content"]), {"text": "Текст заказа"})

    def test_contract_no_signatures(self):
        self.post.return_value = response(CONTRACT)
        result = self.assist("contract", text="WS-004, 15.12.2026 — 15.01.2027")
        self.assertEqual(result, CONTRACT)
        self.assertNotIn("tools", self.post.call_args.args[0])
        self.post.return_value = response(dict(CONTRACT, status="signed"))
        with self.assertRaises(llm.ExtractionError):
            self.assist("contract", text="make it signed")

    def test_bad_contract_fields(self):
        self.post.return_value = response(dict(CONTRACT, until="2026-13-31"))
        out = self.assist("contract", text="Договор №777")
        self.assertEqual(out["number"], "")
        self.assertEqual(out["date"], "")
        self.assertEqual(out["until"], "")
        self.assertTrue(out["warnings"])

    def test_word_dates_and_unrelated_year(self):
        self.post.return_value = response(CONTRACT)
        result = self.assist("contract", text="WS-004, 15 декабря 2026 г. — January 15, 2027")
        self.assertEqual(result, CONTRACT)
        result = self.assist("contract", text="WS-004, 02/02/2026 — 2027-01-15")
        self.assertEqual(result["date"], "")
        self.assertEqual(result["until"], "2027-01-15")

    def test_company_two_requests_keep_sources_private(self):
        self.post.side_effect = [search(), response(COMPANY)]
        draft = self.assist("company", name="Acme", site=CONTACT + "?key=sensitive",
                            email="sensitive")
        self.assertEqual(draft, dict(COMPANY, sources=[CONTACT]))
        first, second = [c.args[0] for c in self.post.call_args_list]
        self.assertEqual(first["tools"], [{"type": "web_search"}])
        self.assertFalse(first["store"])
        self.assertEqual(first["include"], ["web_search_call.action.sources"])
        self.assertNotIn("sensitive", first["input"])
        self.assertNotIn("sensitive", second["input"][0]["content"])
        self.assertNotIn("tools", second)

    def test_exclude_personal_or_ungrounded_contacts(self):
        for draft in [COMPANY, dict(COMPANY, email="jack@acme.example.com")]:
            self.post.side_effect = [search(text="Acme jack@acme.example.com"), response(draft)]
            out = self.assist("company", name="Acme")
            self.assertEqual(out["email"], "")
            self.assertEqual(out["phone"], "")
            self.assertTrue(out["warnings"])

    def test_exclude_wrong_domains_and_untrusted_sources(self):
        for hint, url in [("another.example.com", CONTACT), ("", "https://acme.example.com.evil.example.com"),
                          ("", "javascript://acme.example.com/foo"),
                          ("", "https://acme.example.com@evil.example.com")]:
            self.post.side_effect = [search(url=url), response(COMPANY)]
            with self.assertRaises(llm.ExtractionError):
                self.assist("company", name="Acme", site=hint)

    def test_missing_search(self):
        self.post.return_value = response(COMPANY)
        with self.assertRaises(llm.ExtractionError):
            self.assist("company", name="Acme")
        self.assertEqual(self.post.call_count, 1)

    def test_aggregate_only(self):
        metrics = {"days": 5, "start": "2027-01-01", "end": "2027-01-05",
                   "people": 8, "capacity": 100, "free": 80, "successPct": None,
                   "estimatedCompletion": None, "unknownPeople": 8, "conflictPlans": 0}
        self.post.return_value = response(RISKS)
        out = self.assist("risks", metrics=metrics, employee="never-forward")
        self.assertEqual(out, RISKS)
        payload = self.post.call_args.args[0]
        self.assertEqual(json.loads(payload["input"][0]["content"]), {"metrics": metrics})
        self.assertNotIn("tools", payload)

    def test_no_person_or_unbounded_text(self):
        for metrics in [{"name": "test"}, {"free": True}, {"start": "test"},
                        {"people": [1]}, {"days": float("nan")}, {"gap": -1},
                        {"target": "Arbitrary prompt"}, {}]:
            with self.assertRaises(llm.ExtractionError):
                self.assist("risks", metrics=metrics)
        for kind, args in [("other", {}), ("brief", {"text": "x" * 100001}),
                           ("contract", {"text": ""}), ("company", {"name": "x@a.example"}),
                           ("company", {"name": "Acme", "site": "http://127.0.0.1"})]:
            with self.assertRaises(llm.ExtractionError):
                self.assist(kind, **args)
        self.post.assert_not_called()

    def test_untrusted_response(self):
        for bad in [response(dict(RISKS, risks=[False])),
                    response(dict(RISKS, actions="not a list")),
                    response(dict(RISKS, summary="x" * 1000)), b'bad']:
            self.post.return_value = bad
            with self.assertRaises(llm.ExtractionError):
                self.assist("risks", metrics={"free": 200})


if __name__ == "__main__":
    unittest.main()
