"""Synthetic in-memory records only. No workbooks or statements on disk."""
from copy import deepcopy
from decimal import Decimal
from io import BytesIO
import json
from pathlib import Path
import sys
import unittest
from zipfile import ZIP_DEFLATED, ZipFile
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from money.bank import (bank, bank_balances, bank_draft, parse_bank, read_sheet,
                        read_sheet_names, validate_bank, xlsx)

DAY = '2026-03-11'


def _rewrite_xlsx(raw, updates):
    buf = BytesIO()
    with ZipFile(BytesIO(raw)) as z, ZipFile(buf, 'w', ZIP_DEFLATED) as out:
        for name in z.namelist():
            out.writestr(name, updates.get(name, z.read(name)))
        for name in set(updates) - set(z.namelist()):
            out.writestr(name, updates[name])
    return buf.getvalue()


class TableTests(unittest.TestCase):
    def test_excel_export_round_trip_preserves_ids_untrusted_text_and_blanks(self):
        rows = [['Строка', 'ID', 'Сумма, $', 'Назначение'],
                ['=2+3', '000123', '0.01', '<экранирование> & аннотация'],
                [], ['+123', '01', '-9.01', ' A\nB '], ['@Я', '1', '', '-2+5']]
        content = xlsx(rows)
        with ZipFile(BytesIO(content)) as book:
            for name in book.namelist():
                root = ET.fromstring(book.read(name))
                self.assertIsNone(root.find('.//{*}f'))
            sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
            self.assertEqual(sheet.find(".//{*}c[@r='C2']").get('t'), 'n')
            self.assertEqual(sheet.find(".//{*}c[@r='B2']").get('t'), 'inlineStr')
        self.assertEqual(read_sheet_names(content, 'save.xlsx'), ['Отчёт'])
        self.assertEqual(read_sheet(content, 'save.xlsx', 'Отчёт'), rows)
        with self.assertRaises(ValueError):
            read_sheet(content, 'save.xlsx', 'Другой лист')

    def test_report_keeps_numeric_cells_across_sections(self):
        data = [['Пример'], ['Уточнение'], ['Сумма, $', 'Источники'],
                ['0.11', '00123'], [], ['Сверка'], [''], ['Код', 'Расход, сум', 'Источники'],
                ['010', '42.00', 'ref'], ['Источники', 'Раздел', 'Документ']]
        with ZipFile(BytesIO(xlsx(data))) as book:
            sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
            for ref in ('A4', 'B9'):
                self.assertEqual(sheet.find(".//{*}c[@r='" + ref + "']").get('t'), 'n')
            for ref in ('B4', 'A9'):
                self.assertEqual(sheet.find(".//{*}c[@r='" + ref + "']").get('t'), 'inlineStr')

    def test_shared_strings_dates_and_sparse_rows(self):
        updates = {
            'xl/sharedStrings.xml': '<sst><si><r><t>ст</t></r><r><t>рока</t></r></si></sst>',
            'xl/styles.xml': '<styleSheet><numFmts><numFmt numFmtId="165" formatCode="dd.mm.yyyy"/></numFmts>'
                             '<cellXfs><xf/><xf numFmtId="165"/></cellXfs></styleSheet>',
            'xl/worksheets/sheet1.xml':
                '<worksheet><sheetData><row r="2"><c r="B2" t="s"><v>0</v></c>'
                '<c r="D2" s="1"><v>45658.25</v></c><c r="E2"><f>SUM(1,2)</f><v>3</v></c>'
                '<c r="F2"><f>SUM(1,2)</f></c></row></sheetData></worksheet>'}
        content = _rewrite_xlsx(xlsx([]), updates)
        self.assertEqual(read_sheet(content, 'a.xlsx'),
                         [[], ['', 'строка', '', '2025-01-01', '3', '#НЕТ_ЗНАЧЕНИЯ!']])

    def test_unusable_xml_or_size_fails_without_partial_import(self):
        cases = [
            '<!DOCTYPE worksheet><worksheet/>',
            '<worksheet><sheetData><row r="999999"/></sheetData></worksheet>',
            '<worksheet><sheetData><row><c r="XXX1"/></row></sheetData></worksheet>',
            '<worksheet><sheetData><row><c t="s"><v>-1</v></c></row></sheetData></worksheet>']
        for text in cases:
            raw = _rewrite_xlsx(xlsx([]), {'xl/worksheets/sheet1.xml': text})
            with self.assertRaises(ValueError):
                read_sheet(raw, 'a.xlsx')
        for raw, name in ((b'bad', 'x.xlsx'), (b'xyz', 'a.xls'), (b'', 'empty.csv')):
            with self.assertRaises(ValueError):
                read_sheet(raw, name)

    def test_csv_quoting_cp1251_and_blank_rows(self):
        raw = 'Дата;Дебет;Кредит;Назначение\r\n\r\n11.03.2026;100,45;;"А; Б"\r\n'
        self.assertEqual(read_sheet(raw.encode('cp1251'), 'a.csv')[1:], [[], ['11.03.2026', '100,45', '', 'А; Б']])
        self.assertEqual(read_sheet_names(raw.encode(), 'a.CSV'), ['CSV'])
        self.assertEqual(read_sheet(('sep=;\n'+raw).encode('utf-8-sig'), 'a.csv')[0][1], 'Дебет')


class ParserTests(unittest.TestCase):
    def test_xlsx_bilingual_debit_and_credit_headers_tashkent_dates_and_footer(self):
        raw = xlsx([['Выписка по лицевому счёту'], [],
                    ['Дата операции', 'Дебет', 'Кредит', 'Остаток', '№ док.', 'Назначение платежа', 'Валюта'],
                    ['11.03.2026', '12 000,01', '0', '800,00', 'A1', 'Доставка', 'UZS'],
                    ['11.03.2026 09:00:01', '', '1,000.55', '1 800,55', 'A2', 'Поставка', '860'],
                    ['Итого', '12 000,01', '1,000.55']])
        result = parse_bank(raw, 'книга.xlsx', 'A', 'UZS')
        self.assertEqual([r['delta'] for r in result], ['-12000.01', '1000.55'])
        self.assertEqual(result[1]['balance'], '1800.55')
        self.assertEqual(result[0]['ref'], 'A1')
        self.assertEqual(result[0]['note'], 'Доставка')
        self.assertEqual(result[1]['date'], DAY)
        self.assertIn('строка 4', result[0]['source'])
        self.assertNotIn('id', result[0])

    def test_mapped_csv_english_direction(self):
        raw = b'Report\nTime,Move,Side,Value,Id1\n2026-03-11,0.01,DR,20,A1\n'
        mapping = dict(date='Time', delta=1, direction='Side', balance=3, ref=4, header=1)
        row = parse_bank(raw, 'a.csv', 'A', 'USD', mapping)[0]
        self.assertEqual(row['ref'], 'A1')
        self.assertEqual(row['delta'], '-0.01')
        self.assertEqual(row['balance'], '20.00')

    def test_signed_csv_decimal_and_blank_balance(self):
        raw = 'Date;Amount;Note\n2026-03-11;(23,05);Печать\n'.encode()
        r = parse_bank(raw, 'a.csv', 'A', 'USD')[0]
        self.assertEqual(r['delta'], '-23.05')
        self.assertEqual(r['balance'], '')

    def test_dual_columns_conflicts_and_missing_data_fail_closed(self):
        for row in [
            [DAY, '1', '1', '', 'USD'], [DAY, '1', '0', '1', 'USD'],
            [DAY, '3', '0', '', 'UZS'], ['32.02.2026', '1', '0', '', 'USD'],
            [DAY, '', '', '', 'USD'], [DAY, '', '1.333', '', 'USD'],
            [DAY, '', '1,2.03', '', 'USD'], [DAY, '', '=2+3', '', 'USD'],
            [DAY, '', 'UZS 12', '', 'USD'], [DAY, '', '#НЕТ_ЗНАЧЕНИЯ!', '', 'USD']]:
            raw = xlsx([['Date', 'Debit', 'Credit', 'Amount', 'Currency'], row])
            with self.subTest(row=row), self.assertRaisesRegex(ValueError, 'Строка 2'):
                parse_bank(raw, 'a.xlsx', 'A', 'USD')

    def test_duplicate_import_parse_and_history(self):
        raw = xlsx([['Date', 'Amount'], [DAY, '0.10'], [DAY, '0,1']])
        with self.assertRaisesRegex(ValueError, 'повтор'):
            parse_bank(raw, 'a.xlsx', 'A', 'USD')
        duplicate = {'account': 'A', 'currency': 'USD', 'delta': '0.10', 'date': DAY, 'ref': '001'}
        with self.assertRaisesRegex(ValueError, 'повтор'):
            validate_bank({'bank': [dict(duplicate, id='one'), dict(duplicate, id='two', note='изменено')]})

    def test_mapping_is_explicit_and_unambiguous(self):
        raw = xlsx([['Date', 'Memo', 'Amount', 'Value date'], [DAY, DAY, '12', DAY]])
        with self.assertRaisesRegex(ValueError, 'вручную'):
            parse_bank(raw, 'a.xlsx', 'A', 'USD')
        self.assertEqual(parse_bank(raw, 'a.xlsx', 'A', 'USD', {'date': 'Date'})[0]['delta'], '12.00')
        for mapping in ({'date': 99}, {'date': 0, 'delta': 0}, {'unknown': 'x'}, {'header': -1}):
            with self.assertRaises(ValueError):
                parse_bank(raw, 'a.xlsx', 'A', 'USD', mapping)


def statement(id_, delta, after, name='A', cur='USD', **kwargs):
    return dict(id=id_, account=name, currency=cur, date=DAY, delta=delta, balance=after, **kwargs)


def ledger(id_, kind, amount, **other):
    return dict(id=id_, date=DAY, kind=kind, account='A', currency='USD', amount=amount,
                note='Тестовая проверка', **other)


def account(name='A', cur='USD', opening='100'):
    return dict(id='acct'+name, name=name, currency=cur, date=DAY, opening=opening)


class MatchingTests(unittest.TestCase):
    def test_no_drafts_added_to_ledger(self):
        d = dict(bank=[statement('r1', '-12.33', '87.67', note='Аренда')])
        original = deepcopy(d)
        self.assertEqual(bank_draft(d, 'r1')['kind'], 'expense')
        self.assertEqual(bank_draft(d, 'r1')['amount'], '12.33')
        self.assertEqual(bank_draft(d, 'r1')['note'], 'Аренда')
        self.assertEqual(bank(d, DAY)[-2]['rows'][0]['Сверка'], 'Нет в учёте')
        self.assertEqual(d, original)
        with self.assertRaises(ValueError):
            bank_draft(d, 'no')

    def test_confirmed_to_kopeck_in_both_currencies(self):
        d = dict(accounts=[account(), account('B', 'UZS', '10.25')],
                 bank=[statement('r1', '-0.01', '99.99'),
                       statement('r2', '121.50', '131.75', 'B', 'UZS')],
                 tx=[ledger('t', 'exchange', '0.01', toAmount='121.50', toCurrency='UZS',
                            toAccount='B', bankId='r1', toBankId='r2')])
        validate_bank(d)
        sections = bank(d, DAY)
        json.dumps(sections)
        self.assertEqual(sections[0]['rows'][0]['Разница, $'], '0.00')
        self.assertEqual(sections[1]['rows'][0]['Разница, сум'], '0.00')
        self.assertEqual([s['rows'][0]['Проверка'] for s in sections[:2]], ['Сверено', 'Сверено'])
        with self.assertRaises(ValueError):
            bank_draft(d, 'r2')
        d['accounts'][1]['opening'] = '10.24'
        self.assertEqual(bank(d, DAY)[1]['rows'][0]['Разница, сум'], '-0.01')
        self.assertEqual(bank(d, DAY)[1]['rows'][0]['level'], 'red')

    def test_movement_draft_has_two_legs_and_no_income(self):
        d = dict(bank=[statement('a', '-50', '50', note='Между счетами'),
                       statement('b', '50', '50', 'B', note='Между счетами')])
        proposal = bank_draft(d, 'b')
        self.assertEqual(proposal['bankId'], 'a')
        self.assertEqual(proposal['toBankId'], 'b')
        self.assertEqual(proposal['kind'], 'transfer')
        self.assertEqual(proposal['toAmount'], '50.00')
        proposal['id'] = 't'
        validate_bank(dict(d, tx=[proposal]))
        d['bank'][0]['note'] = 'Снятие наличных'
        self.assertNotIn('kind', bank_draft(dict(bank=[d['bank'][0]]), 'a'))

    def test_candidates_and_ambiguity_never_marked_as_verified(self):
        d = dict(accounts=[account()], bank=[statement('k', '5.01', '105.01')],
                 tx=[ledger('t1', 'income', '5.01')])
        self.assertEqual(bank(d, DAY)[-2]['rows'][0]['Сверка'], 'Сверить совпадение')
        self.assertNotEqual(bank(d, DAY)[0]['rows'][0]['Проверка'], 'Сверено')
        d['tx'].append(ledger('t2', 'income', '5.01'))
        row = bank(d, DAY)[-2]['rows'][0]
        self.assertEqual(row['Сверка'], 'Неоднозначное совпадение')
        self.assertEqual(set(row['refs']), {'k', 't1', 't2'})
        with self.assertRaisesRegex(ValueError, 'совпадение'):
            bank_draft(d, 'k')

    def test_wrong_side_amount_currency_date_account_and_reused_id(self):
        good = ledger('t', 'expense', '0.10', bankId='r')
        base = dict(bank=[statement('r', '-0.10', '99.90')])
        validate_bank(dict(base, tx=[good]))
        for change in [dict(kind='income'), dict(amount='0.11'), dict(currency='UZS'),
                       dict(account='B'), dict(date='2026-03-12'), dict(bankId='no')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_bank(dict(base, tx=[{**good, **change}]))
        with self.assertRaisesRegex(ValueError, 'уже'):
            validate_bank(dict(base, tx=[good, dict(good, id='t2')]))

    def test_same_day_reverse_sorted_statement_and_missing_balances(self):
        d = dict(accounts=[account()], bank=[statement('r2', '1.01', '100.99'),
                                             statement('r1', '-0.02', '99.98')])
        self.assertEqual(bank_balances(d, DAY)[0]['balance'], Decimal('100.99'))
        self.assertEqual(bank_balances(d, DAY)[0]['refs'], ['r2'])
        d['bank'][1]['balance'] = '99.97'
        self.assertIsNone(bank_balances(d, DAY)[0]['balance'])
        self.assertIn('Не сходятся', bank(d, DAY)[0]['rows'][0]['Проверка'])
        self.assertEqual(bank_balances(d, '2026-03-10'), [])
        d['bank'] = [statement('r1', '1.01', '')]
        self.assertIsNone(bank_balances(d, DAY)[0]['balance'])
        self.assertIsNone(bank(d, DAY)[0]['rows'][0]['Разница, $'])

    def test_statement_cutoff_future_tx_and_uncovered_movements(self):
        d = dict(accounts=[account()], bank=[statement('r1', '5.00', '105.00')],
                 tx=[ledger('one', 'bom', '3.02'),
                     dict(ledger('two', 'expense', '10'), date='2026-03-12')])
        s = bank(d, '2026-03-13')
        self.assertEqual(s[0]['rows'][0]['Учёт, $'], '96.98')
        self.assertEqual([r['refs'] for r in s[-1]['rows']], [['one']])

    def test_no_opening_no_fake_zero(self):
        d = dict(bank=[statement('r', '123.00', '123.00')])
        self.assertIsNone(bank(d, DAY)[0]['rows'][0]['Учёт, $'])
        self.assertEqual(len(bank({}, DAY)[-2]['rows']), 0)


if __name__ == '__main__':
    unittest.main()
