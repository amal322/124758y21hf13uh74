"""Offline fixtures only. No financial records or network access."""
import json
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from datetime import datetime

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.operations import (LOCAL, calendar_due, invoice_draft, invoice_print, operations,
                              payroll_due, validate_operations, workspace_inputs)
from money.schema import clean


TODAY = '2026-12-05'


def expense(key, value, tag='salary', **kwargs):
    return dict(id=key, kind='expense', date=TODAY, amount=value, currency='USD',
                tag=tag, person='Test', **kwargs)


def data():
    return dict(orders=[dict(id='o', name='A', client='Buyer', sow='10.01')],
                settings=[dict(id='s', company='Vendor', details='Payment terms', signature='secret')],
                cards=[dict(id='c', date='2026-11-27', location='P', order='A', card='C')],
                episodes=[dict(id='a', cardId='c', date=TODAY, status='accepted', hours='1.5'),
                          dict(id='b', cardId='c', date=TODAY, status='rejected', hours='30.00')])


def draft(d):
    return invoice_draft(d, 'A', TODAY, TODAY, 'A-1', TODAY)


class Invoices(unittest.TestCase):
    def setUp(self):
        self.d = data()
        self.inv = dict(draft(self.d), id='i')
        self.d['invoices'] = [self.inv]

    def test_acceptance_date_and_rounding(self):
        self.assertEqual(self.inv['episodeIds'], 'a')
        self.assertEqual(self.inv['amount'], '15.02')
        self.assertEqual(self.inv['hours'], '1.5')
        self.assertEqual(self.inv['due'], '2026-12-12')
        self.assertEqual(clean('invoices', self.inv), self.inv)
        validate_operations(self.d)
        doc = invoice_print(self.d, 'i')
        self.assertEqual(doc[2]['rows'][0]['refs'], ['a', 'c'])
        self.assertNotIn('secret', json.dumps(doc))
        self.d['settings'] = []
        self.assertRaises(ValueError, invoice_print, self.d, 'i')

    def test_no_invented_sow_or_hours(self):
        self.assertRaises(ValueError, draft, {})
        for k in ('cards', 'episodes', 'orders'):
            self.assertRaises(ValueError, draft, dict(data(), **{k: []}))
        d = data()
        d['episodes'][0]['date'] = '2026-12-06'
        self.assertRaises(ValueError, draft, d)

    def test_no_double_invoice(self):
        self.assertRaises(ValueError, invoice_draft, self.d, 'A', TODAY, TODAY, 'A-2', TODAY)
        self.d['episodes'].append(dict(self.d['episodes'][0], id='another'))
        self.assertEqual(invoice_draft(self.d, 'A', TODAY, TODAY, 'A-2', TODAY)['episodeIds'], 'another')
        self.d['invoices'].append(dict(self.inv, id='ii', number='A-2'))
        self.assertRaises(ValueError, validate_operations, self.d)

    def test_monthly_history_rebuilds_only_from_linked_receipts(self):
        self.d['tx'] = [dict(id='t', date='2027-01-01', kind='income', amount='12.02',
                             currency='USD', invoiceId='i')]
        history = operations(self.d, '2027-01-28', 'amal')['pages']['debts'][-1]
        self.assertEqual([r['Нам должны, $'] for r in history['rows']], ['15.02','3.00'])
        self.assertEqual(history['rows'][0]['refs'], ['i'])
        self.assertEqual(history['rows'][1]['refs'], ['i','t'])
        self.inv['status'] = 'paid'
        history = operations(self.d, '2027-01-28', 'amal')['pages']['debts'][-1]
        self.assertIsNone(history['rows'][1]['Нам должны, $'])

    def test_integrity_and_payment(self):
        for k, v in (('hours','2'), ('amount','20.00'), ('episodeIds','b'), ('episodeIds','a,a'),
                     ('kind','prepay'), ('order','Z'), ('due','1990-01-01'), ('status','booked')):
            with self.subTest(k=k):
                self.assertRaises(ValueError, validate_operations, dict(self.d, invoices=[dict(self.inv, **{k:v})]))
        self.d['tx'] = [dict(id='t', date=TODAY, kind='income', amount='3.02', currency='USD', invoiceId='i')]
        report = operations(self.d, '2026-12-13', 'amal')
        self.assertEqual(report['debts'][0]['Нам должны, $'], '12.00')
        self.assertEqual(report['debts'][0]['level'], 'red')
        self.d['tx'].append(dict(id='u', date=TODAY, kind='income', currency='UZS', amount='12000',
                                 rate='1000', invoiceId='i'))
        self.inv['status'] = 'booked'
        validate_operations(self.d)
        self.assertEqual(operations(self.d, TODAY, 'islam')['debts'], [])
        self.d['tx'][0]['kind'] = 'transfer'
        self.assertRaises(ValueError, validate_operations, self.d)


class Calendar(unittest.TestCase):
    def setUp(self):
        self.c = dict(id='rent', tag='rent', field='yes', amount='200', currency='USD',
                      date='2026-01-31', repeat='monthly', status='open', periodFrom='2026-02-01')
        self.d = dict(calendar=[self.c])

    def test_month_end_partial(self):
        self.c['status'] = 'paid'
        self.d['tx'] = [expense('t', '50', tag='rent', calendarId='rent', periodFrom='2026-03-01')]
        result = calendar_due(self.d, '2026-01-01', '2026-03-31')
        self.assertEqual([(r['date'], r['amount']) for r in result], [('2026-02-28','150.00'), ('2026-03-31','200')])
        self.assertEqual(result[0]['refs'], ['rent', 't'])
        self.assertEqual(result[0]['periodFrom'], '2026-03-01')

    def test_weekly_and_once(self):
        self.c.update(repeat='weekly', status='skip', date=TODAY)
        self.assertEqual([r['date'] for r in calendar_due(self.d, TODAY, '2026-12-29')],
                         ['2026-12-12','2026-12-19','2026-12-26'])
        self.c['repeat'] = 'none'
        self.assertFalse(calendar_due(self.d, TODAY, '2026-12-29'))

    def test_single_skip_reschedule_earlier_and_later(self):
        self.c.update(exceptions=json.dumps({'2026-01-31':'skip','2026-02-28':'2026-03-02',
                                             '2026-03-31':'2026-02-20'}))
        validate_operations(self.d)
        self.assertEqual(calendar_due(self.d, '2026-01-01', '2026-01-31'), [])
        early = calendar_due(self.d, '2026-02-20', '2026-02-20')[0]
        self.assertEqual((early['originalDate'], early['periodFrom']), ('2026-03-31','2026-04-01'))
        later = operations(self.d, '2026-03-02','islam')['pages']['calendar'][0]['rows'][0]
        self.assertEqual((later['Исходная дата'], later['Период с']), ('2026-02-28','2026-03-01'))
        self.d['tx'] = [expense('t','200',tag='rent',calendarId='rent', periodFrom=later['Период с'])]
        self.assertEqual(calendar_due(self.d, '2026-03-01', '2026-03-31'), [])
        self.assertEqual(calendar_due(self.d, '2026-04-01', '2026-04-30')[0]['date'], '2026-04-30')

    def test_invalid_exceptions_and_unfunded_status(self):
        for raw in ['[]', 'invalid', '{"2026-01-30":"skip"}', '{"2026-01-31":"invalid"}',
                    '{"2026-01-31":"skip","2026-01-31":"skip"}']:
            self.c['exceptions'] = raw
            self.assertRaises(ValueError, validate_operations, self.d)
        self.c.pop('exceptions')
        self.c['status'] = 'paid'
        self.assertRaises(ValueError, validate_operations, self.d)
        self.d['tx'] = [expense('t','200',tag='rent',calendarId='rent', periodFrom='2026-02-01')]
        validate_operations(self.d)

    def test_role_isolation_and_overdue(self):
        self.c.update(date=TODAY, note='SECRET-BUDGET')
        for n, tag in enumerate(['withdraw', 'tax','agent','salary','payAdvance']):
            self.d['calendar'].append(dict(self.c, id='r'+str(n), tag=tag, date='2026-12-06'))
        self.d['debts'] = [dict(id='hidden', date=TODAY, direction='out', person='SECRET-PERSON',
                                amount='15', currency='USD')]
        t = operations(self.d, TODAY, 'timur')
        self.assertEqual(len(t['pages']['calendar'][0]['rows']), 1)
        self.assertEqual(len(t['pages']['calendar'][1]['rows']), 1)
        o = operations(self.d, TODAY, 'otabek')
        self.assertEqual(list(o['pages']), ['calendar'])
        self.assertEqual(len(o['pages']['calendar'][1]['rows']), 2)
        self.assertNotIn('SECRET', json.dumps([t,o]))
        self.assertEqual(operations(self.d, TODAY, 'operator')['pages'], {})
        late = operations(self.d, '2026-12-09', 'islam')['pages']['calendar'][2]['rows']
        self.assertTrue(late)
        self.assertEqual(late[0]['level'], 'red')

    def test_debt_direction_and_balance(self):
        d = dict(debts=[dict(id='d', date=TODAY, direction='out', amount='90', currency='USD')],
                 tx=[expense('t','15',tag='other',debtId='d')])
        self.assertEqual(operations(d, TODAY, 'amal')['debts'][0]['Мы должны, $'], '75.00')
        d['tx'][0]['amount'] = '100'
        self.assertEqual(operations(d, TODAY, 'amal')['debts'][0]['Нам должны, $'], '10.00')
        d['tx'][0]['kind'] = 'income'
        self.assertRaises(ValueError, validate_operations, d)


class Payroll(unittest.TestCase):
    def setUp(self):
        self.p = dict(id='p', person='Test', role='Manager', month='2026-11',
                      currency='USD', salary='1000', deductions='50', metric='tasks',
                      tasks='7', target='10', bonus='100')
        self.d = dict(payroll=[self.p])

    def test_deduction_once(self):
        self.d['tx'] = [expense('ad','80','payAdvance', periodFrom='2026-11-01'),
                        expense('t','100')]
        self.d['requests'] = [dict(id='rep', kind='report', payment='payAdvance',
                                   txId='ad', person='Test', date='2026-11-28', amount='80', currency='USD')]
        row = payroll_due(self.d, TODAY)[0]
        self.assertEqual(row['date'], TODAY)
        self.assertEqual(row['amount'], '840.00')
        self.assertEqual(len(row['refs']), 3)
        self.d['tx'].pop(0)
        self.d['requests'][0].pop('txId')
        self.assertEqual(payroll_due(self.d, TODAY)[0]['amount'], '840.00')
        self.d['requests'][0]['amount'] = '1200'
        self.assertFalse(payroll_due(self.d, TODAY))
        self.assertEqual(operations(self.d, TODAY, 'amal')['debts'][0]['Нам должны, $'], '280.00')

    def test_cap_no_facts_and_vacancy(self):
        self.p['tasks'] = '500'
        self.assertEqual(payroll_due(self.d, TODAY)[0]['amount'], '1050.00')
        self.p.pop('tasks')
        self.assertIsNone(payroll_due(self.d, TODAY)[0]['amount'])
        self.p.update(actual='0')
        self.assertRaises(ValueError, validate_operations, self.d)
        self.p.update(note='Source')
        validate_operations(self.d)
        self.assertEqual(payroll_due(self.d, TODAY)[0]['amount'], '950.00')
        self.p['hired'] = 'no'
        self.assertFalse(payroll_due(self.d, TODAY))

    def test_upload_and_hour_basis(self):
        self.p['metric'] = 'uploads'
        self.d['cards'] = [dict(id='c', date='2026-11-18', operator='Test', model='old', gb='110',
                                uploaded='2026-11-20', uploader='Test', uploadHours='4')]
        self.assertEqual(payroll_due(self.d, TODAY)[0]['amount'], '990.00')
        self.p['metric'] = 'hours'
        self.assertEqual(payroll_due(self.d, TODAY)[0]['amount'], '1000.00')
        self.d['cards'][0]['model'] = 'new'
        self.assertIsNone(payroll_due(self.d, TODAY)[0]['amount'])

    def test_empty_and_duplicate_people(self):
        self.d['payroll'].append(dict(self.p, id='another'))
        self.assertRaises(ValueError, validate_operations, self.d)
        for role in ('amal', 'timur', 'otabek', 'islam'):
            self.assertFalse(operations({}, TODAY, role)['debts'])

    def test_postponed_salary_keeps_debt_and_does_not_duplicate_calendar(self):
        self.d['calendar'] = [dict(id='sal', tag='salary', person='Test', date=TODAY,
                                   amount='1020', currency='USD', exceptions=json.dumps({TODAY:'2026-12-08'}))]
        pages = operations(self.d, TODAY, 'islam')['pages']
        self.assertFalse(pages['calendar'][0]['rows'])
        self.assertEqual(len(pages['calendar'][1]['rows']), 1)
        self.assertEqual(pages['calendar'][1]['rows'][0]['Дата'], '2026-12-08')
        self.assertEqual(len(pages['debts'][0]['rows']), 1)
        self.d['calendar'][0]['exceptions'] = json.dumps({TODAY:'skip'})
        self.assertFalse(operations(self.d, TODAY, 'islam')['pages']['calendar'][0]['rows'])

    def test_salary_month_explicit_calendar_projection(self):
        self.d['calendar'] = [dict(id='cal', tag='salary', date='2026-11-05', person='Test',
                                   amount='1020', currency='USD', repeat='monthly')]
        pay = operations(self.d, TODAY, 'islam')['pages']['calendar'][0]['rows'][0]
        self.assertEqual(pay['Период с'], '2026-11-01')
        self.d['tx'] = [expense('t','1020',calendarId='cal',periodFrom=pay['Период с'])]
        validate_operations(self.d)
        self.assertFalse(payroll_due(self.d, TODAY))
        self.assertFalse(calendar_due(self.d, TODAY, TODAY))
        self.assertTrue(calendar_due(self.d, '2026-11-05', '2026-11-05'))
        self.d['tx'][0]['kind'] = 'income'
        self.assertRaises(ValueError, validate_operations, self.d)

    def test_team_snapshot_and_shift_facts(self):
        crew = [dict(personId='a'), dict(personId='b')]
        shift = dict(id='r', date=TODAY, orderId='order',
                     jobs=[dict(id='j',name='Site',state='done',crew=crew,hours=5,actual=4.15)],
                     events=[dict(personId='a',jobId='j',type='start',source='telegram')])
        db = dict(orders=[dict(id='order',name='A')], runs15=[shift, dict(shift, id='s', approved16=True)],
                  people=[dict(id='a', name='Worker', salary=600, pay={'2026-12':{'salary':500},'2027-01':{'salary':600}}),
                          dict(id='c', name='Vacancy', vacancy=True, salary=900),
                          dict(id='b', name='Office', salary=700, operator=False)],
                  tasks25={'rows':[dict(kind='human',marks31=[dict(personId='b',stage='done',source='telegram',
                      at=int(datetime(2026,12,1,0,5,tzinfo=LOCAL).timestamp()*1000))])]})
        src = deepcopy(db)
        result = workspace_inputs({'data':{'db':db}}, '2026-12')
        self.assertEqual(src, db)
        self.assertEqual([r['people'] for r in result['plans']], ['2','0'])
        self.assertEqual(len(result['payroll']), 2)
        a, b = result['payroll']
        self.assertEqual([a['salary'],a['starts'],a['hours'],b['hours'],b['tasks']], ['500','1','2.08','2.07','1'])
        self.assertEqual(a['responses'], '1')
        for key, candidates in result.items():
            for candidate in candidates:
                self.assertEqual(clean(key, candidate), candidate)
        db['training16'] = True
        self.assertEqual(workspace_inputs(db)['payroll'], [])


if __name__ == '__main__':
    unittest.main()
