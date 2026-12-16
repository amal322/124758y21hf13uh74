"""Synthetic fixtures only. The forecast never creates a movement."""
import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.weekly import weekly

NOW = '2026-12-15'
WED = '2026-12-16'


def record(key, amount, tag, when=NOW, **options):
    return dict({'id': key, 'date': when, 'amount': str(amount), 'tag': tag, 'currency': 'USD',
                 'kind': 'expense', 'field': 'yes', 'account': 'Полевой'}, **options)


def data():
    return {
        'accounts': [dict(id='acc', name='Полевой', opening='5', date='2026-12-01', field='yes', currency='USD')],
        'plans': [dict(id='p', order='50K', location='А', hours='100', people='2', date=WED),
                  dict(id='p2', order='50K', location='А', hours='10', people='1', date='2026-12-17')],
        'cards': [dict(id='c1', date=NOW, operator='Один'), dict(id='c2', date=NOW, operator='Один'),
                  dict(id='c3', date='2026-12-10', operator='Один')],
        'tx': [record('take', 100, 'withdraw', kind='transfer', account='Банк', toAccount='Полевой'),
               record('food', 14, 'food'), record('fuel', 2, 'fuel')],
        'calendar': [record('rent', 50, 'rent', WED, repeat='monthly'),
                     record('other', 3, 'other', '2026-12-22', repeat='none'),
                     record('bill', 10, 'other', '2026-12-23', repeat='none')],
    }


def section(result, title, key='week'):
    return next(s['rows'] for s in result['pages'][key] if s['title'].startswith(title))


class Weekly(unittest.TestCase):
    def test_empty_unknown_and_no_fabrication(self):
        self.assertEqual(weekly({}, NOW, 'employee', {})['pages'], {})
        result = weekly({}, NOW, 'amal', {})
        self.assertIsNone(result['metrics'][0]['value'])
        self.assertEqual(result['message'], '')
        self.assertEqual(len(section(result, 'Что уточнить')), 2)
        self.assertEqual(result['debts'], [])

    def test_net_credit_is_applied_once_and_week_is_wednesday_to_tuesday(self):
        db = data()
        original = copy.deepcopy(db)
        s = {'rates': {('50K', 'А'): '20'}, 'advances': {('50K', 'А'): '81'}}
        result = weekly(db, NOW, 'amal', s)
        self.assertEqual(db, original)
        total = section(result, 'Потребность')[0]
        self.assertEqual(total['Срок'], WED + ' — 2026-12-22')
        self.assertEqual(total['Остаток, $'], '89.00')
        self.assertEqual(total['План, $'], '84.00')  # Sites 88-81, team 16/2*3, rent 50 + 3.
        self.assertEqual(total['Снять, $'], '0.00')
        self.assertEqual([a['Точки, $'] for a in section(result, 'По дням')], ['0.00', '7.00', None])
        self.assertNotIn('bill', total['refs'])
        self.assertTrue({'p', 'p2', 'c1', 'c2', 'c3', 'rent', 'other', 'take', 'acc'} <= set(total['refs']))
        self.assertEqual(section(result, '50K')[0]['Смета, $'], '600.00')
        self.assertIn('не требуется', result['message'])

    def test_cash_risk_stop_and_unknown_inputs(self):
        db = data()
        stop = weekly(db, NOW, 'islam', {'advances': {('50K', 'А'): None}})
        self.assertIn('Стоп', json.dumps(stop, ensure_ascii=False))
        self.assertEqual(section(stop, 'Потребность')[0]['План, $'], '77.00')
        db['cards'] = []
        self.assertIsNone(weekly(db, NOW, 'amal', {})['metrics'][0]['value'])
        for p in db['plans']:
            p.update(people='0')
        self.assertEqual(weekly(db, NOW, 'amal', {})['metrics'][0]['value'], '41.00')
        db['accounts'][0].pop('opening')
        self.assertIsNone(weekly(db, NOW, 'amal', {})['metrics'][0]['value'])

    def test_privacy_roles(self):
        db = data()
        db['calendar'].append(record('secret', 9999, 'salary', WED))
        db['tx'].append(record('private', 8888, 'salary'))
        db['requests'] = [record('secret2', 111, 'fuel', kind='report', payment='payAdvance', person='ТайноеФИО')]
        result = weekly(db, NOW, 'timur', {})
        self.assertEqual(result['message'], '')
        raw = json.dumps(result, ensure_ascii=False)
        for pattern in ('secret', 'private', 'ТайноеФИО', 'Final Expenses', '600.00', 'зарплат'):
            self.assertNotIn(pattern, raw)
        self.assertEqual(result['metrics'][0]['value'], '65.00')
        self.assertEqual(weekly(db, NOW, 'otabek', {})['metrics'][0]['refs'], [])
        self.assertNotIn('cash', weekly(db, NOW, 'otabek', {})['pages'])

    def test_duplicate_report_and_personal_money(self):
        db = data()
        db['requests'] = [
            record('linked', 14, 'food', kind='report', payment='cash', txId='food'),
            record('dupe', 2, 'fuel', kind='report', payment='cash'),
            record('own', 40, 'other', kind='report', payment='own', person='Один'),
            record('salary', 30, 'travel', kind='report', payment='payAdvance', person='Два'),
            record('report', 5, 'travel', kind='report', payment='cash'),
            record('bal', 60, 'other', kind='balance'),
            record('receipt', 103, 'withdraw', kind='received'),
        ]
        result = weekly(db, NOW, 'amal', {})
        issues = section(result, 'Что не сходится', 'cash')
        self.assertTrue(any('дубль' in r['Причина'] and {'fuel','dupe'} <= set(r['refs']) for r in issues))
        self.assertTrue(any(r['Разница, $'] == '-24.00' for r in issues))
        self.assertTrue(any(r['Разница, $'] == '3.00' for r in issues))
        self.assertEqual(section(result, 'Касса Тимура', 'cash')[0]['Остаток, $'], '84.00')
        self.assertEqual(result['debts'][0]['Мы должны, $'], '40.00')
        self.assertEqual(section(result, 'Из зарплатных', 'cash')[0]['Аванс, $'], '30.00')

    def test_bad_claim_and_duplicate_period(self):
        db = data()
        db['tx'].append(record('paid', 10, 'rent', '2026-12-05', periodFrom='2026-12-05', periodTo='2027-01-05'))
        db['calendar'][0].update(currency='UZS', amount='800000', periodFrom=WED, periodTo='2026-12-22')
        db['requests'] = [record('ask', 80000, 'rent', WED, currency='UZS', kind='request', unitPrice='5000',
                                 quantity='1', periodFrom=WED, periodTo=WED),
                          record('ask2', 80000, 'rent', WED, currency='UZS', kind='request')]
        result = weekly(db, NOW, 'amal', {}, '2026-12-21')
        issues = section(result, 'Что не сходится', 'cash')
        for term in ['Повтор суммы', '2027-01-05', 'формулу', '10 раз', '7 дн.']:
            self.assertTrue(any(term in err['Причина'] for err in issues), (term, issues))

    def test_paid_schedule_converted_and_excluded(self):
        db = data()
        db['tx'].append(record('payed', 50, 'rent', calendarId='rent'))
        db['calendar'].append(record('monthly', 10, 'other', '2026-11-22', repeat='monthly'))
        db['calendar'].append(record('week', 20, 'other', '2026-12-09', repeat='weekly'))
        db['calendar'].append(record('skip', 30, 'other', WED, status='skip'))
        db['calendar'].append(record('outside', 40, 'other', WED, field='no'))
        result = weekly(db, NOW, 'amal', {})
        self.assertEqual(section(result, 'Потребность')[0]['План, $'], '134.00')
        self.assertEqual(result['metrics'][0]['value'], '95.00')
        self.assertIn('1 154 250 сум', result['message'])

    def test_deficit_and_foreign_currency(self):
        db = data()
        db['accounts'][0].update(currency='UZS', opening='12150')
        db['tx'] = [record('food', 60750, 'food', currency='UZS')]
        result = weekly(db, NOW, 'amal', {})
        self.assertEqual(result['debts'][0]['Мы должны, $'], '4.00')
        self.assertEqual(section(result, 'Потребность')[0]['Остаток, $'], '-4.00')
        self.assertEqual(result['metrics'][0]['value'], '141.50')

    def test_historical_statement_beats_earlier_cashbook(self):
        db = data()
        db['bank'] = [dict(id='bank', date='2026-12-14', account='Полевой', currency='USD',
                           delta='20', balance='30', ref='X')]
        db['tx'] += [record('older', 4, 'other', '2026-12-14')]
        result = weekly(db, NOW, 'amal', {})
        receipt = section(result, 'Потребность')[0]
        self.assertEqual(receipt['Остаток, $'], '114.00')
        self.assertIn('bank', receipt['refs'])
        self.assertNotIn('older', receipt['refs'])

    def test_site_payment_in_calendar_not_repeated(self):
        db = data()
        db['calendar'].append(record('scheduled', 65, 'site', WED, location='А', order='50K'))
        result = weekly(db, NOW, 'amal', {})
        first = section(result, 'По дням')[0]
        self.assertEqual(first['Точки, $'], '65.00')
        self.assertIn('scheduled', first['refs'])

    def test_no_phantom_reconciliation_with_later_movement(self):
        db = data()
        db['requests'] = [record('yesterday', 5, 'other', '2026-12-14', kind='balance')]
        result = weekly(db, NOW, 'islam', {})
        discrepancies = section(result, 'Что не сходится', 'cash')
        self.assertTrue(all(r['Статья'] != 'Остаток' for r in discrepancies))

    def test_intra_cash_conversion_not_an_expense(self):
        db = data()
        db['accounts'].append(dict(id='uzs', name='Второй', opening='0', date='2026-12-01',
                                   currency='UZS', field='yes'))
        db['tx'].append(record('exchange', 25, 'other', kind='exchange',
                               toAccount='Второй', toAmount='291600', toCurrency='UZS'))
        result = weekly(db, NOW, 'amal', {})
        summary = section(result, 'Касса Тимура', 'cash')[0]
        self.assertEqual(summary['Пришло, $'], '100.00')
        self.assertEqual(summary['Потрачено, $'], '16.00')
        self.assertEqual(summary['Остаток, $'], '88.00')
        self.assertEqual(summary['refs'].count('exchange'), 1)

    def test_team_rate_rounded_after_proration(self):
        db = data()
        db['cards'][1]['operator'] = 'Два'
        db['tx'] = [record('meal', 1, 'food')]
        db['plans'] = [dict(id='p' + str(i), order='50K', date=WED, location=str(i),
                            hours='10', people='1') for i in range(3)]
        result = weekly(db, NOW, 'amal', {})
        self.assertEqual(section(result, 'По дням')[0]['Команда, $'], '1.00')
        db['cards'][1].pop('operator')
        db['cards'][1].update(workers='Сотрудник точки')
        self.assertIsNone(weekly(db, NOW, 'amal', {})['metrics'][0]['value'])

    def test_request_before_next_week(self):
        db = data()
        db['requests'] = [record('question', 5, 'rent', WED, kind='request')]
        result = weekly(db, NOW, 'amal', {})
        flags = section(result, 'Проверить перед выдачей')
        self.assertTrue(any('10 раз' in line['Причина'] for line in flags))

    def test_empty_missing_tables_and_known_roles(self):
        for user in ('amal', 'islam', 'timur', 'otabek'):
            result = weekly({}, NOW, user, {})
            self.assertIn('week', result['pages'])
            self.assertIsNone(result['metrics'][0]['value'])
            json.dumps(result)

    def test_unknown_report_amount_not_substituted(self):
        db = data()
        db['requests'] = [record('future', 10, 'rent', WED, kind='report', payment='cash')]
        result = weekly(db, NOW, 'timur', {})
        self.assertEqual(result['metrics'][0]['value'], '65.00')
        self.assertNotIn('future', result['metrics'][0]['refs'])

    def test_early_application_belongs_to_next_period(self):
        db = data()
        db['requests'] = [record('next', 50, 'rent', NOW, kind='request',
                                 periodFrom=WED, periodTo='2026-12-22')]
        result = weekly(db, NOW, 'amal', {})
        self.assertEqual(section(result, 'Заявка на эту неделю')[0]['Отклонение, $'], '0.00')
        self.assertNotIn('next', json.dumps(result['pages']['cash']))
        self.assertEqual(db['requests'][0]['date'], NOW)

    def test_returned_cash_not_a_business_expense(self):
        db = data()
        db['tx'].append(record('out', 10, 'other', NOW, kind='transfer', toAccount='Основной',
                               toCurrency='USD', toAmount='10'))
        result = weekly(db, NOW, 'islam', {})
        row = section(result, 'Касса Тимура', 'cash')[0]
        self.assertEqual(row['Потрачено, $'], '16.00')
        self.assertEqual(row['Возврат из кассы, $'], '10.00')
        self.assertEqual(row['Остаток, $'], '79.00')
        self.assertEqual(result['metrics'][0]['value'], '75.00')

    def test_paid_this_week_preserves_week_opening_plan(self):
        db = data()
        db['calendar'][0].update(status='paid')
        db['tx'].append(record('now_paid', 50, 'rent', WED, calendarId='rent'))
        result = weekly(db, WED, 'amal', {}, WED)
        self.assertEqual(section(result, 'Потребность')[0]['План, $'], '154.00')
        self.assertEqual(section(result, 'Касса Тимура', 'cash')[0]['Потрачено, $'], '50.00')
        self.assertEqual(db['calendar'][0]['status'], 'paid')

    def test_single_day_amount_for_seven_day_plan(self):
        db = data()
        db['calendar'][0].update(amount='70', periodFrom=WED, periodTo='2026-12-22')
        db['requests'] = [record('requested', 10, 'rent', WED, kind='request')]
        result = weekly(db, NOW, 'amal', {})
        flags = section(result, 'Проверить перед выдачей')
        self.assertTrue(any('один день вместо 7' in line['Причина'] for line in flags))
