"""Synthetic, disposable location ledger tests. No data is persisted."""
import copy
import json
import sys
import unittest
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.sites import sites, act, validate_sites, funding

TODAY = '2026-03-21'
DAY = '2026-03-20'
KEY = ('A', 'B')


def ledger():
    return {'sites': [dict(id='loc', order='A', location='B', agent='AGENT', agentRate='0.55',
                           act='yes', contract='yes', payDays='2')],
            'cards': [dict(id='one', order='A', location='B', date=DAY, card='001', device='11',
                           model='old', gb='2200', arrived=DAY, uploaded=DAY, uploadHours='100', submitted=DAY)],
            'episodes': [dict(id='ea', cardId='one', episode='E1', status='accepted', date=TODAY, hours='30'),
                         dict(id='eb', cardId='one', episode='E2', status='rejected', date=TODAY, hours='20')],
            'tx': [dict(id='t', order='A', location='B', kind='expense', tag='site',
                        date=DAY, amount='850500', currency='UZS', field='yes')],
            'invoices': [dict(id='bill', number='1', date=TODAY, order='A', start=DAY, end=TODAY,
                              kind='hours', status='waiting', due='2026-03-28', episodeIds='ea')]}


def first(result, page='sites', n=0):
    return result['pages'][page][n]['rows'][0]


def flags(result):
    return ' '.join(r['Проверить'] for r in result['pages']['risks'][0]['rows'])


class SiteTests(unittest.TestCase):
    def test_ledger_calculations_at_threshold(self):
        d = ledger()
        snapshot = copy.deepcopy(d)
        validate_sites(d)
        r = sites(d, TODAY, 'amal')
        self.assertEqual(d, snapshot)
        self.assertEqual([m['value'] for m in r['metrics']], ['20.00', '0.00', '10.00'])
        self.assertEqual(first(r)['Начислено, $'], '90.00')
        self.assertEqual(first(r)['Выплачено, $'], '70.00')
        self.assertEqual(first(r)['Баланс, $'], '-20.00')
        self.assertEqual(first(r, n=1)['Брак для аванса, %'], '40.00')
        self.assertEqual(first(r, n=2)['Ждём Encord'], '2026-03-28')
        self.assertEqual(first(r, n=3)['Сдано, ч'], '100.00')
        self.assertEqual(first(r, 'morning')['Предлагаю, $'], '20.00')
        self.assertEqual(r['agents'][0]['Мы должны, $'], '16.50')
        self.assertEqual(flags(r), '')
        self.assertIn('ea', first(r)['refs'])
        self.assertIn('one', first(r)['refs'])
        self.assertIn('t', first(r)['refs'])
        json.dumps(r['pages'])
        d['tx'] = []
        r = sites(d, TODAY, 'islam')
        self.assertEqual(first(r, n=2)['Доплата точке'], '2026-03-23')
        d['invoices'][0]['episodeIds'] = 'nonmatching'
        self.assertIsNone(first(sites(d, TODAY, 'amal'), n=2)['Ждём Encord'])

    def test_historical_credit_and_act(self):
        d = ledger()
        before = sites(d, DAY, 'islam')
        self.assertEqual(first(before)['Начислено, $'], '70.00')
        self.assertEqual(first(before)['Под риском, $'], '70.00')
        self.assertEqual(first(before)['Мы должны, $'], '0.00')
        self.assertIsNone(first(before, n=1)['Брак, %'])
        self.assertEqual(Decimal(funding(d, DAY)['rates'][KEY]), 30)
        self.assertEqual(Decimal(funding(d, TODAY)['rates'][KEY]), 40)
        row = act(d, 'A', 'B', TODAY, TODAY)[0]['rows'][0]
        self.assertEqual(row['Уточнение прошлых съёмок, $'], '20.00')
        self.assertEqual(row['Доплатить, $'], '20.00')
        with self.assertRaises(ValueError):
            act(d, 'A', 'B', TODAY, DAY)
        with self.assertRaises(ValueError):
            act(d, 'Bad', 'B', DAY, TODAY)

    def test_missing_norm_or_link_not_billed(self):
        d = ledger()
        d['cards'][0]['model'] = 'new'
        r = sites(d, TODAY, 'amal')
        self.assertIsNone(first(r)['Начислено, $'])
        self.assertIsNone(first(r, 'morning')['Предлагаю, $'])
        self.assertIsNone(r['advances'][KEY])
        self.assertIn('ГБ/ч', flags(r))
        d['settings'] = [dict(newGb='20')]
        self.assertEqual(first(sites(d, TODAY, 'amal'))['Начислено, $'], '96.00')
        d['cards'][0].pop('location')
        validate_sites(d)
        r = sites(d, TODAY, 'islam')
        self.assertEqual(first(r, n=4)['Карта'], '001')
        self.assertIn('Чьи это часы', flags(r))
        self.assertEqual(r['agents'][0]['Начислено, $'], '0.00')
        self.assertEqual(sites({}, TODAY, 'amal')['metrics'][0]['value'], None)

    def test_display_permissions(self):
        d = ledger()
        for who in ('otabek', 'staff', 'employee', ''):
            self.assertFalse(sites(d, TODAY, who)['pages']['sites'])
        field = sites(d, TODAY, 'timur')
        self.assertFalse(field['agents'])
        self.assertNotIn('AGENT', str(field))
        self.assertNotIn('bill', str(field))
        self.assertNotIn('Ждём Encord', str(field))
        self.assertEqual(first(field, 'morning')['Предлагаю, $'], '20.00')

    def test_cross_check_report_and_ledger(self):
        d = ledger()
        report = {**d['tx'][0], 'id': 'r', 'kind': 'report', 'payment': 'cash'}
        report.pop('order')
        d['requests'] = [report]
        r = sites(d, TODAY, 'islam')
        self.assertEqual(first(r)['Выплачено, $'], '70.00')
        self.assertIn('дубль', flags(r))
        self.assertEqual(first(r, 'morning')['Предлагаю, $'], '0.00')
        report['txId'] = 't'
        r = sites(d, TODAY, 'amal')
        self.assertEqual(first(r)['Выплачено, $'], '70.00')
        self.assertNotIn('дубль', flags(r))
        report.pop('txId')
        d['tx'] = []
        self.assertEqual(first(sites(d, TODAY, 'amal'))['Выплачено, $'], '70.00')
        d['requests'].append({**report, 'id':'duplicate'})
        self.assertEqual(first(sites(d, TODAY, 'amal'))['Выплачено, $'], '70.00')
        self.assertIn('дубль', flags(sites(d, TODAY, 'amal')))
        d['requests'].pop()
        d['sites'].append(dict(id='site2', order='C', location='B'))
        r = sites(d, TODAY, 'amal')
        self.assertIn('Уточните заказ', flags(r))
        self.assertEqual(first(r)['Выплачено, $'], '0.00')

    def test_carry_over_and_stop(self):
        d = ledger()
        d['tx'][0].update(amount='190', currency='USD')
        r = sites(d, TODAY, 'amal')
        self.assertEqual(first(r)['Переплата, $'], '100.00')
        self.assertEqual(r['advances'][KEY], '100.00')
        self.assertEqual(first(r, 'morning')['Предлагаю, $'], '0.00')
        d['tx'][0]['amount'] = '190.01'
        r = sites(d, TODAY, 'islam')
        self.assertIn('Аванс остановлен', flags(r))
        self.assertIsNone(r['advances'][KEY])
        d['settings'] = [dict(maxCredit='200')]
        self.assertEqual(funding(d, TODAY)['advances'][KEY], '100.01')

    def test_weak_sites_operators_and_delays(self):
        d = ledger()
        d['episodes'][1]['hours'] = '21'
        d['cards'][0].update(operator='Оператор', reportedHours='115', reportedDevices='2', workers='Worker')
        d['settings'] = [dict(personLimit='99')]
        d['sites'][0].update(contract='no', act='no')
        d['tx'][0].update(hours='120', periodFrom=DAY)
        r = sites(d, '2026-03-28', 'amal')
        for phrase in ('Рассмотрите замену', 'заявлено часов', 'заявлено устройств', 'Превышен лимит',
                       'подписанного акта', 'проверка не закончена', 'Выплата за'):
            self.assertIn(phrase, flags(r))
        d['episodes'] = []
        for k in ('submitted', 'uploaded', 'uploadHours'):
            del d['cards'][0][k]
        self.assertNotIn('нет загрузки', flags(sites(d, '2026-03-23', 'amal')))
        self.assertIn('нет загрузки', flags(sites(d, '2026-03-24', 'amal')))

    def test_invalid_fact_sequences_and_duplicates(self):
        for record in ({'date': '2026-03-19'}, {'status': 'other'}, {'episode': 'e2'}, {'cardId': 'unknown'},
                       {'hours': '0'}, {'hours': '81'}):
            d = ledger()
            d['episodes'][0].update(record)
            with self.assertRaises(ValueError):
                validate_sites(d)
        for table in ('cards', 'sites'):
            d = ledger()
            d[table].append({**d[table][0], 'id': 'another'})
            with self.assertRaises(ValueError):
                validate_sites(d)
        d = ledger()
        d['cards'][0]['arrived'] = TODAY
        with self.assertRaises(ValueError):
            validate_sites(d)

    def test_partial_cases_no_bleed_between_cards(self):
        d = ledger()
        d['cards'][0]['gb'] = '1100'
        d['cards'].append(dict(id='two', date=DAY, card='002', order='A', location='B', model='old', gb='220'))
        d['episodes'][1]['hours'] = '19'
        r = sites(d, TODAY, 'amal')
        self.assertEqual(first(r, n=1)['Брак для аванса, %'], '30.00')
        self.assertEqual(first(r, n=1)['Без проверки, ч'], '11.00')
        self.assertEqual(first(r)['Начислено, $'], '67.70')
        self.assertEqual(first(r)['Переплата, $'], '2.30')
        d['episodes'][1]['hours'] = '25'
        self.assertEqual(first(sites(d, TODAY, 'amal'), n=1)['Без проверки, ч'], '10.00')
