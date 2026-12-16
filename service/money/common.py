"""Shared conventions. No binary floats for accounting values."""
import datetime as dt
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP, localcontext

DEFAULTS = dict(rate='12150', siteRate='2', advanceRate='1', defect='30', minHours='50',
                riskDefect='40', maxCredit='100', variance='15', uploadDays='3', reviewDays='7',
                personLimit='200', oldGb='22', newGb='', invoiceDays='7', payDay='5',
                transportBudget='600', company='EGOX', details='', signature='', stamp='')

def dec(value, default=None):
    if isinstance(value, bool) or value is None:
        return default
    try:
        x = Decimal(str(value).strip().replace(',', '.').replace(' ', '').replace('\xa0',''))
        return x if x.is_finite() and -100 < x.as_tuple().exponent < 100 else default
    except (ValueError, InvalidOperation):
        return default

def fmt(value, places=2):
    x = dec(value)
    if x is None:
        return None
    with localcontext() as ctx:
        ctx.prec = max(48, x.adjusted()+places+3)
        q = x.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)
        return format(q if q else abs(q),'f')

def cfg(d):
    return {**DEFAULTS, **next(iter(d.get('settings',[])),{})}

def usd(row, d):
    amount = dec(row.get('amount'))
    cur = row.get('currency')
    if cur == 'USD':
        return amount
    if cur == 'UZS' and amount is not None:
        rate = dec(row.get('rate') or cfg(d)['rate'])
        if rate and rate > 0:
            return amount/rate
    return None

def shift(date_str,n_days):
    return (dt.date.fromisoformat(date_str)+dt.timedelta(days=n_days)).isoformat()

def week(date_str):
    return shift(date_str, -((dt.date.fromisoformat(date_str).weekday()-2)%7))

def settled(d,row):
    return row.get('status') in ('paid','skip') or any(
        t.get('calendarId') and t['calendarId']==row.get('id') and
        (row.get('repeat') not in ('monthly','weekly') or
         (t.get('periodFrom') or t.get('date'))==(row.get('periodFrom') or row.get('date')))
        for t in d.get('tx',[]))

def now_date():
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=5))).date().isoformat()
