"""Import is a pure operation. Keep filenames, sheet and row for reconciliation."""
import re
import datetime
from .common import dec,fmt,week
from .schema import FIELDS,LABELS,OPTIONS,DATES,clean
from .bank import read_sheet_names,read_sheet,parse_bank

def _normal(x):return re.sub(r'[^\w]+','',str(x).lower().replace('ё','е'))
def _source(file,sheet,n):return f'{file} · {sheet or "лист 1"} · строка {n}'

def describe(content,file,sheet='',header=0):
    names=read_sheet_names(content,file)
    if not names: raise ValueError('Нет листов.')
    grid=read_sheet(content,file,sheet)
    if not 0<=header<len(grid): raise ValueError('Укажите номер строки с заголовками.')
    return dict(sheets=names,preview=[r[:64] for r in grid[:12]],head=grid[header][:128],n=len(grid))

def convert(t,k,value):
    value=str(value).strip()
    if not value: return ''
    opt=OPTIONS.get(t+'.'+k,OPTIONS.get(k,{}))
    for id,name in opt.items():
        if _normal(value) in (_normal(name),_normal(id)):return id
    if k in DATES or k=='shootDate':
        for f in ('%d.%m.%Y','%d/%m/%Y','%Y-%m-%d %H:%M:%S'):
            try: return datetime.datetime.strptime(value,f).date().isoformat()
            except ValueError: pass
    if t=='episodes' and k=='status':
        return {'pass':'accepted','fail':'rejected','approved':'accepted','reject':'rejected'}.get(value.lower(),value)
    return value

def import_sheet(d,content,file,options):
    t=options['table']
    sheet=options.get('sheet','')
    mapping=options.get('map') or {}
    header=int(options.get('header') or 0)
    if t=='bank':
        explicit={**mapping,'header':header} if mapping else None
        rows=parse_bank(content,file,options.get('account',''),options.get('currency',''),explicit,sheet)
        return rows,[]
    if t not in ('cards','episodes','budgets','payroll','plans','requests','sites'):
        raise ValueError('Этот раздел не поддерживает импорт.')
    grid=read_sheet(content,file,sheet)
    order=options.get('order','')
    def card(day,num,dev):
        found=[r for r in d.get('cards',[]) if (not day or r['date']==day)
               and ((num and num==r.get('card')) or (not num and dev and dev==r.get('device')))]
        if len(found)>1: raise ValueError('На эту дату найдено несколько карт. Уточните номер.')
        return found[0] if found else {}
    if t=='budgets' and options.get('estimate'):
        if not order or not options.get('date'):raise ValueError('Для сметы нужны заказ и дата начала периода.')
        date=options['date']
        anchor=datetime.date.fromisoformat(date)
        months=int(options.get('months') or 1)
        weeks=int(options.get('weeks') or 1)
        if not 1<=months<=120 or not 1<=weeks<=520:
            raise ValueError('Проверьте число месяцев и недель сметы.')
        if len(grid)<57 or _normal(grid[5][0])!='статьядолжность': raise ValueError('Не найден заголовок сметы 50K.')
        out=[];warnings=[]
        for i,line in enumerate(grid,1):
            name=re.match(r'^(1\.\d+)\s+(.+)',str((line or [''])[0]).strip())
            if not name:continue
            label=name[2].strip()
            weekly='нед' in str(line[2] if len(line)>2 else '').lower()
            # D is a unit price. The group total already sums the actual child lines.
            if weekly:
                periods=dec(line[5]) if len(line)>5 else None
                total=dec(line[6]) if len(line)>6 else None
                value=total/periods if total is not None and periods and periods>0 else None
            else:
                value=dec(line[4] if len(line)>4 else None)
            if value is None or value<=0:
                warnings.append('Строка '+str(i)+' · '+label+' без положительной ставки за период. Проверьте вручную.')
                continue
            for step in range(weeks if weekly else months):
                y,m=divmod(anchor.year*12+anchor.month-1+step,12)
                day=week((anchor+datetime.timedelta(weeks=step)).isoformat()) if weekly else datetime.date(y,m+1,1).isoformat()
                out.append(dict(order=order,category=label,period='week' if weekly else 'month',currency='USD',
                                date=day,amount=fmt(value),source=_source(file,sheet,i)))
        warnings.append(f'Основной период. Месяцев с одинаковыми лимитами — {months}, недель — {weeks}. Для недельного лимита итог группы разделён на число недель в смете. Подготовка, оборудование и дочерние строки исключены. Сверьте статьи.')
        return out,warnings
    out=[]
    if not 0<=header<len(grid):raise ValueError('Проверьте строку заголовка.')
    if not mapping:
        for i,label in enumerate(grid[header]):
            for k in FIELDS[t]:
                if _normal(label) in (_normal(k),_normal(LABELS[k])):mapping[k]=i
    if not mapping: raise ValueError('Выберите столбцы для импорта.')
    for i,row in enumerate(grid[header+1:],header+2):
        try:
            r={k:convert(t,k,row[ix]) for k,ix in mapping.items() if 0<=ix<len(row) and str(row[ix]).strip()}
            if not r:continue
            if 'order' in FIELDS[t] and order:r.setdefault('order',order)
            if t=='cards':
                existing=card(r.get('date'),r.get('card'),r.get('device')) if r.get('date') else {}
                if existing:r={**existing,**r}
            if t=='episodes':
                num=r.pop('card','');dev=r.pop('device','');day=r.pop('shootDate','')
                if not r.get('cardId'):
                    r['cardId']=card(day,num,dev).get('id','')
                    if not r['cardId']:raise ValueError('Не удалось определить карту. Сначала привяжите её в разделе карт.')
            if 'source' in FIELDS[t]:
                r['source']=' · '.join(filter(None,[r.get('source'),_source(file,sheet,i)]))
            out.append(clean(t,r))
        except ValueError as e:
            raise ValueError(f'Строка {i}. {e}') from None
    return out,[]
