"""The public form contract is also the server-side allowlist for mutation."""
import datetime as dt
import re
from .common import DEFAULTS, dec, cfg

NAMES = dict(tx='Операции',accounts='Счета и кассы', orders='Заказы', sites='Точки и договоры',
             cards='Карты и загрузки',episodes='Эпизоды Encord', plans='План поля',
             calendar='Платежи',requests='Заявки и отчёты', debts='Обязательства',
             invoices='Инвойсы', payroll='Зарплаты и KPI', budgets='Смета',
             allocations='Доли общих расходов', bank='Выписка KDB', settings='Правила и реквизиты')
FIELDS = dict(
    tx='date kind amount currency rate account toAccount toAmount toCurrency order category location person note tag field periodFrom periodTo hours source bankId toBankId invoiceId calendarId debtId',
    accounts='name currency opening date field', orders='name client sow budget end',
    sites='location order agent agentRate contract act payDays',
    cards='date card device model gb location order arrived uploaded uploadHours submitted operator uploader workers reportedHours reportedDevices source',
    episodes='cardId episode date status hours source',
    plans='date order location hours people source',
    calendar='date tag note order location person amount currency field periodFrom periodTo status repeat exceptions',
    requests='date kind tag amount currency person order location note periodFrom periodTo quantity unitPrice hours payment txId',
    debts='date direction person order category amount currency note field',
    invoices='number date order start end hours sow amount currency due status kind note episodeIds',
    payroll='month person role hired salary currency payDay deductions metric target bonus actual starts responses tasks hours source note',
    budgets='order category date period amount currency source', allocations='month order percent',
    bank='date account currency delta balance ref note source', settings=' '.join(DEFAULTS))
FIELDS={k:v.split() for k,v in FIELDS.items()}
REQUIRED = dict(tx='date kind amount currency account note', accounts='name currency date', orders='name',
                sites='location order',cards='date',episodes='cardId episode date status hours',
                plans='date order location hours people',calendar='date tag note amount currency status',
                requests='date kind tag amount currency note',debts='date direction person amount currency note',
                invoices='number date order amount currency due status kind',payroll='month person currency',
                budgets='order category date period amount currency',allocations='month order percent',
                bank='date account currency delta',settings=' '.join(k for k in DEFAULTS if DEFAULTS[k] and k!='company'))
LABELS = dict(exceptions='Исключения календаря',date='Дата',kind='Тип',amount='Сумма',currency='Валюта',rate='Покупка Капитал банка, сум за $',
 account='Счёт',toAccount='Куда',toAmount='Зачислено',toCurrency='Валюта зачисления',order='Назначение',category='Статья',
 location='Локация',person='Человек',note='Что, кому, за что и за какой период',tag='Вид расчёта',
 field='Касса Тимура',periodFrom='Период с',periodTo='Период по',hours='Часы',source='Источник',bankId='Строка KDB',
 toBankId='Строка KDB зачисления',invoiceId='Инвойс',calendarId='Платёж в календаре',debtId='Долг',name='Название',
 opening='Остаток на начало дня',client='Клиент',sow='Ставка SOW, $/ч',budget='Бюджет, $',end='Окончание',
 agent='Агент',agentRate='Ставка агента, $/ч',contract='Договор подписан',act='Акт подписан',payDays='Дней до доплаты',
 card='Номер карты',device='Устройство',model='Тип устройства',gb='Занято, ГБ',arrived='В Ташкенте',uploaded='Загружено',
 uploadHours='Загружено, ч',submitted='Передано Encord',operator='Оператор',uploader='Оператор загрузки',
 workers='Участники через запятую',reportedHours='Заявка за день на точке, ч',reportedDevices='Заявлено устройств на точке',
 cardId='Карта за день',episode='Эпизод',status='Статус',people='Человек по плану',repeat='Повтор',
 quantity='Количество',unitPrice='Цена за единицу',payment='Источник оплаты',txId='Связанная операция',
 direction='Направление',number='Номер',start='Начало',due='Срок оплаты',episodeIds='Эпизоды',month='Месяц',
 role='Должность',salary='Оклад',deductions='Вычеты',metric='Показатель',target='Цель',bonus='Премия за 100%',
 actual='Факт с обоснованием',starts='Запуски',responses='Ответы в боте',tasks='Задачи',payDay='День выплаты',
 hired='Нанят',period='Период',percent='Доля, %',delta='Движение со знаком',balance='Остаток после',ref='Документ банка',
 siteRate='Принятый час, $',advanceRate='Ставка аванса, $/ч',defect='Базовый брак, %',minHours='Порог проверки, ч',
 riskDefect='Опасный брак, %',maxCredit='Стоп при переплате выше, $',variance='Допуск отчёта, %',
 uploadDays='На загрузку, дней',reviewDays='На проверку, дней',personLimit='Лимит на человека, ч',
 oldGb='Старые, ГБ/ч',newGb='Новые, ГБ/ч',invoiceDays='Ожидание оплаты, дней',transportBudget='Транспорт в неделю, $',
 company='Компания',details='Банковские реквизиты',signature='Подпись · PNG',stamp='Печать · PNG')
TAGS = dict(site='Точке',agent='Агенту',salary='Зарплата',payAdvance='Аванс из зарплаты',tax='Налоги',
            withdraw='Снятие наличных',food='Еда',travel='Дорога',fuel='Бензин',rent='Аренда',car='Машины',other='Другое')
YES={'yes':'Да','no':'Нет'}
OPTIONS=dict(currency={'USD':'USD','UZS':'UZS'},tag=TAGS,model={'old':'Старое','new':'Новое'},
 field=YES,contract=YES,act=YES,hired=YES,
 repeat={'none':'Однократно','weekly':'Еженедельно','monthly':'Ежемесячно'},
 direction=dict(out='Мы должны',**{'in':'Нам должны'}), period=dict(week='Неделя',month='Месяц'),
 payment=dict(cash='Из кассы',own='Из своих',payAdvance='Из зарплатного аванса'),
 metric=dict(hours='Часы',starts='Запуски',responses='Ответы в боте',uploads='Загрузки',tasks='Задачи'))
OPTIONS.update({'toCurrency':OPTIONS['currency'],
 'tx.kind':dict(income='Приход',expense='Расход',transfer='Перевод',exchange='Обмен',bom='BOM',personal='Личные'),
 'episodes.status':dict(accepted='Принято',rejected='Брак'),
 'calendar.status':dict(open='К оплате',skip='Не плачу',paid='Оплачено'),
 'requests.kind':dict(request='Заявка',report='Отчёт',received='Получено',balance='Остаток',deficit='Дефицит'),
 'invoices.kind':dict(hours='Принятые часы',prepay='Предоплата'),
 'invoices.status':dict(issued='Выставлен',waiting='Ждём оплату',paid='Оплачен',booked='Разнесён')})
DATES='date start end due periodFrom periodTo uploaded arrived submitted'.split()
INTS='people reportedDevices payDay payDays uploadDays reviewDays invoiceDays starts responses tasks'.split()
NUMBERS=INTS+' amount rate toAmount hours opening sow budget agentRate gb uploadHours reportedHours quantity unitPrice salary deductions target bonus actual percent delta balance siteRate advanceRate defect minHours riskDefect maxCredit variance personLimit oldGb newGb transportBudget'.split()
LINKS=dict(bankId='bank',toBankId='bank',invoiceId='invoices',calendarId='calendar',debtId='debts',txId='tx',cardId='cards')
TARGETS=['Encord 50k (Orbbec)','1 150','StereoLabs / Industrial','Sieve','BOM','Общие','Личные']
ARTICLES=['Поле → Транспорт → Бензин','Поле → Транспорт → Такси','Поле → Питание','Поле → Выплаты точкам',
          'Поле → Аренда → Хостел','Команда → Зарплаты','Офис → Аренда','Офис → Сервисы','Бухгалтерия → Налоги',
          'BOM → Orbbec','BOM → Комиссии','Перемещения → Снятие','Перемещения → Обмен']
OWNERS=('amal','islam')
ROLES={'amal':'Амаль','islam':'Ислам','otabek':'Отабек','timur':'Тимур'}


def staff_cost(row):
    """Use the same payroll classification for reporting and visibility."""
    payroll = {'зарплата', 'зарплаты', 'персонал', 'фот', 'оплата труда', 'payroll'}
    return row.get('tag') in ('salary', 'payAdvance') or any(
        part.strip().casefold() in payroll for part in (row.get('category') or '').split('→'))


def form_config(role):
    keys=list(FIELDS) if role in OWNERS else ['requests'] if role=='timur' else ['settings','tx','calendar'] if role=='otabek' else []
    fields={k:FIELDS[k] for k in keys}
    options=OPTIONS.copy()
    if role=='timur':
        fields['requests']=[x for x in fields['requests'] if x not in ('order','txId')]
        options['tag']={k:v for k,v in TAGS.items() if k not in ('salary','payAdvance','agent','tax')}
    if role=='otabek':
        fields=dict(settings=['rate'],tx='date kind amount currency rate account toAccount toAmount toCurrency note tag field'.split(),
                    calendar='date tag note amount currency status repeat'.split())
        options['tag']={k:TAGS[k] for k in ('tax','withdraw')}
        options['tx.kind']={k:OPTIONS['tx.kind'][k] for k in ('expense','transfer')}
    return dict(fields=fields,names=NAMES,labels=LABELS,required=REQUIRED,options=options,dates=DATES,numbers=NUMBERS,
                links=LINKS,targets=TARGETS if role in OWNERS else [],articles=ARTICLES if role in OWNERS else [])
def clean(table,row,partial=False):
    if table not in FIELDS or not isinstance(row,dict) or set(row)-set(FIELDS[table])-{'id'}:
        raise ValueError('Неизвестные поля. Проверьте соответствие формата данных.')
    out={}
    for key,val in row.items():
        if val is None or val=='': continue
        if type(val) not in (str,int): raise ValueError('Используйте текст или число без экспоненты.')
        s=str(val).strip()
        if not s: continue
        if key in ('signature','stamp'):
            if len(s)>360000 or not re.fullmatch(r'data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+',s):
                raise ValueError('Подпись и печать принимаются в PNG до 250 КБ.')
        elif len(s)>(200000 if key=='episodeIds' else 10000 if key=='exceptions' else 3000 if key in ('note','details','workers','source') else 180):
            raise ValueError('Слишком длинное значение в поле '+LABELS.get(key,key))
        opts=OPTIONS.get(table+'.'+key,OPTIONS.get(key))
        error='Проверьте поле «'+LABELS.get(key,key)+'».'
        if opts and s not in opts: raise ValueError(error)
        if key=='id' and not re.fullmatch(r'[A-Za-z0-9_-]{1,100}',s): raise ValueError(error)
        if key in DATES or key=='month':
            try: date=dt.date.fromisoformat(s+('-01' if key=='month' else ''))
            except ValueError: raise ValueError(error) from None
            if not 1900<=date.year<=2199 or not date.isoformat().startswith(s): raise ValueError(error)
        if key in NUMBERS:
            s=s.replace(',','.').replace(' ','').replace('\xa0','').replace('\u202f','')
            if not re.fullmatch(r'-?\d{1,14}(\.\d{1,8})?',s): raise ValueError(error)
            x=dec(s)
            if x<0 and key not in ('delta','balance','opening'): raise ValueError(error)
            if key in INTS and (x!=int(x) or x>100000): raise ValueError(error)
            if key in ('percent','variance','defect','riskDefect') and x>100: raise ValueError(error)
            if key in ('rate','newGb','oldGb','minHours','personLimit','payDay','target') and not x: raise ValueError(error)
            if key=='payDay' and x>31: raise ValueError(error)
            if key in ('amount','toAmount','salary','bonus','balance','opening','delta','deductions','budget') and x*100!=int(x*100):
                raise ValueError('Денежные суммы задаются с точностью до сотых.')
            s=str(int(x)) if key in INTS else format(x,'f')
        out[key]=s
    if not partial:
        missing=[LABELS[k] for k in REQUIRED[table].split() if not out.get(k)]
        if missing: raise ValueError('Заполните поля «'+'», «'.join(missing)+'».')
    return out
def validate(d):
    if not isinstance(d,dict) or set(d)-set(FIELDS) or not isinstance(d.get('settings',[]),list) or len(d.get('settings',[]))>1:
        raise ValueError('Неподдерживаемый формат данных. Сохранение заблокировано.')
    seen={}; unique=set()
    for table,rows in d.items():
        if not isinstance(rows,list): raise ValueError('Ожидался список записей.')
        for row in rows:
            x=clean(table,row)
            if not x.get('id') or x['id'] in seen: raise ValueError('Пустой или повторяющийся идентификатор.')
            seen[x['id']]=table
            for a,b in [('start','end'),('periodFrom','periodTo'),('date','due')]:
                if a in x and b in x and x[a]>x[b]: raise ValueError('Проверьте порядок дат.')
            identity={'orders':['name'],'sites':['order','location'],'payroll':['month','person'],
                      'budgets':['date','order','period','category']}.get(table)
            if identity:
                k=(table,*(x.get(f) for f in identity))
                if k in unique: raise ValueError('Такая запись уже есть в разделе «'+NAMES[table]+'».')
                unique.add(k)
            if table=='tx':
                transfer=x['kind'] in ('transfer','exchange')
                if not dec(x['amount']): raise ValueError('Нужна положительная сумма.')
                if x.get('tag')=='withdraw' and x['kind']!='transfer': raise ValueError('Снятие оформляется переводом между счетами.')
                if x.get('tag') in ('payAdvance','salary','agent') and x.get('field')=='yes':
                    raise ValueError('Зарплаты, их авансы и комиссии агентов учитываются отдельно от полевой кассы.')
                if transfer:
                    if x.get('toAccount') in (None,x['account']) or not dec(x.get('toAmount')) or not x.get('toCurrency'):
                        raise ValueError('Заполните второй счёт, сумму и валюту зачисления.')
                    if (x['currency']==x['toCurrency']) != (x['kind']=='transfer') or (x['kind']=='transfer' and dec(x['amount'])!=dec(x['toAmount'])):
                        raise ValueError('У перевода обе суммы и валюты совпадают. Для конвертации используйте обмен.')
                elif any(k in x for k in ('toAccount','toAmount','toCurrency','toBankId')):
                    raise ValueError('Счёт зачисления указывается только для перевода или обмена.')
                if x['kind'] in ('income','expense') and x.get('order') in ('BOM','Личные'):
                    raise ValueError('Для закупки оборудования или личных затрат выберите отдельный тип операции.')
            if table=='requests' and x.get('kind')=='report':
                if not x.get('payment'):raise ValueError('Укажите источник оплаты в отчёте.')
                if x['payment'] in ('own','payAdvance') and not x.get('person'):raise ValueError('Укажите сотрудника.')
                if x['payment']=='payAdvance' and x.get('txId') and not any(t['id']==x['txId'] and t.get('tag')=='payAdvance' and t.get('person')==x['person'] for t in d.get('tx',[])):raise ValueError('Сверьте выдачу аванса и имя сотрудника.')
            if table=='payroll' and x.get('actual') and not x.get('note'):
                raise ValueError('Укажите обоснование ручной корректировки KPI.')
    for table,rows in d.items():
        for row in rows:
            for key,other in LINKS.items():
                if row.get(key) and seen.get(row[key])!=other: raise ValueError('Не найдена связанная запись «'+LABELS[key]+'».')
    from .sites import validate_sites
    from .bank import validate_bank
    from .operations import validate_operations
    from .economics import validate_economics
    for validator in (validate_sites,validate_bank,validate_operations,validate_economics): validator(d)
