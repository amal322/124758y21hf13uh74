/* Contracts retain reviewed fields and optional extracted text. Gmail access, authorization
   URL, query results and raw attachments never enter the saved order database. */
const ctStates10={draft:'Черновик',review:'На подписании',signed:'Подписан',closed:'Расторгнут'};
const ctTitles10={...ctStates10,expired:'Срок истёк'};
const ctLengths10={title:200,number:100,date:10,until:10,signed:10,summary:8000,body:100000,url:1600,source:320};
const ctItems10=()=>db.contracts||[];
const ctById10=k=>ctItems10().find(c=>c.id===k);
const ctStatus10=c=>c.status==='signed'&&c.until&&c.until<day()?'expired':c.status;
function ctURL10(s){
 if(typeof s!=='string'||!/^https:\/\//i.test(s)||/[\s\\\x00-\x1F\x7F]/.test(s))return '';
 try{const u=new URL(s);return u.hostname&&u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function ctIssue10(c){
 for(const [k,max] of Object.entries(ctLengths10))if(typeof c[k]!=='string'||c[k].length>max)return 'Проверьте длину полей договора.';
 if(!c.title.trim())return 'Укажите название договора.';
 if(typeof c.status!=='string'||!Object.hasOwn(ctStates10,c.status))return 'Выберите статус договора.';
 if(c.url&&!ctURL10(c.url))return 'Для оригинала нужна полная ссылка https:// без логина и пароля.';
 if([c.date,c.until,c.signed].some(s=>s&&(!memoDateOK(s)||s<'0001-01-01')))return 'Проверьте даты договора.';
 if(c.date&&c.until&&c.date>c.until)return 'Дата окончания раньше даты договора.';
 if(c.signed&&(c.signed>day()||!['signed','closed'].includes(c.status)))return 'Для подписанного договора выберите статус «Подписан» и укажите прошедшую или сегодняшнюю дату.';
 if(c.signed&&c.until&&c.signed>c.until)return 'Дата подписания позже конца действия договора.';
 if(c.status==='signed'&&!c.signed)return 'Укажите фактическую дату подписания.';
 return ''
}
function validContracts10(data){
 if(!Array.isArray(data?.contracts)||!Array.isArray(data.orders)||!Array.isArray(data.customers))return false;
 const ids=new Set,companies=new Set(data.customers.map(c=>c.id)),orders=new Map(data.orders.map(o=>[o.id,o.clientId]));
 return data.contracts.every(c=>{
  if(!c||typeof c.id!=='string'||!/^[a-z0-9_-]{1,120}$/i.test(c.id)||ids.has(c.id)||ctIssue10(c))return false;
  if(!companies.has(c.clientId)||typeof c.orderId!=='string'||c.orderId&&orders.get(c.orderId)!==c.clientId)return false;
  ids.add(c.id);return true
 })
}
function unlinkContracts10(k){for(const c of ctItems10())if(c.orderId===k)c.orderId=''}
function ctFindSender10(s){
 const sender=String(s||'').trim(),address=sender.match(/<([^<>]+)>$/)?.[1]||sender;
 const domain=address.match(/^[^@<>\s]+@([\w.-]+\.[a-z]{2,})$/i)?.[1].toLowerCase();
 if(!domain||/^(gmail|googlemail|mail|yahoo|outlook|icloud|yandex|hotmail|protonmail|proton|live)\./.test(domain))return;
 const matches=db.customers.filter(c=>{
  const site=companyWebsite9(c.website);
  return site&&new URL(site).hostname.replace(/^www\./,'')===domain||c.email?.split('@')[1]?.toLowerCase()===domain
 });
 return matches.length===1?matches[0]:undefined
}
let ctAuth10='',ctPoll10,ctMail10=null;
function gmailEntry10(){
 return '<span class="ctLaunch10">'+ctLauncher10('txt')+'</span>'
}
function ctLauncher10(cls='btn'){
 return btn('ct10Connect','',ico('mail',15)+(integr8.gmail?'Из Gmail':'Подключить Gmail'),cls)
}
function ctConnectionStamp10(){
 return JSON.stringify([!!integr8.available,!!integr8.gmail,integr8.gmailEmail,!!integr8.gmailPending,integr8.gmailError])
}
function contractsSync10(){
 if(!integr8.gmail||ctMail10&&ctMail10.email!==integr8.gmailEmail)ctMail10=null;
 if(!integr8.gmailPending)ctAuth10='';
 if(view==='connections'&&!fly)syncConnector13();
 const launch=$('.ctLaunch10');
 if(launch&&launch.dataset.gmail!==String(!!integr8.gmail)){
  launch.dataset.gmail=String(!!integr8.gmail);launch.innerHTML=ctLauncher10('txt')
 }
 const prompt=$('#ctAIButton10');if(prompt)prompt.hidden=!integr8.llm;
 const wrap=$('#ct10Root');
 if(wrap&&wrap.dataset.gmail!==String(!!integr8.gmail)&&!$('#ctForm10',wrap)){
  wrap.dataset.gmail=String(!!integr8.gmail);wrap.innerHTML=ctBody10(orderById7(wrap.dataset.order))
 }
 if(integr8.gmailPending&&!ctPoll10)ctPoll10=setTimeout(async()=>{
  ctPoll10=null;
  try{
   const s=await api8('status');
   Object.assign(integr8,{gmail:!!s.gmail,gmailPending:!!s.gmailPending,gmailError:s.gmailError||'',gmailEmail:s.gmailEmail||''});
   contractsSync10()
  }catch(e){const note=$('#ctGNote10');if(note)note.textContent=e.message}
 },2200)
}
async function ctOauthStart10(input){
 const file=input.files?.[0],note=$('#ctGNote10');
 if(!file||!note)return;
 try{
  input.disabled=true;note.textContent='Готовим вход в Google…';
  let desktop;
  try{if(file.size<=65536)desktop=JSON.parse(await file.text())?.installed}catch{}
  if(!desktop||typeof desktop.client_id!=='string'||!desktop.client_id.endsWith('.apps.googleusercontent.com')||desktop.client_secret!=null&&typeof desktop.client_secret!=='string')throw Error('Нужен JSON OAuth для настольного приложения из Google Cloud.');
  const {url}=await api8('gmail/connect',{clientId:desktop.client_id,clientSecret:desktop.client_secret||''});
  if(!/^https:\/\/accounts\.google\.com\//.test(url))throw Error('Проверьте адрес авторизации Google.');
  ctAuth10=url;Object.assign(integr8,{gmailPending:true,gmailError:''});contractsSync10()
 }catch(e){note.textContent=e.message}
 finally{input.disabled=false;input.value=''}
}
function ctScope10(){return orderById7($('#ct10Root')?.dataset.order)}
function ctItemsFor10(o){return ctItems10().filter(c=>!o||c.orderId===o.id)}
function ctRows10(o){
 const q=fold(f.ctQuery);
 const rows=ctItemsFor10(o).filter(c=>(!f.ctState||f.ctState===ctStatus10(c))&&(!q||fold([c.title,c.number,customerById9(c.clientId)?.name,orderById7(c.orderId)?.name,c.summary].join(' ')).includes(q)));
 if(!rows.length)return '<div class="ctMiss10">Договоров по этим условиям нет. '+btn('ct10Clear','','Сбросить','txt link')+'</div>';
 return '<div class="ctRow10 hd"><span>Договор</span><span>Статус</span><span>Действует до</span><span></span></div>'+rows.map(c=>{
  const state=ctStatus10(c),org=customerById9(c.clientId),order=orderById7(c.orderId);
  const sub=[o?'':order?.name||org?.name,!o&&!order?'Без заказа':'',c.number?'№ '+c.number:'',dt(c.date)].filter(Boolean).join(' · ');
  return btn('ct10Open',c.id,'<span class="ctName10">'+ico('file-text',17)+'<span><b class="clip">'+esc(c.title)+'</b><small class="clip">'+esc(sub||org?.name)+'</small></span></span>'+
   '<span class="ctState10 '+state+'">'+ctTitles10[state]+'</span><span class="ctDate10">'+(dt(c.until)||'—')+'</span>'+ico('chevron-right',15),'ctRow10 tr')
 }).join('')
}
function contractsView10(o=null){
 const n=ctItemsFor10(o).length;
 return (o?'':header('Контракты',n))+'<section id="ct10Root" class="bodyScroll" data-order="'+esc(o?.id)+'" data-gmail="'+!!integr8.gmail+'">'+ctBody10(o)+'</section>'
}
function ctBody10(o){
 const canAttach=o?.clientId?ctItems10().filter(c=>c.clientId===o.clientId&&!c.orderId):[];
 const attach=canAttach.length?btn('ct10Link','','Из реестра · '+canAttach.length,'txt link'):'';
 if(f.ctMode==='attach'&&canAttach.length)return '<div class="ctPage10">'+btn('ct10Back','',ico('chevron-left',14)+'Контракты','txt')+'<h2>Договоры клиента</h2>'+canAttach.map(c=>'<div class="ctTools10"><b>'+esc(c.title)+(c.number?' · № '+esc(c.number):'')+'</b><span class="ctHint10">'+ctTitles10[ctStatus10(c)]+'</span><span class="spacer"></span>'+btn('ct10Attach',c.id,'Привязать к заказу','btn')+'</div>').join('')+'</div>';
 const n=ctItemsFor10(o).length,newButton=btn('ct10New','',ico('plus',15)+'Добавить договор','btn')+attach;
 if(f.ctMode==='gmail'&&integr8.gmail)return ctInbox10();
 if(f.ctMode==='new')return ctForm10(o);
 const current=ctById10(f.ctId);
 if(current&&(!o||current.orderId===o.id)){
  if(f.ctMode==='edit')return ctForm10(o,current);
  if(f.ctMode==='detail')return ctDetail10(o,current)
 }
 if(!n)return '<div class="ctZero10">'+empty('Контракты','Найдите договор в Gmail или добавьте его из файла. В карточке можно отметить подписание и срок действия.','<div class="ctTools10">'+ctLauncher10('btn violet')+newButton+'</div>','file-text')+'</div>';
 return '<div class="ctBar10"><label>'+ico('search',15)+inp('ctQuery',f.ctQuery||'','Номер, клиент или договор…','type="search" maxlength="150" id="ctQuery10" aria-label="Поиск контрактов"')+'</label>'+
 sel('ctState',Object.entries(ctTitles10),f.ctState,'Все статусы','id="ctState10" aria-label="Статус договора"')+'<div class="spacer"></div>'+ctLauncher10('txt')+newButton+'</div><div id="ctRows10">'+ctRows10(o)+'</div>'
}
function ctShow10(mode='',key=''){
 f.ctMode=mode;f.ctId=key;
 if(!mode){f.ctState='';f.ctQuery=''}
 const wrap=$('#ct10Root');
 if(wrap){wrap.innerHTML=ctBody10(ctScope10());wrap.scrollTop=0}
 tabSave()
}
function ctDetail10(o,c){
 const org=customerById9(c.clientId),order=orderById7(c.orderId),state=ctStatus10(c);
 const line=(label,value)=>'<div class="ctLine10"><span>'+label+'</span><div>'+(value||'—')+'</div></div>';
 const original=ctURL10(c.url)?'<a href="'+esc(ctURL10(c.url))+'" target="_blank" rel="noreferrer">'+(c.source?esc(c.source):'Открыть оригинал')+' '+ico('arrow-up-right',13)+'</a>':esc(c.source);
 return '<div class="ctPage10"><div class="ctTools10">'+btn('ct10Back','',ico('chevron-left',15)+'Контракты','txt')+'<span class="spacer"></span>'+btn('ct10Edit',c.id,ico('pencil',14)+'Изменить','btn')+ib('ct10Delete',c.id,'trash-2','Удалить договор')+'</div>'+
 '<h2>'+esc(c.title)+'</h2>'+line('Клиент',esc(org?.name))+line('Заказ',order?esc(order.name)+btn('ct10Unlink',c.id,'Отвязать','txt link'):'Без заказа')+
 line('Статус','<span class="ctState10 '+state+'">'+ctTitles10[state]+'</span>')+line('Номер',esc(c.number))+line('Дата договора',dt(c.date))+
 (c.signed?line('Подписан',dt(c.signed)):'')+line('Действует до',dt(c.until))+(original?line(c.url?'Источник':'Имя файла',original):'')+
 (c.summary?'<h3>Условия</h3><p>'+esc(c.summary)+'</p>':'')+(c.body?'<details><summary>Текст договора</summary><p>'+esc(c.body)+'</p></details>':'')+'</div>'
}
function ctForm10(o,c={}){
 const org=customerById9(o?.clientId||c.clientId),order=o||orderById7(c.orderId);
 const selOrders=()=>db.orders.filter(r=>r.clientId&&(!org||r.clientId===org.id)).map(r=>[r.id,r.name]);
 const box=(name,label,ph='',type='text',extra='')=>field(label,inp(name,c[name],ph,'type="'+type+'" maxlength="'+ctLengths10[name]+'" '+extra));
 const info=org?'<span class="ctLinked10">'+ico('building-2',15)+esc(org.name)+'</span>':'';
 const who=o?info:field('Клиент',inp('client',org?.name,'Компания','maxlength="120" list="ctClients10" required autocomplete="off"')+'<datalist id="ctClients10">'+opts(db.customers.map(x=>x.name))+'</datalist>')+
 field('Заказ',sel('orderId',selOrders(),order?.id,'Без заказа'));
 if(o&&!org)return '<div class="ctMiss10">Сначала укажите клиента в деталях заказа. '+btn('ct10Back','','К списку','txt')+'</div>';
 return '<form class="ctPage10" id="ctForm10" autocomplete="off" data-id="'+esc(c.id)+'" data-order="'+esc(o?.id)+'">'+
 '<div class="ctTools10">'+btn('ct10Cancel',c.id||'',ico('chevron-left',15)+'Назад','txt')+'<span class="spacer"></span><label class="fileLabel8 txt">'+ico('paperclip',14)+'Добавить файл<input id="ctUpload10" type="file" accept="'+briefAccept8+'"></label></div>'+
 '<h2>'+(c.id?'Изменить договор':'Новый договор')+'</h2><div class="ctFields10">'+who+'</div>'+
 '<div class="ctHint10" id="ctSrcHint10" role="status"></div>'+
 '<input type="hidden" name="source" value="'+esc(c.source)+'">'+
 field('Текст для разбора','<textarea rows="4" name="body" maxlength="100000" placeholder="Вставьте условия, загрузите файл или заполните поля вручную">'+esc(c.body)+'</textarea>')+
 '<div class="ctHint10">В реестре сохранится только текст. PDF с текстовым слоем, DOCX или TXT до 8 МБ.</div>'+
 '<div class="ctTools10" id="ctAIButton10" '+(integr8.llm?'':'hidden')+'>'+btn('ct10AI','',ico('sparkles',14)+'Заполнить через LLM','btn')+'<small class="ctHint10">Текст будет передан в OpenAI</small></div>'+
 '<div class="ctHint10" role="status" id="ctAIHint10"></div>'+
 '<div class="ctFields10">'+box('title','Название','Договор на сбор данных','text','required')+box('number','Номер','Номер договора')+
 box('date','Дата договора','','date')+box('until','Действует до','','date')+
 field('Статус',sel('status',Object.entries(ctStates10),c.status||'draft'))+box('signed','Дата подписания','','date','max="'+day()+'"')+'</div>'+
 box('url','Ссылка на оригинал или письмо','https://…','url')+
 field('Условия','<textarea name="summary" rows="4" maxlength="8000" placeholder="Объём, стоимость, ограничения и критерии приёмки">'+esc(c.summary)+'</textarea>')+
 '<div class="ctFoot10"><span id="ctError10" role="alert"></span>'+btn('ct10Cancel',c.id||'','Отмена','txt')+'<button class="btn violet" type="submit">Сохранить договор</button></div></form>'
}
function ctUpdateClient10(form){
 const company=customerByName9(form.elements.client.value),order=form.elements.orderId;
 order.innerHTML=opts(db.orders.filter(o=>o.clientId&&(!form.elements.client.value.trim()||o.clientId===company?.id)).map(o=>[o.id,o.name]),order.value,'Без заказа')
}
function ctSubmit10(form){
 const read=k=>form.elements.namedItem(k)?.value.trim()||'';
 const note=$('#ctError10',form);
 const order=orderById7(form.dataset.order||read('orderId')),client=customerName9(read('client')||order?.client);
 if((form.dataset.order||read('orderId'))&&!order){note.textContent='Заказ больше не доступен.';return}
 if(!client||client.length>120){note.textContent='Укажите название клиента.';return}
 if(order&&customerKey9(client)!==customerKey9(order.client)){note.textContent='Клиент отличается от клиента заказа.';return}
 const prev=ctById10(form.dataset.id);
 if(form.dataset.id&&!prev){note.textContent='Договор больше не доступен.';return}
 const c=Object.fromEntries(Object.keys(ctLengths10).map(k=>[k,read(k)]));
 Object.assign(c,{id:prev?.id||id(),status:read('status'),orderId:order?.id||''});
 const err=ctIssue10(c);if(err){note.textContent=err;return}
 const customer=customerByName9(client);
 const dupe=ctItems10().find(r=>r.id!==c.id&&customer&&customer.id===r.clientId&&((c.number&&customerKey9(c.number)===customerKey9(r.number))||(c.url&&r.url===c.url&&c.source&&c.source===r.source)));
 if(dupe){note.textContent='У клиента уже есть такой договор — '+dupe.title+'.';return}
 c.clientId=(customer||ensureCustomer9(client)).id;
 if(prev)Object.assign(prev,c);else (db.contracts??=[]).unshift(c);
 const msg=prev?'Договор обновлён':'Договор добавлен';
 log('contract',c.id,c.title,msg,client);
 Object.assign(f,{ctMode:'detail',ctId:c.id});commit(msg,true)
}
function ctInbox10(){
 const query=ctMail10?.email===integr8.gmailEmail?ctMail10.query:'';
 return '<div class="ctPage10 ctInbox10"><div class="ctTools10">'+btn('ct10Back','',ico('chevron-left',15)+'Контракты','txt')+'<span class="spacer"></span><span class="ctHint10">'+esc(integr8.gmailEmail)+'</span></div>'+
 '<h2>Договоры из Gmail</h2><form id="ctSearch10" class="ctTools10">'+inp('query',query,'Поиск в Gmail, например from:example.com has:attachment','type="search" aria-label="Поиск в Gmail" maxlength="450" autocomplete="off"')+
 '<button class="btn" type="submit">'+ico('search',14)+'Найти</button></form>'+
 '<div class="ctHint10" id="ctMailHint10" role="status"></div><div id="ctMailList10">'+ctMessages10()+'</div></div>'
}
function ctMessages10(){
 if(!ctMail10||ctMail10.email!==integr8.gmailEmail)return '<div class="ctHint10">Пустой запрос найдёт договоры, соглашения и NDA.</div>';
 const rows=ctMail10.messages.map((m,i)=>{
  const url=ctURL10(m.url),date=m.date&&Number.isFinite(Date.parse(m.date))?pretty(m.date):'';
  const attachment=(att,j)=>{
   const allowed=briefAccept8.split(',').some(ext=>att.name.toLowerCase().endsWith(ext))&&att.size<=8388608;
   return btn('ct10Read',i+'-'+j,ico('paperclip',13)+'<span class="clip" translate="no">'+esc(att.name)+'</span>'+(allowed?'':' · открыть в Gmail'),'btn',att.name,allowed?'':'disabled')
  };
  return '<article class="ctMessage10"><div class="ctTools10"><span class="ctHint10">'+esc(m.from)+'</span><span class="spacer"></span>'+
    (/^https:\/\/mail\.google\.com\//.test(url)?'<a target="_blank" rel="noreferrer" href="'+esc(url)+'">'+esc(date||'Gmail')+' '+ico('arrow-up-right',13)+'</a>':'')+
    '</div><b>'+esc(m.subject||'Без темы')+'</b><p class="ctHint10">'+esc(m.snippet)+'</p><div class="ctTools10">'+m.attachments.map(attachment).join('')+
    btn('ct10Read',i,ico('mail',13)+'Взять текст письма','txt link')+'</div></article>'
 }).join('');
 return (rows||'<div class="ctMiss10">Писем по этому запросу нет. Уточните поиск в Gmail.</div>')+(ctMail10.nextPageToken?btn('ct10More','','Показать ещё','btn'):'')
}
async function ctSearch10(more=false){
 const form=$('#ctSearch10'),note=$('#ctMailHint10');
 if(!form||form.busy)return;
 const query=form.elements.query.value.trim(),email=integr8.gmailEmail;
 const append=more&&ctMail10?.query===query&&ctMail10.email===email;
 form.busy=true;note.textContent='Ищем договоры в Gmail…';
 try{
  const result=await api8('gmail/search',{query,pageToken:append?ctMail10.nextPageToken:''});
  if(!form.isConnected||email!==integr8.gmailEmail)return;
  ctMail10={email,query,messages:append?[...ctMail10.messages,...result.messages]:result.messages,nextPageToken:result.nextPageToken};
  note.textContent='';$('#ctMailList10').innerHTML=ctMessages10()
 }catch(e){note.textContent=e.message}
 finally{form.busy=false}
}
async function ctRead10(k,el){
 if(!ctMail10||ctMail10.email!==integr8.gmailEmail||el.disabled)return;
 const [i,j]=k.split('-'),mail=ctMail10.messages[i],att=mail?.attachments?.[j];
 if(!mail||j!==undefined&&!att)return;
 const note=$('#ctMailHint10');if(!note)return;
 el.disabled=true;
 const status=document.createElement('div');status.className='ctHint10';status.setAttribute('role','status');status.textContent='Загрузка…';
 el.parentElement.after(status);
 try{
  let text;
  if(att){
   const {data}=await api8('gmail/file',{id:mail.id,attachmentId:att.id});
   const file=new File([Uint8Array.from(atob(data),s=>s.charCodeAt(0))],att.name,{type:att.mime});
   text=await readBriefFile8(file)
  }else text=(await api8('gmail/body',{id:mail.id})).text;
  if(!el.isConnected||ctMail10?.messages[i]!==mail||ctMail10.email!==integr8.gmailEmail)return;
  if(!text.trim())throw Error('Не найден текст. Откройте письмо в Gmail и проверьте вложения.');
  const sender=ctFindSender10(mail.from),o=ctScope10();
  ctShow10('new');
  const form=$('#ctForm10');if(!form)return;
  const fields=form.elements;
  if(!o&&sender){fields.client.value=sender.name;ctUpdateClient10(form)}
  fields.body.value=text.slice(0,100000);fields.title.value=(mail.subject||att?.name||'').slice(0,200);
  fields.source.value=('Gmail · '+(att?.name||mail.subject||'Письмо')).slice(0,320);
  fields.url.value=ctURL10(mail.url);form.dataset.dirty='1';form.ctSuggested=fields.title.value;
  $('#ctSrcHint10').textContent=[fields.source.value,sender&&o&&sender.id!==o.clientId?'Отправитель связан с другой компанией. Проверьте стороны.':sender&&!o?'Проверьте клиента, найденного по домену.':'Проверьте клиента и условия.',text.length>100000?'Показаны первые 100 000 символов.':''].filter(Boolean).join(' ')
 }catch(e){status.textContent=e.message}
 finally{el.disabled=false}
}
async function ctUpload10(input){
 const form=input.form,file=input.files?.[0];if(!file||!form)return;
 input.value='';
 const fields=form.elements,note=$('#ctSrcHint10',form);
 const old=fields.body.value;
 const load=async()=>{
  input.disabled=true;note.textContent='Читаем документ…';
  try{
   const text=await readBriefFile8(file);if(!form.isConnected)return;
   if(old!==fields.body.value)throw Error('Текст изменился. Выберите файл ещё раз.');
   fields.body.value=text;fields.source.value=file.name.slice(0,320);form.dataset.dirty='1';
   if(!fields.title.value||fields.title.value===form.ctSuggested){
    fields.title.value=file.name.replace(/\.[^.]+$/,'').slice(0,200);form.ctSuggested=fields.title.value
   }
   note.textContent='Загружен файл «'+file.name+'». Проверьте реквизиты и ссылку на оригинал.'
  }catch(e){note.textContent=e.message}
  finally{input.disabled=false}
 };
 if(old.trim())askInline('Заменить текущий текст содержимым файла? Остальные поля сохранятся.','Заменить',load);
 else await load()
}
async function ctAssist10(el){
 const form=$('#ctForm10'),note=$('#ctAIHint10');if(!form||el.disabled)return;
 const fields=form.elements,text=fields.body.value.trim();
 if(!text){note.textContent='Вставьте текст договора или добавьте файл.';fields.body.focus();return}
 note.textContent='Извлекаем реквизиты…';el.disabled=true;
 try{
  const {result}=await api8('assist',{kind:'contract',text});
  if(!form.isConnected)return;
  if(text!==fields.body.value.trim())throw Error('Текст изменился. Запустите разбор ещё раз.');
  const warnings=Array.isArray(result.warnings)?result.warnings.slice(0,5):[];
  for(const field of ['title','number','summary','date','until']){
   const value=result[field];
   if(!value||typeof value!=='string'||value.length>ctLengths10[field])continue;
   if(['date','until'].includes(field)&&!memoDateOK(value))continue;
   const input=fields.namedItem(field);
   if(!input.value.trim()||field==='title'&&input.value===form.ctSuggested)input.value=value;
   else if(input.value!==value&&field!=='summary')warnings.push('Сверьте с документом — '+value)
  }
  const client=customerName9(result.client),actual=fields.client?.value||ctScope10()?.client;
  if(client&&client.length<=120){
   if(fields.client&&!actual){fields.client.value=customerByName9(client)?.name||client;ctUpdateClient10(form)}
   else if(customerKey9(client)!==customerKey9(actual))warnings.push('В документе указан клиент «'+client+'».')
  }
  form.dataset.dirty='1';note.textContent='Проверьте реквизиты. Подписание отмечается вручную. '+warnings.join(' ')
 }catch(e){note.textContent=e.message}
 finally{el.disabled=false}
}
function contractsGuard10(a,k,el){
 if(['ct10AI','ct10Delete'].includes(a))return false;
 const form=$('#ctForm10');
 if(!form||form.dataset.dirty!=='1')return false;
 askInline('Отменить несохранённые изменения договора?','Не сохранять',()=>{delete form.dataset.dirty;act(a,k,el)});
 return true
}
async function contractsAct10(a,k='',el){
 const o=ctScope10();
 if(a==='ct10Connect'||a==='ct10Inbox'){
  const key=o?.id||f.ctBack||'';
  if(!integr8.gmail&&a==='ct10Connect'){
   go('connections',{provider:'gmail'});return
  }
  if(o)ctShow10('gmail');
  else if(key&&orderById7(key))go('orders',{orderId:key,ordersPage:'contracts',ctMode:'gmail'});
  else go('contracts',{ctMode:'gmail'});
  return ctSearch10()
 }
 if(a==='ct10Disconnect')return askInline('Отключить Gmail? Сохранённые договоры останутся в реестре.','Отключить',async()=>{
  try{Object.assign(integr8,await api8('gmail/disconnect',{}));ctMail10=null;ctAuth10='';forgetCheck13('gmail');contractsSync10();toast('Gmail отключён')}
  catch(e){toast(e.message)}
 });
 if(!$('#ct10Root'))return;
 if(a==='ct10Clear'||a==='ct10Back')return ctShow10();
 if(a==='ct10New'){ctShow10('new');$('#ctForm10 input[name=client],#ctForm10 textarea')?.focus({preventScroll:true});return}
 if(a==='ct10Link')return ctShow10('attach');
 if(a==='ct10More')return ctSearch10(true);
 if(a==='ct10Read')return ctRead10(k,el);
 if(a==='ct10AI')return askInline('Передать текст договора в OpenAI для заполнения реквизитов?','Заполнить',()=>ctAssist10(el));
 const c=ctById10(k);
 if(a==='ct10Cancel')return ctShow10(c?'detail':'',c?.id||'');
 if(a==='ct10Attach'&&o&&c&&!c.orderId&&o.clientId===c.clientId){
  c.orderId=o.id;log('contract',c.id,c.title,'Договор привязан',o.name);Object.assign(f,{ctId:c.id,ctMode:'detail'});commit('Договор привязан',true);return
 }
 if(!c||o&&c.orderId!==o.id)return;
 if(a==='ct10Unlink'&&c.orderId)return askInline('Отвязать договор от заказа? Он сохранится в реестре.', 'Отвязать',()=>{
  c.orderId='';log('contract',c.id,c.title,'Договор отвязан');f.ctMode=f.ctId='';commit('Договор отвязан',true)
 });
 if(a==='ct10Open'||a==='ct10Edit')return ctShow10(a==='ct10Edit'?'edit':'detail',c.id);
 if(a==='ct10Delete')return askInline('Удалить договор «'+c.title+'» из реестра? Оригинал останется у вас.','Удалить',()=>{
  db.contracts=ctItems10().filter(r=>r!==c);f.ctId=f.ctMode='';log('contract',c.id,c.title,'Договор удалён');commit('Договор удалён',true)
 })
}
function ctInput10(el){
 if(el.id==='ctQuery10'||el.id==='ctState10'){
  if(el.id==='ctQuery10')f.ctQuery=el.value;else f.ctState=el.value;
  $('#ctRows10').innerHTML=ctRows10(ctScope10());tabSave();return
 }
 const form=el.form;
 if(form?.id!=='ctForm10'||el.type==='file')return;
 clearCheck5();form.dataset.dirty='1';$('#ctError10',form).textContent='';
 if(el.name==='client')ctUpdateClient10(form);
 if(el.name==='orderId'&&el.value){form.elements.client.value=orderById7(el.value)?.client||'';ctUpdateClient10(form)}
}
document.addEventListener('input',e=>ctInput10(e.target));
document.addEventListener('change',e=>{
 if(e.target.id==='ctOAuthFile10')ctOauthStart10(e.target);
 if(e.target.id==='ctUpload10')ctUpload10(e.target)
});
document.addEventListener('submit',e=>{
 if(e.target.id==='ctForm10'){e.preventDefault();ctSubmit10(e.target)}
 if(e.target.id==='ctSearch10'){e.preventDefault();ctSearch10()}
});

