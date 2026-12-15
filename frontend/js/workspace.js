
/* v17. The local server stamps its page. A plain HTML file remains standalone.
   No credentials, view preferences or transient demo state go into a revision. */
const onLocal23=typeof location!=='undefined'&&location.protocol==='http:'&&
 ['localhost','127.0.0.1'].includes(location.hostname)&&document.querySelector('meta[name="egox-store"]')?.content==='sqlite-v1';
// The cloud page keeps the same contract. Its transport lives in cloud.js.
const onServer23=onLocal23||onCloud23;
const storeName23=onCloud23?'облако':'SQLite';
const store23={revision:0,updatedAt:0,scope:'',dbRaw:'',reviewsRaw:'',error:'',dirty:false,conflict:false};
const headers23={'X-EGOX':'orders-v2','Content-Type':'application/json'};
const scope23=()=>trainingMode16()?'training':'live';
const endpoint23=(sub='')=>'/api/workspace'+sub+'?scope='+scope23();
const formatTime23=ms=>new Date(ms).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function checked23(status,body){
 if(status!==200){
  const e=Error(body?.error||(onCloud23?cloudNet23:'Нет связи с локальной базой. Запустите сервис и повторите сохранение.'));
  e.status=status;throw e
 }
 return body
}
// Existing Payroll, dispatch and Telegram ACK handlers require a durable
// result before returning from persist(). Keep this bridge loopback-only.
// Large photos, backups, history and background checks use async requests.
function localCommit23(path,body=null){
 if(onCloud23)return cloudCommit23(body===null?'GET':'POST',path,body);
 const req=new XMLHttpRequest();
 try{
  req.open(body===null?'GET':'POST',path,false);
  for(const [k,v] of Object.entries(headers23))req.setRequestHeader(k,v);
  req.send(body);
 }catch{return checked23(0)}
 let value;
 try{value=JSON.parse(req.responseText)}catch{return checked23(0)}
 return checked23(req.status,value)
}
async function serverRequest23(path,data){
 if(onCloud23)return cloudRequest23(path,data);
 let res,parsed;
 try{
  res=await fetch(path,{method:data===undefined?'GET':'POST',mode:'same-origin',cache:'no-store',redirect:'error',
   headers:headers23,body:data===undefined?undefined:JSON.stringify(data)});
  parsed=await res.json()
 }catch{return checked23(0)}
 return checked23(res.status,parsed)
}
function validated23(data,scope){
 const normalized=normalize(data?.db);
 if(!['live','training'].includes(scope)||!valid(normalized)||!!normalized.training16!==(scope==='training'))throw Error('Эта копия не соответствует формату выбранной базы.');
 const reviews=data.reviews?.entries;
 if(!reviews||typeof reviews!=='object'||Array.isArray(reviews)||Object.values(reviews).some(e=>!e||typeof e!=='object'||Array.isArray(e)))
  throw Error('Не удалось проверить историю Reviews.');
 return {db:normalized,reviews:{entries:reviews}}
}
function notice23(error,dirty=true){
 if(!onServer23)return;
 const conflict=error?.status===409;
 if(conflict){tgStale15=true;store23.conflict=true}
 store23.error=error.message||'Не удалось сохранить данные.';
 if(dirty){store23.dirty=true;storable=false}
 if(!document.body)return;
 let node=document.getElementById('saveNotice23');
 if(!node){
  node=document.createElement('aside');node.id='saveNotice23';node.setAttribute('role','alert');
  document.body.append(node)
 }
 node.innerHTML='<span>'+esc(store23.error)+'</span>'+btn('ws23Download','','Скачать JSON','btn')+
  (store23.conflict?btn('ws23Reload','','Обновить','btn'):btn('ws23Retry','','Повторить','btn'));
}
function clearNotice23(){
 store23.dirty=false;store23.error='';
 if(document.body)document.getElementById('saveNotice23')?.remove()
}
function serviceSave23(raw,notes,force=false){
 if(!onServer23||store23.scope!==scope23()||store23.conflict||tgStale15)throw Object.assign(Error('База изменилась. Скачайте свою копию и обновите страницу.'),{status:409});
 if(!force&&store23.dirty)throw Error('Повторите сохранение, чтобы записать изменения в базу.');
 if(!force&&store23.revision&&store23.dbRaw===raw&&store23.reviewsRaw===notes)return;
 const json='{"scope":"'+store23.scope+'","expected":'+store23.revision+',"data":{"db":'+raw+',"reviews":'+notes+'}}';
 const written=localCommit23('/api/workspace',json);
 if(written?.revision!==store23.revision+1)throw Error('Сервер не подтвердил запись.');
 Object.assign(store23,{revision:written.revision,updatedAt:written.updatedAt,dbRaw:raw,reviewsRaw:notes});
 clearNotice23();
}
function oldReview23(){
 // A new cloud base never inherits records kept in one browser.
 if(onCloud23)return {entries:{}};
 const raw=localStorage.getItem(rvScope17())??previousStorage19(trainingMode16(),'-reviews17');
 return {entries:raw?JSON.parse(raw).entries||{}:{}}
}
function localOptions23(){
 try{return JSON.parse(localStorage.getItem(rvScope17()+'-bell')||'{}')||{}}catch{return {}}
}
function loadServer23(){
 const explicit=location.hash==='#training',route=location.hash;
 let record=explicit?null:localCommit23('/api/workspace?scope=live');
 // Use local v16 records only on the first run of that specific scope.
 if(!explicit&&!record.revision)loadData();
 else hadWorkspace16=!!record?.revision;
 if(readError)throw Error('Не удалось проверить прежнюю локальную базу. Сохраните исходные данные перед переносом.');
 const train=explicit||(!hadWorkspace16&&['','#reviews','#hr','#payroll','#planning'].includes(route));
 if(train)record=localCommit23('/api/workspace?scope=training');
 KEY=train?trainingKey16:workspaceKey16;pref=KEY+'-view';
 store23.scope=scope23();
 if(record.revision){
  const restored=validated23(record.data,scope23());
  db=restored.db;
  Object.assign(store23,{revision:record.revision,updatedAt:record.updatedAt,dbRaw:JSON.stringify(db),reviewsRaw:JSON.stringify(restored.reviews)});
  try{prefs=sanePrefs(JSON.parse(localStorage.getItem(pref)||previousStorage19(train,'-view')||'null')||defaultPrefs())}catch{prefs=defaultPrefs()}
  restoreRegistry23(train)
 }else{
  initialize16();
  if(readError)throw Error('Ошибка чтения данных из браузера. Прежняя база не изменена.');
  const data=validated23({db,reviews:oldReview23()},scope23());
  serviceSave23(JSON.stringify(data.db),JSON.stringify(data.reviews))
 }
 if(typeof window.setInterval==='function'){
  window.setInterval(async()=>{
   if(document.hidden||store23.conflict)return;
   const rev=store23.revision;
   try{
    const head=await serverRequest23(endpoint23('/head'));
    if(store23.revision===rev&&head.revision!==rev){
     const who=onCloud23&&head.by&&head.by!==cloudUser23?.email?'Базу обновил '+head.by+'. ':'В другой вкладке обновили базу. ';
     notice23(Object.assign(Error(who+'Обновите страницу перед продолжением.'),{status:409}),false)
    }
   }catch{/* No acknowledgment is issued unless the subsequent save succeeds. */}
  },15000);
  window.addEventListener('beforeunload',e=>{if(store23.dirty){e.preventDefault();e.returnValue=''}})
 }
}
function bootFailed23(error){
 root.innerHTML='<section class="fail23"><h2>Не удалось открыть базу EGOX</h2><p>'+esc(error.message)+'</p><p>'+(onCloud23?'Проверьте интернет и вход в облако. Данные в облаке не изменены.':'Проверьте локальный сервис и доступ к каталогу данных. Автоматический сброс отключён.')+'</p><button type="button" class="btn violet">Повторить</button></section>';
 root.querySelector('button').onclick=()=>location.reload()
}
function currentReviews23(){
 const current=rvPrefs17();
 return {entries:current.entries}
}
function download23(){
 const bundle={format:'egox-17',scope:scope23(),db,reviews:currentReviews23()};
 download('EGOX-'+scope23()+'-'+day()+'.json','application/json',JSON.stringify(bundle,null,2))
}
function replace23(data){
 try{
  const value=validated23(data,scope23());
  serviceSave23(JSON.stringify(value.db),JSON.stringify(value.reviews),true);
  location.hash=trainingMode16()?'#training':'#workspace';location.reload();
 }catch(e){if(e.status===409)notice23(e,false);else toast(e.message)}
}
async function history23(){
 try{
  const info=await serverRequest23(endpoint23('/history'));
  if(fly!=='data')return;
  const rows=info.versions.map(v=>'<div class="version23"><span><b>Версия '+v.revision+'</b><small>'+formatTime23(v.updatedAt)+' · '+Math.ceil(v.bytes/1024)+' КБ</small></span>'+
   (v.revision===store23.revision?'<small>Открыта</small>':btn('ws23Restore',String(v.revision),'Восстановить','btn'))+'</div>').join('');
  modal('data','История версий','<p class="bodytext">'+(trainingMode16()?'Учебная':'Рабочая')+' база · время Ташкента. Хранятся последние 15 версий. Восстановление создаст новую запись.</p>'+
   '<div class="datalinks">'+choice('data','','К резервным копиям','arrow-left')+'</div>'+rows,'')
 }catch(e){toast(e.message)}
}
function data23(){
 const train=trainingMode16();
 const details='<div class="status23">'+ico('database',17)+'<span><b>'+(train?'Учебная':'Рабочая')+' база · '+storeName23+'</b><small>Версия '+store23.revision+' · '+formatTime23(store23.updatedAt)+'</small></span></div>';
 modal('data','Данные и резервные копии',cloudAccount23()+(onCloud23&&cloudUser23?.role==='owner'?'<div class="datalinks">'+choice('access24List','','Доступ к системе','key-round')+choice('sync24Run','','Синхронизировать с WorldSense','refresh-cw')+'</div>'+
  '<p class="bodytext">'+(sync24.at?'WorldSense: синхронизировано '+formatTime23(sync24.at)+(sync24.report?.conflicts?.length?' · расхождений '+sync24.report.conflicts.length:''):sync24.state==='error'?'WorldSense: '+esc(sync24.error):'WorldSense: синхронизация раз в 5 минут, пока открыта вкладка владельца.')+'</p>':'')+details+
  (store23.error?'<p class="bodytext late7">'+esc(store23.error)+'</p>':'')+
  '<p class="bodytext">'+(onCloud23?'Обе базы хранятся в облаке EGOX и общие для команды. Копия в облаке сохраняет обе базы на этот момент, фото выездов хранятся отдельно и не удаляются.':'На этом компьютере хранятся обе базы. Копия SQLite включает историю версий и фотографии, загруженные диспетчером.')+'</p>'+
  '<div class="datalinks">'+choice('ws23Backup','',onCloud23?'Создать копию в облаке':'Создать копию SQLite','database')+choice('ws23History','','История версий','history')+'</div><p class="bodytext" id="ws23Result" role="status"></p>'+
  '<p class="bodytext">JSON переносит выбранную базу вместе с Reviews, без фото выездов. В нём есть контакты и данные о выплатах.</p>'+
  '<div class="datalinks">'+choice('ws23Download','','Скачать копию в JSON','download')+choice('import','','Восстановить из JSON','upload')+
  choice('import','registry','Обновить локации и агентов из JSON','map-pin')+choice('csv','','Локации в CSV · '+filtered().length,'file-spreadsheet')+'</div>','')
}
async function storageAction23(action,id,el){
 try{
  if(action==='ws23Download')return download23();
  if(action==='ws23SignOut')return askInline(store23.dirty?'Есть несохранённые изменения. Сначала скачайте JSON или повторите сохранение.':'Выйти из облачной базы на этом устройстве?','Выйти',()=>cloudSignOut23(),'discard');
  if(action==='ws23Reload')return askInline('Страница загрузит последнюю версию с сервера. Если есть изменения только в этой вкладке, сначала скачайте JSON.','Обновить страницу',()=>{store23.dirty=false;location.reload()},'discard');
  if(action==='ws23Retry'){
   if(!valid(db)||readError||db===opDemoDb15)throw Error('Скачайте JSON и проверьте данные перед сохранением.');
   serviceSave23(JSON.stringify(db),JSON.stringify(currentReviews23()),true);
   storable=true;if(rvLocal17)rvLocal17.temporary=false;closeFloat();render();toast(onCloud23?'Изменения записаны в облако.':'Изменения записаны в SQLite.');return
  }
  if(action==='ws23History')return history23();
  if(action==='ws23Restore'){
   const previous=await serverRequest23(endpoint23()+'&revision='+encodeURIComponent(id));
   if(fly!=='data')return;
   const data=validated23(previous.data,scope23());
   return askInline('Загрузить версию '+previous.revision+' от '+formatTime23(previous.updatedAt)+'? В ней '+count(data.db.orders.length,'заказ','заказа','заказов')+'. Текущая версия останется в истории.','Восстановить',()=>replace23(data),'restore')
  }
  if(action==='ws23Backup'){
   const result=$('#ws23Result');if(!result||el.disabled)return;
   el.disabled=true;result.textContent='Создаём и проверяем копию…';
   try{const saved=await serverRequest23('/api/workspace/backup',{});result.textContent='Копия сохранена · '+saved.file}
   catch(e){result.textContent=e.message}
   finally{el.disabled=false}
  }
 }catch(e){notice23(e,action==='ws23Retry')}
}
async function photoStore23(key,file){
 if(trainingMode16())throw Error('В учебной базе используются условные фотографии.');
 if(file){
  const content=await new Promise((ok,fail)=>{
   const rd=new FileReader();rd.onload=()=>ok(rd.result.split(',')[1]);rd.onerror=()=>fail(Error('Фото не читается.'));rd.readAsDataURL(file)
  });
  return serverRequest23('/api/workspace/photo',{key,mime:file.type,content})
 }
 let record;
 try{record=await serverRequest23('/api/workspace/photo?key='+encodeURIComponent(key))}
 catch(e){
  if(e.status!==404)throw e;
  // Migrate old manual proof only when viewed in the original browser.
  const saved=await legacyProof23(key);
  if(!saved)throw Error('Фото нет в базе или в этом браузере.');
  await photoStore23(key,saved);return saved
 }
 return new Blob([Uint8Array.from(atob(record.content),c=>c.charCodeAt(0))],{type:record.mime})
}
