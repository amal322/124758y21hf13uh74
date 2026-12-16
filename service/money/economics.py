"""Read-only economics, budget and cash forecasts for the two owners.

Dates are Tashkent business dates. Recognition, actual booked spend and
cash-in are intentionally separate. A proposal never creates an entry.
"""
from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
import re

from .common import cfg, dec, fmt, shift, usd, week

ZERO = Decimal(0)
HUNDRED = Decimal(100)
ALL = "Общие"
MOVES = {"transfer", "exchange"}
OTHER = {"Личные", "BOM"}
FIELD_TAGS = {"site", "agent"}


def _section(title, rows, hint="", chart=None, *series, **options):
    out = {"title": title, "rows": rows, "hint": hint}
    if chart and rows:
        out.update(chart=chart, series=list(series), **options)
    return out


def _ids(*groups):
    return list(dict.fromkeys(i for g in groups for i in g if i))


def _refs(rows):
    return _ids(*(r.get("refs") or [r.get("id")] for r in rows))


def _sum(numbers, empty=ZERO):
    result = ZERO
    seen = False
    for value in numbers:
        if value is None:
            return None
        result += value
        seen = True
    return result if seen else empty


def _sub(a, b):
    return None if a is None or b is None else a - b


def _mul(a, b):
    return None if a is None or b is None else a * b


def _ratio(a, b):
    return a / b if b and a is not None else None


def _group(rows, key):
    groups = defaultdict(list)
    for row in rows:
        groups[key(row)].append(row)
    return groups


def _special(name):
    return name in OTHER or name.upper().startswith("BOM ")


def _purpose(row):
    if row.get("kind") in ("bom", "personal"):
        return "BOM" if row["kind"] == "bom" else "Личные"
    return row.get("order", "")


def _amount(row, d):
    return dec(fmt(usd(row, d)))


def _category(row):
    return row.get("category") or "Нет статьи"


def _matches(category, target):
    # Accept both a full category path and a named parent in a longer path.
    parts = [s.strip().casefold() for s in category.split("→")]
    path = [s.strip().casefold() for s in target.split("→")]
    if path == ["транспорт и командировки"] and "транспорт" in parts:
        return True
    return any(parts[i:i+len(path)] == path for i in range(len(parts)))


def validate_economics(d):
    """Allow partially entered allocations, but never more than the pool."""
    totals = defaultdict(Decimal)
    pairs = set()
    for a in d.get("allocations", []):
        month, order = a.get("month"), a.get("order", "")
        part = dec(a.get("percent"))
        if not month or not order or _special(order) or order == ALL or part is None or part < 0:
            raise ValueError("Укажите месяц, конкретный заказ и долю общих расходов от 0 до 100%.")
        key = month, order.casefold().strip()
        if key in pairs:
            raise ValueError("Доля этого заказа уже задана. Измените существующую строку.")
        pairs.add(key)
        totals[month] += part
        if totals[month] > HUNDRED:
            raise ValueError("Сумма долей за месяц превышает 100%.")
    for tx in d.get("tx", []):
        if tx.get("kind") == "expense" and _matches(tx.get("category", ""), "BOM"):
            raise ValueError("Закупки оборудования и комиссии BOM проведите как отдельный тип BOM.")
    accounts = set()
    for a in d.get("accounts", []):
        name = a.get("name", "").strip().casefold()
        if not name or name in accounts:
            raise ValueError("Укажите уникальное название счёта для каждой валюты.")
        accounts.add(name)


@dataclass(frozen=True)
class Item:
    date: str
    order: str
    amount: Decimal | None
    refs: tuple
    category: str = ""
    location: str = ""
    shared: bool = False
    # References to the denominator of an allocation. Share a single tuple
    # across the month's lines instead of copying all episode IDs per charge.
    denominator: tuple = ()


def _sources(items, expand=True):
    direct, groups = {}, {}
    for x in items:
        direct.update(dict.fromkeys(x.refs))
        if expand and x.denominator:
            groups[id(x.denominator)] = x.denominator
    return _ids(direct, *groups.values())


def _total(items, empty=ZERO):
    return _sum((x.amount for x in items), empty)


def _hours(d, today):
    cards = {card["id"]: card for card in d.get("cards", [])}
    for ep in d.get("episodes", []):
        if not ep.get("date") or ep["date"] > today or ep.get("status") not in ("accepted", "rejected"):
            continue
        card = cards.get(ep.get("cardId"), {})
        hours = dec(ep.get("hours")) if ep.get("status") == "accepted" else ZERO
        yield Item(ep["date"], card.get("order", ""), hours,
                   (card.get("id"), ep.get("id")), location=card.get("location", ""))


def _cost(tx, d, order=None, amount=None, refs=()):
    linked = [tx["id"], tx.get("bankId"), tx.get("toBankId"), tx.get("invoiceId"), tx.get("calendarId"), tx.get("debtId")]
    return Item(tx["date"], _purpose(tx) if order is None else order,
                _amount(tx, d) if order is None else amount, tuple(_ids(linked)),
                _category(tx), tx.get("location", ""), order is not None, refs)


def _split_cents(value, weights):
    """Largest remainder, deterministic tie-break, exact conservation per row."""
    total = sum(weights.values())
    if not value:
        return dict.fromkeys(weights, value)
    raw = {k: (value * 100 * v / total) for k, v in weights.items()}
    cents = {k: int(v) for k, v in raw.items()}
    missing = int(value * 100) - sum(cents.values())
    for k in sorted(raw, key=lambda x: (cents[x]-raw[x], x))[:missing]:
        cents[k] += 1
    return {k: Decimal(n)/100 for k, n in cents.items()}


def _allocate(d, expenses, hours):
    """Allocate before applying the order filter. Never silently renormalize."""
    result, rows, issues = [], [], []
    manual = _group(d.get("allocations", []), lambda a: a["month"])
    accepted = _group(hours, lambda h: h.date[:7])
    pools = _group((r for r in expenses if _purpose(r) == ALL), lambda r: r["date"][:7])
    for month, txs in sorted(pools.items(), reverse=True):
        bad = ""
        if manual[month]:
            weights = {r["order"]: dec(r.get("percent")) for r in manual[month]}
            ids, mode = _refs(manual[month]), "Вручную"
            if _sum(weights.values()) != HUNDRED or any(v < 0 for v in weights.values()):
                bad = "Сумма ручных долей должна быть ровно 100%."
        else:
            group = accepted[month]
            weights = {k: _total(v) for k, v in _group(group, lambda h: h.order).items()}
            ids, mode = _sources(group), "Принятые часы"
            if weights.get("") or not _sum(weights.values()):
                bad = "Привяжите принятые часы к заказам или задайте доли вручную."
        refs = _ids(_refs(txs), ids)
        if bad:
            issues.append({"Месяц": month, "Общие, $": fmt(_sum(_amount(t, d) for t in txs)),
                           "Нужно уточнить": bad, "level": "yellow", "refs": refs})
            continue
        weights = {k: v for k, v in weights.items() if v}
        total = sum(weights.values())
        # First apportion the whole month's cents. Splitting each invoice
        # independently would always give the same order the residual cent.
        parts = []
        amounts = [(t, _amount(t, d)) for t in sorted(txs, key=lambda x: (x["date"], x["id"]))]
        pool = _sum(v for _, v in amounts)
        quotas = _split_cents(pool, weights) if pool is not None else None
        basis = tuple(ids)
        for t, amount in amounts:
            shares = _split_cents(amount, quotas if quotas is not None else weights)
            for order, value in shares.items():
                parts.append(_cost(t, d, order, value, basis))
                if quotas is not None:
                    quotas[order] -= value
        result.extend(parts)
        for order, share in sorted(weights.items()):
            rows.append({"Месяц": month, "Заказ": order, "Правило": mode, "Доля, %": fmt(100*share/total),
                         "Отнесено, $": fmt(_total(p for p in parts if p.order == order)), "refs": refs})
    return result, rows, issues


def _missing(tx):
    if tx.get("kind") in MOVES:
        return [s for k, s in (("account", "счёт"), ("toAccount", "счёт зачисления")) if not tx.get(k)]
    need = []
    if not _purpose(tx):
        need.append("назначение")
    if not tx.get("category"):
        need.append("статья")
    if not tx.get("person"):
        need.append("человек")
    field = tx.get("field") == "yes" or tx.get("tag") in FIELD_TAGS or _matches(_category(tx), "Поле")
    if field and not tx.get("location"):
        need.append("локация")
    return need


def _unassigned(txs, month, d):
    # Index only previous complete examples; never learn from a suggestion.
    prior = defaultdict(list)
    rows = []
    for tx in sorted(txs, key=lambda t: t["date"]):
        missing = _missing(tx)
        tag = tx.get("tag")
        words = sorted(set(re.findall(r"[^\W\d_]{4,}", tx.get("note", "").casefold())))
        if tag and tag != "other":
            words.append(":" + tag)
        if not missing:
            for word in words:
                prior[tx.get("kind"), word].append(tx)
            continue
        if not tx["date"].startswith(month):
            continue
        matches, scores = {}, defaultdict(int)
        if tx.get("kind") not in MOVES:
            for word in words:
                for old in reversed(prior[tx.get("kind"), word]):
                    if "локация" in missing and not old.get("location"):
                        continue
                    if any(tx.get(k) and tx[k] != old.get(k) for k in ("order", "category", "location", "person")):
                        continue
                    matches[old["id"]] = old
                    scores[old["id"]] += 2 if word.startswith(":") else 1
                    break
        hint = None
        refs = [tx["id"]]
        if matches:
            best = matches[max(matches, key=lambda k: (scores[k], matches[k]["date"]))]
            hint = " · ".join(filter(None, [_purpose(best), best.get("category"), best.get("location"), best.get("person")]))
            refs.append(best["id"])
        rows.append({"Операция": tx.get("note") or tx["date"], "Дата": tx["date"],
                     "Сумма, $": fmt(_amount(tx, d)), "Заполнить": ", ".join(missing),
                     "По примеру": hint, "refs": refs, "level": "yellow"})
    rows.reverse()
    return rows


def _receipts(d, txs, orders, month):
    invoices = {r["id"]: r for r in d.get("invoices", [])}
    groups = defaultdict(list)
    for tx in txs:
        if tx.get("kind") != "income" or not tx["date"].startswith(month) or tx.get("order") not in orders:
            continue
        bill = invoices.get(tx.get("invoiceId"), {})
        kind = {"hours": "За часы", "prepay": "Предоплата"}.get(bill.get("kind"), "Без привязки к счёту")
        groups[(week(tx["date"]), tx["order"], kind)].append(_cost(tx, d))
    return [{"Неделя с": day, "Заказ": name, "Основание": kind, "Поступило, $": fmt(_total(items)),
             "refs": _sources(items)} for (day, name, kind), items in sorted(groups.items(), reverse=True)]


def _mix(items, key, label):
    rows = []
    for group, entries in _group(items, key).items():
        rows.append({label: group, "Расход, $": fmt(_total(entries)), "refs": _sources(entries)})
    return sorted(rows, key=lambda r: dec(r["Расход, $"], ZERO), reverse=True)


def _by_order(orders, costs, hours, receipts, invoices, blocked):
    output, cash = [], []
    for order, record in sorted(orders.items()):
        booked = [b for b in costs if b.order == order]
        approved = [h for h in hours if h.order == order]
        count = _total(approved, None)
        price = dec(record.get("sow"))
        revenue = _mul(price, count)
        direct = _total(b for b in booked if not b.shared)
        shared = None if blocked else _total(b for b in booked if b.shared)
        amount = _total(booked, None) if not blocked else None
        profit = _sub(revenue, amount)
        refs = _ids(_refs([record]), _sources(booked), _sources(approved), blocked)
        row = {"Заказ": order, "Принято, ч": fmt(count, 3), "Выручка, $": fmt(revenue),
               "Прямые, $": fmt(direct) if booked else None, "Общие, $": fmt(shared) if booked else None,
               "Себестоимость часа, $": fmt(_ratio(amount, count)), "Прибыль, $": fmt(profit),
               "Маржа, %": fmt(_ratio(_mul(profit, HUNDRED), revenue)), "refs": refs}
        if profit is not None and profit < 0:
            row["level"] = "red"
        output.append(row)
        payments = [p for p in receipts if p.order == order]
        bills = [p for p in invoices if p.order == order]
        cash.append({"Заказ": order, "Выставлено, $": fmt(_total(bills, None)),
                     "Поступило, $": fmt(_total(payments, None)), "Расход, $": fmt(amount),
                     "Денежный итог, $": fmt(_sub(_total(payments, None), amount)),
                     "refs": _ids(refs, _sources(payments), _sources(bills))})
    return output, cash


def _variance(d, costs, order, month, today):
    """Compare full periods. Never add weekly and monthly budgets together."""
    by_period = defaultdict(list)
    for b in d.get("budgets", []):
        if not b.get("date") or (order and b.get("order") != order):
            continue
        period = b["date"][:7] if b.get("period") == "month" else week(b["date"])
        if month and not period.startswith(month) and not (len(period) == 10 and shift(period, 6).startswith(month)):
            continue
        by_period[period, b.get("order", ""), b.get("category", "")].append(b)
    rows = {"week": [], "month": []}
    schedule = defaultdict(list)
    for (period, name, target), values in by_period.items():
        weekly = len(period) == 10
        real = [c for c in costs if (not name or c.order == name)
                and (not target or _matches(c.category, target))
                and (week(c.date) if weekly else c.date[:7]) == period]
        budget = _sum(_amount(v, d) for v in values)
        spend = _total(real, None)
        diff = _sub(spend, budget)
        line = {"Статья": target or "Все статьи", "Заказ": name or "Все заказы",
                "Период": period, "Смета, $": fmt(budget), "Факт, $": fmt(spend),
                "Отклонение, $": fmt(diff), "refs": _ids(_refs(values), _sources(real))}
        if diff and diff > 0:
            line["level"] = "red"
        rows["week" if weekly else "month"].append(line)
        if weekly and period <= today:
            schedule[period].extend(values)
    for lines in rows.values():
        lines.sort(key=lambda x: (x["Отклонение, $"] is not None, dec(x["Отклонение, $"], ZERO),
                                  x["Период"]), reverse=True)
    return rows, schedule


def _spending(d, costs, hours, schedule, incomplete):
    """Wednesday periods. Missing plans stay blank, without extrapolation."""
    category_totals = _mix(costs, lambda c: c.category, "Статья")
    main = [x["Статья"] for x in category_totals[:5]]
    other = len(category_totals) > 5
    by_week = _group(costs, lambda c: week(c.date))
    by_h = _group(hours, lambda h: week(h.date))
    labels = {k: ("Статья · " if k in ("Смета", "Остальные статьи") else "") + k + ", $" for k in main}
    if other:
        labels[None] = "Остальные статьи, $"
    rows, rates = [], []
    for start in sorted(set(by_week) | set(schedule) | set(by_h)):
        items = by_week[start]
        parts = _group(items, lambda i: i.category if i.category in main else None)
        totals = {label: fmt(_total(parts[key])) if items else None for key, label in labels.items()}
        plan = schedule.get(start, [])
        budget = _sum((_amount(v, d) for v in plan), None)
        rows.append({"Неделя с": start, **totals, "Смета, $": fmt(budget),
                     "refs": _ids(_sources(items), _refs(plan))})
        accepted = _total(by_h[start], None)
        if items or by_h[start]:
            value = _ratio(_total(items, None), accepted) if not incomplete else None
            rates.append({"Неделя с": start, "Расход, $": fmt(_total(items, None)),
                          "Принято, ч": fmt(accepted, 3), "Новый час, $": fmt(value),
                          "refs": _ids(_sources(items), _sources(by_h[start]), incomplete)})
    return [_section("Расходы и смета по неделям", rows,
                     "Со среды по вторник. Линия показывает сумму недельных лимитов. Месячные лимиты показаны отдельно.",
                     "stack", *labels.values(), "Смета, $", line="Смета, $"),
            _section("Стоимость нового часа", rates,
                     "Учтённые расходы недели делятся на часы, принятые в ту же неделю. Проверьте сдвиг между съёмкой и приёмкой.",
                     "line", "Новый час, $")]


def _daily_monthly(costs):
    rows = []
    for key, title, label in ((lambda x: x.date[:7], "Расходы по месяцам", "Месяц"),
                              (lambda x: x.date, "Расходы по дням", "Дата")):
        data = [{label: k, "Расход, $": fmt(_total(group)), "refs": _sources(group, expand=False)}
                for k, group in sorted(_group(costs, key).items())]
        rows.append(_section(title, data, "", "bar", "Расход, $"))
    return rows


def _balances(d, today, txs):
    from .bank import bank_balances
    # KDB is authoritative. Ledger legs are applied only after its closing date.
    # At an opening balance they start on that very day.
    snapshot = {(a["account"], a["currency"]): a for a in bank_balances(d, today)}
    known = {(a["name"], a["currency"]): a for a in d.get("accounts", []) if a.get("date", "") <= today}
    legs = defaultdict(list)
    for tx in txs:
        amount = dec(tx.get("amount"))
        cur = tx.get("currency")
        if tx.get("kind") != "income" and amount is not None:
            amount = -amount
        legs[tx.get("account"), cur].append((tx, amount))
        if tx.get("kind") in MOVES:
            target = tx.get("toCurrency") or cur
            incoming = dec(tx.get("toAmount"))
            if incoming is None and cur == target and tx["kind"] == "transfer":
                incoming = dec(tx.get("amount"))
            legs[tx.get("toAccount"), target].append((tx, incoming))
    rows, amounts = [], []
    for key in sorted(set(known) | set(snapshot) | set(legs), key=str):
        name, cur = key
        entry = snapshot.get(key) or known.get(key) or {}
        when = entry.get("date") or ""
        if key in snapshot:
            value = dec(entry.get("balance"))
            post = [(t, a) for t, a in legs[key] if t["date"] > when]
            origin = "KDB на " + when
        else:
            value = dec(entry.get("opening")) if when else None
            post = [(t, a) for t, a in legs[key] if t["date"] >= when]
            origin = "На утро " + when if when else "Уточните начальный остаток"
        refs = _ids(_refs([entry]), _sources(_cost(t, d) for t, a in post))
        closing = _sum([value, _sum(a for t, a in post)])
        dollars = _amount({"amount": closing, "currency": cur}, d)
        amounts.append(dollars)
        row = {"Счёт": name or "Уточните счёт", "Источник": origin, "Валюта": cur, "Остаток": fmt(closing),
               "Остаток, $": fmt(dollars), "refs": refs}
        if dollars is None:
            row["level"] = "yellow"
        rows.append(row)
    return rows, _sum(amounts, None)


@dataclass(frozen=True)
class Flow:
    date: str
    label: str
    order: str
    incoming: bool
    base: Decimal | None
    scenario: Decimal | None
    refs: list
    deferred: bool = False


def _day(s):
    try:
        return date.fromisoformat(s).isoformat()
    except (TypeError, ValueError):
        return ""


def _uint(value, maximum):
    v = dec(value or 0)
    if v is None or v < 0 or v > maximum or v != int(v):
        raise ValueError("Проверьте число сотрудников и дней остановки.")
    return int(v)


def _scheduled(d, today, end, chosen, scenario, txs):
    from .operations import _as_usd, _remaining, calendar_due, calendar_start, payroll_due, scheduled_salaries
    flows, checks, impacts, commitments = [], [], [], []
    short = scenario.get("salaryPerson", "").strip()
    no_car = scenario.get("noCar") in (True, "yes")
    next_pay = calendar_due(d, calendar_start(d, today), end)
    salary_periods = scheduled_salaries(d, end, next_pay)
    for row in next_pay:
        tag = row.get("tag")
        if tag == "withdraw":  # between accounts
            continue
        person = row.get("person", "")
        order = row.get("order", "")
        gross = _amount(row, d)
        is_salary = tag == "salary"
        pending = bool(is_salary and short and short in ("*", person))
        cancel = tag == "car" and no_car and (not chosen or not order or order in (chosen, ALL))
        name = row.get("note") or person or "Платёж по календарю"
        flows.append(Flow(max(row["date"], today), name, order, False, gross,
                          ZERO if pending or cancel else gross, _refs([row]), pending))
    for row in payroll_due(d, today):
        person, day = row["person"], row["date"]
        if day > end or (person, row["month"]) in salary_periods:
            continue
        pending = bool(short and short in ("*", person))
        value = _amount(row, d)
        flows.append(Flow(max(day, today), "Зарплата · " + person, ALL, False,
                          value, ZERO if pending else value, _refs([row]), pending))
    # A receipt or loan payment already in the journal reduces the remaining obligation.
    for table, link in (("invoices", "invoiceId"), ("debts", "debtId")):
        for doc in d.get(table, []):
            invoice = table == "invoices"
            if invoice and doc.get("status") in ("paid", "booked"):
                continue
            incoming = invoice or doc.get("direction") == "in"
            when = doc.get("due" if invoice else "date")
            label = "Счёт № " + doc.get("number", "") if invoice else "Долг · " + doc.get("person", "")
            paid = [r for r in txs if r.get(link) == doc["id"] and r.get("kind") == ("income" if incoming else "expense")]
            # Settle in the document currency before translating the open balance.
            # Mixing historical rates creates phantom debts on fully paid invoices.
            balance = _remaining(d, doc, paid)
            remaining = dec(fmt(_as_usd(d, balance, doc.get("currency"))))
            if remaining is not None and remaining <= ZERO:
                continue
            refs = _ids(_refs([doc]), _sources(_cost(t, d) for t in paid))
            if not when:
                checks.append({"Источник": label, "Что уточнить": "Нет даты платежа.", "level": "yellow", "refs": refs})
            elif when <= end:
                flows.append(Flow(max(when, today), label, doc.get("order", ""), incoming, remaining, remaining, refs))
    count = _uint(scenario.get("hires"), 100000)
    if count:
        monthly = dec(scenario.get("hireSalary"))
        if not monthly or monthly < 0:
            raise ValueError("Укажите месячный оклад одного нового сотрудника в долларах.")
        payday = int(cfg(d).get("payDay") or 0)
        if not 1 <= payday <= 31:
            raise ValueError("Проверьте день выплаты в настройках.")
        from calendar import monthrange
        y, m = map(int, today[:7].split("-"))
        while (y, m) <= (int(end[:4]), int(end[5:7])):
            due = date(y, m, min(monthrange(y, m)[1], payday)).isoformat()
            if today < due <= end:
                flows.append(Flow(due, f"Найм · {count} чел.", chosen or ALL, False, ZERO,
                                  monthly*count, _refs(d.get("settings", []))))
            y, m = (y+1, 1) if m == 12 else (y, m+1)
    _advances(d, today, end, chosen, scenario, flows, impacts, checks, commitments)
    return flows, impacts, checks, commitments


def _advances(d, today, end, chosen, scenario, flows, impacts, checks, commitments):
    from .sites import funding
    plans = [r for r in d.get("plans", []) if today < r.get("date", "") <= end]
    location = scenario.get("location", "").strip()
    stop = _uint(scenario.get("days"), 3650)
    if bool(location) != bool(stop):
        raise ValueError("Для остановки укажите и локацию, и число дней.")
    if not plans and not stop:
        return
    finance = funding(d, today)
    credit = [dict(finance["advances"]), dict(finance["advances"])]
    rates = finance["rates"]
    settings = cfg(d)
    rate = dec(settings.get("advanceRate"))
    orders = {r["name"]: r for r in d.get("orders", [])}
    profiles = {(r["order"], r["location"]): r for r in d.get("sites", [])}
    # A calendar decision replaces the automatic advance for its ORIGINAL
    # collection day, including a skipped, moved or already settled occurrence.
    from .operations import _index, _occurrence
    explicit = _group((r for r in d.get("calendar", []) if r.get("tag") == "site" and r.get("date")),
                      lambda r: (r.get("order"), r.get("location")))
    by_day = _group(plans, lambda p: (p["date"], p.get("order", ""), p.get("location", "")))
    for (day, order, loc), rows in sorted(by_day.items()):
        key = order, loc
        pct = dec(rates.get(key, settings.get("defect")))
        hours = _sum(dec(p.get("hours")) for p in rows)
        good = _mul(hours, _ratio(_sub(HUNDRED, pct), HUNDRED))
        paused = bool(stop and loc == location and (not chosen or chosen == order) and day <= shift(today, stop))
        refs = _ids(_refs(rows), _refs([orders.get(order, {})]), _refs(d.get("settings", [])),
                    next((r["refs"] for r in finance.get("balances", [])
                          if r.get("Заказ") == order and r.get("Локация") == loc), []))
        if paused:
            value = _mul(good, dec(orders.get(order, {}).get("sow")))
            impacts.append({"Дата": day, "Заказ": order, "Локация": loc, "По плану, ч": fmt(hours, 3),
                            "Под риском, ч": fmt(good, 3), "Под риском, $": fmt(value), "refs": refs})
        if not chosen or order == chosen:
            profile = profiles.get(key, {})
            agent = dec(profile.get("agentRate")) if profile.get("agent") else None
            site = dec(settings.get("siteRate"))
            commitments.append({"Дата": day, "Заказ": order, "Точка": loc,
                                "Ожидаем, ч": fmt(good, 3), "Точке, $": fmt(_mul(good, site)),
                                "Агенту, $": fmt(_mul(good, agent)),
                                "Точке в сценарии, $": fmt(ZERO if paused else _mul(good, site)),
                                "refs": _ids(refs, _refs([profile]))})
        if any(_occurrence(r, "date", _index(r, day)) == day for r in explicit[key]):
            continue  # Actual scheduled obligation takes precedence over planned work.
        gross = dec(fmt(_mul(good, rate)))
        amounts = []
        for i, path in enumerate(credit):
            available = dec(path.get(key, "0"))
            if (i == 1 and paused) or available is None:
                amounts.append(ZERO)
            elif gross is None or not order or not loc:
                amounts.append(None)
            else:
                offset = min(available, gross)
                path[key] = available-offset
                amounts.append(gross-offset)
        flows.append(Flow(day, "Аванс · " + loc, order, False, *amounts, refs))
    if stop and not impacts:
        checks.append({"Источник": location, "Что уточнить": "Нет плана по этой точке и датам. Эффект неизвестен.",
                       "level": "yellow", "refs": []})


def _forecast(d, today, chosen, orders, scenario, txs, remaining, budget_ids):
    accounts, cash = _balances(d, today, txs)
    sections = [_section("Деньги на счетах", accounts,
                         "К последнему остатку KDB добавлены движения после даты выписки. Для кассы укажите остаток на утро и дату.",
                         "bar", "Остаток, $")]
    if scenario.get("until") and not _day(scenario["until"]):
        raise ValueError("Укажите корректную конечную дату сценария.")
    end = _day(scenario.get("until")) or max((_day(o.get("end")) for o in orders.values()), default="")
    if not end or end < today:
        return sections + [_section("Прогноз денег", [], "Укажите будущую дату завершения заказа или горизонт сценария.")]
    if (date.fromisoformat(end)-date.fromisoformat(today)).days > 3650:
        return sections + [_section("Прогноз денег", [], "Уточните горизонт расчёта в пределах десяти лет.")]
    flows, impacts, checks, commitments = _scheduled(d, today, end, chosen, scenario, txs)
    if cash is None:
        checks.append({"Источник": "Счета", "Что уточнить": "Добавьте остатки по всем счетам и сверьте KDB.",
                       "level": "yellow", "refs": _refs(accounts)})
    unknown = [f for f in flows if f.base is None or f.scenario is None]
    for f in unknown:
        checks.append({"Источник": f.label, "Что уточнить": "Проверьте сумму, курс, часы или отметки KPI.",
                       "level": "yellow", "refs": f.refs})
    base = version = cash
    gap = gap_s = today if cash is not None and cash < 0 else None
    grouped = _group(flows, lambda f: f.date)
    cumulative_refs = _refs(accounts)
    balances, reasons = [], []
    for when in sorted({today, end} | set(grouped)):
        due = grouped[when]
        incoming = _sum(f.base for f in due if f.incoming)
        spend = _sum(f.base for f in due if not f.incoming)
        new = _sum(f.scenario for f in due if not f.incoming)
        base = _sub(_sum([base, incoming]), spend)
        version = _sub(_sum([version, incoming]), new)
        if not gap and base is not None and base < 0:
            gap = when
        if not gap_s and version is not None and version < 0:
            gap_s = when
        cumulative_refs = _ids(cumulative_refs, *(f.refs for f in due))
        line = {"Дата": when, "Поступления, $": fmt(incoming), "К выплате, $": fmt(spend),
                "Остаток, $": fmt(base), "Сценарий, $": fmt(version),
                "refs": cumulative_refs}
        if when == gap or when == gap_s:
            line["level"] = "red"
        balances.append(line)
        for f in due:
            reasons.append({"Дата": when, "Основание": f.label, "Заказ": f.order,
                            "Тип": "Поступление" if f.incoming else "Отложено" if f.deferred else "Выплата",
                            "По плану, $": fmt(f.base), "Сценарий, $": fmt(f.scenario), "refs": f.refs})
    total_refs = _ids(_refs(accounts), *(f.refs for f in flows), _refs(checks))
    estimates = []
    out = [f for f in flows if not f.incoming and not _special(f.order)]
    relevant = [f for f in out if not chosen or f.order == chosen]
    unknown_shared = []
    if chosen:
        manual = _group(d.get("allocations", []), lambda r: r.get("month"))
        for f in out:
            if f.order not in ("", ALL):
                continue
            split = manual[f.date[:7]]
            weights = {a["order"]: dec(a.get("percent")) for a in split}
            if not f.order or _sum(weights.values()) != HUNDRED:
                unknown_shared.extend(f.refs)
                continue
            relevant.append(Flow(f.date, f.label, chosen, False,
                                 _split_cents(f.base, weights).get(chosen, ZERO),
                                 _split_cents(f.scenario, weights).get(chosen, ZERO),
                                 _ids(f.refs, _refs(split)), f.deferred))
            total_refs = _ids(total_refs, _refs(split))
        if unknown_shared:
            checks.append({"Источник": "Общие платежи", "Что уточнить": "Без назначения или ручной доли будущие общие затраты заказа неизвестны. Уточните назначения или доли на месяц платежа.",
                           "level": "yellow", "refs": _ids(unknown_shared)})
    for mode, value, first in (("План", base, gap), ("Сценарий", version, gap_s)):
        future = _sum(f.base if mode == "План" or f.deferred else f.scenario for f in relevant)
        left = None if unknown_shared else _sub(remaining, future)
        duration = None
        if value is not None or first:
            days = (date.fromisoformat(first or end)-date.fromisoformat(today)).days
            duration = str(days) if first else f"≥ {days}"
        row = {"Расчёт": mode, "Денег на конец, $": fmt(value), "Первый разрыв": first or ("Нет до " + end if value is not None else None),
               "Хватит, дней": duration, "Остаток бюджета после выплат, $": fmt(left),
               "Превышение, $": fmt(max(-left, ZERO)) if left is not None else None,
               "refs": _ids(total_refs, budget_ids)}
        if first or (left is not None and left < 0):
            row["level"] = "red"
        estimates.append(row)
    if shortfall := [f for f in flows if f.deferred]:
        checks.append({"Источник": "Отсрочка зарплаты", "Что уточнить": "Сумма останется долгом перед сотрудниками.",
                       "Сумма, $": fmt(_sum(f.base for f in shortfall)), "level": "yellow",
                       "refs": _ids(*(f.refs for f in shortfall))})
    if checks:
        sections.append(_section("Уточнить перед решением", checks))
    sections.extend([
        _section("Деньги и лимит до " + end, estimates,
                 "Деньги показаны по всей компании. Остаток лимита учитывает выбранный заказ. Отсрочка зарплаты сохраняет долг и не снижает стоимость проекта."),
        _section("Прогноз остатка компании", balances,
                 "Учитываем календарь, ведомости, долги, авансы по плану и неоплаченные счета. Просроченные платежи отнесены на сегодня. Не выставленная клиенту выручка в прогноз не входит.",
                 "line", "Остаток, $", "Сценарий, $"),
        _section("График движения денег", reasons,
                 "Найм добавляет полный оклад на каждую ближайшую дату выплаты. Остановка влияет на новые авансы. Подтверждённые платежи остаются в календаре.")])
    if commitments:
        sections.append(_section("Ожидаемые начисления за новые часы", commitments,
                                 "Плановые часы после брака умножены на ставку точки и отдельно на ставку её агента, если он указан. До приёмки и назначения срока в денежном плане видны только авансы.",
                                 "bar", "Точке, $", "Точке в сценарии, $"))
    if impacts:
        sections.append(_section("Что потеряем при остановке", impacts,
                                 "Оценка по плану и норме брака точки. Выручка под риском рассчитана по ставке SOW.",
                                 "bar", "Под риском, $"))
    return sections


def economics(d, today, order="", month="", scenario=None):
    """Return JSON projections for the owner UI. Calendar and runway are live."""
    order, month = order or "", month or ""
    scenario = scenario or {}
    if not isinstance(scenario, dict) or any(not isinstance(scenario.get(k, ""), str)
                                             for k in ("salaryPerson", "location", "until")):
        raise ValueError("Проверьте параметры сценария.")
    txs = [t for t in d.get("tx", []) if t.get("date") and t["date"] <= today]
    expenses = [t for t in txs if t.get("kind") == "expense" and not _special(_purpose(t))]
    unattributed = [t for t in expenses if not _purpose(t)]
    hours = list(_hours(d, today))
    shared, rules, issues = _allocate(d, expenses, hours)
    costs = [_cost(t, d) for t in expenses if _purpose(t) and _purpose(t) != ALL] + shared
    incomes = [_cost(r, d) for r in txs if r.get("kind") == "income"]
    bills = [_cost(r, d) for r in d.get("invoices", []) if r.get("date") and r["date"] <= today]
    excluded = [t for t in txs if _special(_purpose(t)) and t.get("kind") not in MOVES | {"income"}]
    orders = {o["name"]: o for o in d.get("orders", []) if o.get("name")}
    for values in (costs, hours, incomes, bills):
        for value in values:
            if value.order and value.order != ALL and not _special(value.order):
                orders.setdefault(value.order, {})
    if order:
        orders = {k: v for k, v in orders.items() if k == order}

    def selected(items):
        return [x for x in items if x.order in orders and x.date.startswith(month)]

    total_costs = [i for i in costs if i.order in orders]
    in_scope = selected(costs)
    accepted = selected(hours)
    problems = [r for r in issues if r["Месяц"].startswith(month)]
    missing = _refs(t for t in unattributed if t["date"].startswith(month))
    blocked = _ids(missing, _refs(problems))
    result, cash = _by_order(orders, in_scope, accepted, selected(incomes), selected(bills), blocked)
    total = _sum((dec(o.get("budget")) for o in orders.values()), None)
    left = _sub(total, _total(total_costs, None)) if not (issues or unattributed) else None
    order_ids = _refs(orders.values())
    budget_ids = _ids(order_ids, _sources(total_costs), _refs(issues), _refs(unattributed))
    unit = _ratio(_total(in_scope, None), _total(accepted)) if not blocked else None
    metrics = [{"name": "Остаток бюджета", "value": fmt(left), "page": "budget", "refs": budget_ids},
               {"name": "Себестоимость часа", "value": fmt(unit), "page": "economics",
                "refs": _ids(order_ids, _sources(in_scope), _sources(accepted), blocked)}]
    warnings = []
    if blocked:
        warnings.append("Уточните назначения расходов и месячные доли.")
    if any(not r["Принято, ч"] or not dec(r["Принято, ч"]) for r in result):
        warnings.append("Для расчёта часа нужна приёмка Encord.")
    if not orders or any(dec(record.get("sow")) is None for record in orders.values()):
        warnings.append("Заполните ставку SOW в карточке заказа.")
    if not in_scope:
        warnings.append("Нужны учтённые расходы.")
    if any(not r.order and r.amount for r in hours):
        warnings.append("Есть принятые часы без заказа. Проверьте привязку карт.")
    economics_page = [
        _section("Экономика заказов", result,
                 " ".join(warnings + ["Выручка по принятым часам и ставке SOW. Расходы из учёта, включая выплаченные зарплатные авансы. Переводы, обмен, BOM и личные расходы исключены."]),
                 "bar", "Себестоимость часа, $"),
        _section("Выставлено и получено", cash,
                 "Предоплата учитывается при поступлении денег. Счета группируются по дате выставления.",
                 "bar", "Поступило, $", "Расход, $"),
        _section("Поступления клиентов по неделям", _receipts(d, txs, orders, month),
                 "Предоплаты и платежи за часы определяются по типу привязанного инвойса."),
        _section("Распределение общих расходов", [r for r in rules if r["Месяц"].startswith(month)
                                                 and (not order or r["Заказ"] == order)],
                 "По доле часов, принятых в том же месяце. Ручные доли применяются после заполнения всех 100%."),
        _section("Расходы по заказам", _mix(in_scope, lambda c: c.order, "Заказ"),
                 "", "donut", "Расход, $"),
        _section("Расходы по статьям", _mix(in_scope, lambda c: c.category, "Статья"),
                 "", "donut", "Расход, $"),
        _section("Расходы по локациям", _mix([i for i in in_scope if i.location],
                                             lambda c: c.location, "Локация"),
                 "Только расходы с указанной локацией.", "donut", "Расход, $"),
    ]
    if excluded and not order:
        rows = _mix([_cost(r, d) for r in excluded if r["date"].startswith(month)], lambda c: c.order, "Назначение")
        economics_page.append(_section("Вне себестоимости", rows, "Отдельные списания влияют на деньги на счетах."))
    budget_rows = []
    for name, record in orders.items():
        entries = [i for i in total_costs if i.order == name]
        available = dec(record.get("budget"))
        used = _total(entries, None)
        balance = _sub(available, used) if not (issues or unattributed) else None
        row = {"Заказ": name, "Лимит, $": fmt(available), "Расход, $": fmt(used), "Остаток, $": fmt(balance),
               "refs": _ids(_refs([record]), _sources(entries), _refs(issues), _refs(unattributed))}
        if balance is not None and balance < 0:
            row["level"] = "red"
        budget_rows.append(row)
    rows, schedule = _variance(d, total_costs, order, month, today)
    budget_page = [_section("Лимиты заказов", budget_rows,
                            "За весь срок до сегодня. Заполните лимит в заказе. Сначала проверьте неразнесённые затраты.",
                            "bar", "Лимит, $", "Расход, $"),
                   _section("По статьям за неделю", rows["week"],
                            "Сверху перерасход. Для сравнения нужна разбивка сметы по неделям и статьям.", "bar",
                            "Факт, $", "Смета, $"),
                   _section("По статьям за месяц", rows["month"],
                            "Статья включает все вложенные расходы.", "bar", "Факт, $", "Смета, $")]
    budget_page += _spending(d, in_scope, accepted, schedule, blocked) + _daily_monthly(in_scope)
    unsorted = [_section("Неразнесённые операции", _unassigned(txs, month, d),
                         "Все заказы. Сверьте предложенную привязку с предыдущей операцией и откройте исходную строку. Подсказка не меняет учёт."),
                _section("Не удалось распределить", problems,
                         "Проверьте доли. Нераспределённые суммы блокируют расчёт прибыли и себестоимости.")]
    return {"pages": {"economics": economics_page, "budget": budget_page,
                      "forecast": _forecast(d, today, order, orders, scenario or {}, txs, left, budget_ids),
                      "unassigned": unsorted}, "metrics": metrics}
