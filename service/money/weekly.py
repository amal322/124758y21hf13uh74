"""Read-only field cash, the Wednesday plan and Timur's reconciliation.

Only explicitly field-tagged entries enter this cashbook. An unlinked report may
change the *working* estimate, never a ledger entry. Decimal precision is kept
until display, except for actual payable amounts rounded per location and day.
"""
from collections import defaultdict
from datetime import date
from decimal import Decimal

from .common import cfg, dec, fmt, shift, usd, week


Z = Decimal(0)
TEAM = ('food', 'travel', 'fuel')
TAGS = {'site': 'Точки', 'food': 'Питание', 'travel': 'Дорога', 'fuel': 'Бензин',
        'rent': 'Аренда', 'car': 'Машины', 'other': 'Прочие расходы', 'withdraw': 'Выдача наличных'}
OWNERS = ('amal', 'islam')


def _refs(*lists):
    return list(dict.fromkeys(i for group in lists for i in group if i))


def _ids(rows):
    return list(dict.fromkeys(i for r in rows for i in (r.get('_refs') or [r.get('id')]) if i))


def _sum(values):
    result = Z
    for v in values:
        if v is None:
            return None
        result += v
    return result


def _total(rows):
    return _sum(r['_usd'] for r in rows)


def _delta(a, b):
    return a - b if a is not None and b is not None else None


def _period(start):
    return f"{start} — {shift(start, 6)}"


def _within(rows, start, end):
    return [r for r in rows if start <= r.get('date', '') <= end]


def _tag(r):
    return r.get('tag') or 'other'


def _label(r):
    return TAGS.get(_tag(r), 'Прочие расходы')


def _issue(label, reason, difference, rows, level='yellow'):
    return {'Статья': label, 'Причина': reason, 'Разница, $': fmt(difference),
            'refs': _ids(rows), 'level': level}


def _chart(title, rows, series, hint=''):
    return dict(title=title, rows=rows, hint=hint, chart='bar', series=series)


def _key(r):
    return (r.get('date'), _tag(r), r.get('location') or '', r.get('currency'), dec(r.get('amount')))


def _expense(r):
    return not r['_in'] and r.get('kind') not in ('exchange', 'transfer')


def _incoming(r):
    return r['_in'] and not r.get('_internal')


def _cashbook(d, today, owner):
    """Separate paid from reported, with the same duplicate key as site payouts."""
    ledger, claims, own, checks = [], [], [], []
    tx = {r['id']: r for r in d.get('tx', []) if r.get('date') and r['date'] <= today}
    accounts = {a.get('name') for a in d.get('accounts', []) if a.get('field') == 'yes'}
    seen = defaultdict(list)
    for t in tx.values():
        if t.get('field') != 'yes' or _tag(t) not in TAGS or t.get('order') in ('BOM', 'Личные'):
            continue
        typ = t.get('kind')
        value = usd(t, d)
        internal = False
        if typ == 'expense':
            incoming = False
        elif typ in ('transfer', 'exchange'):
            source, destination = t.get('account') in accounts, t.get('toAccount') in accounts
            if source and destination:
                # Keep both native currency legs, neither counted as spending.
                internal = True
                ledger.append({**t, '_in': False, '_usd': value, '_posted': True,
                               '_internal': True, '_account': t.get('account')})
            if not source and not destination and _tag(t) != 'withdraw':
                continue
            incoming = destination or (not source and _tag(t) == 'withdraw')
            if incoming and t.get('toAmount') and t.get('toCurrency'):
                value = usd({**t, 'amount': t['toAmount'], 'currency': t['toCurrency']}, d)
        elif typ == 'income':
            incoming = True
        else:
            continue
        entry = {**t, '_in': incoming, '_usd': value, '_posted': True, '_internal': internal,
                 '_account': t.get('toAccount') if incoming and typ != 'income' else t.get('account')}
        ledger.append(entry)
        if _expense(entry):
            seen[_key(t)].append(entry)

    for r in d.get('requests', []):
        if not r.get('date') or (r['date'] > today and r.get('kind') != 'request') or _tag(r) not in TAGS:
            continue
        if r.get('payment') == 'payAdvance' and not owner:
            continue
        row = {**r, '_usd': usd(r, d)}
        if r.get('kind') == 'request' and r.get('periodFrom'):
            # A Tuesday application for Wednesday belongs to the requested
            # period. Source date is left untouched in the actual register.
            row['date'] = r['periodFrom']
        claims.append(row)
        if r.get('kind') != 'report' or r.get('payment') == 'payAdvance':
            continue
        match = tx.get(r.get('txId'))
        if match is not None:
            if match.get('field') != 'yes' or _tag(match) not in TAGS:
                if owner and r.get('payment') != 'own':
                    checks.append((r['date'], _issue(_label(r), 'В отчёте ссылка на операцию вне кассы', None, [r, match])))
            elif _key(match) != _key(r):
                checks.append((r['date'], _issue(_label(r), 'В отчёте и проводке разные реквизиты или суммы',
                                                _delta(row['_usd'], usd(match, d)), [r, match], 'red')))
            continue
        if r.get('txId'):
            checks.append((r['date'], _issue(_label(r), 'Не найдена проводка отчёта', row['_usd'], [r], 'red')))
        if r.get('payment') == 'own':
            own.append(row)
            continue
        if r.get('payment') != 'cash':
            checks.append((r['date'], _issue(_label(r), 'Укажите источник оплаты', row['_usd'], [r])))
            continue
        match = next((p for p in seen.get(_key(r), [])
                      if not p.get('order') or not r.get('order') or p['order'] == r['order']), None)
        if match is not None:
            checks.append((r['date'], _issue(_label(r), 'Возможный дубль. Проверьте и свяжите отчёт с операцией',
                                            row['_usd'], [r, match])))
            continue
        seen[_key(r)].append(row)
        ledger.append({**row, '_in': False, '_posted': False, '_account': None})
        checks.append((r['date'], _issue(_label(r), 'Отчёт без проводки. Расход учтён только в оценке кассы',
                                        row['_usd'], [r])))
    return ledger, claims, own, checks


def _balance(d, ledger, asof):
    """Opening at asof, excluding movements on asof. A missing opening is not 0.

    Keep actual currency until valuation at the current desk rate. For an account
    with a KDB closing statement, don't reapply movements already covered by it.
    """
    from .bank import bank_balances

    accounts = [a for a in d.get('accounts', []) if a.get('field') == 'yes']
    refs = _ids(accounts)
    if not accounts:
        return None, refs
    kdb = {(b['account'], b['currency']): b
           for b in bank_balances(d, shift(asof, -1))} if d.get('bank') else {}
    dates, balances = {}, defaultdict(Decimal)
    for a in accounts:
        name, currency = a.get('name'), a.get('currency')
        statement = kdb.get((name, currency))
        if statement:
            opening = dec(statement.get('balance'))
            dates[name] = shift(statement['date'], 1)
            refs.extend(statement['refs'])
        else:
            opening = dec(a.get('opening'))
            dates[name] = a.get('date')
        if not dates[name] or dates[name] > asof or opening is None:
            return None, refs
        balances[currency] += opening
    common_date = next(iter(dates.values())) if len(set(dates.values())) == 1 else None
    for r in ledger:
        if r['date'] >= asof:
            continue
        lower = dates.get(r['_account'], common_date)
        if lower and r['date'] < lower:
            continue
        refs.append(r['id'])
        credit = r['_in'] and r.get('kind') in ('transfer', 'exchange')
        value = dec((r.get('toAmount') if credit else None) or r.get('amount'))
        currency = (r.get('toCurrency') if credit else None) or r.get('currency')
        if lower is None or value is None or not currency:
            return None, refs
        balances[currency] += value if r['_in'] else -value
    total = _sum(usd({'amount': v, 'currency': k}, d) for k, v in balances.items())
    return total, refs


def _crew_base(d, start, end):
    """Count a field operator once per working date, even with several cards."""
    records = _within(d.get('cards', []), start, end)
    days = set()
    for r in records:
        # Site workers aren't necessarily members of the field team.
        roster = r.get('operator') or ''
        if not roster.strip():
            return None, _ids(records)
        days.update((r['date'], x.strip().casefold()) for x in roster.split(',') if x.strip())
    return len(days) or None, _ids(records)


def _advance(key, group, rates, credit, settings):
    """Subtract from a week-local copy only. Credit never crosses site or order."""
    hours = _sum(dec(r.get('hours')) for r in group)
    percent = dec(rates.get(key, settings.get('defect')))
    rate = dec(settings.get('advanceRate'))
    available = dec(credit.get(key, '0'))
    if not all(key) or None in (hours, rate, percent):
        return None, 'Не хватает данных для аванса'
    if available is None:
        return Z, 'Стоп аванса. Сверьте баланс точки'
    gross = dec(fmt(hours * rate * (1 - percent / 100)))
    portion = min(max(Z, available), gross)
    credit[key] = available - portion
    reason = f'{fmt(hours)} ч × {fmt(rate)} USD, брак {fmt(percent)}%'
    if portion:
        reason += f', зачёт {fmt(portion)} USD'
    return gross - portion, reason


def _plan(d, start, data, ledger, owner):
    from .operations import calendar_due

    settings = cfg(d)
    end = shift(start, 6)
    previous = shift(start, -7)
    costs = [r for r in _within(ledger, previous, shift(start, -1))
             if _expense(r) and _tag(r) in TEAM]
    crew, crew_ids = _crew_base(d, previous, shift(start, -1))
    plans = _within(d.get('plans', []), start, end)
    scheduled = [r for r in calendar_due(d, start, end) if r.get('field') == 'yes'
                 and _tag(r) in TAGS and _tag(r) != 'withdraw' and r.get('order') not in ('BOM', 'Личные')]
    committed = {(r.get('date'), r.get('order'), r.get('location'), _tag(r)) for r in scheduled}
    lines, gaps = [], []
    if not plans:
        gaps.append('Нужен план по локациям на эту неделю')
    credit = dict(data.get('advances', {}))
    rates = data.get('rates', {})
    balances = {(r.get('Заказ'), r.get('Локация')): r.get('refs', []) for r in data.get('balances', [])}
    by_day = defaultdict(list)
    for p in plans:
        by_day[(p['date'], p.get('order'), p.get('location'))].append(p)
    team_totals = {tag: [r for r in costs if _tag(r) == tag] for tag in TEAM}
    cumulative = defaultdict(Decimal)
    for (day, order, location), group in sorted(by_day.items(), key=lambda pair: tuple(x or '' for x in pair[0])):
        people = _sum(dec(r.get('people')) for r in group)
        key = order, location
        # A scheduled commitment already covers a matching planned advance.
        if (day, order, location, 'site') not in committed:
            amount, reason = _advance(key, group, rates, credit, settings)
            if amount is None:
                gaps.append('Сверьте локацию, заказ, часы и ставки плана')
            lines.append(dict(date=day, order=order, location=location, tag='site', _usd=amount, _why=reason,
                              _refs=_refs(_ids(group), balances.get(key, []),
                                          _ids(d.get('settings', [])) if owner else [])))
        if people is None:
            gaps.append('Укажите число сотрудников в плане по локациям')
            continue
        if not people:
            continue
        if not crew or not costs:
            gaps.append(f'Уточните у Тимура операторов карт и расходы на питание, дорогу и бензин за {_period(previous)}')
            continue
        for tag, base in team_totals.items():
            if not base or (day, order, location, tag) in committed:
                continue
            total = _total(base)
            # Round the cumulative result: splitting a 1.00 payment three ways
            # must produce 1.00 even when each location is costed separately.
            before = cumulative[tag]
            cumulative[tag] += people
            part = (dec(fmt(total * cumulative[tag] / crew)) - dec(fmt(total * before / crew))
                    if total is not None else None)
            reason = f'{fmt(total)} USD ÷ {crew} чел.-дн. × {fmt(people, 0)} чел.' if part is not None else 'Нужна сумма или курс'
            lines.append(dict(date=day, order=order, location=location, tag=tag, _usd=part, _why=reason,
                              _people=people, _crew=crew,
                              _refs=_refs(_ids(group), _ids(base), crew_ids)))
    for r in scheduled:
        reason = 'По графику' if r.get('repeat') in ('weekly', 'monthly') else 'Разовый платёж'
        if r.get('note') and owner:
            reason += ' · ' + r['note']
        lines.append({**r, '_usd': usd(r, d), '_why': reason, '_refs': r.get('refs')})
    if any(r['_usd'] is None for r in lines):
        gaps.append('Сверьте пустые суммы или курс')
    lines.sort(key=lambda x: (x['date'], _label(x)))
    return lines, list(dict.fromkeys(gaps))


def _duration(r):
    if r.get('periodFrom') and r.get('periodTo'):
        return (date.fromisoformat(r['periodTo']) - date.fromisoformat(r['periodFrom'])).days + 1
    return None


def _compare_claims(claims, lines, ledger, start, end):
    issues = []
    reqs = [r for r in _within(claims, start, end) if r.get('kind') == 'request']
    paid = [r for r in ledger if _expense(r) or (_incoming(r) and _tag(r) not in ('withdraw', 'other'))]
    for i, r in enumerate(reqs):
        label = _label(r)
        matches = [a for a in lines if _tag(a) == _tag(r)
                   and (not r.get('location') or a.get('location') == r.get('location'))
                   and (not r.get('order') or a.get('order') == r.get('order'))]
        exact = [a for a in matches if a.get('date') == r['date'] or
                 (a.get('periodFrom') and a.get('periodFrom') == r.get('periodFrom'))]
        options = exact or matches
        if not options:
            issues.append(_issue(label, 'Заявка вне плана. Уточните назначение', r['_usd'], [r]))
        elif len(options) == 1:
            item = options[0]
            goal, value = item['_usd'], r['_usd']
            same_cur = r.get('currency') and r.get('currency') == item.get('currency')
            a, b = (dec(r.get('amount')), dec(item.get('amount'))) if same_cur else (value, goal)
            if a and b and (a == 10 * b or b == 10 * a):
                issues.append(_issue(label, 'Сумма отличается в 10 раз. Проверьте ноль',
                                     _delta(value, goal), [r, item], 'red'))
            span, expected = _duration(r), _duration(item)
            quantity = dec(r.get('quantity'))
            if expected and ((span and span != expected) or (quantity and quantity != expected)):
                n = span if span and span != expected else fmt(quantity, 0)
                issues.append(_issue(label, f'Проверьте период. В заявке {n} дн., в плане {expected} дн.',
                                     _delta(value, goal), [r, item], 'red'))
            elif expected and expected > 1 and a and b and not span and not quantity and fmt(a * expected) == fmt(b):
                issues.append(_issue(label, f'Сумма похожа на один день вместо {expected}. Проверьте период.',
                                     _delta(value, goal), [r, item]))
        qty, unit, total = dec(r.get('quantity')), dec(r.get('unitPrice')), dec(r.get('amount'))
        if None not in (qty, unit, total) and fmt(qty * unit) != fmt(total):
            delta = r['_usd'] * (total - qty * unit) / total if total and r['_usd'] is not None else None
            issues.append(_issue(label, f'Проверьте формулу. {fmt(qty)} × {fmt(unit)} = {fmt(qty * unit)} '
                                 + (r.get('currency') or ''), delta, [r], 'red'))
        for prev in paid + reqs[:i]:
            if _tag(prev) != _tag(r) or prev['date'] > end:
                continue
            same = r['_usd'] is not None and fmt(r['_usd']) == fmt(prev['_usd'])
            same_week = start <= prev['date'] <= end
            period1, period2 = prev.get('periodFrom') or prev['date'], prev.get('periodTo')
            overlap = (period2 and period1 <= (r.get('periodTo') or r['date']) and
                       (r.get('periodFrom') or r['date']) <= period2)
            if overlap and prev.get('kind') != 'request' and all(not prev.get(k) or not r.get(k) or prev[k] == r[k] for k in ('location', 'person', 'order')):
                issues.append(_issue(label, f'Уже выдали {prev["date"]}. Проверьте оплату по {period2}',
                                     prev['_usd'], [prev, r], 'red'))
            elif same and same_week:
                issues.append(_issue(label, 'Повтор суммы по статье за неделю. Уточните назначение',
                                     prev['_usd'], [prev, r]))
    return issues


def _reconcile(d, ledger, claims, lines, start, end, current, closing, checks):
    def txs(extract, tag):
        return [r for r in extract if _tag(r) == tag]
    proof = _within(ledger, start, min(current, end))
    reports = _within(claims, start, min(current, end))
    cash = [r for r in reports if r.get('kind') == 'report' and r.get('payment') == 'cash']
    spent = [r for r in proof if _expense(r) and r['_posted']]
    received = [r for r in proof if _incoming(r)]
    requested = [r for r in _within(claims, start, end) if r.get('kind') == 'request']
    flags = [item for stamp, item in checks if start <= stamp <= end]
    flags.extend(_compare_claims(claims, lines, ledger, start, end))
    rows = []
    for tag in TAGS:
        plan, ask, actual, given = (txs(v, tag) for v in (lines, requested, spent, cash))
        if not (plan or ask or actual or given):
            continue
        label = TAGS[tag]
        a, b, c, e = (_total(group) if group else None for group in (plan, ask, actual, given))
        refs = _ids(plan + ask + actual + given)
        rows.append({'Статья': label, 'План, $': fmt(a), 'Заявка, $': fmt(b), 'Учёт, $': fmt(c),
                     'Отчёт, $': fmt(e), 'refs': refs})
        if b is not None and a is not None and fmt(a) != fmt(b):
            flags.append(_issue(label, 'Заявка отличается от плана', b - a, plan + ask))
        if c is not None and e is not None and fmt(c) != fmt(e):
            flags.append(_issue(label, 'Отчёт отличается от учёта', e - c, actual + given, 'red'))
        elif c is not None and not given:
            flags.append(_issue(label, 'Нет отчёта к расходу в учёте', c, actual))
        if c is not None and a is not None and c > a:
            flags.append(_issue(label, 'Расход выше плана', c - a, actual + plan, 'red'))
        elif c is not None and lines and not plan:
            flags.append(_issue(label, 'Есть расход, в плане нет строки по этой статье', c, actual))
    statement = []
    claimed = [r for r in reports if r.get('kind') == 'received']
    if claimed:
        diff = _delta(_total(claimed), _total(received))
        statement.append({'Показатель': 'Поступления', 'В отчёте, $': fmt(_total(claimed)),
                          'Расчёт, $': fmt(_total(received)) if received else None,
                          'Разница, $': fmt(diff), 'refs': _ids(claimed + received)})
        if diff is not None and fmt(diff) != '0.00':
            flags.append(_issue('Получено', 'Заявлено другое поступление', diff, received + claimed, 'red'))
    stated = [r for r in reports if r.get('kind') in ('balance', 'deficit')]
    if stated:
        last = sorted(stated, key=lambda r: r['date'])[-1]
        value = last['_usd']
        if value is not None and last['kind'] == 'deficit':
            value = -value
        # A balance declared yesterday must be compared with yesterday's
        # closing, even if the dashboard is opened after another withdrawal.
        then, source = _balance(d, ledger, shift(last['date'], 1))
        diff = _delta(value, then)
        statement.append({'Показатель': 'Остаток на ' + last['date'], 'В отчёте, $': fmt(value),
                          'Расчёт, $': fmt(then), 'Разница, $': fmt(diff), 'refs': _refs([last['id']], source)})
        if diff is not None and fmt(diff) != '0.00':
            issue = _issue('Остаток', 'Заявленный остаток отличается от расчёта на ' + last['date'], diff, [last], 'red')
            issue['refs'] = _refs(issue['refs'], source)
            flags.append(issue)
        elif then is None:
            flags.append(_issue('Остаток', 'Для сверки нужен остаток на начало и курс', None, [last]))
    if closing is not None and closing < 0:
        flags.append(_issue('Касса', 'Дефицит. Уточните, кто оплатил расходы', -closing, proof, 'red'))
    return sorted(flags, key=lambda r: r['level'] != 'red'), rows, statement


def _debts(d, own, balance, ref, today):
    """An explicit payable replaces the corresponding personal report."""
    result = []
    active = [r for r in d.get('debts', []) if r.get('direction') == 'out' and r.get('field') == 'yes']
    for r in own:
        match = next((a for a in active if a.get('person') == r.get('person') and a.get('date') == r['date']
                      and fmt(usd(a, d)) == fmt(r['_usd'])), None)
        if match:
            active.remove(match)
            continue
        result.append({'Кому': r.get('person'), 'Срок': r['date'], 'Мы должны, $': fmt(r['_usd']),
                       'Основание': 'Личные деньги · ' + _label(r), 'refs': [r['id']]})
    if balance is not None and balance < 0:
        found = any((r.get('person') or '').casefold() == 'тимур' and fmt(usd(r, d)) == fmt(-balance) for r in active)
        if not found:
            result.append({'Кому': 'Тимур', 'Срок': today, 'Мы должны, $': fmt(-balance),
                           'Основание': 'Дефицит кассы · уточнить', 'refs': ref})
    return result


def field_debts(d, today):
    """Open employee reimbursements and cash deficits without a weekly forecast."""
    ledger, _, own, _ = _cashbook(d, today, True)
    balance, ids = _balance(d, ledger, shift(today, 1))
    return _debts(d, own, balance, ids, today)


def _compare_previous(lines, previous):
    result = []
    for tag, name in TAGS.items():
        plan = [r for r in lines if _tag(r) == tag]
        actual = [r for r in previous if _tag(r) == tag]
        if not plan and not actual:
            continue
        target = _total(plan) if plan else None
        spent = _total(actual) if actual else None
        if not plan:
            reason = 'Нет в плане этой недели'
        elif tag == 'site':
            locations = {r.get('location') for r in plan if r.get('location')}
            stops = sum('Стоп аванса' in r['_why'] for r in plan)
            credits = sum('зачёт' in r['_why'] for r in plan)
            reason = f'Точек в плане {len(locations)}. Учитывается брак каждой точки.'
            if stops or credits:
                reason += f' Стопов {stops}, зачётов {credits}.'
        elif tag in TEAM:
            bases = [r for r in plan if r.get('_crew')]
            reason = 'По графику платежей'
            if bases:
                people = sum(r['_people'] for r in bases)
                reason = f'Было {bases[0]["_crew"]} чел.-дн., в плане {fmt(people, 0)}'
                if len(bases) != len(plan):
                    reason += ' и отдельные платежи по графику'
        else:
            reason = 'Сроки оплаты по календарю · ' + ', '.join(sorted({r['date'] for r in plan}))
        if not actual:
            reason += ' · без прошлых расходов'
        result.append({'Статья': name, 'План, $': fmt(target), 'Неделю назад, $': fmt(spent),
                       'Изменение, $': fmt(_delta(target, spent)), 'Основание': reason,
                       'refs': _ids(plan + actual)})
    return result


def _budget(d, start, lines):
    """Budget labels are free text. Match explicit field tags or transport group;
    do not pool 50K's transport ceiling with unrelated contracts."""
    def transport(label):
        return any(k in label for k in ('транспорт', 'transport'))
    def fifty(s):
        return '50k' in (s or '').lower().replace(' ', '').replace('к', 'k')
    groups = defaultdict(list)
    for b in _within(d.get('budgets', []), start, shift(start, 6)):
        if b.get('period') == 'week':
            label = (b.get('category') or '').split('→')[-1].strip().casefold()
            if label:
                groups[(b.get('order'), label)].append(b)
    cap = dec(cfg(d).get('transportBudget'))
    orders = {l.get('order') for l in lines if fifty(l.get('order'))}
    if cap is not None and orders and not any(fifty(order) and transport(label) for order, label in groups):
        groups[(None, 'транспорт')] = []
    rows = []
    aliases = {'такси': ['travel'], 'еда': ['food'], 'авто': ['car'],
               'выплаты точкам': ['site'], 'аренда машин': ['car'], 'топливо': ['fuel']}
    for (order, label), records in groups.items():
        tags = ('travel', 'car', 'fuel') if transport(label) else aliases.get(label) or [
            k for k, name in TAGS.items() if label in (k, name.casefold())
        ]
        if not tags:
            continue
        elements = [r for r in lines if _tag(r) in tags and
                    (r.get('order') == order if records else r.get('order') in orders)]
        if not elements:
            continue
        limit = _sum(usd(b, d) for b in records) if records else cap
        projection = _total(elements)
        diff = _delta(projection, limit)
        rows.append({'Статья': (order or '50K') + ' · ' + label.capitalize(),
                     'План, $': fmt(projection), 'Смета, $': fmt(limit), 'Отклонение, $': fmt(diff),
                     'refs': _ids(elements + (records or d.get('settings', []))),
                     'level': 'red' if diff and diff > 0 else ''})
    return _chart('50K Final Expenses · недельные лимиты', rows, ['План, $', 'Смета, $'],
                  'Сравниваем статьи недельной сметы по заказу. При отсутствии строки транспорта 50K берём лимит из настроек.')


def _withdraw(d, start, today, ledger, lines, gaps, owner, claims):
    opening, refs = _balance(d, ledger, start if start <= today else shift(today, 1))
    moves = _within(ledger, start, shift(start, 6))
    issued = [r for r in moves if _incoming(r)]
    returned = [r for r in moves if not r['_in'] and not _expense(r) and not r.get('_internal')]
    prior = [r for r in _within(ledger, shift(start, -7), shift(start, -1)) if _expense(r)]
    source = _refs(refs, _ids(lines + issued + returned))
    if not lines or gaps:
        total = None
    else:
        total = _total(lines)
    if opening is None:
        gaps = gaps + ['Нужен начальный остаток полевой кассы, дата и курс']
    incoming = _delta(_total(issued), _total(returned))
    if incoming is None:
        gaps = gaps + ['Уточните сумму и курс выдачи']
    withdrawal = None
    if total is not None and opening is not None and incoming is not None:
        withdrawal = max(Z, total - opening - incoming)
    top = dict(name='Снять на неделю', value=fmt(withdrawal), refs=source, page='week')
    note = 'Потребность за вычетом остатка и выдач на эту неделю. Дефицит увеличивает потребность.'
    if start > shift(today, 1):
        note += ' Остаток предварительный по состоянию на ' + today + '. Пересчитайте перед выдачей.'
    sums = [{'Срок': _period(start), 'План, $': fmt(total), 'Остаток, $': fmt(opening),
             'Уже выдали, $': fmt(incoming) if issued or returned else None, 'Снять, $': fmt(withdrawal), 'refs': source}]
    if returned:
        note += ' Выдачи показаны за вычетом переводов из кассы.'
    sections = [dict(title='Потребность в наличных', rows=sums, hint=note)]
    if gaps:
        sections.append(dict(title='Что уточнить до выдачи',
                             rows=[{'Данные': g, 'level': 'yellow', 'refs': source} for g in gaps]))
    requests = [r for r in _within(claims, start, shift(start, 6)) if r.get('kind') == 'request']
    if requests:
        issues = _compare_claims(claims, lines, ledger, start, shift(start, 6))
        comparisons = []
        for tag, label in TAGS.items():
            tagged = [r for r in requests if _tag(r) == tag]
            if not tagged:
                continue
            candidates = [r for r in lines if _tag(r) == tag]
            expected = _total(candidates) if candidates else None
            asked = _total(tagged)
            gap = _delta(asked, expected)
            comparisons.append({'Статья': label, 'Заявка, $': fmt(asked), 'План, $': fmt(expected),
                                'Отклонение, $': fmt(gap), 'refs': _ids(candidates + tagged),
                                'level': 'yellow' if gap is None or fmt(gap) != '0.00' else ''})
        sections.append(_chart('Заявка на эту неделю', comparisons, ['Заявка, $', 'План, $']))
        if issues:
            sections.append(dict(title='Проверить перед выдачей', rows=issues))
    group = []
    for i in range(7):
        day = shift(start, i)
        daily = [r for r in lines if r['date'] == day]
        if daily:
            def amount(tags):
                seq = [r for r in daily if _tag(r) in tags]
                return fmt(_total(seq)) if seq else None
            group.append({'Дата': day, 'Точки, $': amount(('site',)), 'Команда, $': amount(TEAM),
                          'Прочее, $': amount(set(TAGS) - set(TEAM) - {'site'}),
                          'Всего, $': fmt(_total(daily)), 'refs': _ids(daily)})
    sections.append(dict(title='По дням · ' + _period(start), chart='stack', rows=group,
                         series=['Точки, $', 'Команда, $', 'Прочее, $'],
                         hint='Разбивка по доступным строкам. Если не хватает исходных данных, итог к выдаче остаётся пустым.'))
    sections.append(_chart('Изменения по статьям', _compare_previous(lines, prior),
                           ['План, $', 'Неделю назад, $'], 'Сравнение с расходами за ' + _period(shift(start, -7))))
    if owner:
        sections.append(_budget(d, start, lines))
    details = [{'Статья': _label(l), 'Срок': l['date'], 'Локация': l.get('location'),
                'План, $': fmt(l['_usd']), 'Расчёт': l['_why'], 'refs': _ids([l])} for l in lines]
    sections.append(dict(title='Из чего сложился план', rows=details,
                         hint='Для команды берём расходы прошлой недели на день работы одного оператора по картам. '
                              'Для карт без оператора уточните ответственного. В графике показаны только открытые суммы.'))
    rate = dec(cfg(d).get('rate'))
    message = ''
    if withdrawal is not None and rate and owner:
        formatted = f'{int(fmt(withdrawal * rate, 0)):,}'.replace(',', ' ')
        message = f'Отабек, на {_period(start)} для полевой кассы '
        if withdrawal:
            message += f'нужно снять {formatted} сум ({fmt(withdrawal)} USD, курс {fmt(rate)}).'
        else:
            message += 'снимать наличные не требуется.'
        message += f' План {fmt(total)} USD, остаток {fmt(opening)} USD.'
        if issued or returned:
            message += f' Выдали с учётом возвратов {fmt(incoming)} USD.'
        sections.append(dict(title='Текст для Отабека', hint='Перед отправкой проверьте курс и остаток.',
                             rows=[{'Сообщение': message, 'refs': source}]))
    return sections, top, message


def weekly(d, today, role, site_data, start=''):
    """Default: forecast next week, reconcile current week. A selected week does both."""
    empty = {'pages': {}, 'metrics': [], 'debts': [], 'message': ''}
    if role not in (*OWNERS, 'timur', 'otabek'):
        return empty
    owner = role in OWNERS
    selected = week(start or today)
    first = selected if start else shift(selected, 7)
    end = shift(selected, 6)
    ledger, claims, own, checks = _cashbook(d, today, owner)

    cache = {}

    def projection(anchor):
        if anchor in cache:
            return cache[anchor]
        info = site_data
        if (anchor <= today or role == 'otabek') and any(d.get(t) for t in ('sites', 'tx', 'cards', 'episodes', 'requests')):
            from .sites import funding
            info = funding(d, min(today, shift(anchor, -1)))
        # Preserve the original need when the payment has since been booked.
        plan_db = {**d, 'tx': [t for t in d.get('tx', []) if t.get('date', '') < anchor]}
        settled = {t['calendarId'] for t in d.get('tx', []) if t.get('calendarId') and t.get('date', '') >= anchor}
        if settled:
            plan_db['calendar'] = [
                dict(c, status='open') if c.get('id') in settled and c.get('status') == 'paid' else c
                for c in d.get('calendar', [])
            ]
        cache[anchor] = _plan(plan_db, anchor, info, ledger, owner)
        return cache[anchor]

    planned, gaps = projection(first)
    sections, metric, message = _withdraw(d, first, today, ledger, planned, gaps, owner, claims)
    if role == 'otabek':
        # No field ledger, account, order or salary details for accounting.
        return {**empty, 'metrics': [{**metric, 'refs': []}], 'pages': {'week': [
            dict(title='Снятие наличных', rows=[{'Период': _period(first), 'Снять, $': metric['value'], 'refs': []}])]}}
    opening, open_ids = _balance(d, ledger, selected)
    close_day = min(end, today)
    closing, close_ids = _balance(d, ledger, shift(close_day, 1)) if selected <= today else (None, [])
    actual = _within(ledger, selected, close_day)
    received = [r for r in actual if _incoming(r)]
    spent = [r for r in actual if _expense(r)]
    current, _ = projection(selected)
    warnings, comparison, statement = _reconcile(d, ledger, claims, current, selected, end, today, closing, checks)
    period = _period(selected)
    cash = [dict(title='Что не сходится', rows=warnings, hint='Проверка за ' + period),
            dict(title='Касса Тимура · ' + period,
                 hint='Расходы включают несвязанные отчёты о наличных без очевидных дублей. До сверки это оценка.',
                 rows=[{'На начало, $': fmt(opening), 'Пришло, $': fmt(_total(received)) if received else None,
                        'Потрачено, $': fmt(_total(spent)) if spent else None, 'Остаток, $': fmt(closing),
                        'refs': _refs(open_ids, close_ids, _ids(actual))}]),
            _chart('Заявка и отчёт', comparison, ['План, $', 'Заявка, $', 'Учёт, $', 'Отчёт, $'],
                   'Учёт показывает подтверждённые расходы из кассы. Отчёт показывает заявления по наличным.')]
    returns = [r for r in actual if not r['_in'] and not _expense(r) and not r.get('_internal')]
    if returns:
        cash[1]['rows'][0]['Возврат из кассы, $'] = fmt(_total(returns))
    if statement:
        cash.append(dict(title='Сверка с итогами Тимура', rows=statement))
    trend = []
    for i in range(4, -1, -1):
        anchor = shift(selected, -7 * i)
        moves = _within(ledger, anchor, shift(anchor, 6))
        if not moves and not _within(d.get('plans', []), anchor, shift(anchor, 6)):
            continue
        budget, missing = projection(anchor)
        got, paid = ([r for r in moves if condition(r)] for condition in (_incoming, _expense))
        trend.append({'Со среды': anchor, 'План, $': fmt(_total(budget)) if budget and not missing else None,
                      'Выдано, $': fmt(_total(got)) if got else None, 'Потрачено, $': fmt(_total(paid)) if paid else None,
                      'refs': _ids(budget + moves)})
    cash.append(_chart('Касса по неделям', trend, ['План, $', 'Выдано, $', 'Потрачено, $'],
                       'Исторический план пересчитан по действующим настройкам и данным, доступным на начало периода.'))
    journal = []
    for row in sorted(actual, key=lambda r: r['date'], reverse=True):
        if row.get('_internal') and row['_in']:
            continue
        if _incoming(row):
            kind = 'Получено'
        elif _expense(row):
            kind = 'Расход' if row['_posted'] else 'Отчёт'
        else:
            kind = 'Внутренний перевод' if row.get('_internal') else 'Возврат из кассы'
        journal.append({'Дата': row['date'], 'Вид': kind, 'Статья': _label(row),
                        'Сумма, $': fmt(row['_usd']), 'Период с': row.get('periodFrom'), 'По': row.get('periodTo'),
                        'refs': _ids([row])})
    cash.append(dict(title='Выдачи и оплаченные периоды', rows=journal))
    balance, ids = _balance(d, ledger, shift(today, 1))
    debts = _debts(d, own, balance, ids, today)
    cash.append(dict(title='Долги по полевым расходам на ' + today, rows=debts,
                     hint='Личные траты сотрудников не уменьшают остаток кассы. При возмещении свяжите отчёт с операцией.'))
    if owner:
        deductions = [{'Сотрудник': r.get('person'), 'Дата': r.get('date'), 'Аванс, $': fmt(r['_usd']),
                       'refs': _ids([r])} for r in _within(claims, selected, close_day)
                      if r.get('payment') == 'payAdvance' and r.get('kind') == 'report']
        cash.append(dict(title='Из зарплатных авансов', rows=deductions,
                         hint='Эти строки учитываются при расчёте зарплаты. На кассу они не влияют.'))
    return {'pages': {'week': sections, 'cash': cash}, 'metrics': [metric], 'message': message, 'debts': debts}
