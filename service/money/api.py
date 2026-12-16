"""Only a one-use preview confirmed by Amal can replace an accounting revision."""
import base64,hashlib,json,os,secrets,threading,time,datetime as dt,re
from pathlib import Path
from .store import configure,dumps,private_file
from .common import cfg,now_date,dec,fmt,DEFAULTS
from .schema import NAMES,ROLES,OWNERS,form_config,clean,validate,staff_cost
from .reports import report,export_sections
from .ingest import describe,import_sheet
from .operations import invoice_draft,invoice_print,workspace_inputs
from .sites import act
from .chat import ask
from .notifications import FinanceBot

class Forbidden(Exception):pass

def one(table,uid,d):
    return next((x for x in d.get(table,[]) if x['id']==uid),None)

def normalized(old,changes,role,today):
    d={k:v[:] for k,v in old.items()}
    if not isinstance(changes,list) or not changes:raise ValueError('Нет строк для проверки.')
    if len(changes)>10000:raise ValueError('Разбейте импорт на части до 10 000 строк.')
    scope=form_config(role)
    made=set();diff=[]
    for pair in changes:
        if not isinstance(pair,dict) or not isinstance(pair.get('table'),str) or not isinstance(pair.get('row'),dict):
            raise ValueError('Проверьте таблицу и данные каждой строки.')
        t=pair['table']
        row=pair['row']
        if t not in scope['fields'] or set(row)-set(scope['fields'][t])-{'id'}:raise Forbidden()
        if role not in OWNERS and row.get('id'):raise Forbidden()
        prior=one(t,row.get('id'),old)
        if t=='settings':prior=next(iter(old.get(t,[])),None)
        if row.get('id') and not prior:raise ValueError('Исходная строка не найдена.')
        if role=='otabek' and t!='settings':
            if row.get('tag') not in ('withdraw','tax') or t=='tx' and row.get('kind')!=('transfer' if row['tag']=='withdraw' else 'expense'):raise Forbidden()
        if role=='timur' and (not isinstance(row.get('tag'),str) or row['tag'] not in scope['options']['tag']):raise Forbidden()
        if t=='settings':
            row={**cfg(old),**row}
        if t=='tx':
            row={**row}
            if row.get('kind')=='bom':row['order']='BOM'
            if row.get('kind')=='personal':row['order']='Личные'
            if row.get('kind')=='transfer':
                row['toAmount']=row.get('amount')
                row['toCurrency']=row.get('currency')
            if row.get('tag')=='withdraw':row['field']='yes'
            if not row.get('rate'):row['rate']=cfg(old)['rate']
        x=clean(t,row)
        if t in ('tx','debts','calendar') and x.get('field')=='yes' and staff_cost(x):
            raise ValueError('Зарплаты и авансы учитываются отдельно от полевой кассы.')
        if t=='tx' and x['date']>today:raise ValueError('Будущие платежи внесите в календарь.')
        if t=='invoices' and x['kind']=='hours' and (not prior or (prior.get('kind'),prior.get('sow'),prior.get('order'))!=('hours',x.get('sow'),x.get('order'))):
            rate=next((a.get('sow') for a in d.get('orders',[]) if a['name']==x['order']),None)
            if not dec(rate) or dec(x.get('sow'))!=dec(rate):raise ValueError('Сверьте ставку с SOW заказа.')
        if t=='bank' and prior:raise ValueError('Строки выписки доступны только для чтения.')
        if t=='calendar' and x['status']=='paid' and (prior or {}).get('status')!='paid':
            raise ValueError('Запись об оплате создаётся через кнопку «Оплачено» с привязкой к операции.')
        x['id']=prior['id'] if prior else secrets.token_hex(12)
        if x==prior:continue
        if x['id'] in made:raise ValueError('Повтор в одном пакете. Проверьте строки.')
        made.add(x['id'])
        lst=d.setdefault(t,[])
        if prior:lst[lst.index(prior)]=x
        else:lst.append(x)
        diff.append(dict(table=t,before=prior,after=x))
    if not diff:raise ValueError('Изменений нет.')
    validate(d)
    if len(dumps(d).encode())>20*1024*1024:raise ValueError('Превышен размер одного снимка 20 МБ.')
    return d,diff

def query(q):
    if not isinstance(q,dict):raise ValueError('Проверьте фильтры.')
    for k in ('month','week','order'):
        if not isinstance(q.get(k,''),str):raise ValueError('Проверьте фильтры.')
    if q.get('month'):
        day=dt.date.fromisoformat(q['month']+'-01')
        if day.isoformat()[:7]!=q['month'] or not 1900<=day.year<=2199:raise ValueError('Проверьте месяц.')
    if q.get('week'):
        day=dt.date.fromisoformat(q['week'])
        if day.isoformat()!=q['week'] or not 1900<=day.year<=2199:raise ValueError('Проверьте неделю.')
    return q

class Money:
    def __init__(self,folder,workspace,env=None):
        self.folder,self.store,self.keys=configure(folder,os.environ if env is None else env)
        self.workspace=workspace
        self.pending={}
        self.sessions={}
        self.failures=[]
        self.lock=threading.RLock()
        self.bot=FinanceBot(self.provide,self.folder,env=env)
    def provide(self,role):
        today=now_date()
        result=report(self.store.read()[1],today,role,{})
        return result['data'],today,result['pages']
    def card(self,row):
        x=clean('cards',row)
        with self.lock:
            ident=secrets.token_hex(12)
            private_file(self.folder/('card-'+ident+'.json'),dumps(x).encode())
        return True
    def incoming(self):
        with self.lock:
            return [dict(key=p.stem,row=json.loads(p.read_bytes())) for p in sorted(self.folder.glob('card-*.json')) if not p.is_symlink() and re.fullmatch('card-[a-f0-9]{24}',p.stem)]
    def login(self,key):
        with self.lock:
            now=time.monotonic()
            self.sessions={k:v for k,v in self.sessions.items() if v[1]>now}
            self.failures=[x for x in self.failures if now-x<60]
            if len(self.failures)>=12:raise ValueError('Подождите минуту перед следующей попыткой.')
            for role,secret in self.keys.items():
                if isinstance(key,str) and secrets.compare_digest(key.encode(),secret.encode()):
                    token=secrets.token_urlsafe(32)
                    self.sessions[token]=(role,now+8*3600)
                    return {'token':token,'role':role}
            self.failures.append(now)
            raise Forbidden()
    def stage(self,rev,d,role,changes,incoming=''):
        today=now_date()
        if incoming and not any(x['key']==incoming for x in self.incoming()):raise ValueError('Карточка больше не ожидает проверки.')
        try:new,diff=normalized(d,changes,role,today)
        except ValueError:
            if role not in OWNERS:raise ValueError('Проверьте заявку, обязательные поля и вид операции.') from None
            raise
        if incoming and (len(diff)!=1 or diff[0]['table']!='cards' or diff[0]['before'] is not None):
            raise ValueError('Для входящей карты сначала проверьте одну новую запись карты.')
        token=secrets.token_urlsafe(20)
        reason=', '.join(dict.fromkeys(NAMES[x['table']] for x in diff))+' · '+str(len(diff))+' · '+ROLES[role]
        with self.lock:
            if len(self.pending)>=40:raise ValueError('Сначала разберите ожидающие пакеты.')
            self.pending[token]={'role':role,'rev':rev,'diff':diff,'reason':reason,
                                 'expires':time.monotonic()+3600,'incoming':incoming,'shared':False,'digest':hashlib.sha256(dumps(d).encode()).hexdigest()}
        return dict(token=token,reason=reason,diff=diff if role in OWNERS else changes,rev=rev)
    def approve(self,token,role,answer):
        if role!='amal' or answer!='да':raise Forbidden()
        with self.lock:
            item=self.pending.get(token)
            if not item or item['expires']<=time.monotonic() or not (item['shared'] and item.get('reviewed') or item['role']=='amal'):
                raise ValueError('Сначала откройте актуальные изменения.')
            if item['incoming'] and not any(x['key']==item['incoming'] for x in self.incoming()):
                raise ValueError('Карточка больше не ожидает проверки.')
            revision,d=self.store.read()
            if revision!=item['rev'] or hashlib.sha256(dumps(d).encode()).hexdigest()!=item['digest']:raise ValueError('Данные уже изменились. Создайте новый пакет.')
            new={k:v[:] for k,v in d.items()}
            for change in item['diff']:
                rows=new.setdefault(change['table'],[])
                if change['before']:
                    rows[rows.index(change['before'])]=change['after']
                else:rows.append(change['after'])
            validate(new)
            result=self.store.commit(revision,d,new,item['reason'])
            if item['incoming']:
                (self.folder/(item['incoming']+'.json')).unlink(missing_ok=True)
            self.pending.pop(token,None)
            return dict(revision=result)
    def handle(self,req,session):
        if not isinstance(req,dict) or not isinstance(req.get('op'),str):
            raise ValueError('Проверьте запрос.')
        for key in ('token','question','incoming'):
            if not isinstance(req.get(key,''),str):
                raise ValueError('Проверьте параметры запроса.')
        op=req.get('op')
        if op=='login':return self.login(req.get('key'))
        with self.lock:
            now=time.monotonic()
            self.sessions={k:v for k,v in self.sessions.items() if v[1]>now}
            if session not in self.sessions:raise Forbidden()
            role=self.sessions[session][0]
            self.pending={k:v for k,v in self.pending.items() if v['expires']>now}
            if op=='logout':
                self.sessions.pop(session)
                return {}
            if op in ('share','reject','review','recheck','discard'):
                item=self.pending.get(req.get('token'))
                if not item or not (item['role']==role or role=='amal' and item['shared']):raise Forbidden()
                if op=='discard':
                    if item['role']==role and not item['shared']: self.pending.pop(req['token'])
                    return {}
                if op=='recheck':
                    if role!='amal' or not item['shared']:raise Forbidden()
                    rev,d=self.store.read()
                    changes=[]
                    for change in item['diff']:
                        t=change['table']
                        prev=change['before']
                        if prev and one(t,prev['id'],d)!=prev or not prev and t=='settings' and d.get(t):
                            raise ValueError('Исходная запись изменилась. Отзовите заявку и подготовьте новую.')
                        row={**change['after']}
                        if not prev:row.pop('id',None)
                        if t=='settings' and item['role']=='otabek':row={'rate':row['rate']}
                        changes.append({'table':t,'row':row})
                    old=self.pending.pop(req['token'])
                    try:
                        result=self.stage(rev,d,item['role'],changes,item['incoming'])
                    except Exception:
                        self.pending[req['token']]=old
                        raise
                    item=self.pending[result['token']]
                    item['shared']=True
                if op=='share':
                    item['shared']=True
                    return {}
                if op=='reject':
                    self.pending.pop(req['token'])
                    return {}
                if role not in OWNERS:raise Forbidden()
                if role=='amal':item['reviewed']=True
                return dict(token=result['token'] if op=='recheck' else req['token'],reason=item['reason'],diff=item['diff'],rev=item['rev'],shared=item['shared'])
        if op=='approve':return self.approve(req.get('token'),role,req.get('answer'))
        owner=role in OWNERS
        today=now_date()
        if op=='executive':
            if not owner:raise Forbidden()
            from .executive import executive
            return executive(self.store.read()[1],today,role,req.get('days',30),req.get('offset',0))
        rev,d=self.store.read()
        q=query(req.get('q',{}))
        if op in ('list','ask','export'):
            data=report(d,today,role,q)
            if op=='ask' or req.get('question'):
                sections=ask(data['data'],today,role,req.get('question','')[:1000],data['pages'])
                if op=='ask':return {'sections':sections}
            if op=='export':
                if not req.get('question'):
                    if req.get('page') not in data['pages']:raise Forbidden()
                    sections=data['pages'][req['page']]
                return {'b64':base64.b64encode(export_sections(sections,data['data'])).decode()}
            with self.lock:
                pending=[dict(token=k,reason=v['reason'],rev=v['rev']) for k,v in self.pending.items()
                         if v['shared'] and (role=='amal' or v['role']==role)]
            return dict(**data,role=role,user=ROLES[role],forms=form_config(role),today=today,rev=rev,
                        config=cfg(d) if owner else {'rate':cfg(d)['rate']},
                        store=self.store.name,pending=pending,bot=self.bot.status() if owner else {},
                        received=self.incoming() if owner else [],history=self.store.history() if owner else [])
        if op=='stage':
            if rev!=req.get('rev'):raise ValueError('Данные изменились. Обновите страницу и повторите проверку.')
            return self.stage(rev,d,role,req.get('changes'),req.get('incoming','') if owner else '')
        if not owner:raise Forbidden()
        if op=='dismiss':
            with self.lock:
                if role!='amal' or not any(x['key']==req.get('incoming') for x in self.incoming()):raise Forbidden()
                (self.folder/(req['incoming']+'.json')).unlink(missing_ok=True)
            return {}
        if op=='workspace':
            t=req['table']
            raw=workspace_inputs(self.workspace.get('live'),q.get('month',''))
            if t not in raw:raise ValueError('Проверьте раздел.')
            prior={r.get('source'):r for r in d.get(t,[]) if r.get('source')}
            return {'rows':[{**prior.get(r.get('source'),{}),**r} for r in raw[t]]}
        if op=='invoice':
            return {'row':invoice_draft(d,req['order'],req['start'],req['end'],req['number'],today)}
        if op=='print':return {'sections':invoice_print(d,req['id'])}
        if op=='act':return {'sections':act(d,req['order'],req['location'],req['start'],req['end'])}
        if op=='bank':
            from .bank import bank_draft
            return {'row':bank_draft(d,req['id'])}
        if op in ('sheet','import'):
            file=Path(req['file']).name
            content=base64.b64decode(req['content'],validate=True)
            if op=='sheet':return describe(content,file,req.get('sheet',''),int(req.get('header') or 0))
            rows,warnings=import_sheet(d,content,file,req)
            return dict(rows=rows,warnings=warnings)
        raise Forbidden()
