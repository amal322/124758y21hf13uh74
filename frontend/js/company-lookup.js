/* Customer selection stays in the active order. Public details and the contact
   nominated for a particular engagement deliberately use different fields. */
const clientRequests10=new WeakMap();
const publicFields10={description:900,companyEmail:254,companyPhone:48};
function publicUrl10(s){
 if(typeof s!=='string'||s.length>1800)return '';
 const link=companyWebsite9(s);
 if(!link)return '';
 try{
  const {hostname,port,protocol}=new URL(link);
  if(port||!['http:','https:'].includes(protocol)||hostname.length>253||
   !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(hostname)||
   /\.(localhost|lan|local|internal|home|test|invalid|onion|corp|arpa|example)$/i.test(hostname))return '';
  return link
 }catch{return ''}
}
function companyDomain10(website){
 const url=publicUrl10(website);
 return url?new URL(url).hostname:''
}
function verifiedLinks10(urls){
 return uniq((Array.isArray(urls)?urls:[]).map(publicUrl10).filter(Boolean)).slice(0,8)
}
function publicIssue10(c){
 for(const [name,limit] of Object.entries(publicFields10)){
  if(c[name]!==undefined&&(typeof c[name]!=='string'||c[name].length>limit))return [name,'Проверьте значение поля.']
 }
 if(c.companyEmail&&!/^[^\s@<>?#,;]+@[^\s@<>?#,;]+\.[^\s@<>?#,;]+$/u.test(c.companyEmail))return ['companyEmail','Проверьте адрес компании.'];
 if(c.companyPhone&&(!/^\+?[\d\s().–-]+$/u.test(c.companyPhone)||c.companyPhone.replace(/\D/g,'').length<5))return ['companyPhone','Проверьте номер компании.'];
 if(c.sources!==undefined&&(!Array.isArray(c.sources)||c.sources.length>8||!c.sources.every(publicUrl10)))return ['website','Проверьте источники.'];
 if(c.iconDomain!==undefined&&(typeof c.iconDomain!=='string'||c.iconDomain&&companyDomain10(c.website)!==c.iconDomain))return ['website','Проверьте сайт компании.'];
 return null
}
function logoImage10(c){
 // Fetch the icon from the confirmed public site only. Never send the client
 // name, uploaded files, personal information or order details to a logo API.
 const host=c.iconDomain;
 if(!host||host!==companyDomain10(c.website))return '';
 return '<img alt="" class="companyIcon10" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://'+esc(host)+'/favicon.ico">'
}
document.addEventListener('load',e=>{
 if(e.target?.classList?.contains('companyIcon10')&&e.target.naturalWidth>0)e.target.classList.add("loaded10")
},true);
function companySources10(urls){
 const links=verifiedLinks10(urls);
 if(!links.length)return '';
 return '<div class="coLinks10"><span>Источники</span>'+links.map((u,i)=>'<a href="'+esc(u)+'" title="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+(i+1)+'. '+esc(new URL(u).hostname.replace(/^www\./,''))+ico('arrow-up-right',12)+'</a>').join('')+'</div>'
}
function publicInputs10(c){
 const mail=field('Почта компании',inp('companyEmail',c?.companyEmail,'info@company.com','maxlength="254" inputmode="email"'));
 const tel=field('Телефон компании',inp('companyPhone',c?.companyPhone,'С кодом страны','maxlength="48" inputmode="tel"'));
 return '<div class="coPublic10">'+field('О компании','<textarea name="description" maxlength="900" rows="2" placeholder="Сфера деятельности, продукты и услуги">'+esc(c?.description)+'</textarea>')+
 '<div class="coPairs10">'+mail+tel+'</div></div>'
}
function companySearch10(c){
 return '<div class="coSearch10">'+
 '<div class="coMagic10" '+(integr8.llm?'':'hidden')+'>'+btn('cust10Lookup','',ico('sparkles',14)+'Заполнить через ИИ','txt link')+
 '<small>В поиск уйдут название и домен</small></div><small class="coMagicOff10" '+(integr8.llm?'hidden':'')+'>Для автозаполнения подключите модель в разделе «Подключения».</small>'+
 '<div class="companyResult10" role="status" aria-live="polite"></div><div class="companyLinks10">'+companySources10(c?.sources)+'</div></div>'
}
function syncClientModel10(){
 if(typeof document.querySelectorAll!=='function')return;
 for(const item of $$('.coSearch10')){
  $('.coMagic10',item).hidden=!integr8.llm;
  $('.coMagicOff10',item).hidden=!!integr8.llm
 }
}
function companyFacts10(c,row){
 const email=c.companyEmail?'<a href="mailto:'+esc(encodeURIComponent(c.companyEmail).replace('%40','@'))+'">'+esc(c.companyEmail)+'</a>':'';
 const phone=c.companyPhone?'<a href="tel:'+esc(c.companyPhone.replace(/[^+\d]/g,''))+'">'+esc(c.companyPhone)+'</a>':'';
 return (c.description?row('building-2','О компании',esc(c.description)):'')+(email?row('mail','Почта компании',email):'')+
 (phone?row('phone','Общий телефон',phone):'')+companySources10(c.sources)
}
function customerHint10(name,existing){
 if(!name)return '';
 if(existing)return '<div class="coPicked10">'+custLogo9(existing)+'<span class="clip" translate="no">'+esc(existing.name)+'</span>'+
 '<small class="clip">'+esc(existing.contact||existing.website||existing.companyEmail||'')+'</small></div>';
 return '<div class="coHint10"><span>Клиент не найден</span>'+btn('cust10Add','',ico('plus',14)+'<span class="clip">Добавить «'+esc(name)+'»</span>','txt link','Добавить клиента «'+name+'»','aria-expanded="false"')+'</div>'
}
function custOutlet10(raw){
 const name=customerName9(raw),existing=customerByName9(name);
 return '<div class="whole7 inlineCo10" data-name="'+esc(name)+'" data-known="'+esc(existing?.id||'')+'"'+(!name?' hidden':'')+'>'+customerHint10(name,existing)+'</div>'
}
function syncInlineCustomer10(form){
 if(!form)return;
 const slot=$('.inlineCo10',form),input=form.elements?.oclient;
 if(!slot||!input)return;
 const name=customerName9(input.value),existing=customerByName9(name);
 if(slot.dataset.name===name&&slot.dataset.known===(existing?.id||''))return;
 if($('.coEditor10',slot))lockOrder10(form,false);
 slot.hidden=!name;slot.dataset.name=name;slot.dataset.known=existing?.id||'';
 slot.innerHTML=customerHint10(name,existing);
}
function lockOrder10(form,locked){
 form.elements.oclient.readOnly=locked;
 for(const x of $$('[type=submit],.dfoot .violet,[data-act="ordManual9"]',form)){
  if(locked&&!x.disabled){x.disabled=true;x.dataset.custLock='1'}
  if(!locked&&x.dataset.custLock){x.disabled=false;delete x.dataset.custLock}
 }
}
function inlineSection10(name){
 const simple=(k,label,placeholder)=>field(label,inp(k,'',placeholder,'maxlength="'+customerFields9()[k]+'" autocomplete="off"'));
 return '<section class="coEditor10" role="group" aria-label="Новый клиент">'+
 '<div class="coInlineHead10">'+ico('building-2',15)+'<b class="clip">'+esc(name)+'</b>'+ib('cust10Cancel','','x','Закрыть ввод клиента')+'</div>'+
 field('Сайт',inp('website','','company.com','inputmode="url" maxlength="600" autocomplete="off"'))+
 companySearch10()+'<details class="coMore10"><summary>О компании и общие контакты</summary>'+publicInputs10()+'</details>'+
 '<details class="coContact10"><summary>Контактное лицо</summary><div class="coPairs10">'+
 simple('contact','Имя и фамилия','Имя представителя')+simple('role','Должность','Роль в компании')+
 simple('email','Электронная почта','name@company.com')+simple('phone','Телефон','С кодом страны')+'</div></details>'+
 '<div class="coIssue9" role="alert"></div><div class="coInlineFoot10">'+btn('cust10Cancel','','Отмена','txt')+btn('cust10Save','','Создать клиента','btn violet')+'</div></section>'
}
function openCustomer10(form){
 const slot=$('.inlineCo10',form),name=customerName9(form.elements.oclient.value);
 if(!slot||!name||customerByName9(name))return syncInlineCustomer10(form);
 lockOrder10(form,true);slot.innerHTML=inlineSection10(name);
 const box=$('.coEditor10',slot);
 box.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();e.preventDefault();return closeCustomer10(form)}
  if(e.key==='Enter'&&e.target.matches('input')&&!e.isComposing){e.stopPropagation();e.preventDefault();saveCustomer10(form)}
 });
 $('[name="website"]',box).focus({preventScroll:true});
 box.scrollIntoView({block:'nearest'});
 if(integr8.llm&&integr8.auto10)lookupCompany10(box)
}
function closeCustomer10(form){
 lockOrder10(form,false);
 const slot=$('.inlineCo10',form);
 slot.dataset.name='';
 syncInlineCustomer10(form);
 form.elements.oclient.focus({preventScroll:true})
}
function customerData10(box,keys){
 const out={};
 for(const k of Object.keys(keys)){
  const v=$('[name="'+k+'"]',box)?.value;
  if(typeof v==='string')out[k]=v.trim()
 }
 return out
}
function addPublicData10(data,box,current){
 const fields=customerData10(box,publicFields10);
 if(!Object.keys(fields).length)return;
 Object.assign(data,fields);
 data.iconDomain=companyDomain10(data.website);
 const state=clientRequests10.get(box);
 if(state?.sources&&state.host?.replace(/^www\./,'')===data.iconDomain.replace(/^www\./,'')&&state.name===customerKey9(data.name))data.sources=state.sources;
 else if(!current||companyDomain10(current.website)!==data.iconDomain||customerKey9(current.name)!==customerKey9(data.name))data.sources=[]
}
function saveCustomer10(form){
 const inline=$('.coEditor10',form);
 if(!inline)return;
 const data=customerData10(inline,customerFields9());
 data.name=customerName9(form.elements.oclient.value);
 addPublicData10(data,inline);
 const issue=custIssue9(data);
 if(issue){
  const input=$('[name="'+issue[0]+'"]',inline);
  $('.coIssue9',inline).textContent=issue[1];
  if(input){const dl=input.closest('details');if(dl)dl.open=true;input.focus()}
  return
 }
 const existing=customerByName9(data.name);
 if(existing){closeCustomer10(form);return toast('Карточка уже существует. Выбран действующий клиент.')}
 const c=ensureCustomer9(data.name);
 if(!c)return;
 Object.assign(c,data);
 log('customer',c.id,c.name,'Клиент создан');
 persist();
 for(const list of $$('input[name=oclient]'))if(list.list)list.list.innerHTML=opts(db.customers.map(x=>x.name).sort((a,b)=>a.localeCompare(b,'ru')));
 for(const badge of $$('[data-act="custList"] .nc'))badge.textContent=db.customers.length;
 form.elements.oclient.value=c.name;closeCustomer10(form);
 form.elements.oclient.dispatchEvent(new Event('input',{bubbles:true}));
 toast(storable?'Клиент создан':'Изменения доступны только в этой вкладке. Скачайте копию данных.')
}
function companyIdentity10(box){
 const raw=box.id==='customerForm9'?box.elements.namedItem('name').value:box.closest('form').elements.oclient.value;
 return {name:customerName9(raw),site:companyDomain10($('[name="website"]',box).value)}
}
function cleanCompany10(raw,expected){
 const sources=verifiedLinks10(raw?.sources);
 if(!sources.length)return {fields:{},sources:[]};
 const host=companyDomain10(raw.site);
 const normalized=s=>s.replace(/^www\./,'');
 if(!host||expected&&normalized(expected)!==normalized(host))return {fields:{},sources};
 if(!sources.some(u=>{const source=normalized(companyDomain10(u));return source===normalized(host)||source.endsWith('.'+normalized(host))}))return {fields:{},sources};
 const fields={website:host};
 for(const [key,v] of Object.entries({description:raw.description,companyEmail:raw.email,companyPhone:raw.phone})){
  if(typeof v==='string'&&v.trim()&&!publicIssue10({[key]:v.trim()}))fields[key]=v.trim()
 }
 return {fields,sources}
}
async function lookupCompany10(box){
 if(!integr8.llm||!box)return;
 const el=$('.companyResult10',box),button=$('[data-act="cust10Lookup"]',box),links=$('.companyLinks10',box);
 if(!el||!button||button.disabled)return;
 const {name,site}=companyIdentity10(box);
 if(!name){el.textContent='Сначала укажите компанию.';return}
 const portal=box.id==='customerForm9'&&customerByName9(name);
 if(portal&&portal.id!==box.dataset.company){el.textContent='Компания уже есть в списке клиентов.';return}
 if($('[name="website"]',box).value.trim()&&!site){el.textContent='Укажите публичный сайт или оставьте поле пустым.';return}
 const previous=clientRequests10.get(box),state={...previous,query:customerKey9(name),site};
 clientRequests10.set(box,state);
 button.disabled=true;el.textContent='Ищем официальный сайт и открытые данные…';
 try{
  const {result}=await api8('assist',{kind:'company',name,site});
  if(!box.isConnected||clientRequests10.get(box)!==state)return;
  const now=companyIdentity10(box);
  if(customerKey9(now.name)!==state.query||now.site!==site){el.textContent='Данные изменились. Повторите поиск.';return}
  const {fields,sources}=cleanCompany10(result,site);
  links.innerHTML=companySources10(sources);
  if(!Object.keys(fields).length){
   el.textContent='Не удалось подтвердить сайт компании. Уточните название или домен.';
   return
  }
  let filled=0;
  for(const [key,value] of Object.entries(fields)){
   const field=$('[name="'+key+'"]',box);
   if(!field||field.value.trim()||field.dataset.edited==='1')continue;
   field.value=value;field.dataset.suggested=value;filled++;
   const more=field.closest('details');if(more)more.open=true
  }
  state.sources=sources;state.name=state.query;state.host=companyDomain10(fields.website);
  el.textContent=(filled?'Проверьте найденные данные перед сохранением.':'Свободных полей с подтверждёнными данными нет.')+
   (result.warnings?.length?' '+String(result.warnings[0]).slice(0,300):'')
 }catch(e){
  if(box.isConnected&&clientRequests10.get(box)===state)el.textContent=e.message||'Поиск недоступен. Можно заполнить поля вручную.'
 }finally{if(box.isConnected)button.disabled=false}
}
function clientInput10(input){
 if(input.name==='oclient'){syncInlineCustomer10(input.form);return}
 const box=input.closest?.('.coEditor10,#customerForm9');if(!box)return;
 if(input.value.trim())input.dataset.edited='1';else delete input.dataset.edited;
 delete input.dataset.suggested;
 const issue=$('.coIssue9',box);if(issue)issue.textContent='';
 if(['website','name'].includes(input.name)){
  const links=$('.companyLinks10',box),el=$('.companyResult10',box);
  if(links)links.textContent='';if(el)el.textContent='';
  for(const previous of $$('[data-suggested]',box)){
   if(previous.value===previous.dataset.suggested)previous.value='';
   delete previous.dataset.suggested
  }
 }
}
function clientAction10(action,el){
 if(!el)return;
 if(action==='cust10Lookup')return lookupCompany10(el.closest('.coEditor10,#customerForm9'));
 const form=el.closest('form');if(!form)return;
 if(action==='cust10Add')return openCustomer10(form);
 if(action==='cust10Cancel')return closeCustomer10(form);
 if(action==='cust10Save')return saveCustomer10(form)
}

