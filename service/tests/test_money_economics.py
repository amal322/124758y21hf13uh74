"""Small synthetic fixtures only. No network, API or stored business data."""
from copy import deepcopy
from decimal import Decimal
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.economics import economics, validate_economics

DAY = "2026-12-15"


def tx(key, amount, order="A", **kw):
    return dict(dict(id=key, kind="expense", account="Main", currency="USD", date=DAY, order=order,
                     amount=amount, category="Поле → Транспорт → Бензин", person="N", note="Бензин микроавтобус"), **kw)


def data():
    return dict(orders=[dict(id="o1", name="A", end="2027-01-15", budget="300", sow="10"),
                        dict(id="o2", name="B", end="2027-01-15", budget="200", sow="20")],
                accounts=[dict(id="main", name="Main", date="2026-01-01", currency="USD", opening="100")],
                cards=[dict(id="ca", order="A", date="2026-12-12", card="a", location="PL1", model="old", gb="440"),
                       dict(id="cb", order="B", date="2026-12-12", card="b", location="PL2", model="old", gb="660")],
                episodes=[dict(id="a", cardId="ca", date=DAY, status="accepted", hours="10"),
                          dict(id="b", cardId="cb", date=DAY, status="accepted", hours="30"),
                          dict(id="z", cardId="ca", date=DAY, status="rejected", hours="10")],
                tx=[tx("x", "40", location="PL1"), tx("y", "20", order="Общие", category="Офис")])


def section(out, page, prefix):
    return next(s for s in out["pages"][page] if s["title"].startswith(prefix))


def rows(out, page, prefix):
    return section(out, page, prefix)["rows"]


def summary(d, **kwargs):
    return economics(d, DAY, **kwargs)


class EconomicsTests(unittest.TestCase):
    def test_no_data(self):
        report = summary({})
        self.assertEqual([r["value"] for r in report["metrics"]], [None, None])
        self.assertEqual(report["pages"]["economics"][0]["rows"], [])
        self.assertEqual(rows(report, "forecast", "Деньги на счетах"), [])

    def test_allocation_income_margin_sources(self):
        d = data()
        d["tx"] += [tx("bom", "34", kind="bom"), tx("private", "3", kind="personal"),
                    tx("move", "40", kind="transfer", toAccount="box", toCurrency="USD", toAmount="40"),
                    tx("pre", "90", kind="income")]
        before = deepcopy(d)
        out = summary(d)
        self.assertEqual(d, before)
        json.dumps(out, allow_nan=False)
        first, second = rows(out, "economics", "Экономика")
        self.assertEqual(first["Выручка, $"], "100.00")
        self.assertEqual(first["Прямые, $"], "40.00")
        self.assertEqual(first["Общие, $"], "5.00")
        self.assertEqual(second["Общие, $"], "15.00")
        self.assertEqual(first["Себестоимость часа, $"], "4.50")
        self.assertEqual(first["Маржа, %"], "55.00")
        self.assertEqual(first["Прибыль, $"], "55.00")
        self.assertTrue({"ca", "a", "b", "x", "y"} <= set(first["refs"]))
        self.assertFalse({"move", "private", "bom"} & set(first["refs"]))
        self.assertEqual([m["value"] for m in out["metrics"]], ["440.00", "1.50"])
        self.assertEqual(rows(out, "economics", "Выставлено")[0]["Поступило, $"], "90.00")
        self.assertEqual([m["value"] for m in summary(d, order="A")["metrics"]], ["255.00", "4.50"])

    def test_monthly_allocation(self):
        d = data()
        d["allocations"] = [dict(id="first", month="2026-12", order="A", percent="15")]
        self.assertEqual([m["value"] for m in summary(d)["metrics"]], [None, None])
        self.assertTrue(rows(summary(d), "unassigned", "Не удалось"))
        d["allocations"].append(dict(id="second", month="2026-12", order="B", percent="85"))
        validate_economics(d)
        self.assertEqual(summary(d, order="A")["metrics"][0]["value"], "257.00")
        d["allocations"][1]["percent"] = "86"
        with self.assertRaises(ValueError):
            validate_economics(d)
        d["allocations"][1].update(order="A", percent="50")
        with self.assertRaises(ValueError):
            validate_economics(d)
        d = data()
        d["accounts"] *= 2
        with self.assertRaises(ValueError):
            validate_economics(d)

    def test_months_independent(self):
        d = data()
        d["tx"].append(tx("old", "96", order="Общие", date="2026-11-25"))
        out = summary(d, order="A", month="2026-12")
        self.assertEqual(out["metrics"][1]["value"], "4.50")
        self.assertIsNone(out["metrics"][0]["value"])
        d["episodes"].append(dict(id="past", cardId="cb", date="2026-11-28", status="accepted", hours="25"))
        out = summary(d, order="A", month="2026-12")
        self.assertEqual([m["value"] for m in out["metrics"]], ["255.00", "4.50"])

    def test_unassigned_makes_result_unsafe(self):
        d = data()
        d["tx"].append(tx("tbd", "5", order="", person="", category="", field="yes"))
        out = summary(d)
        row, = rows(out, "unassigned", "Неразнесённые")
        self.assertEqual(row["refs"], ["tbd", "x"])
        self.assertIn("PL1", row["По примеру"])
        self.assertIn("локация", row["Заполнить"])
        self.assertIsNone(out["metrics"][1]["value"])
        self.assertIsNone(rows(out, "economics", "Экономика")[0]["Прибыль, $"])

    def test_budget_limits_and_rollup(self):
        d = data()
        d["budgets"] = [
            dict(id="w", order="A", category="Транспорт", date="2026-12-09", period="week", amount="38", currency="USD"),
            dict(id="m", order="A", category="Поле → Транспорт", date="2026-12-01", period="month", amount="90", currency="USD")]
        r = summary(d, order="A")
        weekly, = rows(r, "budget", "По статьям за неделю")
        self.assertEqual(weekly["Отклонение, $"], "2.00")
        self.assertEqual(weekly["level"], "red")
        self.assertEqual(rows(r, "budget", "По статьям за месяц")[0]["Отклонение, $"], "-50.00")
        stack = section(r, "budget", "Расходы и смета")
        self.assertEqual(stack["rows"][0][stack["line"]], "38.00")
        self.assertEqual(stack["rows"][0][stack["series"][0]], "40.00")
        self.assertEqual(rows(r, "budget", "Стоимость нового")[0]["Новый час, $"], "4.50")

    def test_bank_snapshot_then_cash_legs(self):
        d = data()
        d["accounts"].append(dict(id="box", name="Box", currency="UZS", opening="0", date="2026-01-01"))
        d["bank"] = [dict(id="line", date="2026-12-14", account="Main", currency="USD", delta="-1.00", balance="95.67")]
        d["tx"].extend([tx("bankleg", "1.00", date="2026-12-14", bankId="line"),
                        tx("sw", "3", kind="exchange", toAccount="Box", toCurrency="UZS", toAmount="36")])
        d["settings"] = [dict(id="s", rate="12")]
        out = summary(d)
        b, m = rows(out, "forecast", "Деньги на счетах")
        self.assertEqual(m["Остаток"], "32.67")
        self.assertEqual(b["Остаток"], "36.00")
        self.assertEqual(rows(out, "forecast", "Прогноз остатка")[-1]["Остаток, $"], "35.67")
        self.assertEqual(out["metrics"][0]["value"], "439.00")
        d["bank"][0].pop("balance")
        self.assertIsNone(rows(summary(d), "forecast", "Прогноз остатка")[-1]["Остаток, $"])

    def test_what_if(self):
        d = data()
        d["calendar"] = [dict(id="car", tag="car", order="A", amount="59", currency="USD", date="2026-12-20"),
                         dict(id="w", tag="withdraw", amount="200", currency="USD", date="2026-12-18")]
        d["payroll"] = [dict(id="e", person="N", month="2026-12", salary="22", currency="USD"),
                        dict(id="v", person="V", month="2026-12", salary="990", currency="USD", hired="no")]
        d["tx"].append(tx("advance", "2", tag="payAdvance"))
        d["invoices"] = [dict(id="inv", number="T", order="A", amount="9", currency="USD",
                              date=DAY, due="2026-12-25", status="issued")]
        d["tx"].append(tx("payment", "5", kind="income", invoiceId="inv"))
        d["debts"] = [dict(id="db", direction="in", amount="6", currency="USD", date="2026-12-24")]
        out = summary(d, scenario=dict(noCar="yes", salaryPerson="N", hires="2", hireSalary="10"))
        plan, sim = rows(out, "forecast", "Деньги и лимит")
        self.assertEqual(plan["Первый разрыв"], "2026-12-20")
        self.assertEqual(plan["Денег на конец, $"], "-26.00")
        self.assertEqual(sim["Денег на конец, $"], "33.00")
        self.assertNotIn("v", sim["refs"])
        self.assertIn("advance", plan["refs"])
        self.assertEqual(sim["Остаток бюджета после выплат, $"], "398.00")
        with self.assertRaises(ValueError):
            summary(d, scenario=dict(hires="1"))

    def test_pause(self):
        d = data()
        d["plans"] = [dict(id="p", date="2026-12-16", location="PL1", order="A", hours="10", people="2")]
        out = summary(d, scenario=dict(location="PL1", days="2"))
        base, sim = rows(out, "forecast", "Деньги и лимит")
        amount = rows(out, "forecast", "Что потеряем")[0]["Под риском, $"]
        self.assertEqual(amount, "70.00")
        self.assertEqual(base["Денег на конец, $"], "33.00")
        self.assertEqual(sim["Денег на конец, $"], "40.00")
        with self.assertRaises(ValueError):
            summary(d, scenario=dict(days="2"))

    def test_rounding_is_fair_across_tiny_charges(self):
        d = data()
        d["tx"] = [tx(f"t{i}", "0.01", order="Общие") for i in range(100)]
        out = summary(d)
        self.assertEqual([r["Общие, $"] for r in rows(out, "economics", "Экономика")], ["0.25", "0.75"])
        self.assertEqual(out["metrics"][0]["value"], "499.00")

    def test_invalid_bom_as_expense(self):
        d = data()
        d["tx"].append(tx("cat", "12", category="BOM → Orbbec"))
        with self.assertRaises(ValueError):
            validate_economics(d)

    def test_unknown_allocations_do_not_imply_free_shared_salaries(self):
        d = data()
        d["payroll"] = [dict(id="e", person="N", month="2026-12", salary="20", currency="USD")]
        get = lambda: rows(summary(d, order="A"), "forecast", "Деньги и лимит")[0]
        self.assertIsNone(get()["Остаток бюджета после выплат, $"])
        d["allocations"] = [dict(id="p1", month="2027-01", order="A", percent="15"),
                            dict(id="p2", month="2027-01", order="B", percent="85")]
        self.assertEqual(get()["Остаток бюджета после выплат, $"], "252.00")
        self.assertEqual(get()["Денег на конец, $"], "20.00")

    def test_location_defect_and_agent_rate(self):
        d = data()
        d["sites"] = [dict(id="site", location="PL1", order="A", agent="AG", agentRate="0.25")]
        d["cards"][0]["gb"] = "2200"
        d["episodes"][0]["hours"] = "90"
        d["plans"] = [dict(id="p", date="2026-12-16", location="PL1", order="A", hours="10", people="2")]
        out = summary(d)
        row = rows(out, "forecast", "Ожидаемые начисления")[0]
        self.assertEqual(row["Точке, $"], "18.00")
        self.assertEqual(row["Агенту, $"], "2.25")
        self.assertTrue({"site", "p", "ca", "a", "z"} <= set(row["refs"]))

    def test_scheduled_site_override_survives_moving_or_skipping(self):
        d = data()
        d['plans'] = [dict(id='p', date='2026-12-16', location='PL1', order='A', hours='10')]
        explicit = dict(id='pmt', tag='site', order='A', amount='6', currency='USD',
                        date='2026-12-16', location='PL1', status='skip')
        d['calendar'] = [explicit]
        self.assertFalse(rows(summary(d), 'forecast', 'График движения'))
        explicit.update(status='open', exceptions=json.dumps({'2026-12-16': '2026-12-17'}))
        due = rows(summary(d), 'forecast', 'График движения')
        self.assertEqual([(r['Дата'], r['По плану, $']) for r in due], [('2026-12-17', '6.00')])

    def test_prepaid_and_cancelled_payments(self):
        d = data()
        d["calendar"] = [
            dict(id="car", tag="car", order="A", amount="28", currency="USD", date=DAY, status="paid"),
            dict(id="xx", tag="car", order="A", amount="10", currency="USD", date=DAY, status="skip"),
            dict(id="p", tag="rent", order="A", amount="5", currency="USD", date=DAY, status="open")]
        d["tx"].append(tx("rent", "2", tag="rent", calendarId="p"))
        out = summary(d)
        rows_due = rows(out, "forecast", "График движения")
        self.assertEqual(len(rows_due), 1)
        self.assertEqual(rows_due[0]["По плану, $"], "3.00")
        self.assertEqual(rows(out, "forecast", "Деньги и лимит")[0]["Денег на конец, $"], "35.00")

    def test_no_approved_hours(self):
        d = data()
        d["episodes"] = [d["episodes"][2]]
        d["tx"] = d["tx"][:1]
        out = summary(d)
        self.assertIsNone(out["metrics"][1]["value"])
        self.assertIsNone(rows(out, "economics", "Экономика")[0]["Маржа, %"])

    def test_exact_cents(self):
        d = data()
        d["tx"] = [tx("y", "0.03", order="Общие")]
        self.assertEqual(sum(Decimal(r["Общие, $"]) for r in rows(summary(d), "economics", "Экономика")), Decimal("0.03"))
        d["tx"].append(tx("paid", "335", currency="UZS", rate="100"))
        self.assertEqual(summary(d)["metrics"][0]["value"], "496.62")

    def test_receipt_split_uses_evidence(self):
        d = data()
        d["invoices"] = [dict(id="bill", kind="prepay", date=DAY, due=DAY, order="A",
                              amount="9", currency="USD", status="booked")]
        d["tx"].extend([tx("rc", "9", kind="income", invoiceId="bill", bankId="bankline"),
                        tx("cash", "5", kind="income")])
        out = rows(summary(d), "economics", "Поступления клиентов")
        self.assertEqual({x["Основание"]: x["Поступило, $"] for x in out},
                         {"Предоплата": "9.00", "Без привязки к счёту": "5.00"})
        pre = next(x for x in out if x["Основание"] == "Предоплата")
        self.assertSetEqual(set(pre["refs"]), {"rc", "bill", "bankline"})


if __name__ == "__main__":
    unittest.main()
