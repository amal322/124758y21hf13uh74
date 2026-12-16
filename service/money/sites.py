"""Read-only location subledger. All calculations use a date cutoff and Decimal.

The source of recording hours is a card, not an operator's declaration. Encord
episodes retire those hours once, per card. The financial unit of settlement
is one order at one site. Never carry a credit to another order or agent.
"""
from collections import defaultdict
from datetime import date
from decimal import Decimal as D
import re

from .common import cfg, dec, fmt, shift, usd

ZERO = D(0)
HUNDRED = D(100)
OWNERS = ('amal', 'islam')
MODELS = {'old': 'Старые', 'new': 'Новые'}


def _key(r):
    return (r.get('order') or '', r.get('location') or '')


def _sum(items):
    total = ZERO
    for x in items:
        if x is None:
            return None
        total += x
    return total


def _cash(value):
    return None if value is None else D(fmt(value))


def _card_name(r):
    return r.get('card') or ('Устройство ' + r['device'] if r.get('device') else 'Номер неизвестен')


def _records(d, name, cutoff):
    return [x for x in d.get(name, []) if x.get('date') and x['date'] <= cutoff]


def _refs(*groups):
    return list(dict.fromkeys(x['id'] for group in groups for x in group if x.get('id')))


def _section(title, rows, hint='', *series):
    result = {'title': title, 'rows': rows, 'hint': hint}
    if series:
        result.update(chart='bar', series=list(series))
    return result


def validate_sites(d):
    """Check stable identifiers and known facts. Missing attribution is actionable."""
    keys = set()
    for r in d.get('sites', []):
        key = tuple(v.strip().casefold() for v in _key(r))
        if key in keys:
            raise ValueError('Локация уже есть в этом заказе. Обновите её карточку.')
        keys.add(key)
        if dec(r.get('agentRate'), ZERO) < 0 or dec(r.get('payDays'), ZERO) < 0:
            raise ValueError('Проверьте ставку агента и срок доплаты.')
    ids, seen_cards, slots = {}, set(), set()
    for c in d.get('cards', []):
        uid = c['id']
        if uid in ids:
            raise ValueError('Повтор идентификатора карты.')
        ids[uid] = c
        if not c.get('date'):
            raise ValueError('Укажите дату съёмки.')
        dates = [c[k] for k in ('date', 'arrived', 'uploaded', 'submitted') if c.get(k)]
        if dates != sorted(dates):
            raise ValueError('Нарушен порядок дат съёмки, доставки, загрузки или сдачи.')
        if any(dec(c.get(k), ZERO) < 0 for k in ('gb', 'uploadHours', 'reportedHours', 'reportedDevices')):
            raise ValueError('Объём карты, часы и количество устройств не могут быть отрицательными.')
        if c.get('card'):
            k = (c['date'], c['card'].strip().casefold())
            if k in seen_cards:
                raise ValueError('Карта за этот день уже введена. Обновите её этапы в существующей строке.')
            seen_cards.add(k)
        elif c.get('device'):
            slot = (c['date'], c['device'].strip().casefold())
            if slot in slots:
                raise ValueError('Для второй карты устройства за день укажите её номер.')
            slots.add(slot)
    episodes, checked = set(), defaultdict(D)
    for e in d.get('episodes', []):
        c = ids.get(e.get('cardId'))
        if not c:
            raise ValueError('Привяжите эпизод Encord к существующей карте.')
        if not (e.get('episode') or '').strip() or e.get('status') not in ('accepted', 'rejected'):
            raise ValueError('Укажите номер и результат проверки эпизода Encord.')
        k = e['episode'].strip().casefold()
        if k in episodes:
            raise ValueError('Эпизод Encord повторяется. Исправьте существующую строку.')
        episodes.add(k)
        if not e.get('date') or e['date'] < (c.get('submitted') or c.get('uploaded') or c.get('arrived') or c['date']):
            raise ValueError('Проверка Encord не может предшествовать карте или её сдаче.')
        if dec(e.get('hours'), ZERO) <= 0:
            raise ValueError('Длительность эпизода должна быть положительной.')
        checked[c['id']] += dec(e['hours'])
        uploaded = dec(c.get('uploadHours'))
        if uploaded is not None and checked[c['id']] > uploaded:
            raise ValueError('Сумма часов проверки Encord превышает часы загрузки карты.')


class _Card:
    def __init__(self, r, episodes, today, settings):
        self.r = r
        self.eps = episodes
        self.refs = _refs([r], episodes)
        self.model = r.get('model') or ''
        self.date = r['date']
        self.arrived, self.uploaded, self.submitted = (
            r[k] if r.get(k) and r[k] <= today else None for k in ('arrived', 'uploaded', 'submitted'))
        self.norm = dec(settings.get(self.model + 'Gb')) if self.model in MODELS else None
        gb = dec(r.get('gb'))
        self.recorded = gb / self.norm if gb is not None and self.norm and self.norm > 0 else None
        self.upload = dec(r.get('uploadHours')) if self.uploaded else None
        self.sent = self.upload if self.submitted else None
        self.ok = _sum(dec(e['hours']) for e in episodes if e['status'] == 'accepted')
        self.bad = _sum(dec(e['hours']) for e in episodes if e['status'] == 'rejected')
        self.checked = self.ok + self.bad
        self.pending = None if self.recorded is None else max(ZERO, self.recorded - self.checked)

    def row(self):
        return {'Карта': _card_name(self.r), 'Локация': self.r.get('location'), 'Заказ': self.r.get('order'),
                'Съёмка': self.date, 'Записано, ч': fmt(self.recorded), 'В Ташкенте': self.arrived,
                'Загрузка': self.uploaded, 'Загружено, ч': fmt(self.upload), 'Сдача': self.submitted,
                'Сдано, ч': fmt(self.sent), 'Принято, ч': fmt(self.ok) if self.eps else None,
                'Брак, ч': fmt(self.bad) if self.eps else None,
                'Даты проверки': ', '.join(sorted(set(e['date'] for e in self.eps))) or None,
                'refs': self.refs}


def _settlements(d, today):
    """Recognize a field report once. Ambiguous pairings need human review."""
    tx = [t for t in _records(d, 'tx', today)
          if t.get('kind') == 'expense' and t.get('tag') in ('site', 'agent')]
    def identity(t):
        return (t.get('date'), t.get('location') or '', t.get('currency'), dec(t.get('amount')), t.get('tag'))

    by_id = {t['id']: t for t in tx}
    by_key = defaultdict(list)
    for t in tx:
        by_key[identity(t)].append(t)
    warnings = defaultdict(list)
    reports = []
    for r in _records(d, 'requests', today):
        if r.get('kind') != 'report' or r.get('tag') != 'site':
            continue
        if r.get('txId'):
            t = by_id.get(r['txId'])
            if not t or t.get('tag') != 'site' or t.get('location') != r.get('location') or (
                r.get('order') and r.get('order') != t.get('order')
            ) or _cash(usd(t, d)) != _cash(usd(r, d)):
                warnings[_key(r)].append(('Проверьте связь отчёта с выплатой в учёте.', _refs([r, t or {}])))
            continue
        matches = [t for t in by_key[identity(r)]
                   if not r.get('order') or not t.get('order') or t['order'] == r['order']]
        if matches:
            warnings[_key(r)].append(('Возможный дубль выплаты. Сверьте отчёты и привяжите их к операциям. '
                                       'Повтор исключён до сверки.', _refs([r], matches)))
            continue
        reports.append(r)
        by_key[identity(r)].append(r)
    return tx + reports, warnings


def _rollup(d, today):
    settings = cfg(d)
    site_rate = dec(settings['siteRate'])
    advance = dec(settings['advanceRate'])
    profiles = {_key(r): r for r in d.get('sites', [])}
    episodes, cards, pay = defaultdict(list), defaultdict(list), defaultdict(list)
    orphans, unmatched = [], []
    for e in _records(d, 'episodes', today):
        episodes[e['cardId']].append(e)
    for r in _records(d, 'cards', today):
        c = _Card(r, episodes[r['id']], today, settings)
        if not all(_key(r)) or not (r.get('card') or r.get('device')):
            orphans.append(c)
        else:
            cards[_key(r)].append(c)
    payments, warnings = _settlements(d, today)
    # The field form omits order. Only a single unambiguous site mapping can
    # be used for a field report. Never auto-assign a ledger entry.
    mappings = defaultdict(set)
    for o, l in profiles.keys() | cards.keys() | {_key(t) for t in payments}:
        if l and o:
            mappings[l].add(o)
    for r in payments:
        key = _key(r)
        if r.get('kind') == 'report' and not key[0] and len(mappings[key[1]]) == 1:
            key = (next(iter(mappings[key[1]])), key[1])
        if not all(key):
            unmatched.append(r)
            continue
        pay[key].append(r)
    keys = profiles.keys() | cards.keys() | pay.keys()
    out = {}
    for key in sorted(keys):
        order, loc = key
        group = cards[key]
        meta = profiles.get(key, {})
        tx = [r for r in pay[key] if r['tag'] == 'site']
        agents = [r for r in pay[key] if r['tag'] == 'agent']
        ok = _sum(c.ok for c in group)
        bad = _sum(c.bad for c in group)
        checked = ok + bad
        ratio = bad / checked if checked else None
        use_actual = checked and checked >= dec(settings['minHours'])
        defect = ratio if use_actual else dec(settings['defect']) / HUNDRED
        unit = (1 - defect) * advance
        pending = _sum(c.pending for c in group)
        approved = _cash(ok * site_rate)
        provisional = _cash(pending * unit) if pending is not None else None
        paid = _cash(_sum(usd(t, d) for t in tx))
        accrued = _sum([approved, provisional])
        balance = _cash(paid - accrued) if paid is not None and accrued is not None else None
        # Approved hours are settled first. Unallocated excess stays a credit.
        risk = min(max(ZERO, paid - approved), provisional) if balance is not None else None
        refs = _refs([meta], [c.r for c in group], [e for c in group for e in c.eps], tx, d.get('settings', []))
        issues = list(warnings[key]) + warnings.get(('', loc), [])
        for x in unmatched:
            if x.get('tag') == 'site' and x.get('location') == loc and not x.get('order'):
                issues.append(('Уточните заказ выплаты, чтобы зачесть её точке.', [x['id']]))
        out[key] = dict(meta=meta, cards=group, tx=tx, agents=agents, ok=ok, bad=bad,
                        checked=checked, ratio=ratio, actual=bool(use_actual), defect=defect, unit=unit,
                        approved=approved, provisional=provisional, paid=paid, pending=pending,
                        accrued=accrued, balance=balance, risk=risk, refs=refs, issues=issues)
    return out, orphans, unmatched


def _age(before, today):
    return (date.fromisoformat(today) - date.fromisoformat(before)).days


def _alerts(key, s, today, settings):
    """Return evidence-backed exceptions, and whether the next advance needs a hold."""
    order, loc = key
    result = []

    def flag(why, refs=None, severity='yellow'):
        result.append({'Локация': loc, 'Заказ': order, 'Проверить': why,
                       'level': severity, 'refs': s['refs'] if refs is None else refs})

    for msg, refs in s['issues']:
        flag(msg, refs, 'red')
    blocks = ['Сверить выплаты'] if s['issues'] else []
    if s['actual'] and s['ratio'] * 100 > dec(settings['riskDefect']):
        flag('Брак ' + fmt(s['ratio'] * 100) + '% на ' + fmt(s['checked']) +
             ' ч. Аванс по факту. Рассмотрите замену точки.', severity='red')
    if s['balance'] is not None and s['balance'] > dec(settings['maxCredit']):
        flag('Аванс остановлен до зачёта переплаты.', severity='red')
        blocks.append('Стоп до зачёта')
    if s['paid'] is None:
        flag('Укажите курс для пересчёта выплаты.', _refs(s['tx']))
        blocks.append('Нет курса')
    missing = [label for k, label in [('contract', 'договора'), ('act', 'подписанного акта')]
               if s['meta'].get(k) != 'yes']
    if missing:
        flag('Нет ' + ' и '.join(missing) + '.')
    declarations, workers = defaultdict(list), defaultdict(list)
    stall = []
    for c in s['cards']:
        if c.recorded is None:
            flag(_card_name(c.r) + ' · уточните объём и норму ГБ/ч для этой модели.', c.refs)
            blocks.append('Уточнить часы карты')
        if c.recorded is not None and c.checked > c.recorded:
            flag(_card_name(c.r) + ' · проверено больше расчётного объёма. Сверьте норму ГБ/ч.', c.refs)
        if c.uploaded and c.upload is None:
            flag(_card_name(c.r) + ' · укажите длительность загрузки в часах.', c.refs)
        if (not c.uploaded and (c.eps or c.submitted)) or (not c.submitted and c.eps):
            flag(_card_name(c.r) + ' · восстановите пропущенные даты этапов по источникам.', c.refs)
        if not c.uploaded and _age(c.date, today) > dec(settings['uploadDays']) and not c.eps:
            flag(_card_name(c.r) + ' · нет загрузки ' + str(_age(c.date, today)) + ' дн.', c.refs)
            stall.append(c)
        if c.uploaded and _age(c.uploaded, today) > dec(settings['reviewDays']) and (
                c.upload is not None and c.checked < c.upload or c.upload is None and (c.pending is None or c.pending > 0)):
            flag(_card_name(c.r) + ' · проверка не закончена через ' + str(_age(c.uploaded, today)) +
                 ' дн. после загрузки.', c.refs)
        declarations[c.date, c.r.get('operator')].append(c)
        names = set(v.strip().casefold() for v in (c.r.get('workers') or '').split(',') if v.strip())
        if len(names) == 1:
            workers[next(iter(names))].append(c)
        elif len(names) > 1:
            flag(_card_name(c.r) + ' · уточните часы каждого участника для проверки лимита.', c.refs)
    for name, group in workers.items():
        hours = _sum(c.recorded for c in group if c.recorded is not None)
        if hours > dec(settings['personLimit']):
            flag('Превышен лимит на человека. ' + name + ' · ' + fmt(hours) + ' ч.',
                 _refs([c.r for c in group]))
    for (day, op), group in declarations.items():
        refs = _refs([c.r for c in group])
        prefix = day + ' · ' + (op or 'Оператор') + ' · '
        for field, label in [('reportedHours', 'часов'), ('reportedDevices', 'устройств')]:
            vals = {dec(c.r.get(field)) for c in group} - {None}
            if not vals:
                continue
            if len(vals) != 1:
                flag(prefix + 'разные итоги за день. Сверьте число ' + label + '.', refs)
                continue
            devices = {c.r.get('device') for c in group}
            measured = (_sum(c.recorded for c in group) if field == 'reportedHours' else
                        D(len(devices)) if all(devices) else None)
            if measured is None:
                flag(prefix + 'нет данных карт для сверки числа ' + label + '.', refs)
                continue
            claimed = next(iter(vals))
            if claimed > measured and (claimed - measured) * HUNDRED >= measured * dec(settings['variance']):
                flag(prefix + 'заявлено ' + label + ' ' + fmt(claimed) + ', по картам ' + fmt(measured) + '.', refs)
    for t in s['tx']:
        paid_hours = dec(t.get('hours'))
        if paid_hours is None and not (t.get('periodFrom') or t.get('periodTo') or
                 re.search(r'\bза\s+(?:день|смену)\b', t.get('note') or '', re.I)):
            continue
        start = t.get('periodFrom') or t.get('periodTo') or t['date']
        end = t.get('periodTo') or start
        group = [c for c in s['cards'] if start <= c.date <= end]
        hours = _sum(c.recorded for c in group)
        refs = _refs([t], [c.r for c in group])
        if hours is None:
            flag('Нет нормы ГБ/ч для сверки выплаты за ' + start + '.', refs)
        elif hours == 0 or paid_hours is not None and paid_hours > hours:
            flag('Выплата за ' + start + ((' · ' + fmt(paid_hours) + ' ч') if paid_hours is not None else '') +
                 ', по картам ' + fmt(hours) + ' ч.', refs, 'red')
            blocks.append('Сверить оплаченные часы')
    return result, list(dict.fromkeys(blocks)), stall


def _funding(groups, alerts):
    rates, credits = {}, {}
    for key, s in groups.items():
        rates[key] = fmt(HUNDRED * s['defect'], 8)
        credits[key] = (None if s['balance'] is None or alerts[key][1]
                        else fmt(max(ZERO, s['balance'])))
    return {'rates': rates, 'advances': credits}


def funding(d, today):
    """For the internal forecast only. Tuple keys are not part of the HTTP JSON."""
    groups, _, _ = _rollup(d, today)
    settings = cfg(d)
    result = _funding(groups, {k: _alerts(k, s, today, settings) for k, s in groups.items()})
    result['balances'] = [{'Заказ': k[0], 'Локация': k[1], 'refs': s['refs']} for k, s in groups.items()]
    return result


def _advice(s, yesterday, alerts, settings):
    """A morning list is a proposal, never a posting. Preserve older arrears."""
    _, blocks, stalled = alerts
    group = [c for c in s['cards'] if c.date == yesterday]
    period = _sum(c.pending for c in group)
    checked = _sum(c.ok for c in group) * dec(settings['siteRate'])
    if period is None or s['balance'] is None:
        return None, None, None, ' · '.join(blocks) or 'Сверить данные'
    nominal = _cash(checked + period * dec(settings['advanceRate']) *
                    (1 - dec(settings['defect']) / HUNDRED))
    earned = _cash(checked + period * s['unit'])
    due = max(ZERO, -s['balance'])
    offset = max(ZERO, earned - due)
    send = earned - offset
    reason = []
    if s['actual']:
        reason.append('Брак по факту ' + fmt(s['defect'] * HUNDRED) + '%')
    if offset:
        reason.append('Зачтены прежние выплаты')
    if blocks:
        reason.extend(blocks)
        send = ZERO
    if stalled and period:
        reason.append('Отложить аванс до сверки незагруженных карт')
        send = min(send, _cash(checked))
    if not reason:
        reason.append('Ожидается проверка' if period else 'По проверенным часам')
    return nominal, offset, send, ' · '.join(reason)


def _agent_rows(key, s, d):
    order, loc = key
    meta = s['meta']
    agent = meta.get('agent')
    results = []
    names = {t.get('person') or '' for t in s['agents']}
    if agent:
        names.add(agent)
    for name in sorted(names):
        tx = [r for r in s['agents'] if (r.get('person') or '') == name]
        paid = _cash(_sum(usd(t, d) for t in tx))
        rate = dec(meta.get('agentRate')) if name and name == agent else None
        earned = _cash(s['ok'] * rate) if rate is not None else None
        due = earned - paid if earned is not None and paid is not None else None
        row = {'Агент': name or None, 'Локация': loc, 'Заказ': order, 'Принято, ч': fmt(s['ok']),
               'Ставка, $': fmt(rate), 'Начислено, $': fmt(earned), 'Выплачено, $': fmt(paid),
               'Мы должны, $': fmt(max(ZERO, due)) if due is not None else None,
               'Переплата, $': fmt(max(ZERO, -due)) if due is not None else None,
               'refs': s['refs'] + _refs(tx)}
        if rate is None:
            row.update(level='yellow', Проверить='Сверить имя и ставку агента в карточке локации.')
        results.append(row)
    return results


def _dates(key, s, today, d, owner):
    order, loc = key
    schedule = [c for c in d.get('calendar', []) if _key(c) == key and c.get('tag') == 'site'
                and c.get('status') not in ('paid', 'skip') and c.get('date')
                and not any(t.get('calendarId') == c['id'] for t in s['tx'])]
    accepted = sorted((e for c in s['cards'] for e in c.eps if e['status'] == 'accepted'),
                      key=lambda e: e['date'])
    days = dec(s['meta'].get('payDays'))
    payoff = min((c['date'] for c in schedule), default=None)
    if not payoff and days is not None and s['paid'] is not None and s['approved'] > s['paid']:
        cumulative = ZERO
        for ep in accepted:
            cumulative += dec(ep['hours']) * dec(cfg(d)['siteRate'])
            if _cash(cumulative) > s['paid']:
                payoff = shift(ep['date'], int(days))
                break
    row = {'Локация': loc, 'Заказ': order, 'Доплата точке': payoff,
           'refs': s['refs'] + _refs(schedule)}
    if owner:
        linked = {e['id'] for e in accepted}
        bills = [i for i in _records(d, 'invoices', today)
                 if i.get('order') == order and i.get('kind') != 'prepay' and
                 i.get('status') not in ('booked', 'paid') and i.get('start') and i.get('end')
                 and (linked.intersection(i['episodeIds'].split(',')) if i.get('episodeIds')
                      else any(i['start'] <= e['date'] <= i['end'] for e in accepted))]
        row['Ждём Encord'] = ', '.join(sorted(set(i.get('due') or shift(i['date'], int(cfg(d)['invoiceDays']))
                                                      for i in bills))) or None
        row['refs'] += _refs(bills)
    return row


def sites(d, today, role):
    """Return sections for the three pages, plus internal projections for debts and planning."""
    owner = role in OWNERS
    result = {'pages': {'sites': [], 'morning': [], 'risks': []}, 'metrics': [], 'balances': [],
              'agents': [], 'rates': {}, 'advances': {}}
    if not owner and role != 'timur':
        return result
    settings = cfg(d)
    groups, orphans, unmatched = _rollup(d, today)
    alerts = {k: _alerts(k, s, today, settings) for k, s in groups.items()}
    result.update(_funding(groups, alerts))
    yesterday = shift(today, -1)
    balances, agents = result['balances'], result['agents']
    exceptions, quality, schedule, stages, morning, reduced = [], [], [], [], [], []
    cards = defaultdict(list)
    for key, s in groups.items():
        order, loc = key
        who = {'Локация': loc, 'Заказ': order}
        # Never expose payroll, agent payouts, contact details, or invoices to the field lead.
        visible = s['refs'] if owner else _refs([r for r in s['tx'] if r.get('field') == 'yes'])
        bal = s['balance']
        due, credit = (max(ZERO, -bal), max(ZERO, bal)) if bal is not None else (None, None)
        row = {**who, 'Начислено, $': fmt(s['accrued']), 'Выплачено, $': fmt(s['paid']),
               'Баланс, $': fmt(bal), 'Мы должны, $': fmt(due), 'Переплата, $': fmt(credit),
               'Под риском, $': fmt(s['risk']), 'refs': visible}
        balances.append(row)
        flags, blocks, stalled = alerts[key]
        if owner:
            exceptions.extend(flags)
            agents.extend(_agent_rows(key, s, d))
        elif blocks or stalled:
            exceptions.append({**who, 'Проверить': ' · '.join(blocks) or 'Нет загрузки',
                               'level': 'red' if blocks else 'yellow', 'refs': visible})
        quality.append({**who, 'Проверено, ч': fmt(s['checked']),
                        'Принято, ч': fmt(s['ok']) if s['checked'] else None,
                        'Брак, ч': fmt(s['bad']) if s['checked'] else None,
                        'Брак, %': fmt(s['ratio'] * HUNDRED) if s['checked'] else None,
                        'Брак для аванса, %': fmt(s['defect'] * HUNDRED),
                        'Без проверки, ч': fmt(s['pending']), 'Аванс, $': fmt(s['provisional']),
                        'За принятое, $': fmt(s['approved']), 'refs': visible})
        timing = _dates(key, s, today, d, owner)
        if not owner:
            timing['refs'] = visible
        schedule.append(timing)
        if any(c.date == yesterday for c in s['cards']):
            nominal, offset, send, reason = _advice(s, yesterday, alerts[key], settings)
            proposal = {**who, 'По правилу, $': fmt(nominal), 'Зачёт, $': fmt(offset),
                        'Предлагаю, $': fmt(send), 'Почему': reason, 'refs': visible}
            morning.append(proposal)
            if send is None or send < nominal or blocks:
                proposal['level'] = 'red' if blocks else 'yellow'
                reduced.append(proposal)
        elif blocks or stalled:
            reduced.append({**who, 'Предлагаю, $': None, 'Почему': ' · '.join(blocks) or
                            'Сверить незагруженные карты перед следующим авансом', 'refs': visible})
        if owner:
            models = defaultdict(list)
            for c in s['cards']:
                cards[c.model].append(c.row())
                models[c.model].append(c)
            for model, records in models.items():
                stages.append({**who, 'Устройства': MODELS.get(model, 'Модель не указана'),
                               'Записано, ч': fmt(_sum(c.recorded for c in records)),
                               'Загружено, ч': fmt(_sum(c.upload for c in records if c.uploaded))
                               if any(c.uploaded for c in records) else None,
                               'Сдано, ч': fmt(_sum(c.sent for c in records if c.submitted))
                               if any(c.submitted for c in records) else None,
                               'Принято, ч': fmt(_sum(c.ok for c in records)) if any(c.eps for c in records) else None,
                               'refs': [ref for c in records for ref in c.refs]})
    for name, column in (('Мы должны точкам', 'Мы должны, $'), ('Переплачено', 'Переплата, $'),
                         ('Деньги под риском', 'Под риском, $')):
        amount = _sum(dec(b[column]) for b in balances) if balances else None
        refs = list(dict.fromkeys(ref for b in balances if dec(b[column]) != ZERO for ref in b['refs']))
        result['metrics'].append({'name': name, 'value': fmt(amount), 'refs': refs, 'page': 'sites'})
    rows = [_section('Расчёты с точками', balances,
                     'Баланс равен выплатам минус начисления. Выплатами сначала закрываем принятые часы. '
                     'Под риском остаётся выплаченная часть аванса за непроверенные часы в пределах начисления. '
                     'Переплату учитываем отдельно по каждому заказу.',
                     'Начислено, $', 'Выплачено, $', 'Под риском, $'),
            _section('Брак и аванс', quality, 'С ' + settings['minHours'] +
                     ' ч проверки берём фактический брак точки по заказу. До этого действует ставка ' +
                     settings['defect'] + '%.', 'Брак, %'),
            _section('Сроки расчётов', schedule,
                     'Берём ближайший открытый платёж. При отсутствии платежа срок определяется условиями точки.'
                     + (' Ожидание от клиента определяется по периодам неоплаченных счетов.' if owner else ''))]
    if owner:
        unknown = [c.row() for c in orphans]
        unresolved = [{'Выплата': r['date'], 'Локация': r.get('location'), 'Заказ': r.get('order'),
                       'Сумма, $': fmt(usd(r, d)), 'refs': [r['id']]} for r in unmatched]
        rows.extend([_section('От карты до приёмки', stages,
                              'Запись считается по объёму карты и норме устройства. Сдачу учитываем по '
                              'загруженным часам карты при наличии даты сдачи.',
                              'Записано, ч', 'Загружено, ч', 'Принято, ч'),
                     _section('Чьи это часы?', unknown, 'Укажите заказ, точку и номер карты или устройства. '
                              'До привязки эти часы не входят в расчёт с точками.'),
                     _section('Выплаты без привязки', unresolved, 'Сверьте заказ и точку до следующей выплаты.'),
                     _section('Агенты', agents, 'Ставку агента применяем только к принятым часам его точки.')])
        for model, records in sorted(cards.items()):
            rows.append(_section('Карты · ' + MODELS.get(model, 'Модель не указана'),
                                 sorted(records, key=lambda r: r['Съёмка'], reverse=True)))
        for c in orphans:
            exceptions.append({'Карта': _card_name(c.r), 'Проверить': 'Чьи это часы? Нужна привязка карты.',
                               'refs': c.refs, 'level': 'yellow'})
        for r in unresolved:
            exceptions.append({**r, 'Проверить': 'Уточнить получателя и заказ.', 'level': 'yellow'})
    exceptions.sort(key=lambda r: r.get('level') != 'red')
    less = _section('Кому платить меньше', reduced, 'Рекомендации до подтверждения. '
                    'Задержка загрузки требует сверки и не меняет сумму начисления.')
    risk = _section('Что проверить', exceptions, 'Приоритет у стопов и расхождений в выплатах.')
    result['pages'] = {'sites': rows, 'risks': [risk, less], 'morning': [
        _section('Кому сколько отправить сегодня', morning, 'Карты за ' + yesterday +
                 '. Базовую сумму пересчитываем по браку и вычитаем зачтённые выплаты. '
                 'Задолженность за другие дни смотрите в расчётах с точками.', 'По правилу, $', 'Предлагаю, $'),
        less] + ([risk] if owner else [])}
    return result


def act(d, order, location, start, end):
    """Statement of location settlement as of the last day of the chosen period."""
    if not start or not end or date.fromisoformat(start) > date.fromisoformat(end):
        raise ValueError('Проверьте даты акта.')
    key = (order, location)
    groups, _, _ = _rollup(d, end)
    s = groups.get(key)
    if not s:
        raise ValueError('Выберите точку и заказ с данными за этот период.')
    prior = _rollup(d, shift(start, -1))[0].get(key, {})
    opening = prior.get('balance', ZERO)
    recorded = [c for c in s['cards'] if c.date >= start]
    paid = [t for t in s['tx'] if t['date'] >= start]
    pending = _sum(c.pending for c in recorded)
    accepted = _sum(c.ok for c in recorded)
    rejected = _sum(c.bad for c in recorded)
    estimated = _cash(pending * s['unit']) if pending is not None else None
    site_rate = dec(cfg(d)['siteRate'])
    amount = _sum([estimated, _cash(accepted * site_rate)])
    diff = s['accrued'] - prior.get('accrued', ZERO) if (
        s['accrued'] is not None and prior.get('accrued', ZERO) is not None) else None
    adjustment = diff - amount if diff is not None and amount is not None else None
    offset = min(max(ZERO, opening), max(ZERO, diff)) if opening is not None and diff is not None else None
    title = 'Акт расчётов · ' + location + ' · ' + order
    statement = {'Период': start + ' — ' + end, 'Записано, ч': fmt(_sum(c.recorded for c in recorded)),
                 'Принято, ч': fmt(accepted), 'Брак, ч': fmt(rejected),
                 'Брак, %': fmt(rejected * HUNDRED / (accepted + rejected)) if accepted + rejected else None,
                 'Ставка, $': fmt(site_rate), 'Аванс за непроверенные, $': fmt(estimated),
                 'Начислено за съёмки, $': fmt(amount), 'Уточнение прошлых съёмок, $': fmt(adjustment),
                 'Входящий баланс, $': fmt(opening), 'Зачёт переплаты, $': fmt(offset),
                 'Выплачено, $': fmt(_sum(usd(t, d) for t in paid)), 'Баланс на конец, $': fmt(s['balance']),
                 'Доплатить, $': fmt(max(ZERO, -s['balance'])) if s['balance'] is not None else None,
                 'refs': s['refs']}
    return [_section(title, [statement], 'Данные на ' + end + '. Отрицательный баланс означает долг точке. '
                     'Зачёт уже включён в конечный баланс.'),
            _section('Карты периода', [c.row() for c in recorded]),
            _section('Выплаты за период', [{'Дата': t['date'], 'Выплата, $': fmt(usd(t, d)),
                      'Основание': 'Отчёт' if t.get('kind') == 'report' else 'Учёт', 'refs': [t['id']]} for t in paid]),
            _section('Подписи', [{'Организация': cfg(d).get('company'), 'Представитель': '________________',
                                  'Старший точки': '________________', 'Дата': '________________', 'refs': []}])]
