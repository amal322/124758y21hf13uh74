"""Read-only Russian queries over a single, role-filtered Money snapshot.

No model, network or writes here. A recognised payment request produces
only a candidate for the usual review and confirmation in the application.
"""
from __future__ import annotations

import calendar
import re
from collections import defaultdict
from datetime import date

from .common import cfg, dec, fmt, shift, usd, week
from .schema import TAGS as TAG_NAMES

OWNERS = {"amal", "islam"}
ROLES = OWNERS | {"timur", "otabek"}
MONTHS = "январ феврал март апрел ма июн июл август сентябр октябр ноябр декабр".split()
TAGS = {
    "fuel": r"бензин|топлив|заправк|гсм",
    "food": r"еда|еды|еду|питани|обед",
    "travel": r"проезд|дорог|такси",
    "rent": r"аренд|квартир",
    "car": r"машин|автомобил",
    "site": r"точк|локаци|площадк",
    "agent": r"агент",
    "tax": r"налог",
    "salary": r"зарплат|оклад|зп",
    "payAdvance": r"зарплатн\w* аванс",
    "withdraw": r"сняти|снял|снято",
}
SOURCE_HINTS = {
    "sites": "Нужны карта с номером, дата и локация от полевой команды, журнал загрузки и эпизоды из Encord.",
    "risks": "Сверьте карты, загрузку, приемку Encord и отчёт Тимура.",
    "morning": "Нужны вчерашние карты, привязка к точкам и данные о прошлых выплатах от Тимура.",
    "calendar": "Проверьте даты и суммы у ответственного за платежи.",
    "invoices": "Нужны принятые эпизоды Encord, ставка из SOW и реквизиты компании.",
    "payroll": "Проверьте состав команды, показатели за период и данные Отабека об авансах.",
    "week": "Нужны план поля, расходы прошлой недели, график платежей и остаток у Тимура.",
    "cash": "Запросите у Тимура отчёт о выдачах и расходах за период.",
    "debts": "Проверьте реестр долгов, отчёт Тимура и выставленные счета.",
    "economics": "Нужны принятые часы из Encord и привязанные к заказу расходы.",
    "budget": "Уточните заказ и смету по статьям у владельца.",
    "forecast": "Требуются остатки KDB, план выплат и график поступлений.",
    "bank": "Запросите у Отабека выписку KDB и проверьте остатки по счёту.",
    "unassigned": "Сверьте источник, назначение и статью у плательщика.",
}
HELP = {
    "timur": "Спросите про выплаты точкам, переплаты, план недели и отчёт по полевой кассе.",
    "otabek": "Спросите про курс, налоги или снятие наличных за месяц.",
    "owner": "Например, «сколько ушло на бензин по 50k в декабре», «кому из точек переплатили», "
             "«расходы Самарканда по неделям графиком» или «себестоимость часа по Sieve».",
}
DENIED = "Этот отчёт недоступен для вашей роли."


def _note(title, text=""):
    return [{"title": title, "hint": text, "rows": []}]


def _clean(text):
    return " ".join(re.findall(r"[\w]+", str(text).casefold().replace("ё", "е").replace("0к", "0k")))


def _refs(lines):
    return list(dict.fromkeys(ref for row in lines for ref in row.get("refs", []) if ref))


def _plain_period(text, today):
    """Return inclusive history bounds and the stripped text. No invented dates."""
    explicit = re.findall(r"\b(?:\d{4}-\d\d-\d\d|\d\d\.\d\d\.\d{4})\b", text)
    if explicit:
        dates = [date.fromisoformat("-".join(s.split(".")[::-1]) if "." in s else s).isoformat()
                 for s in explicit]
        if len(dates) > 2 or dates[0] > dates[-1]:
            raise ValueError()
        for val in explicit:
            text = text.replace(val, " ")
        return dates[0], dates[-1], _clean(text)
    q = _clean(text)
    for relative, start, span in [
        ("сегодня", today, 0), ("вчера", shift(today, -1), 0),
        (r"(?:эту|текущую|этой|текущей) недел[юе]", week(today), 6),
        (r"(?:прошлую|прошлой) недел[юе]", shift(week(today), -7), 6)
    ]:
        if re.search(r"\b" + relative + r"\b", q):
            return start, shift(start, span), re.sub(r"\b" + relative + r"\b", "", q)
    years = re.findall(r"\b20\d\d\b", q)
    year = int(years[0] if years else today[:4])
    now = date.fromisoformat(today)
    if len(years) > 1:
        raise ValueError()
    q = re.sub(r"\b20\d\d\b", "", q)
    if re.search(r"(?:этот|текущий|прошлый|этом|прошлом) месяц", q):
        if "прошл" in q:
            now = date.fromisoformat(shift(today[:7] + "-01", -1))
        month, year = now.month, now.year
        q = re.sub(r"(?:этот|текущий|прошлый|этом|прошлом) месяц\w*", "", q)
    else:
        months = [(i, token) for i, name in enumerate(MONTHS, 1) for token in q.split()
                  if re.fullmatch(name + r"[аеиуяьй]?", token)]
        if len(months) > 1:
            raise ValueError()
        if not months:
            if years:
                return f"{year}-01-01", f"{year}-12-31", q
            return "", "", q
        month, token = months[0]
        q = re.sub(r"\b" + token + r"\b", "", q)
    return (date(year, month, 1).isoformat(),
            date(year, month, calendar.monthrange(year, month)[1]).isoformat(), q)


def _filter_tokens(q):
    # Unknown words must narrow the results or trigger a clarification.
    # An unrecognised order/city must never produce a company-wide total.
    skip = (r"сколько|куда|как|что|всего|все|весь|за|в|во|у|на|с|от|до|и|из|по|для|про|пожалуйста|"
            r"год\w*|месяц\w*|недел\w*|дат\w*|дням|день|период|время|график\w*|диаграмм\w*|"
            r"изменил\w*|изменилась|динамик\w*|таблиц\w*|покажи\w*|дай|сделай|посчитай|выведи|собери|нас|уже|было|мы|мне|денег|"
            r"израсход\w*|расход\w*|трат\w*|потра\w*|ушл\w*|оплати\w*|сумм\w*|"
            r"затрат\w*|компани\w*|поле|заказ\w*|стать\w*|проект\w*|город\w*|час\w*|"
            r"прибы\w*|марж\w*|себестоим\w*|доход\w*|пришл\w*|поступ\w*|принят\w*|выручк\w*|"
            r"наличн\w*|точкам|локациям|сотрудникам|помесячно|понедельно|подробно|разбивк\w*")
    return [token for token in q.split() if not re.fullmatch(skip, token)]


def _matches(tokens, text):
    names = _clean(text).split()
    return all(any(t == w or (len(w) >= 4 and t in {w + s for s in ("а", "у", "е", "ом", "ы")})
                   for w in names) for t in tokens)


def _expense(d, role, q, today):
    try:
        start, end, phrase = _plain_period(q, today)
    except (ValueError, OverflowError):
        return _note("Уточните период", "Укажите один месяц или две даты в формате ДД.ММ.ГГГГ.")
    owner = role in OWNERS
    flow = "income" if re.search(r"поступ|доход|пришл", phrase) else "expense"
    tags = []
    for tag, stem in TAGS.items():
        if tag == "site" and re.search(r"по (локациям|точкам)", phrase):
            continue
        pattern = r"\b(?:" + stem + r")\w*\b"
        if re.search(pattern, phrase):
            tags.append(tag)
            phrase = re.sub(pattern, "", phrase)
    if len(tags) > 1:
        return _note("Уточните статью", "Запрашивайте статьи по одной или напишите «расходы по статьям».")
    tag = tags[0] if tags else None
    if role == "otabek" and tag not in ("withdraw", "tax"):
        return _note(DENIED)
    if role == "timur" and (tag in {"agent", "salary", "payAdvance", "tax"} or flow != "expense"):
        return _note(DENIED)
    if re.search(r"\bbom\b|\bбом\b", phrase):
        if not owner:
            return _note(DENIED)
        flow = "bom"
        phrase = re.sub(r"\bbom\b|\bбом\b", "", phrase)
    if tag == "withdraw":
        flow = "transfer"
    tokens = _filter_tokens(phrase)
    label, group = "Статья", "category"
    for pattern, key, name in [
        (r"неделям|понедельно", "week", "Неделя с"),
        (r"месяцам|помесячно", "month", "Месяц"), (r"по дням", "date", "Дата"),
        (r"по заказам", "order", "Заказ"), (r"по локациям|по точкам", "location", "Локация")
    ]:
        if re.search(pattern, q):
            label, group = name, key
            break
    period = f"{start} — {end}" if start and start != end else (start or "весь период")
    rows, grouped = [], defaultdict(list)
    for tx in d.get("tx", []):
        day = tx.get("date")
        if not day or day > today or start and not start <= day <= end or tx.get("kind") != flow:
            continue
        code = tx.get("tag")
        category = tx.get("category") or TAG_NAMES.get(code, "")
        if role == "timur" and (tx.get("field") != "yes" or code in {"salary", "payAdvance", "agent", "tax"}):
            continue
        if role == "otabek" and code not in {"tax", "withdraw"}:
            continue
        if tag and code != tag and (tag == "withdraw" or not re.search(
                r"\b(?:" + TAGS[tag] + r")\w*\b", _clean(category))):
            continue
        if flow == "expense" and tx.get("order") in ("BOM", "Личные"):
            continue
        names = ("order", "location", "category", "person") if owner else ("location", "category")
        if not _matches(tokens, " ".join(str(tx.get(k, "")) for k in names)):
            continue
        references = [tx["id"]]
        if tx.get("bankId") and owner:
            references.append(tx["bankId"])
        if not tx.get("rate") and tx.get("currency") == "UZS" and cfg(d).get("id") and owner:
            references.append(cfg(d)["id"])
        amount = usd(tx, d)
        row = {"Дата": day, "Статья": category or "Без статьи", "Локация": tx.get("location")}
        if owner:
            row["Заказ"] = tx.get("order")
        row.update({"Исходная сумма": " ".join([str(tx.get("amount", "")), str(tx.get("currency", ""))]),
                    "Сумма, $": fmt(amount), "refs": references})
        key = {"week": week(day), "month": day[:7], "category": category}.get(group, tx.get(group))
        if group == "order" and not owner:
            key = None
        grouped[key or "Не указано"].append((row, amount))
        rows.append((row, amount))
    if not rows:
        help_text = ("Сверьте формулировку со статьёй, городом в названии локации и заказом. "
                     "Нужны привязанные операции из выписки KDB или кассы Тимура.")
        return _note(f"Нет совпадающих операций · {period}", help_text)
    def summary(key, items):
        amounts = [value for _, value in items]
        return {label: key, "Строк": len(items), "Сумма, $": None if None in amounts else fmt(sum(amounts)),
                "refs": _refs(row for row, _ in items)}
    title = {"expense": "Расходы", "income": "Поступления", "transfer": "Снятие наличных",
             "bom": "Закупки BOM"}[flow]
    note = "Подтверждённые операции. " + ("Неделя начинается в среду. " if group == "week" else "")
    if any(value is None for _, value in rows):
        note += "Итог недоступен. Проверьте суммы, валюты и курс у Отабека."
    return [
        {"title": f"{title} · {period}", "hint": note, "rows": [summary("Всего", rows)]},
        {"title": "По группам", "chart": "bar", "series": ["Сумма, $"],
         "rows": [summary(k, v) for k, v in sorted(grouped.items())]},
        {"title": "Операции", "rows": sorted((row for row, _ in rows), key=lambda row: row["Дата"])}
    ]


def _proposal(d, today, text):
    # A proposal is returned for display. It never touches the ledger.
    original = text.strip()
    kind = "income" if re.search(r"оплат[аы] от|доход|приход|поступл", original, re.I) else "expense"
    row = {"kind": kind, "note": original}
    if "вчера" in original.lower():
        row["date"] = shift(today, -1)
    elif "сегодня" in original.lower():
        row["date"] = today
    elif re.search(r"\b(?:\d{4}-\d\d-\d\d|\d\d\.\d\d\.\d{4})\b", original):
        try:
            start, end, _ = _plain_period(original, today)
            if start == end:
                row["date"] = start
        except ValueError:
            pass
    no_dates = re.sub(r"\b(?:\d{4}-\d\d-\d\d|\d\d\.\d\d\.\d{4})\b", " ", original)
    value_pattern = r"(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d{1,2})?)"
    with_currency = re.sub(r"\$\s*" + value_pattern + r"(?![\d.,])", r"\1 USD", no_dates)
    amounts = re.findall(r"(?<![\d,.])" + value_pattern + r"\s*(\$|usd\b|uzs\b|сум(?:ов|а|ы|у)?\b)",
                         with_currency, re.I)
    if len(amounts) == 1:
        value, currency = amounts[0]
        row.update(amount=fmt(dec("".join(value.split()))),
                   currency="USD" if currency.lower() in ("usd", "$") else "UZS")
    if re.search(r"перевод|сняти|перевест|обмен|конверт|закуп\w* устройств|личн\w* расход|\bbom\b|\bбом\b", original, re.I):
        return _note("Уточните тип операции в «Деньгах»", "Переводы, обмен, личные траты и BOM оформляются отдельно. Записи нет.")
    matching = [order["name"] for order in d.get("orders", []) if order.get("name")
                and " " + _clean(order["name"]) + " " in " " + _clean(original) + " "]
    if len(matching) == 1:
        row["order"] = matching[0]
    if re.search(r"бензин|топлив", original, re.I):
        row["tag"] = "fuel"
    hint = ("Проверьте сумму, дату, счёт, назначение, статью, человека и локацию в «Деньгах». "
            "Для записи нужны резервная копия, просмотр изменений и подтверждение Амаля в приложении.")
    return [{"title": "Черновик · не записан", "hint": hint, "draft": row,
             "rows": [{"Тип": "Расход" if kind == "expense" else "Поступление",
                       "Сумма": row.get("amount"), "Валюта": row.get("currency"), "Дата": row.get("date"),
                       "Заказ": row.get("order"), "Описание": original, "refs": []}]}]


def _requirements(d, question):
    """Report specific missing inputs without inventing a status for the data."""
    # Each tuple lists the table, required attributes, label and data steward.
    groups = []
    for pattern, records in [
        (r"карт|точк|локаци|себестоим|принят|брак|инвойс|приемк|загрузк", [
            ("cards", "date location order model gb", "Карта, место, тип устройства и занятые ГБ", "Поле · бот"),
            ("cards", "uploaded uploadHours", "Дата и часы загрузки карт", "Операторы загрузки"),
            ("episodes", "episode date cardId hours status", "Принятые и отклонённые эпизоды", "Выгрузка Encord"),
        ]),
        (r"инвойс|выручк|прибыл", [
            ("orders", "name client sow", "Клиент и ставка SOW", "Владелец заказа"),
            ("settings", "company details", "Реквизиты компании", "Отабек"),
        ]),
        (r"план|недел|касс|снять|заявк", [
            ("plans", "date location order hours people", "Часы, люди и точки по дням", "Раздел «Поле»"),
            ("calendar", "date tag note currency amount", "График оплат и разовые расходы", "Тимур"),
            ("accounts", "currency opening date", "Остаток на начало дня", "Отабек и Тимур"),
            ("requests", "amount tag kind date", "Заявки и отчёты", "Тимур"),
        ]),
        (r"зарплат|преми|kpi", [
            ("payroll", "month person salary target metric bonus", "Состав команды и правила KPI", "HR"),
        ]),
        (r"расход|доход|себестоим|бюджет|трат|прибыл|банк|касс|сверк", [
            ("bank", "date currency delta account", "Строки выписки и счёт", "Отабек · KDB"),
            ("tx", "date kind account amount order category person", "Операции и назначение", "Владелец учёта"),
        ]),
    ]:
        if re.search(pattern, question):
            groups.extend(records)
    if not groups:
        return _note("Уточните расчёт", "Напишите, что нужно для инвойса, выплаты точке, KPI, сверки банка или плана на неделю.")
    rows = []
    for table, attrs, title, source in groups:
        records = d.get(table, [])
        missing = [r for r in records if any(r.get(k) in (None, "") for k in attrs.split())
                   or table == "cards" and not (r.get("card") or r.get("device"))]
        rows.append({"Данные": title, "Кто передаёт": source,
                     "Что проверить": ("Нет записей" if not records else "Неполных строк · " + str(len(missing))
                                       if missing else "Поля заполнены"),
                     "refs": [r["id"] for r in (missing or records)]})
    return [{"title": "Источники для расчёта", "rows": rows,
             "hint": "Проверка заполненности по всей базе. Состав и полноту исходных выгрузок подтвердите отдельно."}]


def _get(pages, key):
    data = pages.get(key, [])
    if any(s.get("rows") for s in data):
        return data
    return _note("Нет строк для ответа", SOURCE_HINTS.get(key, ""))


def ask(d, today, role, question, pages):
    """Interpret only supported, grounded intents, with no authority to commit."""
    if role not in ROLES:
        return _note(DENIED)
    help_text = HELP.get(role, HELP["owner"])
    if not isinstance(question, str) or not question.strip() or len(question) > 1000:
        return _note("Введите вопрос до 1000 знаков", help_text)
    text = question.strip().casefold().replace("ё", "е")
    q = _clean(text)
    owner = role in OWNERS
    lookup = re.fullmatch(r"(?:/source|источник)\s+#?([A-Za-z0-9_-]{1,100})", question.strip(), re.I)
    if lookup:
        # Enforce the same field restrictions even if called with an unprojected snapshot.
        from .reports import project, labeled, NAMES
        ref = lookup.group(1)
        for table, records in project(d, role).items():
            for row in records:
                if row.get("id") == ref:
                    info = labeled(table, row)
                    return [{"title": "Источник · " + NAMES.get(table, table), "rows": [
                        {"Поле": key, "Значение": val, "refs": [ref]} for key, val in info.items()
                    ]}]
        return _note("Источник не найден", "Проверьте идентификатор и доступ к записи.")
    if q in ("да", "подтверждаю", "оплачено", "проведи", "согласен"):
        return _note("Записи нет", "Подтверждать изменения можно только в приложении «Деньги» после просмотра.")
    if re.search(r"\b(?:подготовь|запиши|внеси|создай|добавь|оплати|черновик|проведи|спиши)\b", q):
        return _proposal(d, today, question) if owner else _note(DENIED)
    if not owner and re.search(r"бюджет|основател|себестоим|зарплат|зарпл|\bзп\b|оклад|преми|марж|прибыл|агент|личн\w* расход|дивиденд|выручк|смет|инвойс", q):
        return _note(DENIED)
    if owner and re.search(r"что нужно|каки\w* данн|чего не хватает|собери данн|что собрать", q):
        return _requirements(d, q)
    if re.search(r"\bкурс\w*\b", q):
        if role == "timur":
            return _note(DENIED)
        rate = cfg(d)
        return [{"title": "Курс покупки · Капиталбанк", "hint": "Настройка Отабека. Проверьте актуальность курса.",
                 "rows": [{"Валюта": "USD", "Сум за доллар": rate.get("rate") or None,
                           "refs": [rate["id"]] if rate.get("id") else []}]}]
    if role == "otabek":
        if re.search(r"(?:налог|снял|снято|сняти)", q):
            return _expense(d, role, text, today)
        if re.search(r"календарь|к оплате", q):
            return _get(pages, "calendar")
        return _note("Доступны курс, налоги и снятие", help_text)
    if re.search(r"переплат", q):
        return _overpaid(pages)
    if re.search(r"брак|стоп|под риском|кому платить меньше|не загружен", q):
        return _get(pages, "risks")
    if re.search(r"кому сколько отправить|вчерашн\w* карт|утр\w* выплат|сегодня точкам|точкам сегодня", q):
        return _get(pages, "morning")
    if re.search(r"снять|план\w* (?:на )?недел|недельн\w* план", q):
        return _get(pages, "week")
    if re.search(r"не сходится|расхожд|касс|отчет тимур|что не так", q):
        return _get(pages, "cash")
    if owner and re.search(r"когда.*(?:encord|клиент)|жд[еу]м.*(?:encord|клиент)|оплат.*инвойс", q):
        return _get(pages, "invoices")
    if owner and re.search(r"себестоим|марж|прибыл|выручк", q):
        return _economics(d, today, text)
    if re.search(r"расход|трат|ушл|затрат|бензин|аренд|налог|сняти|снял|снято|доход|поступл|пришл", q):
        return _expense(d, role, text, today)
    for pattern, key in [
        (r"сегодня к оплате|к оплате|календар|срок\w* плате", "calendar"),
        (r"долж|долг|кому сколько", "debts"),
        (r"локаци|точк|карты|картам|записан|приемк|начислен", "sites"),
        (r"зарплат|преми|оклад|kpi|\bзп\b", "payroll"),
        (r"инвойс|выставлен", "invoices"), (r"прогноз|разрыв|хватит", "forecast"),
        (r"смет|бюджет", "budget"), (r"нера?знес|не ра[зс]нес", "unassigned"), (r"kdb|банк|выписк", "bank")
    ]:
        if re.search(pattern, q):
            if not owner and key not in {"sites", "calendar", "debts"}:
                return _note(DENIED)
            return _get(pages, key)
    return _note("Уточните запрос", help_text)


def _economics(d, today, text):
    try:
        start, end, phrase = _plain_period(text, today)
    except (ValueError, OverflowError):
        return _note("Уточните месяц", "Укажите месяц и год для расчёта или запросите весь период.")
    if start and (not start.endswith("-01") or start[:7] != end[:7] or
                  int(end[-2:]) != calendar.monthrange(int(start[:4]), int(start[5:7]))[1]):
        return _note("Для расчёта нужен полный месяц", "Уточните месяц и год или запросите весь период.")
    tokens = _filter_tokens(phrase)
    from .economics import economics
    sections = economics(d, today, "", start[:7])["pages"]["economics"]
    if not sections:
        return _note("Нет данных по заказу", SOURCE_HINTS["economics"])
    rows = [r for r in sections[0]["rows"] if _matches(tokens, r.get("Заказ", ""))]
    if not rows:
        return _note("Нет данных по заказу", SOURCE_HINTS["economics"])
    return [{**sections[0], "rows": rows, "title": "Экономика заказов · " + (start[:7] or "весь период"),
             "hint": "Себестоимость принятого часа без BOM и личных расходов. "
                     + (SOURCE_HINTS["economics"] if any(r.get("Себестоимость часа, $") is None for r in rows) else "")}]


def _overpaid(pages):
    rows = []
    for section in pages.get("sites", [])[:1]:
        for line in section.get("rows", []):
            value = dec(line.get("Переплата, $"))
            if value is not None and value > 0:
                rows.append(line)
    if not rows:
        return _note("Нет подтверждённых строк с переплатой", SOURCE_HINTS["sites"])
    return [{"title": "Переплаты точкам", "chart": "bar", "series": ["Переплата, $"],
             "rows": [{k: v for k, v in row.items() if k in {"Локация", "Заказ", "Переплата, $", "refs"}}
                      for row in rows]}]
