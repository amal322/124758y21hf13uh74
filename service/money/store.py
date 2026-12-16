"""Independent money store. Revisions are immutable. A cloud error never falls back to another ledger."""
import os, json, threading, sqlite3, re, time, urllib.request, urllib.error, secrets, contextlib, datetime
from pathlib import Path
from .schema import ROLES,validate

def dumps(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)

def private_file(path,body):
    if path.is_symlink(): raise ValueError('Некорректный путь.')
    with os.fdopen(os.open(path,os.O_CREAT|os.O_WRONLY|os.O_EXCL,0o600),'wb') as f:
        f.write(body)
        f.flush()
        os.fsync(f.fileno())

class Local:
    name='Локальная проверка'
    def __init__(self,folder):
        self.folder=Path(folder)
        self.path=self.folder/'ledger.db'
        if not self.path.exists(): private_file(self.path,b'')
        if self.path.is_symlink(): raise ValueError('Недоступно.')
        with self.db() as db:
            db.execute('CREATE TABLE IF NOT EXISTS history (revision integer primary key, created text, actor text, reason text, data text)')
    def db(self):
        return contextlib.closing(sqlite3.connect(self.path,timeout=10,isolation_level=None))
    def read(self):
        with self.db() as db:
            row=db.execute('SELECT revision,data FROM history ORDER BY revision DESC LIMIT 1').fetchone()
            if row is None:
                return 0, {}
            if row[0]<1 or not isinstance(row[1],str):
                raise ValueError('Проверьте версию локального журнала и восстановите проверенную копию.')
            data=json.loads(row[1])
            validate(data)
            return row[0],data
    def history(self):
        with self.db() as db:
            return db.execute('SELECT revision,created,actor,reason FROM history ORDER BY revision DESC LIMIT 80').fetchall()
    def commit(self,revision,old,new,reason):
        with self.db() as db:
            db.execute('BEGIN IMMEDIATE')
            row=db.execute('SELECT revision,data FROM history ORDER BY revision DESC LIMIT 1').fetchone()
            if (row[0] if row else 0)!=revision or (json.loads(row[1]) if row else {})!=old:
                raise ValueError('Версия изменилась. Обновите данные и снова проверьте изменения.')
            path=self.folder/f'before-{revision}-{secrets.token_hex(5)}.json'
            image=dumps({'revision':revision,'data':old}).encode()
            private_file(path,image)
            if path.read_bytes()!=image: raise ValueError('Не удалось проверить копию.')
            db.execute("INSERT INTO history VALUES (?,datetime('now','+5 hours'),?,?,?)",
                       (revision+1,'amal',reason,dumps(new)))
            db.commit()
        return revision+1

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None

class Cloud:
    name='Supabase · worldsense-os'
    def __init__(self,env):
        self.url=env.get('EGOX_SUPABASE_URL','').rstrip('/')
        self.key=env.get('EGOX_SUPABASE_PUBLISHABLE','')
        self.email=env.get('EGOX_SUPABASE_USER','')
        self.password=env.get('EGOX_SUPABASE_PASSWORD','')
        self.session=None
        self.lock=threading.Lock()
        self.opener=urllib.request.build_opener(NoRedirect)
        if not re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co',self.url) or not self.key.startswith('sb_publishable_') or not self.email or not self.password:
            raise ValueError('Нужны URL проекта, publishable-ключ и отдельная учётная запись Supabase Auth для сервера.')
    def _post(self,path,data,jwt=None):
        headers={'apikey':self.key,'Content-Type':'application/json'}
        if jwt: headers['Authorization']='Bearer '+jwt
        try:
            req=urllib.request.Request(self.url+path,dumps(data).encode(),headers)
            with self.opener.open(req,timeout=18) as res:
                return json.loads(res.read(48*1024*1024))
        except (urllib.error.URLError,OSError,ValueError,TypeError):
            raise ValueError('Supabase не подтвердил запрос. Проверьте подключение, права и актуальную версию. Перед повтором обновите данные.') from None
    def call(self,payload):
        with self.lock:
            if not self.session or self.session[1]<time.monotonic():
                r=self._post('/auth/v1/token?grant_type=password',{'email':self.email,'password':self.password})
                if not isinstance(r,dict) or not isinstance(r.get('access_token'),str) or not r['access_token']: raise ValueError('Не удалось войти в Supabase.')
                self.session=(r['access_token'],time.monotonic()+max(0,int(r.get('expires_in',60))-45))
            return self._post('/rest/v1/rpc/egox_money_v26',{'request':payload},self.session[0])
    def read(self):
        r=self.call({'op':'read'})
        if not isinstance(r,dict) or type(r.get('revision'))!=int or r['revision']<0 or not isinstance(r.get('data'),dict):
            raise ValueError('Неподдерживаемый ответ app_private.')
        data=r['data']
        validate(data)
        return r['revision'],data
    def history(self):
        return self.call({'op':'history'})
    def commit(self,revision,old,new,reason):
        r=self.call({'op':'commit','revision':revision,'expected':old,'data':new,'reason':reason})
        if type(r) is not int or r!=revision+1: raise ValueError('Проверьте версию и журнал перед повтором.')
        return r

def configure(parent,env):
    folder=Path(parent)/'money-private'
    if folder.is_symlink(): raise ValueError('Неверный путь к закрытым данным.')
    folder.mkdir(mode=0o700,parents=True,exist_ok=True)
    if env.get('EGOX_MONEY_STORE','') not in ('','local','supabase'):
        raise ValueError('Задайте EGOX_MONEY_STORE как local или supabase.')
    cloud=any(k.startswith('EGOX_SUPABASE_') for k in env) or env.get('EGOX_MONEY_STORE')=='supabase'
    if cloud and env.get('EGOX_MONEY_STORE')=='local':
        raise ValueError('Выбран локальный журнал, но заданы параметры Supabase. Проверьте источник данных.')
    store=Cloud(env) if cloud else Local(folder)
    keys={k:env.get('EGOX_MONEY_KEY_'+k.upper(),'') for k in ROLES}
    if not any(keys.values()) and not cloud:
        p=folder/'access.json'
        if not p.exists(): private_file(p,json.dumps({k:secrets.token_urlsafe(24) for k in ROLES},indent=2).encode())
        if p.is_symlink(): raise ValueError('Неверная конфигурация доступа.')
        keys=json.loads(p.read_bytes())
    if not isinstance(keys,dict) or any(not isinstance(v,str) for v in keys.values()):
        raise ValueError('Неверный формат ключей доступа.')
    keys={k:v for k,v in keys.items() if k in ROLES and v}
    if not keys.get('amal') or len(set(keys.values()))!=len(keys) or any(len(v)<20 for v in keys.values()):
        raise ValueError('Задайте разные ключи доступа от 20 символов. Для работы требуется ключ Амаля.')
    return folder,store,keys
