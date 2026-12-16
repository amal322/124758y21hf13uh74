"""Translate a field operator's /card into one *candidate*, never a ledger write.

Only server-issued active assignments establish operator, date, location and
order. The chat cannot be used to look up a card, a rate or any payment.
"""
import hashlib
import re
from datetime import datetime, timezone, timedelta

from .schema import clean

COMMAND = re.compile(r'/card(?:@[A-Za-z0-9_]+)?(?=\s|$)', re.I)
IDENTIFIER = re.compile(r'[\w][\w./:-]{0,79}')
TZ = timezone(timedelta(hours=5))
HELP = (
    'На каждую карту отправьте отдельное сообщение.\n'
    '/card номер устройство old ГБ код\n'
    'Для новой модели замените old на new. Если неизвестен один из номеров, поставьте вместо него дефис. '
    'Для одного выезда код можно опустить. После | укажите участников съёмки через запятую. '
    'После второго | можно один раз указать итог оператора за день на точке в часах и устройствах.\n'
    'Пример без кода\n/card SD-01 D-17 old 87,5 | Алишер | 98 20'
)
INVALID = 'Проверьте команду и код своего выезда. Отправьте /card для подсказки.'
NOT_SENT = 'Карту не удалось передать. Сообщите диспетчеру и повторите попытку.'


def _options(bot, person, today):
    for key, entry in bot.assigned.items():
        task = entry['task']
        if (key[2] != person or task.get('personId') != person or task.get('date') != today
                or task.get('status') not in ('recording', 'done') or entry.get('hold')
                or not task.get('location') or not task.get('order')):
            continue
        # A selector, never an authorization token. It is recomputed only for
        # the requesting employee's current assignments, including at submit.
        code = hashlib.sha256('\0'.join((*key, today, task['order'], task['location'])).encode()).hexdigest()[:8]
        yield code, key, task


def _candidate(parts, options):
    segments = [s.strip() for s in parts.split('|')]
    fields = segments[0].split()
    if len(segments) > 3 or len(fields) not in (4, 5):
        raise ValueError
    card, device, model, gb = fields[:4]
    for value in (card, device):
        if value != '-' and not IDENTIFIER.fullmatch(value):
            raise ValueError
    if card == device == '-' or model.lower() not in ('old', 'new'):
        raise ValueError
    matches = [o for o in options if len(fields) == 4 or o[0] == fields[4].lower()]
    if len(matches) != 1:
        raise ValueError
    code, key, task = matches[0]
    raw = dict(date=task['date'], operator=task.get('operator') or key[2], model=model.lower(),
               order=task['order'], location=task['location'], gb=gb,
               source=f'Telegram · /card · {code} · смена {key[0]} · выезд {key[1]} · сотрудник {key[2]}')
    if card != '-':
        raw['card'] = card
    if device != '-':
        raw['device'] = device
    if len(segments) > 1 and segments[1]:
        if len(segments[1]) > 1000 or any(ord(ch) < 32 for ch in segments[1]):
            raise ValueError
        raw['workers'] = segments[1]
    if len(segments) == 3:
        raw['reportedHours'], raw['reportedDevices'] = segments[2].split()
    return clean('cards', raw)


def handle(bot, person, message, text):
    """Called inside Telegram._handle, after the private-chat pairing check."""
    send = bot.money_card
    if not callable(send):
        return 'Приём карт не подключён. Передайте данные диспетчеру.'
    today = bot._today().isoformat()
    stamp = message.get('date')
    if stamp is not None:
        try:
            if type(stamp) is not int or datetime.fromtimestamp(stamp, TZ).date().isoformat() != today:
                return 'Дата сообщения не совпадает с сегодняшней по Ташкенту. Проверьте выезд вместе с диспетчером.'
        except (ValueError, OverflowError, OSError):
            return INVALID
    options = list(_options(bot, person, today))
    if not options:
        return 'Для передачи карт нужна начатая или завершённая запись по вашему сегодняшнему назначению.'
    parts = COMMAND.sub('', text, count=1).strip()
    if not parts:
        lines = ['Ваши выезды на сегодня']
        for code, _, task in options:
            depart = task.get('depart')
            when = f'{depart // 60:02}:{depart % 60:02} · ' if depart is not None else ''
            lines.append(f"{code} · {when}{task['location']} · {task['order']}")
        return HELP + '\n\n' + '\n'.join(lines)[:3100]
    try:
        data = _candidate(parts, options)
    except (ValueError, TypeError):
        return INVALID
    try:
        # Local staging callback only. Never reveal its return body or errors.
        if send(data) is False:
            return NOT_SENT
    except Exception:
        return NOT_SENT
    return 'Данные карты переданы на проверку. Следующую карту отправьте отдельным сообщением /card.'
