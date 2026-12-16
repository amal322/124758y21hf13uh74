"""Reports are projected on the server. Restricted clients never receive full workspaces."""
from .schema import OWNERS, ROLES, NAMES, LABELS, OPTIONS, FIELDS, TAGS, staff_cost
from .common import fmt,cfg,usd
from .sites import sites
from .weekly import weekly
from .operations import operations
from .bank import xlsx

def _field_visible(row):
    return (not staff_cost(row) and row.get('kind') not in ('bom','personal')
            and row.get('order') not in ('BOM','Личные'))


def project(d,role):
    if role in OWNERS:return d
    if role not in ROLES:return {}
    safe={'settings':[{'rate':cfg(d)['rate']}]}
    for t in ('tx','calendar','requests','debts'):
        output=safe[t]=[]
        for x in d.get(t,[]):
            if role=='timur':
                if not _field_visible(x):continue
                if x.get('payment')=='payAdvance' or (t!='requests' and x.get('field')!='yes') or x.get('tag') in ('agent','salary','payAdvance','tax'):continue
                keep='id date amount currency rate tag kind location field periodFrom periodTo status hours payment quantity unitPrice direction'
                if t=='requests':keep+=' note person'
            else:
                if t not in ('tx','calendar') or x.get('tag') not in ('withdraw','tax'): continue
                keep='id date amount currency rate account toAccount toAmount toCurrency tag kind status'
            output.append({k:x[k] for k in keep.split() if k in x})
    return safe

def labeled(t,x):
    return {LABELS.get(k,k):OPTIONS.get(t+'.'+k,OPTIONS.get(k,{})).get(v,v)
            for k,v in x.items() if k not in ('signature','stamp','id')}

def ledger(d):
    rows=[]
    for x in sorted(d.get('tx',[]),key=lambda x:x['date'],reverse=True):
        rows.append({'Операция':x.get('note') or TAGS.get(x.get('tag')) or 'Перемещение',
                     'Дата':x['date'],'Тип':OPTIONS['tx.kind'][x['kind']],'Сумма, $':fmt(usd(x,d)),
                     'По документу':x['amount']+' '+x['currency'],'Счёт':x.get('account'),
                     'Назначение':x.get('order'),'Статья':x.get('category'),
                     'refs':[x['id']]+[v for k,v in x.items() if k.endswith('Id') and v]})
    return [dict(title='Операции по счетам',rows=rows,hint='Поступления и расходы отделены от перемещений и обмена валют.')]

def report(d,today,role,q):
    from .economics import economics
    from .bank import bank
    if role not in ROLES:raise ValueError('Нет доступа.')
    owner=role in OWNERS
    if role=='timur':
        # Old or imported records can carry the right category but a generic tag.
        # Filter before computing any tables or metrics, not just before export.
        d={**d,**{key:[r for r in d.get(key,[]) if _field_visible(r)]
                  for key in ('tx','calendar','debts')}}
    s=sites(d,today,role if role!='otabek' else 'amal')
    w=weekly(d,today,role,s,q.get('week',''))
    a=operations(d,today,role,q.get('month',''),s)
    safe=project(d,role)
    pages={**a['pages'],**w['pages']}
    metrics=list(w['metrics'])
    if role!='otabek':
        pages.update(s['pages'])
        metrics.extend(s['metrics'])
        extra=[dict(title='Точки · мы должны и переплаты',rows=s['balances'],chart='bar',series=['Мы должны, $','Переплата, $']),
               dict(title='Полевые расходы из своих средств',rows=w['debts'])]
        if owner:extra.append(dict(title='Агенты',rows=s['agents']))
        pages['debts']+=extra
    if owner:
        e=economics(d,today,q.get('order',''),q.get('month',''),q.get('scenario') or {})
        pages.update(e['pages'])
        metrics.extend(e['metrics'])
        pages['bank']=bank(d,today)
    pages['ledger']=ledger(safe)
    if role=='timur':pages.pop('ledger',None)
    if not owner:
        allowed={r['id'] for values in safe.values() for r in values if 'id' in r}
        for p,sections in list(pages.items()):
            if p not in ({'debts','sites','risks','week','cash','morning','calendar'} if role=='timur' else {'week','calendar','ledger'}):
                del pages[p]; continue
            for section in sections:
                for row in section['rows']:
                    row['refs']=[k for k in row.get('refs',[]) if k in allowed]
        for m in metrics:m['refs']=[k for k in m.get('refs',[]) if k in allowed]
    return {'pages':pages,'metrics':metrics,'data':safe}

def export_sections(sections,d):
    lines=[]; index={x['id']:(t,x) for t,rows in d.items() for x in rows if x.get('id')}
    keys=set()
    for section in sections:
        lines.extend([[section['title']],[section.get('hint','')]])
        cols=list(dict.fromkeys(k for r in section['rows'] for k in r if k not in ('refs','level')))
        lines.append(cols+['Источники'])
        for row in section['rows']:
            refs=[i for i in row.get('refs',[]) if i in index]
            keys.update(refs)
            lines.append([str(row.get(k)) if row.get(k) is not None else '' for k in cols]+[', '.join(refs[:200])])
            for i in range(200,len(refs),200):
                lines.append(['']*len(cols)+[', '.join(refs[i:i+200])])
        lines.append([])
    lines.append(['Источники','Раздел','Документ'])
    for key in sorted(keys):
        t,r=index[key]
        lines.append([key,NAMES[t], ' · '.join(f'{k} — {v}' for k,v in labeled(t,r).items())[:8000]])
    return xlsx(lines)
