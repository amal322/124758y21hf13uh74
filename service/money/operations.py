"""Receivables, payroll and payment dates. Pure projections, never ledger writes."""
import calendar
import json
from collections import defaultdict
from datetime import date, datetime, timezone, timedelta
from decimal import Decimal

from .common import cfg, dec, fmt, shift, usd

ZERO = Decimal(0)
OWNERS = ('amal', 'islam')
METRICS = {'hours': 'Часы сбора', 'starts': 'Запуски', 'responses': 'Ответы в боте',
           'uploads': 'Загруженные часы', 'tasks': 'Закрытые задачи'}
TAGS = {'salary': 'Зарплата', 'payAdvance': 'Аванс', 'site': 'Локация', 'agent': 'Агент',
        'withdraw': 'Снятие', 'tax': 'Налог', 'fuel': 'Бензин', 'food': 'Питание',
        'travel': 'Транспорт', 'car': 'Машина', 'rent': 'Аренда', 'other': 'Платёж'}
LOCAL = timezone(timedelta(hours=5))


def _refs(*rows):
    return list(dict.fromkeys(r['id'] for r in rows if r and r.get('id')))


def _section(name, rows, hint='', chart='', *series):
    result = {'title': name, 'hint': hint, 'rows': rows}
    if chart:
        result.update(chart=chart, series=list(series))
    return result


def _add_month(day, count):
    """Calculate from the original date, so Jan 31 -> Feb 28 -> Mar 31."""
    x = date.fromisoformat(day)
    y, m = divmod(x.year * 12 + x.month - 1 + count, 12)
    return date(y, m + 1, min(x.day, calendar.monthrange(y, m + 1)[1])).isoformat()


def _day(day):
    try:
        return date.fromisoformat(day).isoformat() == day
    except (ValueError, TypeError):
        return False


def _as_usd(d, value, currency):
    return None if value is None else usd({'amount': str(value), 'currency': currency}, d)


def _amount_in(d, row, currency):
    """Keep the original unit until presentation. No conversion unless needed."""
    if currency == row.get('currency'):
        return dec(row.get('amount'))
    amount = usd(row, d)
    if currency == 'USD' or amount is None:
        return amount
    rate = dec(row.get('rate')) or dec(cfg(d).get('rate'))
    return amount * rate if rate else None


def _remaining(d, row, payments):
    result = dec(row.get('amount'))
    for p in payments:
        amount = _amount_in(d, p, row.get('currency'))
        if amount is None or result is None:
            return None
        result -= amount
    return result


def _doc_kind(r):
    return r.get('kind') or 'hours'


def _episode_ids(inv):
    return [i.strip() for i in (inv.get('episodeIds') or '').split(',') if i.strip()]


def _receipt_lines(d, inv):
    return [t for t in d.get('tx', []) if t.get('invoiceId') == inv.get('id') and inv.get('id')]


def _accepted(d, order, start, end):
    cards = {c['id']: c for c in d.get('cards', []) if c.get('order') == order}
    return [(e, cards[e['cardId']]) for e in d.get('episodes', [])
            if e.get('status') == 'accepted' and e.get('cardId') in cards
            and start <= e.get('date', '') <= end and dec(e.get('hours'), ZERO) > ZERO]


def _order(d, name):
    return next((o for o in d.get('orders', []) if o.get('name') == name), {})


def invoice_draft(d, order, start, end, number, today):
    """Bill unclaimed acceptances only. Scope by Encord acceptance date, not capture date."""
    if not all(_day(x) for x in (start, end, today)) or start > end:
        raise ValueError('Проверьте даты периода инвойса.')
    rate = dec(_order(d, order).get('sow'))
    if not order or rate is None or rate <= 0:
        raise ValueError('Укажите в заказе согласованную ставку SOW за принятый час.')
    number = str(number or '').strip()
    if not number or any(r.get('number', '').strip().casefold() == number.casefold()
                         for r in d.get('invoices', [])):
        raise ValueError('Укажите уникальный номер инвойса.')
    used = {i for r in d.get('invoices', []) for i in _episode_ids(r)}
    end = min(end, today)
    entries = [e for e, c in _accepted(d, order, start, end) if e['id'] not in used]
    if not entries:
        raise ValueError('Нет новых принятых эпизодов за этот период. Проверьте привязку карт к заказу.')
    hours = sum(dec(e['hours']) for e in entries)
    return {'order': order, 'number': number, 'date': today, 'start': start, 'end': end,
            'hours': format(hours, 'f'), 'sow': format(rate, 'f'), 'amount': fmt(hours * rate),
            'currency': 'USD', 'due': shift(today, int(cfg(d)['invoiceDays'])),
            'status': 'issued', 'kind': 'hours', 'episodeIds': ','.join(e['id'] for e in entries)}


def invoice_print(d, invoiceId):
    inv = next((x for x in d.get('invoices', []) if x.get('id') == invoiceId), None)
    if not inv:
        raise ValueError('Инвойс не найден.')
    conf, order = cfg(d), _order(d, inv.get('order'))
    if not conf.get('company') or not conf.get('details') or not order.get('client'):
        raise ValueError('Для печати заполните название и реквизиты компании, а также клиента в заказе.')
    refs = _refs(inv, order, *d.get('settings', []))
    result = [_section('Инвойс № ' + inv['number'], [{
        'Исполнитель': conf['company'], 'Клиент': order['client'], 'Заказ': inv['order'],
        'Дата': inv['date'], 'Оплатить до': inv.get('due'), 'Реквизиты': conf['details'], 'refs': refs}])]
    lines = []
    if _doc_kind(inv) == 'hours':
        ids = set(_episode_ids(inv))
        lines = [{'Эпизод': e.get('episode'), 'Приёмка': e.get('date'), 'Локация': c.get('location'),
                  'Карта': c.get('card'), 'Часы': e.get('hours'), 'refs': _refs(e, c)}
                 for e, c in _accepted(d, inv['order'], inv['start'], inv['end']) if e['id'] in ids]
        row = {'Услуга': 'Сбор данных', 'Период': inv['start'] + ' — ' + inv['end'],
               'Принято, ч': inv['hours'], 'SOW за час, $': inv['sow']}
    else:
        row = {'Основание': inv.get('note') or 'Предоплата по заказу'}
    row.update({'К оплате': inv['amount'] + ' ' + inv['currency'], 'refs': _refs(inv)})
    result.append(_section('Расчёт', [row]))
    if lines:
        result.append(_section('Основание для сверки', lines))
    return result


def _invoices(d, today):
    rows, incoming = [], []
    for x in sorted(d.get('invoices', []), key=lambda i: i.get('due', '')):
        if x.get('date', '') > today:
            continue
        payments = [t for t in _receipt_lines(d, x) if t.get('date', '') <= today]
        left = _remaining(d, x, payments)
        due = x.get('due', '')
        overdue = bool(due and due < today)
        status = {'issued': 'Выставлен', 'waiting': 'Ждём оплату', 'paid': 'Оплачен, ждём проводку',
                  'booked': 'Разнесён'}.get(x.get('status'), 'Выставлен')
        if left is not None and left <= ZERO:
            status = 'Разнесён' if left == ZERO else 'Переплата клиента'
        elif x.get('status') != 'paid':
            if overdue:
                status = 'Просрочен'
            elif payments:
                status = 'Частичная оплата'
        refs = _refs(x, *payments) + _episode_ids(x)
        open_ = x.get('status') not in ('paid', 'booked') and (left is None or left > ZERO)
        amount = fmt(_as_usd(d, left, x.get('currency')))
        rows.append({'Инвойс': x.get('number'), 'Заказ': x.get('order'), 'До': due, 'Статус': status,
                     'Часы': x.get('hours'), 'Счёт, $': fmt(usd(x, d)), 'Не разнесено, $': amount,
                     'level': 'red' if (open_ and overdue or left is not None and left < 0)
                     else ('yellow' if x.get('status') == 'paid' and left else ''), 'refs': refs})
        if open_:
            incoming.append({'Контрагент': _order(d, x['order']).get('client') or x['order'],
                             'Основание': 'Инвойс № ' + x['number'], 'Срок': due, 'Нам должны, $': amount,
                             'level': 'red' if overdue else '', 'refs': refs})
        elif left is not None and left < 0:
            incoming.append({'Контрагент': _order(d, x['order']).get('client') or x['order'],
                             'Основание': 'Переплата по счёту № ' + x['number'], 'Срок': None,
                             'Мы должны, $': fmt(_as_usd(d, -left, x.get('currency'))),
                             'level': 'yellow', 'refs': refs})
    return [_section('Счета клиентам', rows, 'Период определяет дата приёмки. В полном расчёте участвуют только поступления из учёта.',
                     'bar', 'Счёт, $', 'Не разнесено, $')], incoming


def _occurrence(item, key, n):
    value = item.get(key)
    if not value or not n:
        return value
    return (_add_month(value, n) if item['repeat'] == 'monthly' else shift(value, n * 7))


def _index(item, day):
    """Position of latest scheduled date up to day, clamped at first occurrence."""
    base = item['date']
    if day <= base:
        return 0
    if item.get('repeat') == 'weekly':
        return (date.fromisoformat(day) - date.fromisoformat(base)).days // 7
    if item.get('repeat') == 'monthly':
        n = (int(day[:4]) - int(base[:4])) * 12 + int(day[5:7]) - int(base[5:7])
        return n - (_occurrence(item, 'date', n) > day)
    return 0


def _exceptions(item):
    """Exceptions use nominal occurrence dates. Changing one must not shift the series."""
    raw = item.get('exceptions')
    if not raw:
        return {}
    def unique(pairs):
        mapping = dict(pairs)
        if len(mapping) != len(pairs):
            raise ValueError('Одно вхождение платежа нельзя переносить дважды в одной записи.')
        return mapping
    try:
        values = json.loads(raw, object_pairs_hook=unique)
    except (json.JSONDecodeError, TypeError, RecursionError) as exc:
        raise ValueError('Проверьте список переносов платежа.') from exc
    if not isinstance(values, dict):
        raise ValueError('Ожидались даты переносов платежа.')
    for original, target in values.items():
        if (not _day(original) or not '1900' <= original[:4] <= '2199'
                or _occurrence(item, 'date', _index(item, original)) != original):
            raise ValueError('Дата переноса отсутствует в графике платежа.')
        if target != 'skip' and not (_day(target) and '1900' <= target[:4] <= '2199'):
            raise ValueError('Укажите корректную новую дату платежа.')
    return values


def _calendar_position(item, tx):
    # A payment may arrive early/late. Explicit period binds to nominal terms.
    if item.get('periodFrom') and tx.get('periodFrom'):
        return _index(dict(item, date=item['periodFrom']), tx['periodFrom'])
    if item.get('tag') == 'salary' and item.get('repeat') == 'monthly' and tx.get('periodFrom'):
        return _index(item, shift(_add_month(tx['periodFrom'][:7] + '-01', 2), -1))
    return _index(item, tx.get('periodFrom') or tx['date'])


def calendar_due(d, start, end):
    """Project unpaid occurrences, reducing only that payment's own period."""
    by_id = defaultdict(list)
    for tx in d.get('tx', []):
        if tx.get('calendarId'):
            by_id[tx['calendarId']].append(tx)
    result = []
    for item in d.get('calendar', []):
        if not item.get('date'):
            continue
        exceptions = _exceptions(item)
        paid = defaultdict(list)
        for tx in by_id[item['id']]:
            paid[_calendar_position(item, tx)].append(tx)
        positions = set(range(_index(item, start), _index(item, end) + 1))
        positions.update(_index(item, k) for k, v in exceptions.items() if v != 'skip' and start <= v <= end)
        for n in sorted(positions):
            if not n and item.get('status') in ('paid', 'skip'):
                continue
            original = _occurrence(item, 'date', n)
            when = exceptions.get(original, original)
            if when == 'skip' or not start <= when <= end:
                continue
            row = dict(item, date=when, status='open')
            if original != when:
                row['originalDate'] = original
            for key in ('periodFrom', 'periodTo'):
                if item.get(key):
                    row[key] = _occurrence(item, key, n)
            if paid[n]:
                amount = _remaining(d, item, paid[n])
                if amount is not None and amount <= 0:
                    continue
                row['amount'] = fmt(amount)
            row['refs'] = _refs(item, *paid[n])
            result.append(row)
    return sorted(result, key=lambda r: r['date'])


def _metric(d, employee, today):
    """Never substitute delivery, shifts, or elapsed calendar time for measured KPI."""
    metric, name, month = employee.get('metric'), employee.get('person'), employee.get('month')
    given = dec(employee.get('actual'))
    if given is not None:
        return given, [], 'Подтверждено вручную'
    if metric == 'uploads':
        rows = [c for c in d.get('cards', []) if c.get('uploader') == name
                and (c.get('uploaded') or '').startswith(month) and c['uploaded'] <= today]
        values = [dec(c.get('uploadHours')) for c in rows]
        return (sum(values) if values and None not in values else None), rows, 'Карты загрузки'
    if metric == 'hours' and dec(employee.get('hours')) is None:
        rows = [c for c in d.get('cards', []) if c.get('operator') == name
                and (c.get('date') or '').startswith(month) and c['date'] <= today]
        total = ZERO
        for c in rows:
            gb = dec(c.get('gb'))
            norm = dec(cfg(d).get({'old': 'oldGb', 'new': 'newGb'}.get(c.get('model'))))
            if gb is None or not norm:
                return None, rows, 'Уточните объём и норму карты'
            total += gb / norm
        return (total if rows else None), rows, ('Карты оператора' if rows else '')
    if metric in METRICS:
        return dec(employee.get(metric)), [], employee.get('source') or ('Карточка сотрудника' if employee.get(metric) else '')
    return None, [], ''


def _pay_month(tx):
    when = tx.get('periodFrom') or tx.get('date') or ''
    if not when:
        return ''
    if tx.get('tag') == 'salary' and not tx.get('periodFrom'):
        return _add_month(when, -1)[:7]
    return when[:7]


def _advances(d, today):
    """Resolve cash attribution without paying/reporting the same amount twice."""
    booked, index = set(), defaultdict(list)
    for tx in d.get('tx', []):
        if tx.get('date', '') > today:
            continue
        if tx.get('tag') not in ('payAdvance', 'salary') or tx.get('kind') != 'expense':
            continue
        index[(tx.get('person'), _pay_month(tx))].append(tx)
        booked.add(tx.get('id'))
    for r in d.get('requests', []):
        if (r.get('kind') == 'report' and r.get('payment') == 'payAdvance'
                and r.get('date', '') <= today and r.get('txId') not in booked):
            index[(r.get('person'), _pay_month(r))].append(r)
    return index


def _payroll(d, today):
    payouts = _advances(d, today)
    result = []
    for p in d.get('payroll', []):
        if p.get('hired') == 'no':
            continue
        month, currency = p['month'], p['currency']
        entries = payouts[(p['person'], month)]
        advances = [r for r in entries if r.get('tag') != 'salary']
        salary_paid = [r for r in entries if r.get('tag') == 'salary']
        actual, sources, origin = _metric(d, p, today)
        target, cap = dec(p.get('target')), dec(p.get('bonus'))
        ratio = actual / target if target and actual is not None else None
        bonus = (dec(fmt(min(ratio, Decimal(1)) * cap)) if ratio is not None and cap is not None
                 else None if cap else ZERO)
        salary, cut = dec(p.get('salary')), dec(p.get('deductions'), ZERO)
        net = salary + bonus - cut if salary is not None and bonus is not None else None
        outstanding = _remaining(d, {'currency': currency, 'amount': net}, entries)
        paid = _remaining(d, {'currency': currency, 'amount': '0'}, advances)
        settled = _remaining(d, {'currency': currency, 'amount': '0'}, salary_paid)
        n = int(p.get('payDay') or cfg(d)['payDay'])
        next_day = _add_month(month + '-01', 1)
        due = next_day[:8] + str(min(n, calendar.monthrange(int(next_day[:4]), int(next_day[5:7]))[1])).zfill(2)
        result.append(dict(person=p['person'], month=month, date=due, currency=currency,
                           amount=fmt(outstanding), refs=_refs(p, *entries, *sources, *d.get('settings', [])),
                           pay=p, origin=origin, actual=actual, ratio=ratio, earned=bonus,
                           advances=None if paid is None else -paid,
                           settled=None if settled is None else -settled))
    return result


def payroll_due(d, today):
    return [{k: row[k] for k in ('person', 'date', 'amount', 'currency', 'refs', 'month')}
            for row in _payroll(d, today) if row['amount'] is None or dec(row['amount']) > ZERO]


def _pay_report(d, today, month):
    rows, metrics, debts, upcoming = [], [], [], []
    for p in _payroll(d, today):
        src, who, when, refs = p['pay'], p['person'], p['date'], p['refs']
        def val(x):
            return fmt(_as_usd(d, dec(x), p['currency']))
        left, amount = dec(p['amount']), val(p['amount'])
        if left is not None and left != ZERO:
            plus = bool(left > ZERO)
            debts.append({'Кому': who, 'Основание': 'Расчёт за ' + p['month'], 'Срок': when,
                          ('Мы должны, $' if plus else 'Нам должны, $'): val(abs(left)),
                          'level': 'red' if plus and when < today else '', 'refs': refs})
        if left is None or left > ZERO:
            upcoming.append({'Платёж': 'Зарплата за ' + p['month'], 'Дата': when,
                             'Кому': who, 'Сумма, $': amount, 'Период с': p['month'] + '-01', 'refs': refs})
        if p['month'] != month:
            continue
        rows.append({'Сотрудник': who, 'Выплата': when, 'Оклад, $': val(src.get('salary')),
                     'Авансы, $': val(p['advances']), 'Вычеты, $': val(src.get('deductions')),
                     'Премия, $': val(p['earned']), 'Выдано зарплаты, $': val(p['settled']),
                     'Остаток, $': amount, 'refs': refs, 'level': 'yellow' if left is None else ''})
        metrics.append({'Сотрудник': who, 'Должность': src.get('role'),
                        'KPI': METRICS.get(src.get('metric')), 'Цель': src.get('target'),
                        'Факт': fmt(p['actual']), 'Выполнение, %': fmt(p['ratio'] * 100 if p['ratio'] is not None else None),
                        'Предел, $': val(src.get('bonus')), 'Источник': p['origin'] or None,
                        'refs': refs, 'level': 'yellow' if p['actual'] is None and src.get('metric') else ''})
    covered = {(p['person'], p['month']) for p in d.get('payroll', []) if p.get('hired') != 'no'}
    for (person, period), entries in _advances(d, today).items():
        if (person, period) in covered:
            continue
        advances = [r for r in entries if r.get('tag') != 'salary']
        if advances:
            raw = [usd(r, d) for r in advances]
            debts.append({'Кому': person, 'Основание': 'Аванс без ведомости за ' + period,
                          'Нам должны, $': fmt(sum(raw)) if None not in raw else None,
                          'Срок': None, 'refs': _refs(*advances), 'level': 'yellow'})
    return [_section('Ведомость за ' + month, rows,
                     'Срок выплаты в следующем месяце. Аванс, потраченный на поле, вычитаем один раз. Отрицательный остаток означает переплату.',
                     'bar', 'Остаток, $', 'Авансы, $', 'Премия, $'),
            _section('Показатели по должностям', metrics,
                     'Премия пропорциональна выполнению цели до 100%. При неизвестном факте и заданной премии итог требует сверки.',
                     'bar', 'Выполнение, %')], debts, upcoming


def _debt_rows(d, today, role):
    rows, upcoming = [], []
    links = defaultdict(list)
    for t in d.get('tx', []):
        if t.get('debtId') and t.get('date', '') <= today:
            links[t['debtId']].append(t)
    for r in d.get('debts', []):
        is_owner = role in OWNERS
        if not is_owner and (role != 'timur' or r.get('field') != 'yes'):
            continue
        outbound = r.get('direction') == 'out'
        entries = links[r['id']]
        amount = _remaining(d, r, entries)
        if amount is not None and not amount:
            continue
        # A payment exceeding the debt flips its direction; never hide excess.
        if amount is not None and amount < ZERO:
            outbound, amount = not outbound, -amount
        display = fmt(_as_usd(d, amount, r.get('currency')))
        due, who = r.get('date'), r.get('person')
        text = r.get('category') if is_owner else 'Полевая касса'
        refs = _refs(r, *entries)
        rows.append({'Кому' if outbound else 'Кто': who, 'Основание': text, 'Срок': due,
                     'Мы должны, $' if outbound else 'Нам должны, $': display, 'refs': refs,
                     'level': 'red' if due and due < today else ''})
        if outbound and due:
            upcoming.append({'Платёж': text, 'Дата': due, 'Кому': who, 'Сумма, $': display, 'refs': refs})
    return rows, upcoming


def calendar_start(d, today):
    moved = [v for r in d.get('calendar', []) for v in _exceptions(r).values() if v != 'skip']
    return min([r['date'] for r in d.get('calendar', []) if r.get('date')] + moved + [today])


def scheduled_salaries(d, until, due):
    """Match nominal pay periods even after moving payments across months."""
    named_salaries = {
        (c.get('person'), _pay_month(dict(c, date=c.get('originalDate', c['date']))))
        for c in due if c.get('tag') == 'salary'
    }
    # A user may have postponed or skipped this month's explicit salary occurrence.
    # Suppress the automatic pay-day reminder but keep the actual debt in payroll.
    for c in d.get('calendar', []):
        if c.get('tag') != 'salary' or not c.get('person'):
            continue
        for n in range(_index(c, until) + 1):
            nominal = _occurrence(c, 'date', n)
            period = _occurrence(c, 'periodFrom', n)
            named_salaries.add((c['person'], (period or _add_month(nominal, -1))[:7]))
    return named_salaries


def _calendar(d, today, role, upcoming):
    until = shift(today, 7)
    due = calendar_due(d, calendar_start(d, today), until)
    named_salaries = scheduled_salaries(d, until, due)
    items = []
    dated = []
    for c in due:
        if role == 'timur' and (c.get('field') != 'yes' or c.get('tag') in ('salary', 'payAdvance', 'tax', 'agent')):
            continue
        if role == 'otabek' and c.get('tag') not in ('withdraw', 'tax'):
            continue
        if c.get('tag') == 'salary':
            period = _pay_month(dict(c, date=c.get('originalDate', c['date'])))
        text = TAGS.get(c.get('tag'), 'Платёж')
        if role in OWNERS and c.get('note'):
            text = c['note']
        row = {'Платёж': text, 'Дата': c['date'], 'Кому': c.get('person') or c.get('location'),
               'Сумма, $': fmt(usd(c, d)), 'refs': c['refs']}
        if c.get('originalDate'):
            row['Исходная дата'] = c['originalDate']
        if c.get('periodFrom'):
            row['Период с'] = c['periodFrom']
        elif c.get('tag') == 'salary' and c.get('repeat') != 'weekly':
            row['Период с'] = period + '-01'
        items.append(row)
        if c.get('tag') in ('car', 'rent'):
            dated.append({'Кому': row['Кому'], 'Основание': text, 'Срок': c['date'],
                          'Мы должны, $': row['Сумма, $'], 'refs': c['refs']})
    for r in upcoming:
        if r['Дата'] > until:
            continue
        if r['Платёж'] and r['Платёж'].startswith('Зарплата за ') and (r['Кому'], r['Платёж'][-7:]) in named_salaries:
            continue
        items.append(r)
    items.sort(key=lambda r: r['Дата'])
    late = [dict(r, level='red') for r in items if r['Дата'] < today]
    return [_section('К оплате сегодня', [r for r in items if r['Дата'] == today],
                     'Включены неоплаченные остатки текущего дня.', 'bar', 'Сумма, $'),
            _section('Ближайшие семь дней', [r for r in items if r['Дата'] > today],
                     'Со следующего дня по ' + until + ' включительно.', 'bar', 'Сумма, $'),
            _section('Просрочено', late)], dated


def _debt_history(d, today):
    """Month-end balances of dated obligations only, rebuilding from linked cash flows.

    A paid invoice without a dated settlement cannot be placed in historical balances.
    An unknown settlement date is not inferred from its issue date or due date.
    """
    documents = {r['id']: r for r in d.get('debts', []) if r.get('date') and r['date'] <= today}
    bills = {r['id']: r for r in d.get('invoices', []) if r.get('date') and r['date'] <= today}
    documents.update(bills)
    if not documents:
        return []
    movements = defaultdict(list)
    for row in d.get('tx', []):
        if not row.get('date') or row['date'] > today:
            continue
        for link in ('invoiceId', 'debtId'):
            if row.get(link) in documents:
                movements[row[link]].append(row)
    unknown = {r['id'] for r in bills.values() if r.get('status') in ('paid', 'booked')
               and fmt(_remaining(d, r, movements[r['id']])) != '0.00'}
    first = min(r['date'] for r in documents.values())
    boundary = today[:7] + '-01'
    series = []
    for i in range(-11, 1):
        end = shift(_add_month(boundary, i + 1), -1) if i else today
        if end < first:
            continue
        totals, refs = [ZERO, ZERO], []
        for key, doc in documents.items():
            if doc['date'] > end:
                continue
            linked = [tx for tx in movements[key] if tx['date'] <= end]
            amount = _remaining(d, doc, linked)
            incoming = key in bills or doc.get('direction') == 'in'
            if amount is not None and amount < 0:
                incoming = not incoming
                amount = -amount
            value = _as_usd(d, amount, doc.get('currency'))
            if value is None or key in unknown:
                totals[incoming] = None
            elif totals[incoming] is not None:
                totals[incoming] += value
            if value != ZERO or any(t['date'][:7] == end[:7] for t in linked):
                refs += _refs(doc, *linked)
        series.append({'На дату': end, 'Мы должны, $': fmt(totals[0]),
                       'Нам должны, $': fmt(totals[1]), 'refs': list(dict.fromkeys(refs))})
    hint = ('Инвойсы учтены с даты выставления, обязательства с указанной даты. '
            'Погашения определяем по привязанным операциям. Ведомости и расчёты по точкам показаны отдельно.')
    if unknown:
        hint += ' Есть оплаченные счета без полной проводки. Уточните дату и сумму поступлений.'
    return [_section('Долги и инвойсы по месяцам', series, hint, 'line', 'Мы должны, $', 'Нам должны, $')]


def _debt_sections(rows):
    out = [r for r in rows if 'Мы должны, $' in r]
    incoming = [r for r in rows if 'Нам должны, $' in r]
    days = defaultdict(list)
    for r in rows:
        if r.get('Срок'):
            days[r['Срок']].append(r)
    timeline = []
    for day, items in sorted(days.items()):
        row = {'Срок': day}
        for key in ('Мы должны, $', 'Нам должны, $'):
            amounts = [dec(r[key]) for r in items if key in r]
            row[key] = fmt(sum(amounts, ZERO)) if None not in amounts else None
        row['refs'] = list(dict.fromkeys(i for item in items for i in item['refs']))
        timeline.append(row)
    return [_section('Мы должны', out, 'Открытые долги, ведомости и платежи за аренду или машины на ближайшие семь дней.'),
            _section('Нам должны', incoming),
            _section('Остатки по срокам', timeline,
                     'Распределение открытых сумм со сроком платежа. Расчёты по точкам и агентам приведены отдельно.',
                     'bar', 'Мы должны, $', 'Нам должны, $')]


def operations(d, today, role, month='', site_data=None):
    """Site and agent ledgers are appended once by the calling layer."""
    pages = {}
    if role not in (*OWNERS, 'timur', 'otabek'):
        return {'pages': {}, 'debts': []}
    debts, upcoming = _debt_rows(d, today, role)
    if role in OWNERS:
        pages['invoices'], incoming = _invoices(d, today)
        pages['payroll'], staff, paydays = _pay_report(d, today, month or today[:7])
        debts.extend(incoming)
        debts.extend(staff)
        upcoming.extend(paydays)
    pages['calendar'], dated = _calendar(d, today, role, upcoming)
    if role != 'otabek':
        debts.extend(dated)
        pages['debts'] = _debt_sections(debts)
        if role in OWNERS:
            pages['debts'].extend(_debt_history(d, today))
    return {'pages': pages, 'debts': debts}


def _validate_invoices(d):
    numbers, claimed = set(), set()
    for r in d.get('invoices', []):
        key = (r.get('number') or '').strip().casefold()
        if not key or key in numbers:
            raise ValueError('Номер инвойса должен быть уникальным.')
        numbers.add(key)
        if not _day(r.get('date')) or not _day(r.get('due')) or r['due'] < r['date']:
            raise ValueError('Укажите даты выставления и срока оплаты инвойса.')
        if not _order(d, r.get('order')):
            raise ValueError('Привяжите инвойс к заказу.')
        if dec(r.get('amount'), ZERO) <= ZERO:
            raise ValueError('Проверьте сумму инвойса.')
        if _doc_kind(r) == 'hours':
            if not _day(r.get('start')) or not _day(r.get('end')) or r['start'] > r['end']:
                raise ValueError('Укажите период приёмки в инвойсе.')
            ids = _episode_ids(r)
            if not ids or len(set(ids)) != len(ids) or claimed.intersection(ids):
                raise ValueError('Сформируйте инвойс по уникальным принятым эпизодам без повторов.')
            claimed.update(ids)
            proof = {e['id']: dec(e['hours']) for e, c in _accepted(d, r['order'], r['start'], min(r['end'], r['date']))}
            if not set(ids).issubset(proof):
                raise ValueError('Эпизоды инвойса не соответствуют заказу, периоду или приёмке Encord.')
            hours, rate = sum(proof[i] for i in ids), dec(r.get('sow'))
            if hours != dec(r.get('hours')) or not rate or rate <= 0 or r.get('currency') != 'USD':
                raise ValueError('Проверьте ставку SOW и принятые часы по инвойсу.')
            if dec(fmt(hours * rate)) != dec(r['amount']):
                raise ValueError('Инвойс должен совпадать с произведением принятых часов и ставки SOW.')
        elif _episode_ids(r):
            raise ValueError('Предоплата не резервирует эпизоды.')
        payments = _receipt_lines(d, r)
        if any(p.get('kind') != 'income' or (p.get('order') and p['order'] != r.get('order'))
               for p in payments):
            raise ValueError('К инвойсу привязывают только поступления того же заказа.')
        if r.get('status') == 'booked' and fmt(_remaining(d, r, payments)) != '0.00':
            raise ValueError('Для статуса «Разнесён» нужны поступления на всю сумму инвойса.')


def validate_operations(d):
    _validate_invoices(d)
    seen = set()
    for r in d.get('payroll', []):
        key = (r.get('month'), (r.get('person') or '').strip().casefold())
        if not key[1] or not _day((key[0] or '') + '-01') or key in seen:
            raise ValueError('Проверьте сотрудника и месяц. На месяц доступна одна ведомость сотрудника.')
        seen.add(key)
        if r.get('payDay') and not 1 <= int(r['payDay']) <= 31:
            raise ValueError('День выплаты должен быть от 1 до 31.')
        if dec(r.get('bonus'), ZERO) > ZERO and (not r.get('metric') or dec(r.get('target'), ZERO) <= ZERO):
            raise ValueError('Для премии укажите показатель и положительную цель.')
        if dec(r.get('actual')) is not None and not (r.get('note') or '').strip():
            raise ValueError('Для ручного факта KPI укажите основание в описании.')
        if any(dec(r.get(k), ZERO) < ZERO for k in ('target', 'bonus', 'actual', 'salary', 'deductions')):
            raise ValueError('Выплаты, цели, факт и удержания должны быть неотрицательными.')
    for c in d.get('calendar', []):
        _exceptions(c)
        if c.get('status') == 'paid':
            linked = [t for t in d.get('tx', []) if t.get('calendarId') == c['id']
                      and _calendar_position(c, t) == 0]
            if not linked or fmt(_remaining(d, c, linked)) != '0.00':
                raise ValueError('Для статуса «Оплачено» нужна подтверждённая операция на всю сумму за этот период.')
        if c.get('periodFrom') and c.get('periodTo') and c['periodTo'] < c['periodFrom']:
            raise ValueError('Проверьте период платежа.')
    for key, table in (('debtId', 'debts'), ('invoiceId', 'invoices'), ('calendarId', 'calendar')):
        targets = {r['id']: r for r in d.get(table, [])}
        for tx in d.get('tx', []):
            if not tx.get(key):
                continue
            target = targets.get(tx[key])
            if not target:
                raise ValueError('Проверьте привязку операции к исходной записи.')
            if key == 'debtId' and tx.get('kind') != ('income' if target.get('direction') == 'in' else 'expense'):
                raise ValueError('Направление операции не соответствует долгу.')
            if key == 'calendarId':
                withdraw = target.get('tag') == 'withdraw'
                valid = ('transfer',) if withdraw else ('expense', 'bom', 'personal')
                if tx.get('kind') not in valid:
                    raise ValueError('Направление операции не соответствует платежу в календаре.')
                if target.get('tag') in ('salary', 'payAdvance', 'withdraw') and target['tag'] != tx.get('tag'):
                    raise ValueError('Укажите вид выплаты из календаря.')
                if target.get('tag') in ('salary','payAdvance') and tx.get('person') != target.get('person'):
                    raise ValueError('Сотрудник в календаре и в операции должен совпадать.')


def _time_month(stamp):
    try:
        return datetime.fromtimestamp(int(stamp) / 1000, LOCAL).strftime('%Y-%m')
    except (ValueError, TypeError, OSError, OverflowError):
        return ''


def _hr_facts(db, month):
    facts = defaultdict(lambda: defaultdict(int))
    for run in db.get('runs15', []):
        if run.get('approved16') or not (run.get('date') or '').startswith(month + '-'):
            continue
        seen = set()
        for e in run.get('events', []):
            if e.get('scope') and e['scope'] != run.get('id'):
                continue
            if e.get('source') == 'demo' or not e.get('personId'):
                continue
            key = (e.get('jobId'), e.get('personId'), e.get('type'))
            if key in seen:
                continue
            seen.add(key)
            person = facts[e['personId']]
            if e.get('source') == 'telegram':
                person['responses'] += 1
            if e.get('type') == 'start':
                person['starts'] += 1
        for j in run.get('jobs', []):
            crew, actual = j.get('crew'), dec(j.get('actual'))
            if j.get('state') != 'done' or not crew or actual is None:
                continue
            cents = int(actual * 100)
            for i, member in enumerate(crew):
                facts[member['personId']]['hours'] += cents // len(crew) + int(i < cents % len(crew))
    for t in (db.get('tasks25') or {}).get('rows', []):
        if t.get('kind') != 'human':
            continue
        closed = ''
        for mark in t.get('marks31', []):
            if mark.get('observed') or not mark.get('personId'):
                continue
            if _time_month(mark.get('at')) > month:
                continue
            if mark.get('stage') != 'done':
                closed = ''
            elif _time_month(mark.get('at')) == month and not closed:
                closed = mark['personId']
            if mark.get('source') == 'telegram' and _time_month(mark.get('at')) == month:
                facts[mark['personId']]['responses'] += 1
        if closed:
            facts[closed]['tasks'] += 1
    return facts


def workspace_inputs(workspace_data, month=''):
    """Build candidate rows from the live dispatcher snapshot. No assumed wages or vacancies."""
    month = month or datetime.now(LOCAL).strftime('%Y-%m')
    result = {'plans': [], 'payroll': []}
    data = workspace_data.get('data') or workspace_data
    db = data.get('db') or data
    if db.get('training16'):
        return result
    orders = {o['id']: o.get('name') for o in db.get('orders', [])}
    operators_by_day = defaultdict(set)
    for run in sorted(db.get('runs15', []), key=lambda r: (r.get('date', ''), r.get('id', ''))):
        when, order = run.get('date'), orders.get(run.get('orderId'))
        if not order or not _day(when):
            continue
        for j in run.get('jobs', []):
            if j.get('state') in ('issue', 'cancelled') or not j.get('name') or dec(j.get('hours')) is None:
                continue
            people = {p['personId'] for p in j.get('crew', []) if p.get('personId')}
            added = people.difference(operators_by_day[when])
            operators_by_day[when].update(people)
            result['plans'].append({'order': order, 'location': j['name'], 'date': when,
                                    'hours': str(j['hours']), 'people': str(len(added)) if people else '',
                                    'source': 'Поле · ' + run['id'] + ' · ' + j['id']})
    measured = _hr_facts(db, month)
    recorded = {r['id']: r for r in db.get('payroll21', []) if r.get('month') == month}
    for p in db.get('people', []):
        if not p.get('name') or p.get('vacancy') or p.get('hired') in ('no', False):
            continue
        pay = p.get('pay') or {}
        dates = sorted(k for k, r in pay.items() if 'salary' in r)
        values = [pay[k]['salary'] for k in dates if k <= month]
        salary = values[-1] if values else None if dates else p.get('salary')
        record = recorded.get(p['id'], {})
        profile = record.get('snapshot') or record.get('input') or {}
        salary = profile.get('salary', salary)
        if dec(salary) is None:
            continue
        role = p.get('position') or ('Сотрудник' if p.get('operator') is False else 'Оператор')
        row = {'person': p['name'], 'month': month, 'salary': str(salary), 'currency': 'USD',
               'role': role, 'hired': 'yes', 'source': 'Команда · ' + p['id'] + ' · ' + month}
        if dec(profile.get('deduction')) is not None:
            row['deductions'] = str(profile['deduction'])
        for key, value in measured[p['id']].items():
            row[key] = fmt(Decimal(value) / 100) if key == 'hours' else str(value)
        result['payroll'].append(row)
    return result
