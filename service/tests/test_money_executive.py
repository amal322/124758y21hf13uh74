"""Synthetic journal only. No calls to the user's store or external services."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.api import Forbidden, Money
from money.executive import executive
from money.economics import _scheduled

TODAY = "2026-12-16"


def tx(key, amount, **kw):
    return dict(dict(id=key, account="Cash", date=TODAY, amount=str(amount), currency="USD",
                     kind="expense", category="Транспорт", order="A", note="Тест"), **kw)


def fixture():
    return dict(
        accounts=[dict(id="acc", name="Cash", date="2026-11-01", opening="100", currency="USD")],
        orders=[dict(id="oa", name="A", sow="10", budget="100", end="2026-12-31"),
                dict(id="ob", name="B", sow="20", budget="100", end="2026-12-31")],
        cards=[dict(id="ca", order="A"), dict(id="cb", order="B")],
        episodes=[dict(id="a", cardId="ca", date=TODAY, hours="10", status="accepted"),
                  dict(id="b", cardId="cb", date="2026-12-10", hours="30", status="accepted"),
                  dict(id="c", cardId="ca", date=TODAY, hours="5", status="rejected")],
        tx=[tx("x", 10), tx("y", 40, order="Общие"), tx("z", 25, kind="income")])


class ExecutiveTests(unittest.TestCase):
    def test_api_read_only_and_owner_gate(self):
        with tempfile.TemporaryDirectory() as folder:
            app = Money(folder, {}, env={})
            self.addCleanup(app.bot.close)
            sessions = {k: app.handle(dict(op="login", key=v), "")["token"] for k, v in app.keys.items()}
            req = dict(op="executive", days=7, offset=0, role="amal")
            with patch.object(app.store, "read", return_value=(9, fixture())) as read:
                for session in ("", sessions["timur"], sessions["otabek"]):
                    with self.assertRaises(Forbidden):
                        app.handle(req, session)
                read.assert_not_called()
                with patch("money.api.now_date", return_value=TODAY), patch.object(app.store, "commit") as write:
                    for user in ("islam", "amal"):
                        report = app.handle(req, sessions[user])
                        self.assertEqual(report["current"]["income"], 25)
                        self.assertNotIn("data", report)
                        self.assertNotIn("settings", report)
                    write.assert_not_called()

    def test_empty_coverage_and_inputs(self):
        with self.assertRaises(PermissionError):
            executive(fixture(), TODAY, "timur")
        r = executive({}, TODAY, "amal")
        for period in ("current", "previous"):
            self.assertTrue(all(x is None for k, x in r[period].items() if k != "refs"))
        self.assertTrue(all(r[k] is None and not r["refs"][k] for k in r["refs"]))
        for days, offset in [(0, 0), (60, 0), ("30", 0), (7, -1), (7, 100), (7, True), (7, 1.0)]:
            with self.assertRaises(ValueError):
                executive({}, TODAY, "amal", days, offset)
        for days in (7, 30, 90, 365):
            executive({}, TODAY, "amal", days, 99)

    def test_period_cost_revenue_and_movements(self):
        d = fixture()
        d["accounts"].append(dict(id="other", name="Bank", date="2026-11-01", opening="0", currency="USD"))
        d["tx"].extend([tx("s", 4, tag="salary"), tx("p", 2, tag="payAdvance"),
                        tx("e", 8, kind="bom"), tx("f", 1, kind="personal"),
                        tx("m", 5, kind="transfer", toAccount="Bank"),
                        tx("n", 1, kind="exchange", toAccount="Bank", toAmount="1", toCurrency="USD"),
                        tx("prior", 3, date="2026-12-09"), tx("future", 1, date="2026-12-17")])
        before = deepcopy(d)
        r = executive(d, TODAY, "islam", 7)
        json.dumps(r, allow_nan=False)
        self.assertEqual(before, d)
        self.assertEqual([r[k] for k in ("prevFrom", "prevTo", "from", "to")],
                         ["2026-12-03", "2026-12-09", "2026-12-10", "2026-12-16"])
        p = r["current"]
        self.assertEqual([p[k] for k in ("income", "staff", "other", "bom", "personal", "expense", "net")],
                         [25, 6, 50, 8, 1, 65, -40])
        self.assertEqual([p[k] for k in ("accepted", "rejected", "revenue", "cost", "profit", "margin", "unit")],
                         [40, 5, 700, 56, 644, 92, 1.4])
        self.assertEqual([r["balance"], r["budgetLeft"]], [57, 141])
        self.assertEqual(sum(t["amount"] for t in r["movements"]), p["net"])
        self.assertEqual({t["id"] for t in r["movements"]}, set("xyzspef"))
        self.assertEqual([r["orders"][0][k] for k in ("direct", "shared", "cost", "profit", "margin", "unit")],
                         [16, 10, 26, 74, 74, 2.6])
        self.assertEqual(r["orders"][1]["shared"], 30)
        self.assertTrue({"a", "b", "x", "y", "ca", "cb"} <= set(r["orders"][0]["refs"]))
        prior = executive(d, TODAY, "islam", 7, 1)
        self.assertEqual(prior["current"], r["previous"])
        self.assertEqual(prior["balance"], 97)
        self.assertEqual(prior["budgetLeft"], r["budgetLeft"])

    def test_monthly_share_before_window_and_unassigned(self):
        d = fixture()
        d["episodes"][1]["date"] = "2026-12-08"
        r = executive(d, TODAY, "amal", 7)
        self.assertEqual(r["orders"][0]["shared"], 10)
        self.assertEqual(r["current"]["accepted"], 10)
        d["tx"].append(tx("u", 1, order=""))
        r = executive(d, TODAY, "amal", 7)
        self.assertEqual(r["current"]["expense"], 51)
        self.assertIsNone(r["budgetLeft"])
        for item in [*r["orders"], r["current"]]:
            self.assertIn("u", item["refs"])
            for k in ("cost", "unit", "profit", "margin"):
                self.assertIsNone(item[k])
        d = fixture()
        d["orders"][0].pop("sow")
        self.assertIsNone(executive(d, TODAY, "amal")["current"]["revenue"])

    def test_forecast_respects_original_salary_month_after_reschedule(self):
        pay = dict(id="p", person="N", month="2026-11", salary="20", currency="USD")
        sal = dict(id="sal", person="N", tag="salary", date="2026-12-05", currency="USD",
                   amount="20", status="open", exceptions=json.dumps({"2026-12-05": "2027-01-02"}))
        d = dict(payroll=[pay], calendar=[sal])
        def dates(end):
            return [r.date for r in _scheduled(d, "2026-12-01", end, "", {}, [])[0]]
        self.assertEqual(dates("2026-12-31"), [])
        self.assertEqual(dates("2027-01-10"), ["2027-01-02"])
        sal["exceptions"] = json.dumps({"2026-12-05": "skip"})
        self.assertEqual(dates("2027-01-10"), [])
        sal["exceptions"] = json.dumps({"2026-12-05": "2026-11-30"})
        self.assertEqual(dates("2027-01-10"), ["2026-12-01"])

    def test_forecast_and_invoice_share_native_currency_settlement(self):
        d = dict(settings=[dict(id="set", rate="100")],
                 invoices=[dict(id="i", order="A", date=TODAY, due="2026-12-19", number="1",
                                status="issued", amount="1000", currency="UZS")],
                 tx=[tx("receipt", 500, kind="income", invoiceId="i", currency="UZS", rate="50")])
        flow = _scheduled(d, TODAY, "2026-12-31", "", {}, d["tx"])[0]
        self.assertEqual([f.base for f in flow], [5])
        self.assertEqual(executive(d, TODAY, "amal")["receivable"], 5)
        self.assertTrue({"i", "receipt"} <= set(flow[0].refs))
        d["tx"][0].update(amount="1000", rate="200")
        self.assertFalse(_scheduled(d, TODAY, "2026-12-31", "", {}, d["tx"])[0])

    def test_open_items_include_site_agent_and_employee_with_source_ids(self):
        d = dict(sites=[dict(id="site", order="A", location="L", agent="N", agentRate="0.50")],
                 cards=[dict(id="card", order="A", location="L", date=TODAY, card="1",
                             model="old", gb="220", uploaded=TODAY, submitted=TODAY)],
                 episodes=[dict(id="ep", episode="01", cardId="card", date=TODAY,
                                hours="10", status="accepted")],
                 requests=[dict(id="own", kind="report", tag="food", payment="own",
                                person="P", date=TODAY, currency="USD", amount="4")])
        result = executive(d, TODAY, "amal")
        self.assertEqual(result["payable"], 29)
        self.assertTrue({"site", "card", "ep", "own"} <= set(result["refs"]["payable"]))
        d["tx"] = [tx("site-paid", 23, tag="site", location="L", field="yes")]
        result = executive(d, TODAY, "islam")
        self.assertEqual((result["payable"], result["receivable"]), (9, 3))
        self.assertIn("site-paid", result["refs"]["receivable"])

    def test_bank_currency_net_obligations_and_forecast(self):
        d = fixture()
        d["tx"][2].update(invoiceId="inv", bankId="receipt-line")
        d["bank"] = [dict(id="kdb", date="2026-12-15", account="Cash", currency="USD",
                          delta="1", balance="32")]
        d["settings"] = [dict(id="set", rate="10")]
        d["invoices"] = [dict(id="inv", number="001", order="A", status="issued", date="2026-12-01",
                              due="2026-12-15", amount="30", currency="USD")]
        d["debts"] = [dict(id="debt", person="P", direction="out", date="2026-12-18",
                           amount="130", currency="UZS")]
        r = executive(d, TODAY, "islam")
        self.assertEqual([r[k] for k in ("balance", "rate", "receivable", "payable", "overdue", "gap")],
                         [7, 10, 5, 13, 5, "2026-12-18"])
        self.assertTrue({"kdb", "debt", "inv", "z"} <= set(r["refs"]["gap"]))
        self.assertIn("inv", r["refs"]["overdue"])
        for k in ("balance", "receivable", "overdue", "gap"):
            self.assertIn("receipt-line", r["refs"][k])
        self.assertEqual(r["refs"]["payable"], ["debt"])
