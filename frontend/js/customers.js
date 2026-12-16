/* Company names are matched case-insensitively. Punctuation stays meaningful. */
function customerName9(s){
 return typeof s==='string'?s.trim().replace(/\s+/gu,' '):''
}
function customerKey9(s){return customerName9(s).normalize('NFKC').toLowerCase()}
function customerById9(k){return (db.customers||[]).find(c=>c.id===k)}
function customerByName9(name){
 const key=customerKey9(name);
 return key?(db.customers||[]).find(c=>customerKey9(c.name)===key):undefined
}
function ensureCustomer9(name){
 name=customerName9(name);
 if(!name||name.length>120)return;
 const current=customerByName9(name);
 if(current)return current;
 const company={id:id(),name};
 (db.customers??=[]).push(company);
 return company
}
function normalizeCustomers9(data){
 if(!data||typeof data!=='object')return data;
 if(data.customers===undefined)data.customers=[];
 if(!Array.isArray(data.customers)||!Array.isArray(data.orders))return data;
 const names=new Map(data.customers.map(c=>[customerKey9(c?.name),c]));
 for(const o of data.orders){
  if(!o||o.clientId||typeof o.client!=='string')continue;
  const name=customerName9(o.client);
  if(!name||name.length>120)continue;
  const key=customerKey9(name);
  let c=names.get(key);
  if(!c){c={id:id(),name};data.customers.push(c);names.set(key,c)}
  o.clientId=c.id;o.client=c.name
 }
 return data
}
function customerFields9(){return {name:120,website:600,contact:120,role:120,email:254,phone:48,notes:3000}}
function companyWebsite9(s){
 s=(s||'').trim();if(!s||/[\s\\\u0000-\u001F\u007F]/.test(s)||(/^[a-z][\w+.-]*:/i.test(s)&&!/^https?:\/\//i.test(s)))return '';
 try{
  const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.')||u.hostname.split('.').some(p=>!p))return '';
  return u.href
 }catch{return ''}
}
function custIssue9(c){
 for(const [k,max] of Object.entries(customerFields9())){
  if(c[k]!==undefined&&(typeof c[k]!=='string'||c[k].length>max))return [k,'Проверьте значение поля. Допустимо до '+max+' символов.']
 }
 if(!customerName9(c.name))return ['name','Укажите название компании.'];
 if(c.website&&!companyWebsite9(c.website))return ['website','Проверьте адрес сайта. Укажите домен компании или полную ссылку.'];
 if(c.email&&!/^[^\s@<>?#,;]+@[^\s@<>?#,;]+\.[^\s@<>?#,;]+$/u.test(c.email))return ['email','Проверьте адрес электронной почты.'];
 if(c.phone&&(!/^\+?[\d\s().–-]+$/u.test(c.phone)||c.phone.replace(/\D/g,'').length<5))return ['phone','Проверьте номер телефона. Укажите код страны и номер.'];
 return publicIssue10(c)
}
function validCustomers9(data){
 if(!Array.isArray(data?.customers)||!Array.isArray(data.orders))return false;
 const byId=new Map,seen=new Set;
 for(const c of data.customers){
  if(!c||typeof c.id!=='string'||!/^[a-z0-9_-]{1,120}$/i.test(c.id)||byId.has(c.id)||custIssue9(c))return false;
  const key=customerKey9(c.name);
  if(!key||seen.has(key))return false;
  byId.set(c.id,c);seen.add(key)
 }
 return data.orders.every(o=>o&&(o.clientId
   ?byId.has(o.clientId)&&byId.get(o.clientId).name===o.client
   :(o.clientId===undefined||o.clientId==='')&&!customerName9(o.client)))
}
function custLogo9(c){
 const mark=customerName9(c.name).split(' ').slice(0,2).map(s=>[...s][0]).join('').toUpperCase();
 return '<span class="coLogo9" aria-hidden="true">'+esc(mark)+logoImage10(c)+'</span>'
}
function custMatches9(c,query){
 const q=fold(query);if(!q)return true;
 const haystack=fold([c.name,c.contact,c.role,c.email,c.website,c.phone,c.companyEmail,c.companyPhone,c.description,(c.phone||'').replace(/\D/g,'')].join(' '));
 const numberQuery=/^[\d\s().–+-]+$/u.test(query)?query.replace(/\D/g,''):'';
 return numberQuery?[c.phone,c.companyPhone].some(v=>String(v||'').replace(/\D/g,'').includes(numberQuery))||haystack.includes(q):q.split(' ').every(w=>haystack.includes(w))
}
function custList9(){
 const list=(db.customers||[]).filter(c=>custMatches9(c,f.custQ||'')).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 if(!list.length)return '<div class="coMiss9">Клиенты не найдены'+btn('custClear','','Очистить поиск','txt link')+'</div>';
 const n=new Map();
 for(const o of db.orders)if(o.clientId)n.set(o.clientId,1+(n.get(o.clientId)||0));
 const head='<div class="coRow9 hd"><span>Компания</span><span>Контактное лицо</span><span>Почта</span><span>Заказы</span><span></span></div>';
 return head+list.map(c=>{
  const sub=c.contact||c.email||c.companyEmail||c.website||c.phone||'Нет контакта';
  const contact=esc(c.contact||'—')+(c.contact&&c.role?'<small class="clip">'+esc(c.role)+'</small>':'');
  return btn('custOpen',c.id,custLogo9(c)+'<span class="coWho9"><b class="clip" translate="no">'+esc(c.name)+'</b><small class="clip">'+esc(sub)+'</small></span>'+
   '<span class="coPerson9 clip">'+contact+'</span><span class="coEmail9 clip">'+esc(c.email||c.companyEmail||'—')+'</span>'+
   '<span class="coQty9">'+(n.get(c.id)||0)+'</span>'+ico('chevron-right',14),'coRow9 tr',c.name,'aria-current="'+(c.id===f.customerId?'true':'false')+'"')
 }).join('')
}
function custForm9(c){
 const newRecord=!c?.id,limit=customerFields9();
 const input=(k,label,pl,type='text',other='')=>field(label,inp(k,c?.[k]||'',pl,'type="'+type+'" maxlength="'+limit[k]+'" '+other));
 return '<form id="customerForm9" data-company="'+esc(c?.id||'')+'" autocomplete="off" novalidate>'+
 '<div class="coFormTitle9">'+ico('building-2',20)+'<h2>'+(newRecord?'Новый клиент':'Данные клиента')+'</h2></div>'+
 '<div class="coFields9">'+input('name','Компания','Название компании','text','required')+input('website','Сайт','company.com','text','inputmode="url"')+'</div>'+
 companySearch10(c)+publicInputs10(c)+
 '<h3>Контактное лицо</h3><div class="coFields9">'+input('contact','Имя и фамилия','Имя представителя')+input('role','Должность','Роль в компании')+
 input('email','Электронная почта','name@company.com','email')+input('phone','Телефон','Номер с кодом страны','tel')+'</div>'+
 field('Заметки','<textarea name="notes" rows="4" maxlength="'+limit.notes+'" placeholder="Кого подключать к обсуждению, как согласовать требования…">'+esc(c?.notes)+'</textarea>')+
 '<div class="coIssue9" role="alert"></div><div class="coFormFoot9">'+btn('custCancel','','Отмена','txt')+
 '<button type="submit" class="btn violet">'+(newRecord?'Создать клиента':'Сохранить')+'</button></div></form>'
}
function custProfile9(c){
 const row=(icon,label,content)=>'<div class="coField9"><span>'+ico(icon,15)+label+'</span><div>'+(content||'—')+'</div></div>';
 const url=companyWebsite9(c.website);
 const site=url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(c.website.replace(/^https?:\/\//i,'').replace(/\/$/,''))+ico('arrow-up-right',13)+'</a>':'';
 const email=c.email?'<a href="mailto:'+esc(encodeURIComponent(c.email).replace('%40','@'))+'">'+esc(c.email)+'</a>':'';
 const phone=c.phone?'<a href="tel:'+esc(c.phone.replace(/[^+\d]/g,''))+'">'+esc(c.phone)+'</a>':'';
 const orders=db.orders.filter(o=>o.clientId===c.id);
 const lines=orders.map(o=>{
  const [stage,label,,icon]=regStage7(o);
  return btn('ordOpen',o.id,ico('package',16)+'<span class="coOrderName9"><b class="clip" translate="no">'+esc(o.name)+'</b><small class="clip">'+
   esc([o.owner,o.due?'До '+dt(o.due):''].filter(Boolean).join(' · '))+'</small></span>'+
   '<span class="coStatus9 '+stage+'">'+ico(icon,14)+esc(label)+'</span>'+ico('chevron-right',14),'coOrder9',o.name)
 }).join('');
 return '<div class="coHeading9">'+custLogo9(c)+'<h2 translate="no">'+esc(c.name)+'</h2>'+btn('custEdit',c.id,ico('pencil',14)+'Изменить','txt')+'</div>'+
 '<section class="coMeta9">'+row('globe','Сайт',site)+companyFacts10(c,row)+row('user-round','Контакт',esc(c.contact)+(c.role?'<span class="coRole9">'+esc(c.role)+'</span>':''))+
 row('mail','Почта',email)+row('phone','Телефон',phone)+'</section>'+
 (c.notes?'<section class="coNotes9"><h3>Заметки</h3><p>'+esc(c.notes)+'</p></section>':'')+
 '<section><div class="coOrdersHead9"><h3>Заказы <span class="qty">'+orders.length+'</span></h3>'+btn('custOrder',c.id,ico('plus',14)+'Новый заказ','txt link')+'</div>'+
 (lines||'<p class="coNone9">У клиента пока нет заказов.</p>')+'</section>'
}
function customersView9(){
 const c=customerById9(f.customerId);
 const editing=!!f.custNew||!!(c&&f.custEdit),split=!!c||editing;
 const n=(db.customers||[]).length;
 const top=header('Клиенты',n,null,editing||!n?'':btn('custNew','',ico('plus',15)+'Новый клиент','primaryAction'));
 if(!n&&!split)return top+'<section class="bodyScroll coEmpty9">'+empty('Клиенты','В карточке компании будут контакты и все её заказы.',btn('custNew','',ico('plus',15)+'Новый клиент','btn violet'),'contact-round')+'</section>';
 const left=n?'<section class="coRoster9"><label class="coFind9">'+ico('search',15)+inp('custSearch',f.custQ,'Компания или контакт…','type="search" id="custSearch9" aria-label="Поиск клиентов" autocomplete="off" maxlength="160"')+'</label>'+
 '<div id="custList9" class="bodyScroll">'+custList9()+'</div></section>':'';
 const profile=split?'<section class="coProfile9 bodyScroll">'+(!editing?'<div class="coTop9">'+btn('custList','',ico('chevron-left',14)+'Клиенты','txt coBack9')+'<span class="spacer"></span>'+ib('custList','','x','Закрыть карточку','coClose9')+'</div>':'')+
 '<div class="coContent9">'+(editing?custForm9(f.custNew?null:c):custProfile9(c))+'</div></section>':'';
 return top+'<div class="coLayout9 '+(split?(n?'split':'only'):'')+'">'+left+profile+'</div>'
}
function custInput9(input){
 clientInput10(input);
 if(input.id==='custSearch9'){
  f.custQ=input.value;
  const list=$('#custList9');
  if(list){list.innerHTML=custList9();list.scrollTop=0}
  tabSave()
 }else if(input.form?.id==='customerForm9'){
  clearCheck5();
  $('.coIssue9',input.form).textContent='';
  input.removeAttribute('aria-invalid')
 }
}
function custGuard9(a,k,el){
 if(view!=='orders'||f.ordersPage!=='customers'||a==='custClear'||a.startsWith('cust10'))return false;
 const form=$('#customerForm9');
 if(!form||!$$('input,textarea',form).some(x=>x.value!==x.defaultValue))return false;
 askInline('Отменить изменения в карточке клиента?','Не сохранять',()=>{form.reset();act(a,k,el)});
 return true
}
function custAct9(a,k,el){
 if(a.startsWith('cust10'))return clientAction10(a,el);
 const c=customerById9(k);
 if(a==='custClear'){const input=$('#custSearch9');if(input){input.value='';custInput9(input);input.focus()}return}
 if(a==='custOrder'){if(c)ordOpenForm(null,null,'cat',{client:c.name});return}
 if(a==='custOpen'&&c){
  const keep=view==='orders'&&f.ordersPage==='customers';
  go('orders',{ordersPage:'customers',customerId:k,custQ:keep?f.custQ||'':''});
  const active=$('#custList9 [aria-current=true]');if(active)active.scrollIntoView({block:'nearest'});
  return
 }
 if(view!=='orders'||f.ordersPage!=='customers')return;
 if(a==='custNew'||a==='custEdit'&&c){
  f.custNew=a==='custNew';f.custEdit=!f.custNew;
  f.customerId=c?.id||'';
  render();
  const form=$('#customerForm9');
  $('#customerForm9 input')?.focus({preventScroll:true});
  if(form&&integr8.llm&&integr8.auto10){
   if(!f.custNew&&(!c.website||!c.description||!c.companyEmail||!c.companyPhone))lookupCompany10(form);
   if(f.custNew)form.elements.namedItem('name').addEventListener('change',()=>{
    if(customerName9(form.elements.namedItem('name').value)&&!form.elements.namedItem('website').value.trim())lookupCompany10(form)
   })
  }
  return
 }
 if(a==='custCancel'||a==='custList'){
  if(a==='custList'||f.custNew)f.customerId='';
  f.custEdit=f.custNew=false;render();return
 }
}
function custSubmit9(form){
 if(view!=='orders'||f.ordersPage!=='customers')return;
 const show=(field,message)=>{
  const el=form.elements.namedItem(field);el.setAttribute('aria-invalid','true');$('.coIssue9',form).textContent=message;el.focus()
 };
 const data=Object.fromEntries(Object.keys(customerFields9()).map(k=>[k,form.elements.namedItem(k).value.trim()]));
 data.name=customerName9(data.name);
 addPublicData10(data,form,customerById9(form.dataset.company));
 const issue=custIssue9(data);
 if(issue)return show(...issue);
 const found=customerByName9(data.name),existing=customerById9(form.dataset.company);
 if(form.dataset.company&&!existing)return show('name','Карточка больше не доступна. Откройте список клиентов.');
 if(found&&found!==existing)return show('name','Компания с таким названием уже есть. Откройте её карточку.');
 const c=existing||ensureCustomer9(data.name);
 if(!c)return show('name','Проверьте название компании.');
 const renamed=existing&&existing.name!==data.name;
 Object.assign(c,data);
 if(renamed)for(const order of db.orders)if(order.clientId===c.id){
  order.name=revisedTitle29(order,c.name,order.requirements);order.client=c.name
 }
 const message=existing?'Карточка обновлена':'Клиент создан';
 log('customer',c.id,c.name,message);
 f.custNew=f.custEdit=false;f.customerId=c.id;
 if(!custMatches9(c,f.custQ||''))f.custQ='';
 commit(message);
 $('#custList9 [aria-current=true]')?.scrollIntoView({block:'nearest'})
}

