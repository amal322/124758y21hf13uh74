"""End-to-end finance API tests with temporary storage, synthetic rows and no bot."""
import base64
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.api import Money, Forbidden
from money.store import Cloud
from money.bank import read_sheet, xlsx

TODAY = '2026-12-15'
OWNER_NOTE = 'OWNER_ONLY_JOURNAL_TEST'
SECRET_DETAIL = 'OWNER_PRIVATE_REQUISITES'
SECRET_STAFF = 'PRIVATE_TEST_STAFF'
SECRET_ORDER = 'PRIVATE_TEST_CONTRACT'


def change(table, **row):
    return {'table': table, 'row': row}


def expense(**overrides):
    row = dict(account='test_primary', currency='USD', amount='7.11', date=TODAY,
               kind='expense', note=OWNER_NOTE, order='50k', category='Бензин', tag='fuel')
    row.update(overrides)
    return change('tx', **row)


def encoded(x):
    return json.dumps(x, ensure_ascii=False, allow_nan=False)


class MoneyTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        clock = patch('money.api.now_date', return_value=TODAY)
        clock.start()
        self.addCleanup(clock.stop)
        self.app = Money(tmp.name, {}, env={})
        self.addCleanup(self.app.bot.close)
        self.keys = dict(self.app.keys)
        self.sessions = {role: self.app.handle(dict(op='login', key=key), '')['token']
                         for role, key in self.keys.items()}

    def call(self, role, op, **kw):
        return self.app.handle(dict(op=op, **kw), self.sessions[role])

    def stage(self, *changes, role='amal', **kw):
        return self.call(role, 'stage', rev=self.app.store.read()[0], changes=list(changes), **kw)

    def approve(self, preview):
        return self.call('amal', 'approve', token=preview['token'], answer='да')

    def backups(self):
        return sorted(self.app.folder.glob('before-*.json'))

    def seed(self):
        self.approve(self.stage(
            change('settings', details=SECRET_DETAIL),
            change('payroll', month='2026-12', person=SECRET_STAFF, salary='546.91', currency='USD'),
            change('orders', name=SECRET_ORDER, client='Private', budget='99877.12'),
            expense(),
            expense(account='field', field='yes', location='Test location', amount='1.92'),
            expense(tag='tax', amount='3.09')))

    def test_budget_import_divides_group_total_by_duration(self):
        from money.ingest import import_sheet
        lines=[[''] for i in range(57)]
        lines[5]=['Статья / должность']
        lines[56]=['1.9 Транспорт','3','пара / нед.','18','','4','168']
        r,_=import_sheet({},xlsx(lines),'test.xlsx',dict(table='budgets',estimate=True,date=TODAY,order='A'))
        self.assertEqual(r[0]['amount'],'42.00')
        self.assertEqual(r[0]['period'],'week')
        self.assertEqual(r[0]['date'],'2026-12-09')
        lines[55]=['1.8 Жильё','','','','11.20']
        r,_=import_sheet({},xlsx(lines),'test.xlsx',dict(table='budgets',estimate=True,date=TODAY,order='A',months=2,weeks=2))
        self.assertEqual([x['date'] for x in r],['2026-12-01','2027-01-01','2026-12-09','2026-12-16'])

    def test_login_logout_expiry_credential_rejection(self):
        with self.assertRaises(Forbidden):
            self.app.handle({'op': 'list'}, '')
        with self.assertRaises(Forbidden):
            self.app.handle({'op': 'login', 'key': 'wrong'}, '')
        with self.assertRaises(Forbidden):
            self.app.handle({'op': 'list'}, self.keys['amal'])
        self.call('islam', 'logout')
        with self.assertRaises(Forbidden):
            self.call('islam', 'list')
        self.app.sessions[self.sessions['amal']] = ('amal', 0)
        with self.assertRaises(Forbidden):
            self.call('amal', 'list')

    def test_empty_totals_are_not_zero_and_reads_are_pure(self):
        for owner in ('amal', 'islam'):
            r = self.call(owner, 'list')
            self.assertEqual(len(r['metrics']), 6)
            self.assertTrue(all(m['value'] is None for m in r['metrics']))
            self.assertNotIn('token', r)
            self.assertFalse(r['bot']['enabled'])
        self.assertEqual(self.app.store.read(), (0, {}))
        self.assertFalse(self.backups())

    def test_only_amal_can_write_after_explicit_answer_and_backup(self):
        staged = self.stage(expense())
        self.assertEqual(staged['diff'][0]['before'], None)
        self.assertEqual(staged['diff'][0]['after']['amount'], '7.11')
        for role in ('timur', 'otabek', 'islam'):
            with self.assertRaises(Forbidden):
                self.call(role, 'approve', token=staged['token'], answer='да')
        for invalid in ('yes', 'ок', '', False):
            with self.assertRaises(Forbidden):
                self.call('amal', 'approve', token=staged['token'], answer=invalid)
        self.assertFalse(self.backups())
        self.assertEqual(self.app.store.read(), (0, {}))
        self.assertEqual(self.approve(staged)['revision'], 1)
        self.assertEqual(len(self.backups()), 1)
        original = json.loads(self.backups()[0].read_bytes())
        self.assertEqual((original['revision'], original['data']), (0, {}))
        before = self.app.store.read()[1]
        edited = {**before['tx'][0], 'amount': '0.01'}
        later = self.stage(change('tx', **edited))
        self.assertEqual(later['diff'][0]['before']['amount'], '7.11')
        self.assertEqual(later['diff'][0]['after']['amount'], '0.01')
        self.approve(later)
        self.assertEqual(len(self.backups()), 2)
        self.assertEqual(json.loads(self.backups()[1].read_bytes())['data'], before)
        self.assertEqual(self.app.store.read()[1]['tx'][0]['amount'], '0.01')
        with self.assertRaises((ValueError, Forbidden)):
            self.approve(later)
        self.assertEqual(self.app.store.read()[0], 2)

    def test_recheck_stale_queue_never_overwrites_a_modified_row(self):
        p=self.stage(expense(),role='islam')
        self.call('islam','share',token=p['token'])
        self.approve(self.stage(change('orders',name='A')))
        with self.assertRaises(Forbidden):
            self.call('islam','recheck',token=p['token'])
        q=self.call('amal','recheck',token=p['token'])
        self.assertEqual(self.app.store.read()[0],1)
        self.assertNotEqual(q['token'],p['token'])
        self.approve(q)
        entry=self.app.store.read()[1]['tx'][0]
        other=self.stage(change('tx',**{**entry,'amount':'2'}),role='islam')
        self.call('islam','share',token=other['token'])
        self.approve(self.stage(change('tx',**{**entry,'amount':'3'})))
        with self.assertRaises(ValueError): self.call('amal','recheck',token=other['token'])
        self.assertEqual(self.app.store.read()[1]['tx'][0]['amount'],'3')

    def test_failed_backup_prevents_commit(self):
        preview = self.stage(expense())
        with patch('money.store.private_file', side_effect=OSError('test backup unavailable')):
            with self.assertRaises((OSError, ValueError)):
                self.approve(preview)
        self.assertEqual(self.app.store.read(), (0, {}))
        self.assertFalse(self.backups())

    def test_expired_rejected_stale_requests_are_not_replayed(self):
        p = self.stage(expense())
        self.app.pending[p['token']]['expires'] = 0
        with self.assertRaises((ValueError, Forbidden)):
            self.approve(p)
        p = self.stage(expense())
        self.call('amal', 'reject', token=p['token'])
        with self.assertRaises((ValueError, Forbidden)):
            self.approve(p)
        first, second = self.stage(expense()), self.stage(expense(amount='7.12'))
        self.approve(first)
        with self.assertRaises(ValueError):
            self.approve(second)
        with self.assertRaises(ValueError):
            self.call('amal', 'stage', rev=0, changes=[expense()])
        self.assertEqual(self.app.store.read()[0], 1)
        self.assertEqual(len(self.backups()), 1)

    def test_changed_source_with_same_revision_invalidates_preview(self):
        preview = self.stage(expense())
        with patch.object(self.app.store, 'read', return_value=(0, {'settings': []})), \
             patch.object(self.app.store, 'commit') as commit:
            with self.assertRaises(ValueError):
                self.approve(preview)
            commit.assert_not_called()
        self.assertFalse(self.backups())

    def test_concurrent_store_write_checks_image_prior_to_backup(self):
        self.approve(self.stage(expense()))
        previous = self.app.store.read()
        backups = self.backups()
        with self.assertRaises(ValueError):
            self.app.store.commit(previous[0], {}, {}, 'stale before image')
        self.assertEqual(self.backups(), backups)
        self.assertEqual(self.app.store.read(), previous)

    def test_invalid_supabase_configuration_has_no_local_fallback(self):
        for env in ({'EGOX_MONEY_STORE': 'supabase'},
                    {'EGOX_MONEY_STORE': 'supabse'},
                    {'EGOX_SUPABASE_URL': 'http://invalid'},
                    {'EGOX_SUPABASE_PUBLISHABLE': 'invalid'},
                    {'EGOX_MONEY_KEY_AMAL': 'short'}):
            with self.subTest(config=list(env)), tempfile.TemporaryDirectory() as tmp:
                with self.assertRaises(ValueError):
                    Money(tmp, {}, env=env)
                if any(k.startswith('EGOX_SUPABASE') or k == 'EGOX_MONEY_STORE' for k in env):
                    self.assertFalse((Path(tmp) / 'money-private' / 'ledger.db').exists())

    def test_explicit_local_mode_rejects_cloud_settings(self):
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(ValueError,'локальный журнал'):
                Money(root,{},env={'EGOX_MONEY_STORE':'local','EGOX_SUPABASE_URL':'https://example.supabase.co'})
            self.assertFalse((Path(root)/'money-private'/'ledger.db').exists())

    def test_backup_must_match_revision_and_payload(self):
        stage = self.stage(expense())
        with patch.object(Path,'read_bytes',return_value=b'{"revision":7,"data":{}}'):
            with self.assertRaisesRegex(ValueError,'копию'):
                self.approve(stage)
        self.assertEqual(self.app.store.read(),(0,{}))
        self.approve(stage)
        self.assertEqual(self.app.store.read()[0],1)

    def test_invalid_local_snapshot_never_becomes_an_empty_report(self):
        store = self.app.store
        with store.db() as db:
            db.execute('INSERT INTO history (revision,data) VALUES (?,?)',(1,'{"tx": {}}'))
        with self.assertRaises(ValueError):
            store.read()

    def test_cloud_read_rejects_negative_revision(self):
        cloud = Cloud.__new__(Cloud)
        with patch.object(cloud,'call',return_value={'revision':-1,'data':{}}), self.assertRaises(ValueError):
            cloud.read()

    def test_supabase_commit_requires_actual_revision_number(self):
        # Mock the RPC directly. No credentials or network access.
        cloud = Cloud.__new__(Cloud)
        for result in (True, "1", 1.0, None):
            with patch.object(cloud, 'call', return_value=result), self.assertRaises(ValueError):
                cloud.commit(0, {}, {}, 'test')
        with patch.object(cloud, 'call', return_value=1):
            self.assertEqual(cloud.commit(0, {}, {}, 'test'), 1)

    def test_incoming_cards_require_review_and_keep_source_on_rejection(self):
        source = dict(card='example', model='old', date=TODAY, gb='1')
        self.app.card(source)
        self.assertEqual(self.app.store.read(), (0, {}))
        card = self.call('amal', 'list')['received'][0]
        for role in ('timur', 'otabek'):
            self.assertFalse(self.call(role, 'list')['received'])
            with self.assertRaises(Forbidden):
                self.call(role, 'dismiss', incoming=card['key'])
        stage = self.stage(change('cards', **source), incoming=card['key'])
        self.call('amal', 'reject', token=stage['token'])
        self.assertTrue(self.app.incoming())
        self.approve(self.stage(change('cards', **source), incoming=card['key']))
        self.assertFalse(self.app.incoming())
        self.assertEqual(self.app.store.read()[1]['cards'][0]['card'], 'example')
        with self.assertRaises(ValueError):
            self.stage(change('cards', **source), incoming=card['key'])

    def test_dismissal_invalidates_pending_card_and_foreign_packages_cannot_consume_it(self):
        source = dict(card='example', model='old', date=TODAY, gb='1')
        self.app.card(source)
        key = self.app.incoming()[0]['key']
        with self.assertRaises(ValueError):
            self.stage(expense(), incoming=key)
        preview = self.stage(change('cards', **source), incoming=key)
        self.call('amal', 'dismiss', incoming=key)
        with self.assertRaises(ValueError):
            self.approve(preview)
        self.assertFalse(self.backups())
        self.assertEqual(self.app.store.read(), (0, {}))

    def test_staff_classification_restricted_even_for_legacy_field_entries(self):
        row = expense(amount='989898.98', category='Офис → Зарплаты', tag='other', field='yes')
        with self.assertRaises(ValueError):
            self.stage(row)
        d = {'tx': [dict(row['row'], id='staff')]}
        with patch.object(self.app.store, 'read', return_value=(1, d)):
            self.assertNotIn('989898', encoded(self.call('timur', 'list')))
            self.assertEqual(self.call('islam', 'executive')['current']['staff'], 989898.98)

    def test_bad_filters_and_changes_are_rejected_before_any_write(self):
        for changes in ([None], [{}], [{'table': 'tx', 'row': []}], [{'table': [], 'row': {}}]):
            with self.assertRaises(ValueError):
                self.call('amal', 'stage', changes=changes, rev=0)
        with self.assertRaises(ValueError):
            self.call('amal', 'list', q=[])
        self.assertEqual(self.app.store.read(), (0, {}))

    def test_nonowners_see_sanitised_list_export_and_chat(self):
        self.seed()
        for owner in ('amal', 'islam'):
            full = self.call(owner, 'list')
            for private in (OWNER_NOTE, SECRET_DETAIL, SECRET_STAFF, SECRET_ORDER):
                self.assertIn(private, encoded(full))
            for key in self.keys.values():
                self.assertNotIn(key, encoded(full))
        for role in ('timur', 'otabek'):
            safe = self.call(role, 'list')
            self.assertEqual(safe['history'], [])
            self.assertEqual(safe['received'], [])
            self.assertFalse({'payroll', 'bank', 'economics', 'forecast', 'budget'} & set(safe['pages']))
            content = [safe]
            for question in ('зарплата', 'расходы по заказам', 'к оплате сегодня', 'что не так'):
                content.append(self.call(role, 'ask', question=question))
            for page in safe['pages']:
                raw = self.call(role, 'export', page=page)['b64']
                content.append(read_sheet(base64.b64decode(raw), 'report.xlsx'))
            for private in (SECRET_ORDER, SECRET_DETAIL, SECRET_STAFF, OWNER_NOTE, '99877.12', '546.91'):
                self.assertNotIn(private, encoded(content))
            self.assertEqual([r['amount'] for r in safe['data']['tx']],
                             ['1.92'] if role == 'timur' else ['3.09'])
            for op in ('bank', 'workspace', 'sheet', 'import', 'invoice', 'print', 'act'):
                with self.assertRaises(Forbidden):
                    self.call(role, op)
        self.assertEqual(self.app.store.read()[0], 1)

    def test_restricted_user_cannot_alter_salary_budget_or_overwrite_rows(self):
        self.seed()
        for role in ('timur', 'otabek'):
            for item in (change('settings', company='hidden'),
                         change('orders', name='new', budget='0.01'),
                         change('bank', account='secret'),
                         change('payroll', person='someone'),
                         expense(tag='salary'),
                         change('requests', id='unknown', amount='5')):
                with self.assertRaises((ValueError, Forbidden)):
                    self.stage(item, role=role)
        self.assertEqual(self.app.store.read()[0], 1)

    def test_shared_package_must_be_opened_by_amal_not_just_its_author(self):
        staged = self.stage(expense(), role='islam')
        token = staged['token']
        self.call('islam', 'share', token=token)
        self.call('islam', 'review', token=token)
        self.assertIn(token, encoded(self.call('amal', 'list')['pending']))
        with self.assertRaises((ValueError, Forbidden)):
            self.approve(staged)
        self.assertEqual(self.app.store.read(), (0, {}))
        self.assertFalse(self.backups())
        reviewed = self.call('amal', 'review', token=token)
        self.assertEqual(reviewed['diff'], staged['diff'])
        self.assertEqual(self.approve(reviewed)['revision'], 1)

    def test_restricted_export_rejects_private_views_and_role_override(self):
        self.seed()
        for role in ('otabek', 'timur'):
            for page in ('budget', 'payroll', 'invoices', 'bank'):
                with self.assertRaises(Forbidden):
                    self.app.handle({'op': 'export', 'role': 'amal', 'page': page},
                                    self.sessions[role])
            self.assertEqual(self.app.handle({'op': 'list', 'role': 'amal'},
                                              self.sessions[role])['role'], role)

    def test_treasurer_rate_review_is_private_until_shared(self):
        self.seed()
        before = self.app.store.read()[1]['settings'][0]
        staged = self.stage(change('settings', rate='11111'), role='otabek')
        token = staged['token']
        self.assertNotIn(SECRET_DETAIL, encoded(staged))
        with self.assertRaises(Forbidden):
            self.call('otabek', 'review', token=token)
        with self.assertRaises((ValueError, Forbidden)):
            self.approve(staged)
        self.assertEqual(self.call('amal', 'list')['pending'], [])
        self.call('otabek', 'share', token=token)
        self.assertIn(token, encoded(self.call('amal', 'list')['pending']))
        for role in ('timur', 'islam'):
            with self.assertRaises(Forbidden):
                self.call(role, 'review', token=token)
        reviewed = self.call('amal', 'review', token=token)
        self.assertEqual(reviewed['diff'][0]['before'], before)
        self.approve(reviewed)
        current = self.app.store.read()[1]['settings'][0]
        self.assertEqual(current['rate'], '11111')
        self.assertEqual(current['details'], SECRET_DETAIL)

    def test_field_report_and_withdrawal_stay_drafts_until_owner_review(self):
        field = change('requests', date=TODAY, kind='report', tag='fuel',
                       currency='USD', amount='1.43', note='Автомобиль', payment='cash')
        withdrawal = change('tx', date=TODAY, kind='transfer', tag='withdraw', currency='USD',
                            amount='2.00', account='bank', toAccount='cash', note='Выдано на поле')
        for i, (role, item) in enumerate((('timur', field), ('otabek', withdrawal))):
            staged = self.stage(item, role=role)
            self.assertEqual(self.app.store.read()[0], i)
            self.call(role, 'share', token=staged['token'])
            reviewed = self.call('amal', 'review', token=staged['token'])
            self.approve(reviewed)
        d = self.app.store.read()[1]
        self.assertEqual(len(d['requests']), 1)
        self.assertEqual(d['tx'][0]['kind'], 'transfer')
        self.assertEqual(d['tx'][0]['toAmount'], d['tx'][0]['amount'])
        self.assertEqual(d['tx'][0]['field'], 'yes')

    def test_import_bank_is_read_only_until_approval_and_match_uses_new_approval(self):
        content = xlsx([['Date', 'Amount', 'Reference', 'Balance', 'Note'],
                        [TODAY, '-1.02', 'ABC', '1.00', 'Транспорт']])
        opts = dict(table='bank', account='My test', currency='USD', file='kdb.xlsx',
                    content=base64.b64encode(content).decode())
        self.assertEqual(self.call('amal', 'sheet', **opts)['n'], 2)
        rows = self.call('amal', 'import', **opts)['rows']
        self.assertEqual(self.app.store.read(), (0, {}))
        self.approve(self.stage(change('bank', **rows[0])))
        bankrow = self.app.store.read()[1]['bank'][0]
        with self.assertRaises(ValueError):
            self.stage(change('bank', **rows[0]))
        with self.assertRaises(ValueError):
            self.stage(change('bank', **{**bankrow, 'delta': '-10'}))
        draft = self.call('amal', 'bank', id=bankrow['id'])['row']
        self.assertEqual(draft['bankId'], bankrow['id'])
        self.assertNotIn('tx', self.app.store.read()[1])
        self.approve(self.stage(change('tx', **draft)))
        self.assertEqual(self.app.store.read()[0], 2)
        self.assertEqual(self.app.store.read()[1]['tx'][0]['amount'], '1.02')
        with self.assertRaises(ValueError):
            self.call('amal', 'bank', id=bankrow['id'])

    def test_chat_answers_have_sources_and_never_commit(self):
        self.approve(self.stage(expense()))
        revision, d = self.app.store.read()
        result = self.call('islam', 'ask', question='сколько ушло на бензин по 50k в декабре')
        answer = result['sections'][0]['rows'][0]
        self.assertEqual(answer['Сумма, $'], '7.11')
        self.assertIn(d['tx'][0]['id'], answer['refs'])
        proposal = self.call('amal', 'ask', question='Запиши сегодня 3 USD на бензин')
        self.assertIn('draft', proposal['sections'][0])
        self.call('amal', 'ask', question='да')
        self.assertEqual(self.app.store.read(), (revision, d))
        self.assertFalse(self.app.pending)

    def test_bad_or_incomplete_batch_is_atomic(self):
        for bad in (expense(amount='0.001'), expense(date='2027-01-01'), expense(amount=''),
                    expense(kind='exchange'), change('cards', date='invalid')):
            with self.assertRaises((ValueError, Forbidden)):
                self.stage(expense(), bad)
        self.assertEqual(self.app.store.read(), (0, {}))
        self.assertFalse(self.app.pending)


if __name__ == '__main__':
    unittest.main()
