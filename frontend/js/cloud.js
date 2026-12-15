/* v17 cloud. The page on GitHub Pages keeps the local server contract.
   Workspace calls go to the SQL functions egox_ops_* in Supabase (worldsense-os),
   connector calls go to the Edge Function egox-ops. Access is checked in Postgres:
   only addresses from egox_ops_members can read or write. */
const CLOUD23=__egoxJSON("data/cloud.json");
const onCloud23=!!(CLOUD23&&CLOUD23.url&&CLOUD23.anon&&typeof location!=='undefined'&&location.protocol==='https:');
const cloudKey23='egox.cloud.session';
let cloudUser23=null,cloudAuthHash23=null,cloudRefreshing23=null;
if(onCloud23&&/(^|[#&])(access_token|error_description|error)=/.test(location.hash)){
 cloudAuthHash23=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
 try{history.replaceState(null,'',location.pathname+location.search)}catch{location.hash=''}
}
const cloudNet23='Нет связи с облачной базой. Проверьте интернет и повторите.';
function cloudSession23(){
 try{const s=JSON.parse(localStorage.getItem(cloudKey23)||'null');return s&&typeof s.access_token==='string'&&typeof s.refresh_token==='string'?s:null}
 catch{return null}
}
function cloudKeep23(raw){
 if(!raw?.access_token||!raw.refresh_token)throw Object.assign(Error('Облако не выдало сеанс. Войдите ещё раз.'),{status:401});
 const expires=Number(raw.expires_at)||Math.floor(Date.now()/1000)+(Number(raw.expires_in)||3600);
 const s={access_token:raw.access_token,refresh_token:raw.refresh_token,expires_at:expires,email:String(raw.user?.email||raw.email||'').toLowerCase()};
 localStorage.setItem(cloudKey23,JSON.stringify(s));
 return s
}
function cloudForget23(){try{localStorage.removeItem(cloudKey23)}catch{}cloudUser23=null}
function cloudError23(status,body){
 const text=body&&(body.message||body.msg||body.error_description||body.error)||'';
 let message=text;
 if(status===0)message=cloudNet23;
 else if(/invalid login credentials/i.test(text))message='Неверная почта или пароль.';
 else if(/email not confirmed/i.test(text))message='Почта не подтверждена. Откройте письмо от Supabase и повторите вход.';
 else if(/jwt|token/i.test(text)&&status===401)message='Сеанс истёк. Войдите ещё раз.';
 else if(/rate limit|too many/i.test(text))message='Слишком много попыток. Подождите минуту и повторите.';
 else if(/password should be|weak/i.test(text))message='Пароль слишком простой. Нужно не меньше 8 символов.';
 else if(!text)message='Облако не выполнило запрос ('+status+').';
 return Object.assign(Error(message),{status:status||0})
}
// Payroll, dispatch and Telegram ACK handlers need a durable result before
// persist() returns, as on the local server. These requests are synchronous.
function cloudXhr23(method,url,headers,body){
 const req=new XMLHttpRequest();
 try{
  req.open(method,url,false);
  for(const [k,v] of Object.entries(headers))req.setRequestHeader(k,v);
  req.send(body??null);
 }catch{return {status:0,data:null}}
 let data=null;
 try{data=req.responseText?JSON.parse(req.responseText):null}catch{}
 return {status:req.status,data}
}
async function cloudFetch23(method,url,headers,body){
 try{
  const res=await fetch(url,{method,headers,body:body??undefined,cache:'no-store',redirect:'error',mode:'cors'});
  let data=null;
  try{const text=await res.text();data=text?JSON.parse(text):null}catch{}
  return {status:res.status,data}
 }catch{return {status:0,data:null}}
}
const cloudBase23=()=>({apikey:CLOUD23.anon,'Content-Type':'application/json'});
function cloudAuthCall23(path,body,{sync=false,token=null,method='POST'}={}){
 const headers={...cloudBase23(),...(token?{Authorization:'Bearer '+token}:{})};
 const url=CLOUD23.url+'/auth/v1/'+path,raw=body===undefined?undefined:JSON.stringify(body);
 return sync?cloudXhr23(method,url,headers,raw):cloudFetch23(method,url,headers,raw)
}
function cloudRefreshSync23(s){
 const r=cloudAuthCall23('token?grant_type=refresh_token',{refresh_token:s.refresh_token},{sync:true});
 if(r.status===200)return cloudKeep23(r.data);
 if(r.status===0)throw cloudError23(0);
 cloudForget23();throw cloudError23(401,{message:'jwt'})
}
async function cloudRefresh23(s){
 // One refresh at a time: the refresh token rotates on use.
 if(!cloudRefreshing23)cloudRefreshing23=(async()=>{
  try{
   const r=await cloudAuthCall23('token?grant_type=refresh_token',{refresh_token:s.refresh_token});
   if(r.status===200)return cloudKeep23(r.data);
   if(r.status===0)throw cloudError23(0);
   cloudForget23();throw cloudError23(401,{message:'jwt'})
  }finally{cloudRefreshing23=null}
 })();
 return cloudRefreshing23
}
function cloudTokenSync23(force=false){
 const s=cloudSession23();
 if(!s)throw cloudError23(401,{message:'jwt'});
 return !force&&s.expires_at-Date.now()/1000>90?s.access_token:cloudRefreshSync23(s).access_token
}
async function cloudToken23(force=false){
 const s=cloudSession23();
 if(!s)throw cloudError23(401,{message:'jwt'});
 return !force&&s.expires_at-Date.now()/1000>90?s.access_token:(await cloudRefresh23(s)).access_token
}
function cloudRpcHeaders23(token){return {...cloudBase23(),Authorization:'Bearer '+token,Accept:'application/json'}}
function cloudRpcSync23(fn,body){
 const url=CLOUD23.url+'/rest/v1/rpc/'+fn,raw=typeof body==='string'?body:JSON.stringify(body||{});
 let r=cloudXhr23('POST',url,cloudRpcHeaders23(cloudTokenSync23()),raw);
 if(r.status===401)r=cloudXhr23('POST',url,cloudRpcHeaders23(cloudTokenSync23(true)),raw);
 if(r.status!==200)throw cloudError23(r.status,r.data);
 return r.data
}
async function cloudRpc23(fn,body){
 const url=CLOUD23.url+'/rest/v1/rpc/'+fn,raw=typeof body==='string'?body:JSON.stringify(body||{});
 let r=await cloudFetch23('POST',url,cloudRpcHeaders23(await cloudToken23()),raw);
 if(r.status===401)r=await cloudFetch23('POST',url,cloudRpcHeaders23(await cloudToken23(true)),raw);
 if(r.status!==200)throw cloudError23(r.status,r.data);
 return r.data
}
// The same paths as service/workspace_api.py.
function cloudRoute23(method,path,body){
 const u=new URL(path,'https://egox.invalid'),q=u.searchParams,scope=q.get('scope');
 const bad=()=>{throw cloudError23(400,{message:'Проверьте параметры запроса к базе.'})};
 if(u.pathname==='/api/workspace'){
  if(method==='GET')return ['egox_ops_get',q.has('revision')?{p_scope:scope,p_revision:Number(q.get('revision'))}:{p_scope:scope}];
  const head=/^\{"scope":"(live|training)","expected":(\d{1,15}),"data":/.exec(body||'');
  if(!head)bad();
  return ['egox_ops_put','{"p_scope":"'+head[1]+'","p_expected":'+head[2]+',"p_data":'+body.slice(head[0].length)]
 }
 if(u.pathname==='/api/workspace/head'&&method==='GET')return ['egox_ops_head',{p_scope:scope}];
 if(u.pathname==='/api/workspace/history'&&method==='GET')return ['egox_ops_history',{p_scope:scope}];
 if(u.pathname==='/api/workspace/backup'&&method==='POST')return ['egox_ops_backup',{}];
 if(u.pathname==='/api/workspace/photo'){
  if(method==='GET')return ['egox_ops_photo_get',{p_key:q.get('key')}];
  const x=typeof body==='string'?JSON.parse(body):body;
  return ['egox_ops_photo_put',{p_key:x?.key,p_mime:x?.mime,p_content:x?.content}]
 }
 bad()
}
function cloudCommit23(method,path,body){
 const [fn,args]=cloudRoute23(method,path,body);
 return cloudRpcSync23(fn,args)
}
function cloudRequest23(path,data){
 const [fn,args]=cloudRoute23(data===undefined?'GET':'POST',path,data===undefined?undefined:JSON.stringify(data));
 return cloudRpc23(fn,args)
}
// Connectors. Telegram lives in the Edge Function egox-ops. Slack, Gmail and
// OpenAI are not moved to the cloud yet.
const cloudIdle23={service:'egox-operations-v17',connected:false,workspace:'',channels:[],days:7,lastSync:0,errors:[],pending:0,busy:false,
 retryAfter:0,llm:false,model:'',models:{},modelError:'',gmail:false,gmailEmail:'',gmailPending:false,gmailError:'',
 telegram:false,telegramBot:'',telegramPaired:[],telegramLastSync:0,telegramError:'',telegramPending:0,telegramQueue:0};
async function cloudApi23(path,body){
 const telegram=path==='status'||path.startsWith('telegram/');
 if(!telegram)throw Error('В облачной версии это подключение появится позже. Сейчас доступен Telegram.');
 if(!CLOUD23.functions){
  if(path==='status')return {...cloudIdle23};
  throw Error('Бот для облачной версии ещё не подключён.')
 }
 const url=CLOUD23.url+'/functions/v1/egox-ops/'+path,raw=body===undefined?undefined:JSON.stringify(body);
 const call=async force=>cloudFetch23(body===undefined?'GET':'POST',url,{...cloudRpcHeaders23(await cloudToken23(force))},raw);
 let r=await call(false);
 if(r.status===401)r=await call(true);
 if(r.status!==200){
  if(path==='status'&&(r.status===404||r.status===0))return {...cloudIdle23,telegramError:r.status?'Функция бота не найдена.':cloudNet23};
  throw cloudError23(r.status,r.data&&{message:r.data.error||r.data.message})
 }
 return path==='status'?{...cloudIdle23,...r.data}:r.data
}
// Sign-in screen. Nothing else of the app runs until the member check passes.
function cloudReady23(){
 if(!onCloud23)return true;
 if(cloudAuthHash23)return false;
 try{
  if(!cloudSession23())return false;
  cloudUser23=cloudRpcSync23('egox_ops_me',{});
  return !!cloudUser23?.email
 }catch(e){
  if(e.status===401||e.status===403){cloudForget23();cloudGateMessage23=e.status===403?e.message:''}
  else cloudGateMessage23=e.message;
  return false
 }
}
let cloudGateMessage23='';
function cloudShell23(title,body){
 const root=document.getElementById('root');
 root.innerHTML='<main class="cloudGate23"><form class="cloudCard23" autocomplete="on" novalidate>'+
  '<div class="cloudBrand23"><b>EGOX Operations</b><small>Облачная база · v17</small></div><h1>'+title+'</h1>'+body+
  '<p class="cloudNote23" role="status"></p></form></main>';
 return root.querySelector('form')
}
const cloudEsc23=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function cloudNote23(form,text,kind=''){const n=form.querySelector('.cloudNote23');n.textContent=text;n.className='cloudNote23 '+kind}
function cloudBusy23(form,on){form.querySelectorAll('button,input').forEach(x=>x.disabled=on)}
function cloudGate23(){
 if(cloudAuthHash23)return cloudLinkGate23();
 const saved=cloudSession23()?.email||localStorage.getItem('egox.cloud.email')||'';
 const form=cloudShell23('Вход',
  '<label>Почта<input name="email" type="email" required autocomplete="username" value="'+cloudEsc23(saved)+'"></label>'+
  '<label>Пароль<input name="password" type="password" required autocomplete="current-password"></label>'+
  '<button class="cloudMain23" type="submit">Войти</button>'+
  '<div class="cloudLinks23"><button class="cloudLink23" type="button" data-cloud="recover">Забыли пароль</button></div>'+
  '<p class="cloudText23">Доступ выдаёт владелец системы.</p>');
 if(cloudGateMessage23)cloudNote23(form,cloudGateMessage23,'err');
 form.querySelector(saved?'[name=password]':'[name=email]').focus();
 form.querySelector('[data-cloud=recover]').onclick=()=>cloudRecover23(form.email.value);
 form.onsubmit=async e=>{
  e.preventDefault();
  const email=form.email.value.trim().toLowerCase(),password=form.password.value;
  if(!email||!password)return cloudNote23(form,'Введите почту и пароль.','err');
  cloudBusy23(form,true);cloudNote23(form,'Проверяем…');
  try{
   const r=await cloudAuthCall23('token?grant_type=password',{email,password});
   if(r.status!==200)throw cloudError23(r.status,r.data);
   cloudKeep23(r.data);localStorage.setItem('egox.cloud.email',email);
   await cloudRpc23('egox_ops_me',{});
   location.reload()
  }catch(err){
   if(err.status===403)cloudForget23();
   cloudNote23(form,err.message,'err');cloudBusy23(form,false)
  }
 }
}
const cloudSite23=()=>CLOUD23.site||location.origin+location.pathname;
function cloudSignup23(email){
 const form=cloudShell23('Первый вход',
  '<p class="cloudText23">Укажите рабочую почту, которой открыт доступ, и придумайте пароль. Придёт письмо: подтвердите почту и войдите здесь.</p>'+
  '<label>Почта<input name="email" type="email" required autocomplete="username" value="'+cloudEsc23(email)+'"></label>'+
  '<label>Пароль<input name="password" type="password" required minlength="8" autocomplete="new-password"></label>'+
  '<label>Ещё раз<input name="again" type="password" required minlength="8" autocomplete="new-password"></label>'+
  '<button class="cloudMain23" type="submit">Отправить письмо</button>'+
  '<button class="cloudLink23" type="button" data-cloud="back">Назад ко входу</button>');
 form.querySelector('[data-cloud=back]').onclick=()=>cloudGate23();
 form.querySelector(email?'[name=password]':'[name=email]').focus();
 form.onsubmit=async e=>{
  e.preventDefault();
  const value=form.email.value.trim().toLowerCase(),password=form.password.value;
  if(!value)return cloudNote23(form,'Введите почту.','err');
  if(password.length<8)return cloudNote23(form,'Пароль — не короче 8 символов.','err');
  if(password!==form.again.value)return cloudNote23(form,'Пароли не совпадают.','err');
  cloudBusy23(form,true);
  const r=await cloudAuthCall23('signup?redirect_to='+encodeURIComponent(cloudSite23()),{email:value,password});
  cloudBusy23(form,false);
  if(r.status!==200)return cloudNote23(form,cloudError23(r.status,r.data).message,'err');
  localStorage.setItem('egox.cloud.email',value);
  if(r.data?.access_token){cloudKeep23(r.data);return location.reload()}
  form.password.value=form.again.value='';
  cloudNote23(form,'Письмо отправлено. Подтвердите почту по ссылке и войдите с этим паролем. Если учётная запись уже есть, используйте «Забыли пароль».','ok')
 }
}
function cloudRecover23(email){
 const form=cloudShell23('Пароль по почте',
  '<p class="cloudText23">Пришлём письмо со ссылкой. По ней вы зададите новый пароль.</p>'+
  '<label>Почта<input name="email" type="email" required autocomplete="username" value="'+cloudEsc23(email)+'"></label>'+
  '<button class="cloudMain23" type="submit">Отправить письмо</button>'+
  '<button class="cloudLink23" type="button" data-cloud="back">Назад ко входу</button>');
 form.querySelector('[data-cloud=back]').onclick=()=>cloudGate23();
 form.onsubmit=async e=>{
  e.preventDefault();
  const value=form.email.value.trim().toLowerCase();
  if(!value)return cloudNote23(form,'Введите почту.','err');
  cloudBusy23(form,true);
  const r=await cloudAuthCall23('recover?redirect_to='+encodeURIComponent(cloudSite23()),{email:value});
  cloudBusy23(form,false);
  if(r.status!==200)return cloudNote23(form,cloudError23(r.status,r.data).message,'err');
  localStorage.setItem('egox.cloud.email',value);
  cloudNote23(form,'Если у этой почты есть доступ, письмо уже в пути. Проверьте входящие и спам.','ok')
 }
}
function cloudLinkGate23(){
 const h=cloudAuthHash23;cloudAuthHash23=null;
 if(!h.access_token){
  cloudGateMessage23=/expired|invalid/i.test(h.error_code||h.error_description||'')?'Ссылка устарела. Запросите новое письмо.':
   (h.error_description||'Ссылка не сработала. Запросите новое письмо.').replace(/\+/g,' ');
  return cloudGate23()
 }
 let session;
 try{session=cloudKeep23(h)}catch(e){cloudGateMessage23=e.message;return cloudGate23()}
 // A confirmed sign-up already has a password. Recovery and invitation set one here.
 if(!['recovery','invite'].includes(h.type))return location.reload();
 const form=cloudShell23('Новый пароль',
  '<p class="cloudText23">'+cloudEsc23(session.email||'Учётная запись')+'. Задайте пароль, не короче 8 символов.</p>'+
  '<label>Пароль<input name="password" type="password" required minlength="8" autocomplete="new-password"></label>'+
  '<label>Ещё раз<input name="again" type="password" required minlength="8" autocomplete="new-password"></label>'+
  '<button class="cloudMain23" type="submit">Сохранить и войти</button>');
 form.password.focus();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(form.password.value.length<8)return cloudNote23(form,'Нужно не меньше 8 символов.','err');
  if(form.password.value!==form.again.value)return cloudNote23(form,'Пароли не совпадают.','err');
  cloudBusy23(form,true);
  try{
   const r=await cloudAuthCall23('user',{password:form.password.value},{token:await cloudToken23(),method:'PUT'});
   if(r.status!==200)throw cloudError23(r.status,r.data);
   location.reload()
  }catch(err){cloudNote23(form,err.message,'err');cloudBusy23(form,false)}
 }
}
async function cloudSignOut23(){
 const s=cloudSession23();
 if(s)await cloudAuthCall23('logout',undefined,{token:s.access_token});
 cloudForget23();location.hash='';location.reload()
}
// Plain PostgREST reads with the member's own session (RLS decides).
async function cloudRest23(path){
 const url=CLOUD23.url+'/rest/v1/'+path;
 let r=await cloudFetch23('GET',url,{...cloudRpcHeaders23(await cloudToken23())});
 if(r.status===401)r=await cloudFetch23('GET',url,{...cloudRpcHeaders23(await cloudToken23(true))});
 if(r.status!==200)throw cloudError23(r.status,r.data);
 return r.data
}
async function cloudFn23(path,body){
 const url=CLOUD23.url+'/functions/v1/egox-ops/'+path,raw=body===undefined?undefined:JSON.stringify(body);
 const call=async force=>cloudFetch23(body===undefined?'GET':'POST',url,{...cloudRpcHeaders23(await cloudToken23(force))},raw);
 let r=await call(false);if(r.status===401)r=await call(true);
 if(r.status!==200)throw cloudError23(r.status,r.data&&{message:r.data.error||r.data.message});
 return r.data
}
function cloudAccount23(){
 if(!onCloud23||!cloudUser23)return '';
 return '<div class="status23">'+ico('user-round',17)+'<span><b>'+esc(cloudUser23.name||cloudUser23.email)+'</b><small>'+esc(cloudUser23.email)+
  (cloudUser23.role==='owner'?' · владелец':'')+'</small></span>'+btn('ws23SignOut','','Выйти','btn')+'</div>'
}
