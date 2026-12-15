"""Advisory-only planning and preflight tests. Mock model, local HTTP only."""
import copy
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import llm
import test_intelligence
import test_server


SETTINGS = dict(greenReserve=1, yellowReserve=3, largeCrew=2, mediumCrew=1,
                smallCrew=1, setup=5, speed=25, factor=1.3, buffer=5)
DAY = dict(date="2025-01-10", jobs=6, completed=6, issues=1, plannedHours=100,
           actualHours=90, travelPlan=90, travelFact=110, setupPlan=70, setupFact=81,
           greenIssues=0, yellowIssues=1, late=3, freeDevices=5, reassigned=4,
           travelSamples=8, setupSamples=6, greenJobs=2, yellowJobs=4,
           largeJobs=3, mediumJobs=3, smallJobs=0)
DAYS = [dict(DAY, date="2025-01-11", actualHours=92.5), DAY]
DATA = dict(kind="tune", settings=SETTINGS, days=DAYS)
CHANGE = dict(key="setup", value=6, reason="Подготовка занимает больше времени.",
              uncertainty="Выборка ограничена двумя днями. Сверьте на следующей смене.")
DRAFT = dict(changes=[CHANGE])
V10 = dict(DATA, settings=dict(SETTINGS, late16=15, maxTrip16=0, maxStops16=0, greenFirst16=0),
           days=[dict(d, peakTrip=27, peakStops=3, peakDelay=12, repeatLate=2) for d in DAYS])


ROADS = {"speed", "factor", "buffer", "maxTrip16", "reserveKm16"}
V11 = dict(V10, settings={k: v for k, v in V10["settings"].items() if k not in ROADS})


class TuneTests(unittest.TestCase):
    http = test_server.ServiceTests.http

    def setUp(self):
        mock = patch.object(llm, "_post")
        self.post = mock.start()
        self.post.return_value = test_intelligence.response(DRAFT)
        self.addCleanup(mock.stop)

    def test_reuses_dispatch_model_anonymizes_and_does_not_apply(self):
        test_server.ServiceTests.setUp(self)
        data = dict(DATA, orderId="private", phone="private", client="private",
                    chat="private", staff="private", note="private", photo="private")
        self.http("/api/assist", data, 409)
        self.http("/api/model", {"key": "local-test", "model": "default-model",
                                 "models": {"dispatch": "selected-model"}})
        before = self.http("/api/status")
        self.assertEqual(self.http("/api/assist", data), {"result": DRAFT})
        self.assertEqual(before["models"], self.http("/api/status")["models"])
        self.post.assert_called_once()
        payload, key = self.post.call_args.args
        self.assertEqual(key, "local-test")
        self.assertEqual(payload["model"], "selected-model")
        self.assertFalse(payload["store"])
        self.assertNotIn("tools", payload)
        self.assertNotIn("private", str(payload))
        self.assertNotIn(key, str(payload))
        self.assertNotIn("2025-", str(payload))
        fmt = payload["text"]["format"]
        self.assertTrue(fmt["strict"])
        schema = fmt["schema"]
        self.assertFalse(schema["additionalProperties"])
        row = schema["properties"]["changes"]["items"]
        self.assertFalse(row["additionalProperties"])
        self.assertEqual(set(row["required"]), set(CHANGE))
        self.assertNotIn("smallCrew", row["properties"]["key"]["enum"])
        source = json.loads(payload["input"][0]["content"])
        self.assertEqual(source["settings"], {k: v for k, v in SETTINGS.items() if k not in ROADS})
        self.assertEqual(source["days"], [{k: v for k, v in day.items() if k != "date"}
                                         for day in reversed(DAYS)])

    def test_partial_incident_and_third_day(self):
        data = copy.deepcopy(DATA)
        data["days"].append(dict(DAY, date="2025-01-12"))
        snapshot = copy.deepcopy(data)
        expected = {"changes": [CHANGE, dict(CHANGE, key="largeCrew", value=3),
                                dict(CHANGE, key="yellowReserve", value=4)]}
        self.post.return_value = test_intelligence.response(expected)
        self.assertEqual(llm.assist(data, "local-test"), expected)
        self.assertEqual(data, snapshot)

    def test_no_call_without_usable_aggregate_days(self):
        invalid = [None, [], DAYS[:1], DAYS * 2, [DAY, DAY], [DAY, None]]
        bad_rows = [{"date": "9999-01-01"}, {"date": "2025-02-29"}, {"name": "private"},
                    {"travelFact": "private"}, {"actualHours": float("inf")},
                    {"setupFact": float("nan")}, {"late": 9}, {"travelSamples": 0, "late": 0},
                    {"completed": 0, "issues": 0, "yellowIssues": 0},
                    {"issues": -1}, {"reassigned": 6}, {"jobs": True}, {"jobs": 3.5},
                    {"greenJobs": 6}, {"completed": 7}, {"largeJobs": 5}]
        invalid.extend([DAY, dict(DAYS[0], **mod)] for mod in bad_rows)
        for days in invalid:
            with self.subTest(days=days), self.assertRaises(llm.ExtractionError):
                llm.assist(dict(DATA, days=days), "local-test")
        for change in ({"largeCrew": 1}, {"team": []}, {"factor": 1.456},
                       {"setup": 2.5}, {"speed": 0}, {"yellowReserve": 9}, {"buffer": False}):
            with self.subTest(change=change), self.assertRaises(llm.ExtractionError):
                llm.assist(dict(DATA, settings=dict(SETTINGS, **change)), "local-test")
        self.post.assert_not_called()

    def test_only_distinct_changed_settings_with_evidence(self):
        invalid = [{"changes": []}, {"changes": [CHANGE] * 4}, {"changes": [CHANGE, CHANGE]},
                   {"changes": [CHANGE], "applied": True}, {"changes": "bad"}]
        for change in ({"key": "smallCrew"}, {"key": "wage"}, {"key": "team"}, {"key": []},
                       {"value": 5}, {"value": "6"}, {"value": True}, {"value": float("inf")},
                       {"value": 121}, {"key": "largeCrew", "value": 1},
                       {"key": "mediumCrew", "value": 9}, {"key": "greenReserve", "value": 0},
                       {"key": "setup", "value": 5.01}, {"key": "factor", "value": 1.001},
                       {"key": "speed", "value": 151}, {"key": "buffer", "value": 181},
                       {"reason": ""}, {"reason": "<b>T</b>"}, {"reason": "https://x.invalid"},
                       {"uncertainty": " "}, {"uncertainty": "a"*221}, {"approved": True}):
            invalid.append({"changes": [dict(CHANGE, **change)]})
        for answer in invalid:
            self.post.return_value = test_intelligence.response(answer)
            with self.subTest(answer=answer), self.assertRaises(llm.ExtractionError):
                llm.assist(DATA, "local-test")

    def test_new_rules_require_measured_evidence_and_explicit_keys(self):
        source = llm._tune_source(V10)
        self.assertEqual(source["settings"], V11["settings"])
        self.assertTrue(all("date" not in day for day in source["days"]))
        for key, proposed in (("late16", 10), ("maxStops16", 2),
                              ("greenFirst16", 1)):
            self.assertIn(key, source["bounds"])
            response = {"changes": [dict(CHANGE, key=key, value=proposed)]}
            self.post.return_value = test_intelligence.response(response)
            self.assertEqual(llm.assist(V10, "local-test"), response)
            self.assertNotIn(key, llm._tune_source(DATA)["bounds"])
            with self.assertRaises(llm.ExtractionError):
                llm.assist(DATA, "local-test")
        no_signal = dict(V10, days=[dict(d, late=0, repeatLate=0, peakDelay=0, travelPlan=110,
                                         issues=0, yellowIssues=0) for d in V10["days"]])
        bounds = llm._tune_source(no_signal)["bounds"]
        self.assertTrue(set(bounds) <= SETTINGS.keys())
        with self.assertRaises(llm.ExtractionError):
            llm.assist(no_signal, "local-test")

    def test_automatic_roads_cannot_be_changed_even_on_legacy_requests(self):
        self.assertEqual(llm._tune_source(V11), llm._tune_source(V10))
        self.assertEqual(len(V11["settings"]), 9)
        for request in (V11, V10, DATA):
            result = llm._tune_source(request)
            self.assertFalse(ROADS.intersection(result["settings"]))
            self.assertFalse(ROADS.intersection(result["bounds"]))
            for key in ROADS:
                self.post.return_value = test_intelligence.response(
                    {"changes": [dict(CHANGE, key=key, value=2)]})
                with self.subTest(key=key), self.assertRaises(llm.ExtractionError):
                    llm.assist(request, "local-test")
        self.post.return_value = test_intelligence.response(DRAFT)
        self.assertEqual(llm.assist(V11, "local-test"), DRAFT)
        for key in ("greenFirst16", "setup", "maxStops16"):
            settings = dict(V11["settings"])
            del settings[key]
            with self.assertRaises(llm.ExtractionError):
                llm.assist(dict(V11, settings=settings), "local-test")

    def test_only_complete_versions_and_consistent_route_data(self):
        for delta in ({"maxTrip16": 2.5}, {"maxStops16": -1}, {"late16": 1441},
                      {"greenFirst16": 2}, {"team": []}, {"strictReserve16": 0}):
            with self.subTest(delta=delta), self.assertRaises(llm.ExtractionError):
                llm.assist(dict(V10, settings=dict(V10["settings"], **delta)), "local-test")
        for delta in ({"peakDelay": 0}, {"peakStops": 1}, {"repeatLate": 4},
                      {"peakTrip": 8}, {"peakTrip": 115}, {"peakStops": 7},
                      {"peakDelay": True}, {"staff": "private"}):
            with self.subTest(delta=delta), self.assertRaises(llm.ExtractionError):
                llm.assist(dict(V10, days=[dict(d, **delta) for d in V10["days"]]), "local-test")
        for payload in (dict(DATA, settings=V10["settings"]), dict(V10, settings=SETTINGS),
                        dict(V10, settings=dict(SETTINGS, maxStops16=1))):
            with self.assertRaises(llm.ExtractionError):
                llm.assist(payload, "local-test")
        self.post.assert_not_called()

    def test_preflight_allows_only_known_aggregates(self):
        self.post.return_value = test_intelligence.response(test_intelligence.RISKS)
        metrics = dict(gpsMissing=1, permissionsMissing=1, permissionsExpiring=2, processesMissing=1,
                       contractMissing=1, firstShiftHours=17, firstShiftDevices=4,
                       firstShiftBackupsMissing=1, neededPerDay=11.5, missingCategories=1,
                       siteHoursUnknown=2, trialFleet=30, trialFirstShiftTeam=5, trialAvailable=7,
                       trialHours=121, trialDays=7, trialShortfall=100, firstShiftOn="2025-01-11")
        for value in ("2025-01-11", None):
            self.assertEqual(llm.assist({"kind": "risks", "metrics": dict(metrics, firstShiftOn=value)},
                                        "local-test"), test_intelligence.RISKS)
        for bad in ({"firstShiftOn": "private"}, {"trialAvailable": ["employee"]},
                    {"firstShiftHours": -3}, {"locationName": "private"}):
            with self.assertRaises(llm.ExtractionError):
                llm.assist({"kind": "risks", "metrics": dict(metrics, **bad)}, "local-test")
        self.assertEqual(self.post.call_count, 2)
