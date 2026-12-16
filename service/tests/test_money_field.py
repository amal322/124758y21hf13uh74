"""Exercise /card through the pre-existing private field-chat handler offline."""
from datetime import date
from pathlib import Path
from unittest.mock import Mock
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from telegram_source import Telegram


class FieldCardTests(unittest.TestCase):
    def setUp(self):
        self.bot = Telegram()
        self.bot.token = 'offline-only'
        self.bot._today = lambda: date(2026, 6, 4)
        self.bot.people = {'person1': 123, 'person2': 456}
        self.rows = []
        self.bot.money_card = self.rows.append

    def publish(self, **fields):
        task = dict(id='job', personId='person1', text='Пекарня', date='2026-06-04',
                    status='recording', devices=10, order='Проект', location='Точка', operator='Оператор')
        task.update(fields)
        return self.bot.sync(dict(scope=task['id'], tasks=[task]))

    def send(self, text, chat=123, sender=None, group=False, stamp=None):
        msg = {'from': {'id': sender or chat, 'is_bot': False},
               'chat': {'type': 'group' if group else 'private', 'id': chat}, 'text': text}
        if stamp is not None:
            msg['date'] = stamp
        n = len(self.bot.outbox)
        with self.bot.cv:
            self.bot._handle({'message': msg})
        if len(self.bot.outbox) > n:
            return self.bot.outbox[-1]['args']['text']
        return ''

    def test_command_with_assignment_and_day_report(self):
        self.publish()
        self.assertIn('/card', self.bot.outbox[-1]['args']['text'])
        reply = self.send('/card@egox_field_bot SD-001 023 old 88,25 | Азиз, Али | 40,3 10')
        self.assertIn('переданы на проверку', reply)
        self.assertNotIn('$', reply)
        self.assertEqual(len(self.rows), 1)
        item = self.rows[0]
        self.assertIn('Telegram', item['source'])
        self.assertIn('person1', item['source'])
        self.assertEqual({k: v for k, v in item.items() if k != 'source'},
                         dict(card='SD-001', device='023', model='old', gb='88.25',
                              location='Точка', order='Проект', operator='Оператор', date='2026-06-04',
                              workers='Азиз, Али', reportedHours='40.3', reportedDevices='10'))
        self.assertFalse(self.bot.events()['events'])

    def test_fail_closed_private_linked_current_active_assignment(self):
        message = '/card A 01 new 10'
        self.send(message)
        self.publish()
        for fields in ({'chat': 456}, {'chat': 321}, {'group': True}, {'sender': 999},
                       {'stamp': 123456}, {'stamp': 'bad'}):
            self.send(message, **fields)
        self.bot.sync(dict(scope='job', tasks=[]))
        self.send(message)
        for i, status in enumerate(('planned', 'enroute', 'arrived', 'ready', 'issue', 'cancelled')):
            self.publish(status=status, id='job' + str(i))
        self.publish(date='2026-06-03', id='previous')
        self.publish(date='2026-06-05', id='future')
        self.publish(id='legacy', location=None)
        self.send(message)
        self.assertEqual(self.rows, [])

    def test_disambiguate_multiple_projects_and_keep_prompt(self):
        self.publish(id='a')
        self.publish(id='b', location='Рынок', order='Второй заказ', status='done')
        self.bot.prompts[123] = ('keep',)
        help_text = self.send('/card')
        code = next(v.split(' ')[0] for v in help_text.splitlines() if 'Рынок' in v)
        self.send('/card A 01 new 10')
        self.send('/card A 01 new 10 fakecode')
        self.assertEqual(self.rows, [])
        self.send('/card - 01 new 10 ' + code)
        self.assertNotIn('card', self.rows[0])
        self.assertEqual(self.rows[0]['location'], 'Рынок')
        self.assertEqual(self.rows[0]['order'], 'Второй заказ')
        self.assertEqual(self.rows[0]['model'], 'new')
        self.assertEqual(self.bot.prompts[123], ('keep',))
        self.bot.unpair({'personId': 'person1'})
        self.send('/card - 01 new 20 ' + code)
        self.assertEqual(len(self.rows), 1)

    def test_reject_bad_input_and_mask_staging_errors(self):
        self.publish()
        for invalid in ('', '- - old 1', 'A B old -10', 'A B new text', 'A B foo 123',
                        'A B new 2 extra fraudulent', 'A B old 1 || 4 -1', 'A B old =C1'):
            self.send('/card ' + invalid)
        self.assertFalse(self.rows)
        for fn in (Mock(side_effect=RuntimeError('secret payroll data!')), lambda x: False, None):
            self.bot.money_card = fn
            reply = self.send('/card A B old 10')
            self.assertNotIn('secret', reply)
            self.assertNotIn('переданы на проверку', reply)


if __name__ == '__main__':
    unittest.main()
