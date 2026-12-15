"""Dispatch assistant tests. Never call OpenAI, Telegram or any external service."""
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import llm
import test_intelligence
import test_server

SHORT_TRIP = dict(devices=3, hours=12.0, km=1.7, start=620, cost=41)
MORE_DEVICES = dict(devices=5, hours=24.5, km=2.8, start=644, cost=82.3)
OPTIONS = [SHORT_TRIP, MORE_DEVICES]
PICK = {"choice": "2", "reason": "Переносим все пять устройств."}


class DispatchTests(unittest.TestCase):
    http = test_server.ServiceTests.http

    def setUp(self):
        mock = patch.object(llm, "_post")
        self.post = mock.start()
        self.addCleanup(mock.stop)

    def test_model_override_and_minimum_data_over_loopback(self):
        test_server.ServiceTests.setUp(self)
        data = {"kind": "dispatch", "routes": OPTIONS, "name": "not-for-model",
                "photo": "not-for-model", "note": "not-for-model", "telegram": "not-for-model"}
        self.http("/api/assist", data, 409)
        self.http("/api/model", {"key": "local-test", "model": "default-model",
                                 "models": {"dispatch": "selected-model"}})
        self.post.return_value = test_intelligence.response(PICK)
        self.assertEqual(self.http("/api/assist", data), {"result": PICK})
        self.post.assert_called_once()
        payload, key = self.post.call_args.args
        self.assertEqual(key, "local-test")
        self.assertEqual(payload["model"], "selected-model")
        self.assertFalse(payload["store"])
        self.assertNotIn("tools", payload)
        self.assertNotIn("not-for-model", str(payload))
        self.assertTrue(payload["text"]["format"]["strict"])
        self.assertEqual(json.loads(payload["input"][0]["content"]),
                         {"routes": [dict(SHORT_TRIP, option="1"), dict(MORE_DEVICES, option="2")]})

    def test_reject_unvalidated_fields_and_invalid_metrics_before_call(self):
        invalid = [{"devices": False}, {"devices": 2.3}, {"devices": 0}, {"hours": 0},
                   {"hours": float("inf")}, {"km": float("nan")}, {"cost": -1}, {"start": 1441},
                   {"option": "fake"}, {"contact": "private"}, {"km": "short"}]
        for rows in [None, [], [SHORT_TRIP] * 13, [{}]] + [[dict(SHORT_TRIP, **change)] for change in invalid]:
            with self.subTest(rows=rows), self.assertRaises(llm.ExtractionError):
                llm.assist({"kind": "dispatch", "routes": rows}, "local-test")
        self.post.assert_not_called()

    def test_reject_added_destinations_or_changes_from_model(self):
        for change in ({"choice": "0"}, {"choice": "3"}, {"choice": 1}, {"choice": "02"},
                       {"reason": "A" * 331}, {"cost": 1}, {"siteId": "new_location"}):
            self.post.return_value = test_intelligence.response(dict(PICK, **change))
            with self.subTest(change=change), self.assertRaises(llm.ExtractionError):
                llm.assist({"kind": "dispatch", "routes": OPTIONS}, "local-test")
