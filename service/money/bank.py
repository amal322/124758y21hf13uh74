"""Read-only KDB reconciliation. The caller handles role checks, drafts and commits.

All matching is performed in the account currency. A matching value alone
is never sufficient to post a transaction or claim a confirmed match.
"""
from __future__ import annotations

from collections import defaultdict
from contextlib import contextmanager
import csv
from datetime import date, datetime, timedelta
from decimal import Decimal
from io import BytesIO, StringIO
import posixpath
import re
from typing import NamedTuple
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
from zipfile import BadZipFile, ZIP_DEFLATED, ZipFile
import zlib

from .common import dec, fmt


# Inputs are read in memory. No user-provided archive entry is extracted,
# no relationship target is fetched, and no spreadsheet formula is executed.
_MAX_BYTES = 16 * 1024**2
_MAX_XML = 48 * 1024**2
_MAX_ROWS, _MAX_COLS, _MAX_CELLS = 50000, 512, 600000
_TOO_BIG = 'Слишком большая таблица. Загрузите выписку по частям.'
_SHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
_REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
_PKG_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'


def _check_file(content, filename):
    if not isinstance(content, bytes) or not content:
        raise ValueError('Пустой файл.')
    if len(content) > _MAX_BYTES:
        raise ValueError(_TOO_BIG)
    if not isinstance(filename, str) or not filename.lower().endswith(('.csv', '.xlsx')):
        raise ValueError('Выберите файл XLSX или CSV.')


def _xml(z, name):
    if name not in z.NameToInfo:
        raise ValueError('В XLSX не хватает данных листа. Пересохраните файл.')
    raw = z.read(name)
    if b'\0' in raw or b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():
        raise ValueError('Неподдерживаемый формат XML в XLSX.')
    return ET.fromstring(raw)


@contextmanager
def _workbook(content):
    try:
        with ZipFile(BytesIO(content)) as z:
            info = z.infolist()
            if len(info) > 2000 or sum(i.file_size for i in info) > _MAX_XML:
                raise ValueError(_TOO_BIG)
            if len(z.NameToInfo) != len(info) or any(
                i.flag_bits & 1 or i.compress_type not in (0, ZIP_DEFLATED) for i in info
            ):
                raise ValueError('Зашифрованный или неподдерживаемый XLSX.')
            book = _xml(z, 'xl/workbook.xml')
            props = book.find('{*}workbookPr')
            epoch1904 = props is not None and props.get('date1904') in ('1', 'true')
            rels = {link.get('Id'): link.get('Target', '') for link in
                    _xml(z, 'xl/_rels/workbook.xml.rels')
                    if link.get('TargetMode', '') != 'External'
                    and link.get('Type', '').endswith('/worksheet')}
            sheets = {}
            for item in book.findall('{*}sheets/{*}sheet'):
                rid = next((v for k, v in item.attrib.items() if k.endswith('}id')), '')
                if rid not in rels:
                    continue
                target = posixpath.normpath(posixpath.join('xl', rels[rid])).lstrip('/')
                name = item.get('name', '')
                if not target.startswith('xl/') or not name or name in sheets:
                    raise ValueError('Неоднозначный или недоступный лист XLSX.')
                sheets[name] = target
            if not sheets:
                raise ValueError('В XLSX нет доступных листов.')
            yield z, sheets, epoch1904
    except (BadZipFile, ET.ParseError, RuntimeError, OSError, OverflowError,
            zlib.error, IndexError, LookupError) as exc:
        raise ValueError('Не удалось прочитать XLSX. Пересохраните файл.') from exc


def read_sheet_names(content: bytes, filename: str):
    _check_file(content, filename)
    if filename.lower().endswith('.csv'):
        return ['CSV']
    with _workbook(content) as (_, sheets, _epoch):
        return list(sheets)


def _csv_grid(content):
    try:
        if content.startswith((b'\xff\xfe', b'\xfe\xff')):
            text = content.decode('utf-16')
        else:
            try:
                text = content.decode('utf-8-sig')
            except UnicodeDecodeError:
                text = content.decode('cp1251')
    except UnicodeError as exc:
        raise ValueError('Сохраните CSV в UTF-8.') from exc
    if '\x00' in text:
        raise ValueError('Выберите текстовый CSV.')
    sep = re.match(r'^sep=([,;\t])\r?\n', text, re.I)
    if sep:
        delimiter, text = sep[1], text[sep.end():]
    else:
        try:
            delimiter = csv.Sniffer().sniff(text[:16384], delimiters=',;\t').delimiter
        except csv.Error:
            # A bank title before the column headers often confuses Sniffer.
            sample = text[:16384].splitlines()
            def score(ch):
                return (sum(line.count(ch) >= 2 for line in sample),
                        sum(ch in line for line in sample))
            delimiter = max(('\t', ';', ','), key=score)
    rows, cells = [], 0
    try:
        for row in csv.reader(StringIO(text, newline=''), delimiter=delimiter, strict=True):
            cells += len(row)
            if len(rows) >= _MAX_ROWS or len(row) > _MAX_COLS or cells > _MAX_CELLS:
                raise ValueError(_TOO_BIG)
            rows.append(row)
    except csv.Error as exc:
        raise ValueError('Проверьте разделители и кавычки в CSV.') from exc
    return rows


def _date_styles(z):
    if 'xl/styles.xml' not in z.NameToInfo:
        return set()
    styles = _xml(z, 'xl/styles.xml')
    formats = {str(i) for i in (14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35,
                               36, 50, 51, 52, 53, 54, 55, 56, 57, 58)}
    for fmt in styles.findall('{*}numFmts/{*}numFmt'):
        code = re.sub(r'"[^"]*"|\[[^]]*\]|\\.', '', fmt.get('formatCode', '')).lower()
        if re.search(r'y+|d+|гг|дд', code):
            formats.add(fmt.get('numFmtId'))
    return {str(i) for i, s in enumerate(styles.findall('{*}cellXfs/{*}xf'))
            if s.get('numFmtId') in formats}


def _rich(node):
    return ''.join(t.text or '' for t in node.findall('{*}t') + node.findall('{*}r/{*}t'))


def _date_serial(raw, epoch1904=False):
    if not re.fullmatch(r'\d{1,7}(?:\.\d+)?', raw):
        raise ValueError('Некорректная дата Excel.')
    days = int(raw.split('.')[0])
    if not epoch1904 and days == 60:
        raise ValueError('Некорректная дата Excel.')
    epoch = date(1904, 1, 1) if epoch1904 else date(1899, 12, 30 if days > 60 else 31)
    try:
        return (epoch + timedelta(days=days)).isoformat()
    except OverflowError as exc:
        raise ValueError('Дата Excel вне диапазона.') from exc


def _cell_value(c, strings, styles, epoch1904):
    kind = c.get('t', 'n')
    if kind == 'inlineStr':
        item = c.find('{*}is')
        return _rich(item) if item is not None else ''
    raw = c.findtext('{*}v') or ''
    if kind == 's':
        if not raw.isdecimal() or len(raw) > 7 or int(raw) >= len(strings):
            raise ValueError('Повреждённый индекс текста в XLSX.')
        return strings[int(raw)]
    if kind == 'e' or (not raw and c.find('{*}f') is not None):
        # The money parser must not treat a missing cached value as a zero.
        return '#НЕТ_ЗНАЧЕНИЯ!'
    if kind == 'n' and raw:
        if c.get('s', '0') in styles:
            return _date_serial(raw, epoch1904)
        if re.fullmatch(r'[+-]?\d+(?:\.\d+)?[eE][+-]?\d{1,3}', raw):
            return format(Decimal(raw), 'f')
    return raw


def read_sheet(content: bytes, filename: str, sheet=''):
    """Preserve raw strings, row numbers and blank cell positions in the import preview."""
    _check_file(content, filename)
    if filename.lower().endswith('.csv'):
        return _csv_grid(content)
    with _workbook(content) as (z, sheets, epoch1904):
        sheet = sheet or next(iter(sheets))
        if not isinstance(sheet, str) or sheet not in sheets:
            raise ValueError('Выберите лист из списка.')
        strings = ([_rich(i) for i in _xml(z, 'xl/sharedStrings.xml').findall('{*}si')]
                   if 'xl/sharedStrings.xml' in z.NameToInfo else [])
        styles = _date_styles(z)
        rows, cells, size = [], 0, 0
        for item in _xml(z, sheets[sheet]).iterfind('{*}sheetData/{*}row'):
            idx = item.get('r', str(len(rows) + 1))
            if not re.fullmatch(r'\d{1,7}', idx) or int(idx) <= len(rows):
                raise ValueError('Некорректный порядок строк в XLSX.')
            if int(idx) > _MAX_ROWS:
                raise ValueError(_TOO_BIG)
            while len(rows) < int(idx):
                rows.append([])
            row = rows[-1]
            for c in item.iterfind('{*}c'):
                pos = len(row) + 1
                if c.get('r'):
                    match = re.fullmatch(r'([A-Z]{1,3})[0-9]+', c.get('r'))
                    if not match:
                        raise ValueError('Неверная координата ячейки XLSX.')
                    pos = 0
                    for letter in match[1]:
                        pos = pos * 26 + ord(letter) - 64
                    if pos <= len(row):
                        raise ValueError('В XLSX повторяются ячейки.')
                cells += pos - len(row)
                if pos > _MAX_COLS or cells > _MAX_CELLS:
                    raise ValueError(_TOO_BIG)
                value = _cell_value(c, strings, styles, epoch1904)
                size += len(value)
                if size > _MAX_XML:
                    raise ValueError(_TOO_BIG)
                row.extend([''] * (pos - len(row) - 1))
                row.append(value)
        return rows


def _col(n):
    result = ''
    while n:
        n, rem = divmod(n - 1, 26)
        result = chr(rem + 65) + result
    return result


def _text(s):
    return escape(re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]', '', s))


def xlsx(rows):
    """One self-contained report. Free text always uses inlineStr, never a formula."""
    rows = list(rows)
    if len(rows) > _MAX_ROWS or sum(map(len, rows)) > _MAX_CELLS:
        raise ValueError(_TOO_BIG)
    width = max((len(row) for row in rows), default=0)
    if width > _MAX_COLS:
        raise ValueError(_TOO_BIG)
    columns = [12] * width
    data = StringIO()
    document = bool(rows and len(rows[0]) == 1 and
                    any(r == ['Источники', 'Раздел', 'Документ'] for r in rows))
    headers = []
    for i, row in enumerate(rows, 1):
        heading = i == 1 or (document and row and (
            row[-1] == 'Источники' or row == ['Источники', 'Раздел', 'Документ']
            or (len(row) == 1 and not rows[i-2])))
        if heading:
            headers = row
        data.write(f'<row r="{i}" ht="{28 if heading else 21}" customHeight="1">')
        for j, value in enumerate(row, 1):
            s = '' if value is None else str(value)
            if len(s) > 32767:
                raise ValueError('Текст в ячейке превышает лимит Excel.')
            columns[j-1] = max(columns[j-1], min(64, len(s) + 5))
            ref = f'{_col(j)}{i}'
            title = str(headers[j-1]) if len(headers) >= j else ''
            numeric = (isinstance(value, (int, Decimal)) or
                       re.search(r'\$|\b(?:USD|UZS|сум|часов|ч|дней|шт)\b|%', title, re.I))
            if not heading and numeric and re.fullmatch(r'-?(?:0|[1-9]\d*)(?:\.\d+)?', s) and len(s) <= 15:
                data.write(f'<c r="{ref}" s="2" t="n"><v>{s}</v></c>')
            else:
                data.write(f'<c r="{ref}" s="{1 if heading else 0}" t="inlineStr">'
                           f'<is><t xml:space="preserve">{_text(s)}</t></is></c>')
        data.write('</row>')
        if data.tell() > _MAX_XML - 100000:
            raise ValueError(_TOO_BIG)
    cols = ''.join(f'<col min="{j}" max="{j}" width="{w}" customWidth="1"/>'
                   for j, w in enumerate(columns, 1))
    filter_xml = f'<autoFilter ref="A1:{_col(width)}{len(rows)}"/>' if rows and width and not document else ''
    buf = BytesIO()
    with ZipFile(buf, 'w', ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', '''<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>''')
        z.writestr('_rels/.rels', f'<Relationships xmlns="{_PKG_NS}"><Relationship Id="rId1" '
                   f'Type="{_REL_NS}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr('xl/workbook.xml', f'<workbook xmlns="{_SHEET_NS}" xmlns:r="{_REL_NS}">'
                   '<sheets><sheet name="Отчёт" sheetId="1" r:id="rId1"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', f'<Relationships xmlns="{_PKG_NS}">'
                   f'<Relationship Id="rId1" Type="{_REL_NS}/worksheet" Target="worksheets/sheet1.xml"/>'
                   f'<Relationship Id="rId2" Type="{_REL_NS}/styles" Target="styles.xml"/></Relationships>')
        z.writestr('xl/styles.xml', f'''<styleSheet xmlns="{_SHEET_NS}">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF22242C"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border/></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>''')
        z.writestr('xl/worksheets/sheet1.xml', f'<worksheet xmlns="{_SHEET_NS}">'
                   '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" '
                   'activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
                   + (f'<cols>{cols}</cols>' if cols else '')
                   + '<sheetData>' + data.getvalue() + '</sheetData>' + filter_xml + '</worksheet>')
    return buf.getvalue()


# Header aliases are exact after normalising punctuation. Do not silently
# select a counterparty's account, a converted amount or an opening balance.
_ALIASES = {
    'date': ('дата', 'дата операции', 'дата проводки', 'дата транзакции', 'дата платежа',
             'дата документа', 'дата валютирования', 'дата и время', 'дата опер', 'сана',
             'санаси', 'sana', 'sana va vaqt', 'дата зачисления', 'date', 'transaction date',
             'value date', 'bank date', 'posting date', 'booking date', 'operation date'),
    'debit': ('дебет', 'по дебету', 'дебетовый оборот', 'сумма по дебету', 'сумма дебета',
              'расход', 'списание', 'дт', 'д б', 'debit', 'debet', 'debit amount',
              'withdrawal', 'outflow', 'выбытие', 'списано', 'списано со счета'),
    'credit': ('кредит', 'по кредиту', 'кредитовый оборот', 'сумма по кредиту',
               'сумма кредита', 'приход', 'поступление', 'кт', 'к т', 'credit', 'kredit',
               'credit amount', 'inflow', 'deposit', 'зачислено', 'зачислено на счет'),
    'delta': ('сумма', 'сумма операции', 'сумма платежа', 'сумма транзакции', 'изменение',
              'сумма в валюте счета', 'amount', 'transaction amount', 'summa', 'delta'),
    'direction': ('дебет кредит', 'дт кт', 'д к', 'направление', 'признак',
                  'direction', 'credit debit', 'debit credit', 'dr cr'),
    'balance': ('баланс', 'остаток', 'текущий остаток', 'остаток на счете', 'сальдо',
                'исходящий остаток', 'остаток после операции', 'исходящее сальдо',
                'остаток средств', 'остаток на конец дня', 'balance', 'closing balance',
                'ending balance', 'qoldiq', 'running balance', 'available balance'),
    'ref': ('номер документа', 'номер', 'номер платежного документа', 'номер операции',
            'номер док', 'номер док та', 'ном док', 'документ', 'код документа',
            'номер поручения', 'референс', 'document number', 'document no', 'doc no',
            'reference', 'reference no', 'ref', 'ref no', 'transaction id', 'id'),
    'note': ('назначение платежа', 'назначение', 'содержание операции', 'подробности',
             'описание', 'детали платежа', 'комментарий', 'детали операции', 'содержание',
             'описание операции', 'payment details', 'payment purpose', 'purpose',
             'transaction details', 'details', 'description', 'narrative', 'memo', 'note'),
    'account': ('номер счета', 'мой счет', 'счет клиента', 'account', 'account number',
                'account no', 'наш счет'),
    'currency': ('валюта счета', 'валюта', 'код валюты', 'currency', 'currency code',
                 'ccy', 'account currency', 'valyuta')
}


def _key(s):
    return ' '.join(re.findall(r'[a-zа-я0-9]+', str(s).casefold().replace('ё', 'е').replace('№', 'номер ')))


def _header(row, mapping):
    headers = [_key(c) for c in row]
    columns = {}
    for name, aliases in _ALIASES.items():
        if name in mapping:
            spec = mapping[name]
            if spec in ('', None):
                continue
            if type(spec) is int:
                if not 0 <= spec < len(row):
                    raise ValueError('Неверный номер столбца.')
                columns[name] = spec
                continue
            if not isinstance(spec, str):
                raise ValueError('Укажите название или индекс столбца.')
            found = [i for i, x in enumerate(row) if x.strip() == spec.strip()]
            if not found:
                found = [i for i, h in enumerate(headers) if h == _key(spec)]
            if len(found) != 1:
                raise ValueError('Укажите уникальный столбец для «' + spec[:80] + '».')
        else:
            # Prefer a particular explicit alias only when no other candidate
            # exists, e.g. never guess value date vs transaction date.
            found = [i for i, h in enumerate(headers)
                     if re.sub(r' (usd|uzs|сум|сумов)$', '', h) in aliases]
            if len(found) > 1:
                raise ValueError('Выберите столбец «' + aliases[0] + '» вручную.')
        if found:
            columns[name] = found[0]
    if 'date' not in columns:
        raise ValueError('Укажите столбец даты.')
    if not ('delta' in columns or ('debit' in columns and 'credit' in columns)):
        raise ValueError('Укажите сумму со знаком либо две колонки дебета и кредита.')
    if len(columns) != len(set(columns.values())):
        raise ValueError('Один и тот же столбец выбран дважды.')
    return columns


def _mapped_columns(rows, mapping):
    if not isinstance(mapping, dict) or set(mapping) - set(_ALIASES) - {'header'}:
        raise ValueError('Неизвестный параметр сопоставления столбцов.')
    n = mapping.get('header')
    if n not in (None, ''):
        if type(n) is not int or n < 0 or n >= len(rows):
            raise ValueError('Проверьте номер строки с заголовками.')
        return n, _header(rows[n], mapping)
    error = None
    for i, row in enumerate(rows[:100]):
        try:
            return i, _header(row, mapping)
        except ValueError as exc:
            if error is None or any(_key(v) in _ALIASES['date'] for v in row):
                error = exc
    raise ValueError('Не удалось найти заголовки KDB. ' + str(error or 'Выберите лист с данными.'))


def _date(s):
    val = re.sub(r'[ T]\d{1,2}:\d\d(?::\d\d(?:\.\d+)?)?Z?$', '', str(s).strip())
    if re.fullmatch(r'\d{5}(?:\.\d+)?', val):
        return _date_serial(val)
    for pattern in ('%Y-%m-%d', '%d.%m.%Y', '%d/%m/%Y', '%d-%m-%Y',
                    '%Y/%m/%d', '%d.%m.%y'):
        try:
            return datetime.strptime(val, pattern).date().isoformat()
        except ValueError:
            pass
    raise ValueError('Укажите дату в формате ДД.ММ.ГГГГ или ГГГГ-ММ-ДД.')


def _currency(s):
    name = str(s).strip().upper()
    if name in ('USD', '840', '$', 'ДОЛЛ. США', 'ДОЛЛАР США'):
        return 'USD'
    if name in ('UZS', '860', 'СУМ', 'СУМЫ', 'SO’M', "SO'M", 'СЎМ'):
        return 'UZS'
    raise ValueError('Поддерживаются только UZS и USD.')


def _money(s, currency=''):
    """Strict cents, including common local separators. Reject ambiguous grouping."""
    raw = str(s).strip().upper().replace('−', '-')
    match = re.search(r'^(USD|UZS|СУМ|\$)\s*|\s*(USD|UZS|СУМ|\$)$', raw)
    if match:
        if currency and _currency(match[0]) != currency:
            raise ValueError('Валюта суммы отличается от валюты счёта.')
        raw = raw[:match.start()] + raw[match.end():]
    if raw in ('', '–', '—', '-'):
        return None
    if len(raw) > 50:
        raise ValueError('Проверьте размер суммы.')
    if raw.startswith('(') and raw.endswith(')'):
        raw = '-' + raw[1:-1]
    if raw.endswith('-'):
        raw = '-' + raw[:-1]
    raw = re.sub(r"[\s’']", ' ', raw.strip())
    if re.fullmatch(r'[+-]?\d{1,3}(?: \d{3})+(?:[.,]\d{1,2})?', raw):
        raw = raw.replace(' ', '')
    if re.fullmatch(r'[+-]?\d{1,3}(?:,\d{3})+\.\d{1,2}', raw):
        raw = raw.replace(',', '')
    elif re.fullmatch(r'[+-]?\d{1,3}(?:\.\d{3})+,\d{1,2}', raw):
        raw = raw.replace('.', '')
    if not re.fullmatch(r'[+-]?\d{1,19}(?:[.,]\d{1,2})?', raw):
        raise ValueError('Проверьте разделители суммы и точность до сотых.')
    return Decimal(raw.replace(',', '.'))


def _delta(fields, cur):
    signed = _money(fields.get('delta', ''), cur)
    direction = fields.get('direction', '')
    if direction and signed is not None:
        if _key(direction) in ('дебет', 'расход', 'списание', 'дт', 'debit', 'д', 'd', 'dr') or direction == '-':
            signed = -abs(signed)
        elif _key(direction) in ('кредит', 'приход', 'кт', 'к', 'credit', 'c', 'cr') or direction == '+':
            if signed < 0:
                raise ValueError('Знак суммы противоречит направлению операции.')
        else:
            raise ValueError('Уточните, что означает направление платежа.')
    debit = _money(fields.get('debit', ''), cur) or Decimal(0)
    credit = _money(fields.get('credit', ''), cur) or Decimal(0)
    if debit and credit:
        raise ValueError('Одновременно заполнены дебет и кредит.')
    if debit < 0 or credit < 0:
        raise ValueError('Для отрицательного оборота выберите колонку суммы со знаком.')
    if debit or credit:
        if signed is not None and signed != credit-debit:
            raise ValueError('Обороты не сходятся с суммой. Проверьте сопоставление.')
        signed = credit-debit
    if not signed:
        raise ValueError('Не указана ненулевая сумма.')
    return signed


def _fingerprint(row):
    # Prefer the bank reference. Without one, use after-balance and narrative
    # so distinct repeated payments on the same day can still be identified.
    ref = str(row.get('ref') or '').strip().casefold()
    fallback = (dec(row.get('balance')), ' '.join(str(row.get('note', '')).casefold().split()))
    return (row['account'], row['currency'], row['date'], dec(row['delta']),
            ref or fallback)


def _decimal_string(n):
    return None if n is None else format(n if n else Decimal(0), '.2f')


def parse_bank(content, filename, account, currency, mapping=None, sheet=''):
    """Return a batch for a preview, not ledger rows. Errors abort the entire batch."""
    if not isinstance(account, str) or not account.strip():
        raise ValueError('Укажите счёт выписки.')
    account = account.strip()
    currency = _currency(currency)
    rows = read_sheet(content, filename, sheet)
    head, columns = _mapped_columns(rows, {} if mapping is None else mapping)
    source = re.split(r'[/\\]', filename)[-1][:140]
    if filename.lower().endswith('.xlsx'):
        source += ' · ' + (sheet or read_sheet_names(content, filename)[0])
    out, seen = [], {}
    for line, row in enumerate(rows[head+1:], head+2):
        raw = {k: row[i].strip() if i < len(row) else '' for k, i in columns.items()}
        if not any(raw.values()):
            continue
        label = _key(next((cell for cell in row if cell.strip()), ''))
        if not re.match(r'^\d', raw['date']) and re.match(
                r'^(итого|всего|начальный остаток|конечный остаток|остаток на начало|'
                r'остаток на конец|входящий остаток|исходящий остаток|total|opening balance|closing balance)( |$)', label):
            continue
        try:
            day = _date(raw['date'])
            if raw.get('currency') and _currency(raw['currency']) != currency:
                raise ValueError('Валюта строки не совпадает с выбранной.')
            if raw.get('account') and raw['account'] != account:
                raise ValueError('Счёт строки не совпадает с выбранным.')
            delta = _delta(raw, currency)
            balance = _money(raw.get('balance', ''), currency)
            item = dict(date=day, account=account, currency=currency,
                        delta=_decimal_string(delta), balance=_decimal_string(balance) or '',
                        ref=raw.get('ref', ''), note=raw.get('note', ''),
                        source=f'KDB · {source} · строка {line}')
            fingerprint = _fingerprint(item)
            if fingerprint in seen:
                raise ValueError(f'Возможный повтор строки {seen[fingerprint]}. Сверьте выписку.')
            seen[fingerprint] = line
            out.append(item)
        except ValueError as exc:
            raise ValueError(f'Строка {line}. {exc}') from exc
    if not out:
        raise ValueError('После заголовка нет операций. Проверьте лист и номера столбцов.')
    return out


# Statement days can arrive most recent first. Resolve the direction only
# from the bank's own balances, never from a ledger total we want to prove.
def _day_order(rows, previous):
    def check(sequence):
        base, running, consistent = None, Decimal(0), True
        for r in sequence:
            running += dec(r['delta'])
            bal = dec(r.get('balance'))
            if bal is not None:
                if base is None:
                    base = bal - running
                elif bal != base + running:
                    consistent = False
        return consistent, base, dec(sequence[-1].get('balance'))
    forward = check(rows)
    reversed_rows = rows[::-1]
    reverse = check(reversed_rows)
    if len(rows) == 1:
        return rows, forward[2], ''
    if not forward[0] and not reverse[0]:
        return rows, None, 'Не сходятся остатки внутри дня'
    if forward[0] and reverse[0] and forward[2] != reverse[2]:
        if previous is None or (previous == forward[1]) == (previous == reverse[1]):
            return rows, None, 'Не определён порядок операций за день'
        if previous == reverse[1]:
            return reversed_rows, reverse[2], ''
    if reverse[0] and not forward[0]:
        return reversed_rows, reverse[2], ''
    return rows, forward[2], ''


def _statements(d, today):
    groups = defaultdict(lambda: defaultdict(list))
    for item in d.get('bank', []):
        if item.get('date') and item['date'] <= today:
            groups[item['account'], item['currency']][item['date']].append(item)
    for key, days in groups.items():
        previous = None
        ordered = []
        for day in sorted(days):
            rows, previous, issue = _day_order(days[day], previous)
            ordered.append((day, rows, previous, issue))
        yield key, ordered


def bank_balances(d, today):
    """Latest observable statement balance per account, in the original currency."""
    result = []
    for (name, cur), days in _statements(d, today):
        day, rows, balance, _ = days[-1]
        evidence = rows if balance is None else rows[-1:]
        result.append(dict(account=name, currency=cur, date=day, balance=balance,
                           refs=[r['id'] for r in evidence if r.get('id')]))
    return result


class _Leg(NamedTuple):
    date: str
    account: str
    currency: str
    delta: Decimal
    bank_id: str
    tx_id: str
    side: str

    @property
    def key(self):
        return self.date, self.account, self.currency, self.delta


def _bank_key(r):
    return r['date'], r['account'], r['currency'], dec(r['delta'])


def _legs(tx):
    """Both legs of a transfer affect balances, neither affects revenue or cost."""
    amount = dec(tx.get('amount'))
    if amount is None or amount <= 0:
        raise ValueError('У операции нужна положительная сумма.')
    yield _Leg(tx['date'], tx['account'], tx['currency'],
               amount if tx['kind'] == 'income' else -amount,
               tx.get('bankId', ''), tx['id'], 'bankId')
    if tx['kind'] in ('transfer', 'exchange'):
        incoming = dec(tx.get('toAmount'))
        currency = tx.get('toCurrency')
        if tx['kind'] == 'transfer':
            incoming = amount if incoming is None else incoming
            currency = currency or tx['currency']
        if not tx.get('toAccount') or not currency or not incoming or incoming < 0:
            raise ValueError('Укажите счёт, сумму и валюту зачисления.')
        yield _Leg(tx['date'], tx['toAccount'], currency, incoming,
                   tx.get('toBankId', ''), tx['id'], 'toBankId')
    elif tx.get('toBankId'):
        raise ValueError('Для входящей стороны нужен перевод или обмен.')


def validate_bank(d):
    currencies = {r['name']: r['currency'] for r in d.get('accounts', [])}
    seen, linked, rows = set(), set(), {}
    for row in d.get('bank', []):
        if not row.get('id') or row['id'] in rows:
            raise ValueError('Пустой или повторный идентификатор строки KDB.')
        if not dec(row.get('delta')):
            raise ValueError('У строки KDB нужна ненулевая сумма со знаком.')
        if currencies.setdefault(row['account'], row['currency']) != row['currency']:
            raise ValueError('Валюта выписки отличается от валюты счёта.')
        fp = _fingerprint(row)
        if fp in seen:
            raise ValueError('Возможная повторная строка KDB. Проверьте дату, счёт, сумму и номер.')
        seen.add(fp)
        rows[row['id']] = row
    for tx in d.get('tx', []):
        for leg in _legs(tx):
            if currencies.setdefault(leg.account, leg.currency) != leg.currency:
                raise ValueError('Валюта операции отличается от валюты счёта.')
            if not leg.bank_id:
                continue
            if leg.bank_id in linked:
                raise ValueError('Строка KDB уже привязана к другой операции.')
            if leg.bank_id not in rows:
                raise ValueError('Не найдена строка KDB для операции.')
            if _bank_key(rows[leg.bank_id]) != leg.key:
                raise ValueError('Сверьте дату, счёт, валюту, знак и сумму операции со строкой KDB.')
            linked.add(leg.bank_id)


def _pairings(d):
    matched = {}
    unlinked = defaultdict(list)
    legs = defaultdict(list)
    for tx in d.get('tx', []):
        for leg in _legs(tx):
            legs[leg.account, leg.currency].append(leg)
            if leg.bank_id:
                matched[leg.bank_id] = leg
            else:
                unlinked[leg.key].append(leg)
    pending = defaultdict(list)
    for row in d.get('bank', []):
        if row['id'] not in matched:
            pending[_bank_key(row)].append(row['id'])
    return matched, pending, unlinked, legs


def bank_draft(d, bankId):
    """Prepare, never post. Existing exact candidates must be linked, not duplicated."""
    row = next((x for x in d.get('bank', []) if x['id'] == bankId), None)
    if not row:
        raise ValueError('Строка KDB не найдена.')
    matched, pending, unlinked, _ = _pairings(d)
    if bankId in matched:
        raise ValueError('Строка KDB уже учтена.')
    if unlinked.get(_bank_key(row)):
        raise ValueError('Есть совпадение в учёте. Проверьте его и укажите строку KDB в существующей операции.')
    delta = dec(row['delta'])
    text = row.get('note', '')
    draft = dict(date=row['date'], account=row['account'], currency=row['currency'],
                 amount=fmt(abs(delta)), note=text, bankId=bankId,
                 source=row.get('source') or 'KDB')
    if row.get('ref'):
        draft['source'] += ' · № ' + row['ref']
    # Never suggest revenue/expense for a possible transfer between own accounts.
    possible = [r for r in d.get('bank', [])
                if r['date'] == row['date'] and r['account'] != row['account']
                and r['id'] not in matched and dec(r['delta']) * delta < 0 and
                ((r['currency'] == row['currency'] and dec(r['delta']) == -delta)
                 or (row.get('ref') and r.get('ref') == row['ref']))]
    movement = re.search(r'обмен|конвер|покупк[аи] валют|продаж[аи] валют|сняти|'
                         r'между счетами|перевод собствен|перевод средств на свой|'
                         r'foreign exchange|conversion|own accounts|internal transfer|cash withdrawal',
                         text, re.I)
    # Leave the type open for manual review if a movement cannot be resolved.
    if not possible and not movement:
        draft['kind'] = 'income' if delta > 0 else 'expense'
    elif movement and len(possible) == 1:
        other = possible[0]
        if (not unlinked.get(_bank_key(other)) and len(pending[_bank_key(other)]) == 1
                and len(pending[_bank_key(row)]) == 1):
            source, target = (row, other) if delta < 0 else (other, row)
            draft.update(kind='transfer' if source['currency'] == target['currency'] else 'exchange',
                         bankId=source['id'], account=source['account'], currency=source['currency'],
                         amount=fmt(-dec(source['delta'])), toBankId=target['id'],
                         toAccount=target['account'], toCurrency=target['currency'],
                         toAmount=fmt(dec(target['delta'])))
    return draft


def _line(r, matched, pending, unlinked):
    key, bid = _bank_key(r), r['id']
    refs = [bid]
    risk = {}
    if bid in matched:
        leg = matched[bid]
        refs.append(leg.tx_id)
        label = 'Связано' if key == leg.key else 'Не сходится с операцией'
        if key != leg.key:
            risk['level'] = 'red'
    elif unlinked.get(key):
        candidates = unlinked[key]
        same = len(candidates) == 1 and len(pending[key]) == 1
        label = ('Сверить зачисление перевода' if candidates[0].side == 'toBankId'
                 else 'Сверить совпадение') if same else 'Неоднозначное совпадение'
        # Prevent quadratic growth on large batches with repeating amounts.
        refs.extend(c.tx_id for c in candidates[:10])
        risk['level'] = 'yellow'
    else:
        label = 'Нет в учёте'
        risk['level'] = 'red'
    return {'Дата': r['date'], 'Счёт': r['account'], 'Документ': r.get('ref') or None,
            'Сумма': fmt(key[3]) + ' ' + r['currency'], 'Остаток': fmt(r.get('balance')),
            'Сверка': label, 'Назначение': r.get('note') or None, 'refs': refs, **risk}


def bank(d, today):
    """Compare native balances and each debit/credit as of the statement's last day."""
    matched, pending, unlinked, legs = _pairings(d)
    accounts = {(a['name'], a['currency']): a for a in d.get('accounts', [])}
    summaries, lines, missing = defaultdict(list), [], []
    statements = dict(_statements(d, today))
    for key in sorted(set(statements) | set(accounts)):
        if key not in statements and accounts[key].get('field') == 'yes':
            continue  # Cash boxes have no independent KDB statement.
        name, currency = key
        account = accounts.get(key, {})
        start = account.get('date', '')
        opening = dec(account.get('opening'))
        days = statements.get(key, [])
        finish, balance = (days[-1][0], days[-1][2]) if days else ('', None)
        ledger = opening if start and start <= finish else None
        refs = [account['id']] if account.get('id') else []
        issues = []
        if not days:
            issues.append('Нет выписки')
        elif ledger is None:
            issues.append('Нужен остаток на начало периода')
        if days and balance is None:
            issues.append('Нет точного остатка на конец дня')
        if start and days and days[0][0] < start:
            issues.append('Выписка начинается раньше учёта')
        uncovered = 0
        for leg in legs.get(key, ()):
            if leg.date > finish or (start and leg.date < start):
                continue
            refs.append(leg.tx_id)
            if ledger is not None:
                ledger += leg.delta
            if not leg.bank_id:
                if start and days and start <= leg.date < days[0][0]:
                    uncovered += 1
                if not pending.get(leg.key):
                    missing.append({'Дата': leg.date, 'Счёт': name,
                                    'Сумма': fmt(leg.delta) + ' ' + currency,
                                    'Статус': 'Нет в загруженной выписке', 'refs': [leg.tx_id],
                                    'level': 'yellow'})
        total_open = 0
        rolling = opening if start else None
        for day, batch, _, problem in days:
            if problem:
                issues.append(problem)
            for r in batch:
                refs.append(r['id'])
                line = _line(r, matched, pending, unlinked)
                if 'level' in line:
                    total_open += 1
                if day >= start and rolling is not None:
                    rolling += dec(r['delta'])
                    after = dec(r.get('balance'))
                    if after is not None and rolling != after:
                        line['Расхождение выписки'] = fmt(rolling - after) + ' ' + currency
                        line['level'] = 'red'
                        issues.append('Нарушена цепочка остатков')
                lines.append(line)
        if total_open:
            issues.append(f'Строк на проверку · {total_open}')
        if uncovered:
            issues.append('Проверьте полноту начала выписки')
        no_link = sum(1 for leg in legs.get(key, ()) if start <= leg.date <= finish and not leg.bank_id)
        if no_link:
            issues.append(f'Без связи с KDB · {no_link}')
        diff = ledger - balance if ledger is not None and balance is not None else None
        if diff:
            issues.append('Остатки расходятся')
        unit = '$' if currency == 'USD' else 'сум'
        summary = {'Счёт': name, 'На дату': finish or None, 'KDB, ' + unit: fmt(balance),
                   'Учёт, ' + unit: fmt(ledger), 'Разница, ' + unit: fmt(diff),
                   'Проверка': ' · '.join(dict.fromkeys(issues)) or 'Сверено',
                   'refs': list(dict.fromkeys(refs))}
        if issues:
            summary['level'] = 'red' if diff or 'Нарушена цепочка остатков' in issues else 'yellow'
        summaries[unit].append(summary)
    result = [{'title': 'Остатки · ' + ('USD' if unit == '$' else 'UZS'),
               'chart': 'bar', 'series': ['KDB, ' + unit, 'Учёт, ' + unit],
               'hint': 'Разница равна остатку учёта за вычетом KDB на конец указанной даты. '
                       'Начальный остаток задайте на утро первого дня выписки.',
               'rows': data} for unit, data in summaries.items()]
    result.extend([
        {'title': 'Выписка построчно',
         'hint': 'Проверьте совпадения по дате, счёту, знаку и сумме. Для перевода свяжите '
                 'обе строки KDB с одной операцией. Откройте строку банка, чтобы подготовить запись.',
         'rows': sorted(lines, key=lambda r: r['Дата'], reverse=True)},
        {'title': 'Без строки KDB',
         'hint': 'Включены движения по счетам с выпиской до её последней даты. '
                 'Проверьте период и реквизиты до отражения в учёте.',
         'rows': sorted(missing, key=lambda r: r['Дата'], reverse=True)}
    ])
    return result
