"""Read-only owner projection. Dates follow the finance module's business clock."""
from .common import cfg, dec, fmt, shift
from .economics import (
    ALL, HUNDRED, MOVES, ZERO, _allocate, _amount, _balances, _category, _cost,
    _group, _hours, _ids, _mul, _purpose, _ratio, _refs, _scheduled, _sources,
    _special, _sub, _sum, _total,
)
from .operations import operations
from .schema import OWNERS, TAGS, staff_cost
from .sites import sites
from .weekly import field_debts


def _number(value, places=2):
    # Round only at the boundary. Keep Decimal for all calculations.
    return float(fmt(value, places)) if value is not None else None


def _kind(tx):
    if tx["kind"] == "income":
        return "income"
    purpose = _purpose(tx)
    if _special(purpose):
        return "personal" if purpose == "Личные" else "bom"
    if staff_cost(tx):
        return "staff"
    return "other"


def _movement(tx, d):
    item = _cost(tx, d)
    group = _kind(tx)
    return dict(id=tx["id"], date=tx["date"], group=group, category=item.category,
                order=item.order, title=tx.get("note") or TAGS.get(tx.get("tag")) or item.category,
                amount=_number(_mul(item.amount, 1 if group == "income" else -1)),
                refs=list(item.refs))


def _results(revenue, cost, accepted):
    profit = _sub(revenue, cost)
    return dict(accepted=_number(accepted, 3), revenue=_number(revenue), cost=_number(cost),
                profit=_number(profit), unit=_number(_ratio(cost, accepted)),
                margin=_number(_ratio(_mul(profit, HUNDRED), revenue)))


def _period(d, start, end, orders, txs, costs, hours, issues):
    cash = [t for t in txs if start <= t["date"] <= end and t["kind"] not in MOVES]
    groups = _group(cash, _kind)
    # A missing journal is unknown. A journal with movements has a true zero
    # for a bucket with no records, e.g. income on an expense-only day.
    totals = {k: _sum((_amount(t, d) for t in groups[k]), ZERO if cash else None)
              for k in ("income", "staff", "other", "bom", "personal")}
    totals["expense"] = _sum(totals[k] for k in ("staff", "other", "bom", "personal"))
    totals["net"] = _sub(totals["income"], totals["expense"])

    booked = [c for c in costs if start <= c.date <= end]
    reviewed = [h for h in hours if start <= h.date <= end]
    bad = {t["date"][:7] for t in cash if _purpose(t) == ALL and t["kind"] == "expense"}
    blocked = _ids(_refs(t for t in cash if t["kind"] == "expense" and not _purpose(t)),
                   _refs(r for r in issues if r["Месяц"] in bad),
                   _sources(h for h in reviewed if h.amount and h.order not in orders))
    by_order = _group(booked, lambda x: x.order)
    by_hours = _group(reviewed, lambda x: x.order)
    rows, revenues = [], []
    for name, record in sorted(orders.items()):
        lines, approved = by_order[name], by_hours[name]
        accepted = _total(approved, None)
        revenue = _mul(accepted, dec(record.get("sow")))
        if approved:
            revenues.append(revenue)
        cost = None if blocked else _total(lines, None)
        direct = _total(x for x in lines if not x.shared) if lines else None
        shared = _total(x for x in lines if x.shared) if lines and not blocked else None
        rows.append(dict(name=name, direct=_number(direct), shared=_number(shared),
                         refs=_ids(_refs([record]), _sources(lines), _sources(approved), blocked),
                         **_results(revenue, cost, accepted)))

    rejected = _sum((dec(e.get("hours")) for e in d.get("episodes", [])
                     if start <= e.get("date", "") <= end and e.get("status") == "rejected"),
                    ZERO if reviewed else None)
    revenue = None if any(h.amount and h.order not in orders for h in reviewed) else _sum(revenues, None)
    cost = None if blocked else _total(booked, None)
    refs = _ids(_sources(_cost(t, d) for t in cash), _sources(booked), _sources(reviewed), blocked,
                _refs(orders[k] for k in by_hours if k in orders and by_hours[k]))
    period = {k: _number(v) for k, v in totals.items()}
    period.update(_results(revenue, cost, _total(reviewed, None)), rejected=_number(rejected, 3), refs=refs)
    return period, rows, cash


def _obligations(d, today, role, refs):
    # Use exactly the "Кому сколько" open items. Linked payments have
    # already been netted in the original currency by operations().
    debts = operations(d, today, role)["debts"]
    debts.extend(field_debts(d, today))
    site_data = sites(d, today, role)
    bank_rows = {tx["id"]: [tx.get("bankId"), tx.get("toBankId")] for tx in d.get("tx", [])
                 if tx.get("bankId") or tx.get("toBankId")}
    for line in site_data["balances"] + site_data["agents"]:
        if "Агент" in line and dec(line["Принято, ч"]) == ZERO and dec(line["Выплачено, $"]) == ZERO:
            continue
        for source, target in (("Мы должны, $", "Мы должны, $"), ("Переплата, $", "Нам должны, $")):
            if dec(line[source]) != ZERO:
                debts.append({target: line[source], "refs": line["refs"]})
    result = {}
    for key, field in (("receivable", "Нам должны, $"), ("payable", "Мы должны, $"),
                       ("overdue", "Нам должны, $")):
        rows = [r for r in debts if field in r and
                (key != "overdue" or r.get("Срок") and r["Срок"] < today)]
        proof = _refs(rows)
        refs[key] = _ids(proof, *(bank_rows[i] for i in proof if i in bank_rows))
        result[key] = _number(_sum((dec(r[field]) for r in rows), None))
    return result


def _gap(d, today, txs, orders):
    balances, cash = _balances(d, today, txs)
    refs = _refs(balances)
    if cash is None or cash < 0:
        return (None if cash is None else today), refs
    # Same horizon and scheduled payments as the base order forecast.
    end = max((r.get("end", "") for r in orders.values()), default="")
    if not today <= end <= shift(today, 3650):
        return None, []
    flows, _, checks, _ = _scheduled(d, today, end, "", {}, txs)
    if checks:
        return None, _ids(refs, _refs(checks))
    groups = _group(flows, lambda x: x.date)
    for day, lines in sorted(groups.items()):
        for line in lines:
            refs.extend(line.refs)
        cash = _sum([cash, _sum(_mul(f.base, 1 if f.incoming else -1) for f in lines)])
        if cash is None or cash < 0:
            return (None if cash is None else day), _ids(refs)
    return None, _ids(refs)


def executive(d, today, role, days=30, offset=0):
    if role not in OWNERS:
        raise PermissionError("Доступ только для владельцев EGOX")
    if (type(days) is not int or days not in (7, 30, 90, 365) or
            type(offset) is not int or not 0 <= offset <= 99):
        raise ValueError("Выберите период 7, 30, 90 или 365 дней и смещение от 0 до 99.")
    end = shift(today, -offset * days)
    start = shift(end, 1 - days)
    prev_start, prev_end = shift(start, -days), shift(start, -1)
    txs = [t for t in d.get("tx", []) if t.get("date") and t["date"] <= today]
    expenses = [t for t in txs if t["kind"] == "expense" and not _special(_purpose(t))]
    hours = list(_hours(d, today))
    # Allocate a complete month's common costs before clipping to the slice.
    shared, _, issues = _allocate(d, expenses, hours)
    costs = [_cost(t, d) for t in expenses if _purpose(t) and _purpose(t) != ALL] + shared
    orders = {o["name"]: o for o in d.get("orders", []) if o.get("name")}
    for item in costs + hours + [_cost(t, d) for t in txs if t["kind"] == "income"] + [
            _cost(r, d) for r in d.get("invoices", []) if r["date"] <= today]:
        if item.order and item.order != ALL and not _special(item.order):
            orders.setdefault(item.order, {})
    current, rows, cash = _period(d, start, end, orders, txs, costs, hours, issues)
    previous, _, _ = _period(d, prev_start, prev_end, orders, txs, costs, hours, issues)
    accounts, balance = _balances(d, end, [t for t in txs if t["date"] <= end])
    missing = [t for t in expenses if not _purpose(t)]
    budget = _sum((dec(o.get("budget")) for o in orders.values()), None)
    left = None if issues or missing else _sub(budget, _total(costs, None))
    gap, gap_ids = _gap(d, today, txs, orders)
    refs = dict(balance=_refs(accounts), gap=gap_ids,
                budgetLeft=_ids(_refs(orders.values()), _sources(costs), _refs(issues), _refs(missing)))
    obligations = _obligations(d, today, role, refs)
    return {"today": today, "from": start, "to": end, "prevFrom": prev_start, "prevTo": prev_end,
            "current": current, "previous": previous, "orders": rows,
            "movements": [_movement(t, d) for t in sorted(cash, key=lambda x: x["date"], reverse=True)],
            "balance": _number(balance), "budgetLeft": _number(left), "gap": gap,
            "rate": _number(dec(cfg(d)["rate"])), "refs": refs, **obligations}
