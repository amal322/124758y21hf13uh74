
/* Display settings are local to this browser. They are never part of a business
   record, an export, an AI prompt or a request to the finance service. */
;(() => {
 if(typeof document==='undefined'||!document.documentElement||typeof MutationObserver==='undefined')return;
 const root=document.documentElement, storeKey='egox.ui.v27';
 const locales={ru:'ru-RU',en:'en-US',uz:'uz-Latn-UZ'}, index={ru:3,en:1,uz:2};
 let lang='ru', theme='dark', persistent=true, panel, lastTrigger;
 const normalize=s=>String(s).replace(/\s+/gu,' ').trim();
 const entries=new Map(),source=new WeakMap(),cache=new Map(),patterns=[];
 for(const row of /*LANG_TABLE*/[])entries.set(normalize(row[0]),row);
 const langOf=row=>row[index[lang]]||row[0];
 const get=s=>{const row=entries.get(s);return row?langOf(row):null};
 // Keep country codes and the stored spelling of each address intact.
 try{
  const names=Object.keys(locales).map(k=>new Intl.DisplayNames([locales[k]],{type:'region'}));
  if(typeof allCodes!=='undefined')for(const c of allCodes){
   if(!/^[A-Z]{2}$/.test(c))continue;
   const r=names.map(x=>x.of(c));if(!entries.has(r[0]))entries.set(r[0],r)
  }
 }catch{}
 for(const [s,row] of entries)if(/\{\d\}/.test(s)){
  const keys=[],parts=s.split(/(\{\d\})/g);
  if(!parts.join('').replace(/\{\d\}/g,'').trim()||parts.length>13)continue;
  const body=parts.map((part,i)=>{
   if(i%2){keys.push(+part[1]);return '(.+?)'}
   return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  }).join('');
  patterns.push({row,keys,head:parts[0],tail:parts.at(-1),re:new RegExp('^'+body+'$'),score:s.length-keys.length*3})
 }
 patterns.sort((a,b)=>b.score-a.score);
 const counts=new Map();
 for(const [ru,one,many,uz] of [
  ['локация локации локаций','location','locations','lokatsiya'],['площадка площадки площадок','site','sites','maydon'],
  ['заказ заказа заказов','order','orders','buyurtma'],['сотрудник сотрудника сотрудников','employee','employees','xodim'],
  ['агент агента агентов','agent','agents','agent'],['сервис сервиса сервисов','service','services','xizmat'],
  ['отклонение отклонения отклонений','issue','issues','og‘ish'],['категория категории категорий','category','categories','toifa'],
  ['устройство устройства устройств устр.','device','devices','qurilma'],['оператор оператора операторов','operator','operators','operator'],
  ['место места мест','place','places','joy'],['город города городов','city','cities','shahar'],
  ['страна страны стран','country','countries','mamlakat'],['работник работника работников','worker','workers','ishchi'],
  ['план плана планов','plan','plans','reja'],['маршрут маршрута маршрутов','route','routes','yo‘nalish'],
  ['смена смены смен','shift','shifts','smena'],['день дня дней дн.','day','days','kun'],['неделя недели недель','week','weeks','hafta'],
  ['человек человека','person','people','kishi'],['час часа часов','hour','hours','soat'],['ч','h','h','soat'],['мин','min','min','daq'],
  ['выезд выезда выездов','visit','visits','tashrif'],['задача задачи задач','task','tasks','vazifa'],['строка строки строк','row','rows','qator'],
  ['отдел отдела отделов','department','departments','bo‘lim'],['клиент клиента клиентов','customer','customers','mijoz'],
  ['сигнал сигнала сигналов','alert','alerts','ogohlantirish'],['событие события событий','event','events','voqea'],
  ['подкатегория подкатегории подкатегорий','subcategory','subcategories','kichik toifa'],
  ['резерв резерва резервов','backup','backups','zaxira'],['запись записи записей','record','records','yozuv'],
  ['чел. чел','person','people','kishi'],['раз раза','time','times','marta'],['файл файла файлов','file','files','fayl']
 ])for(const w of ru.split(' '))counts.set(w,[one,many,uz]);
 // Some Chromium builds do not ship extended ICU month names for Uzbek.
 const months=[
  ['янв','января','январь','Jan','January','yan','yanvar'],
  ['февр','февраля','февраль','Feb','February','fev','fevral'],
  ['мар','марта','март','Mar','March','mar','mart'],
  ['апр','апреля','апрель','Apr','April','apr','aprel'],
  ['мая','мая','май','May','May','may','may'],
  ['июн','июня','июнь','Jun','June','iyn','iyun'],
  ['июл','июля','июль','Jul','July','iyl','iyul'],
  ['авг','августа','август','Aug','August','avg','avgust'],
  ['сент','сентября','сентябрь','Sep','September','sen','sentabr'],
  ['окт','октября','октябрь','Oct','October','okt','oktabr'],
  ['нояб','ноября','ноябрь','Nov','November','noy','noyabr'],
  ['дек','декабря','декабрь','Dec','December','dek','dekabr']
 ];
 const weekdayUZ=['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'];
 function dateParts(s){
  const word='(?:'+months.flatMap(r=>r.slice(0,3)).join('|')+')';
  const lookup=m=>months.find(r=>r.slice(0,3).includes(m.toLowerCase()));
  return s.replace(new RegExp('(\\d{1,2}) ('+word+')\\.?(?: (\\d{4})(?: г\\.)?)?(?=$|[ ,·–—])','giu'),(_,d,m,y)=>{
   const a=lookup(m),long=m.toLowerCase()!==a[0];
   const month=a[(lang==='uz'?5:3)+Number(long)];
   return lang==='uz'?d+'-'+month+(y?' '+y:''):month+' '+d+(y?', '+y:'')
  }).replace(new RegExp('^('+word+') (\\d{4})(?: г\\.)?$','iu'),(_,m,y)=>{
   const a=lookup(m);return lang==='uz'?y+'-yil, '+a[6]:a[4]+' '+y
  })
 }
 const legacy=/(?:Customers (?:and|&) Orders|HR & Payroll|AI-агенты|Locations|Payroll|Reviews|Analytics|Environments|Tasks|Cashflow|\bAI\b|\bHR\b)/g;
 function translate(s,depth=0){
  if(!s||depth>4||s.length>1200)return s;
  const exact=get(s);
  if(exact!==null)return exact;
  const rec=x=>translate(x,depth+1);
  if(lang!=='ru'){
   const unread=s.match(/^(\d+) непрочитанн(?:ый|ых) сигнал(?:а|ов)?$/);
   if(unread)return unread[1]+(lang==='uz'?' ta o‘qilmagan ogohlantirish':' unread alert'+(unread[1]==='1'?'':'s'));
   if(/\d/.test(s)&&/[а-я]/i.test(s)){
    const date=dateParts(s);if(date!==s)return rec(date)
   }
   const c=s.match(/^([+−-]?[\d ,.]+) ([а-яё.]+)$/iu);
   if(c&&counts.has(c[2])){
    const words=counts.get(c[2]);return c[1]+' '+words[lang==='uz'?2:c[1]==='1'?0:1]
   }
   if(/^[\d.,%\s:/+−—–$()-]+$/.test(s))return s;
  }
  if(s.length<=480)for(const p of patterns){
   if(!s.startsWith(p.head)||!s.endsWith(p.tail)||lang==='ru'&&!p.row[3])continue;
   const hit=p.re.exec(s);if(!hit)continue;
   return langOf(p.row).replace(/\{(\d)\}/g,(all,k)=>rec(hit[p.keys.indexOf(+k)+1]||all))
  }
  for(const delim of [' · ',' • ',' — ',': ',', ',' / ',' → ',' | ']){
   if(s.includes(delim))return s.split(delim).map(rec).join(delim)
  }
  const edge=s.match(/^([·•:—–+→ ]*)(.+?)([.:·• —–→]*)$/u);
  if(edge&&(edge[1]||edge[3]))return edge[1]+rec(edge[2])+edge[3];
  if(lang!=='ru'){
   const n=s.match(/^(.+?) ([\d., ]+[%]?)$/);
   if(n&&get(n[1]))return get(n[1])+' '+n[2];
   const clock=s.match(/^([\d., ]+) ч (\d+) мин$/);
   if(clock)return rec(clock[1]+' ч')+' '+rec(clock[2]+' мин');
   const span=s.match(/^([\d .,]+) из ([\d .,]+)$/);
   if(span)return lang==='uz'?span[2]+' tadan '+span[1]:span[1]+' of '+span[2];
  }
  return s.replace(legacy,k=>get(k)||k)
 }
 // Only format display strings with units. IDs, form values and source records
 // keep their original spelling. Always start from the untranslated string.
 function numericLabel(s){
  const grouped=v=>v.replace(',','.').replaceAll(' ',',');
  const money=s.match(/^([+−-]?)(?:\$(\d+(?: \d{3})*(?:,\d+)?)|(\d+(?: \d{3})*(?:,\d+)?) \$)$/);
  if(money)return money[1]+'$'+grouped(money[2]||money[3]);
  const uzs=s.match(/^([+−-]?\d+(?: \d{3})*(?:,\d+)?) (?:сум|UZS)$/u);
  if(uzs)return grouped(uzs[1])+' UZS';
  const ratio=s.match(/^([+−-]?\d+(?: \d{3})*(?:,\d+)?)(%| pp| h)$/);
  if(ratio)return grouped(ratio[1])+ratio[2];
  return s
 }
 function label(input){
  const s=normalize(input);
  if(!s)return input;
  if(!cache.has(s)){
   if(cache.size>4000)cache.clear();
   const translated=translate(s);
   cache.set(s,lang==='en'?numericLabel(translated):translated)
  }
  const out=cache.get(s);
  return out===s?input:input.match(/^\s*/u)[0]+out+input.match(/\s*$/u)[0]
 }
 const attributes=['aria-label','title','placeholder','aria-description','alt','aria-valuetext','data-tooltip'];
 const ignore='script,style,noscript,pre,code,[contenteditable=true],[translate=no],[data-verbatim],.a24copy,.tkTitle25,.a24task h3,[data-act=ai24Thread],.leaflet-tile-pane,.leaflet-shadow-pane,#print';
 // Track each original text node/attribute. Returning to Russian never relies on
 // a reverse lookup, and rendering a new screen doesn't reset current inputs.
 function localize(node,key=''){
  const current=key?node.getAttribute(key):node.data;
  if(!current||!current.trim())return;
  let record=source.get(node);
  const prev=record?.[key],original=prev?.shown===current?prev.original:current;
  if(prev&&current===prev.shown&&prev.lang===lang)return;
  const shown=label(original);
  if(current!==shown){
   if(key)node.setAttribute(key,shown);
   else{
    if(node.parentNode?.tagName==='OPTION'&&!node.parentNode.hasAttribute('value'))node.parentNode.value=node.parentNode.value;
    node.data=shown
   }
  }
  if(shown!==original||prev){
   if(!record)source.set(node,record=Object.create(null));
   record[key]={original,shown,lang}
  }
 }
 function dateLabel(){
  if(lang==='uz'){
   const day=new Date(Date.now()+5*3600000);
   return weekdayUZ[day.getUTCDay()]+', '+day.getUTCDate()+'-'+months[day.getUTCMonth()][6]
  }
  const d=new Intl.DateTimeFormat(locales[lang],{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Tashkent'}).format(new Date());
  return d.charAt(0).toLocaleUpperCase(locales[lang])+d.slice(1)
 }
 function scan(node){
  if(!node)return;
  if(node.nodeType===3){if(node.parentElement?.tagName!=='TEXTAREA')localize(node);return}
  if(node.nodeType!==1||node.matches(ignore))return;
  if(node.hasAttribute('data-today27')){
   const now=dateLabel();if(node.textContent!==now)node.textContent=now;
   return
  }
  for(const key of attributes)if(node.hasAttribute(key))localize(node,key);
  if(node.tagName==='IFRAME'||node.tagName==='TEXTAREA')return;
  if(node.tagName==='svg'&&node.getAttribute('aria-hidden')==='true')return;
  for(let child=node.firstChild;child;child=child.nextSibling)scan(child)
 }
 function sync(){
  for(const frame of document.querySelectorAll('iframe[data-money27]')){
   frame.contentWindow?.postMessage({type:'egox-style-v27',theme,lang},'*')
  }
 }
 function apply(next,save=false){
  lang=Object.hasOwn(locales,next?.lang)?next.lang:'ru';
  theme=next?.theme==='light'?'light':'dark';
  root.dataset.theme=theme;root.lang=lang==='uz'?'uz-Latn':lang;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content',theme);
  if(save)try{localStorage.setItem(storeKey,JSON.stringify({theme,lang}));persistent=true}catch{persistent=false}
  cache.clear();scan(document.querySelector('title'));scan(document.body);
  if(panel){
   panel.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===theme)));
   panel.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
   panel.querySelector('.warning27').hidden=persistent
  }
  sync()
 }
 function open(trigger){
  lastTrigger=trigger;
  if(!panel){
   panel=document.createElement('dialog');
   panel.id='appearance27';panel.setAttribute('aria-labelledby','settings27');
   const check='<svg width="14" height="14" viewBox="0 0 20 20" class="tick27" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>';
   panel.innerHTML='<div class="prefHead27"><h2 id="settings27">Настройки</h2><button type="button" class="exit27" data-exit aria-label="Закрыть"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div>'+
   '<div class="prefBody27"><fieldset><legend>Тема оформления</legend><div class="modes27">'+
   [['dark','Тёмная'],['light','Светлая']].map(([key,title])=>'<button type="button" data-mode="'+key+'"><span class="preview27" aria-hidden="true"><i></i><b></b><em></em></span><span>'+title+check+'</span></button>').join('')+
   '</div></fieldset><fieldset><legend>Язык интерфейса</legend><div class="languages27" translate="no">'+
   [['ru','Русский','RUS'],['en','English','ENG'],['uz','O‘zbekcha (Lotin)','UZB']].map(([key,name,code])=>'<button type="button" data-lang="'+key+'" lang="'+(key==='uz'?'uz-Latn':key)+'"><small>'+code+'</small>'+name+check+'</button>').join('')+
   '</div></fieldset><p class="warning27" role="status" hidden>Только для этой вкладки. Хранилище браузера недоступно.</p></div><div class="prefFoot27"><button type="button" data-exit>Готово</button></div>';
   panel.addEventListener('click',e=>{
    e.stopPropagation();
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-exit'))return panel.close();
    apply({theme:button.dataset.mode||theme,lang:button.dataset.lang||lang},true)
   });
   panel.addEventListener('close',()=>{if(lastTrigger?.isConnected)lastTrigger.focus()});
   document.body.append(panel)
  }
  apply({lang,theme});panel.showModal();panel.querySelector('[data-mode="'+theme+'"]').focus()
 }
 window.addEventListener('keydown',e=>{
  if(!panel?.open)return;
  e.stopPropagation();if(e.key==='Escape'){e.preventDefault();panel.close()}
 },true);
 window.addEventListener('storage',e=>{if(e.key===storeKey)try{apply(JSON.parse(e.newValue))}catch{}});
 document.addEventListener('load',e=>{if(e.target?.matches?.('iframe[data-money27]'))sync()},true);
 window.addEventListener('message',e=>{
  if(e.data?.type==='egox-ready-v27'&&e.source===document.querySelector('iframe[data-money27]')?.contentWindow)sync();
  if(window.parent!==window&&e.source===window.parent&&e.data?.type==='egox-style-v27')apply(e.data)
 });
 let stored;
 try{stored=JSON.parse(localStorage.getItem(storeKey))}catch{persistent=false}
 window.EgoxUI=Object.freeze({open,label,get lang(){return lang},get theme(){return theme}});
 if(window.parent!==window&&document.getElementById('app')){
  stored={lang:root.dataset.initlang||stored?.lang,theme:root.dataset.inittheme||stored?.theme};
  window.parent.postMessage({type:'egox-ready-v27'},'*')
 }
 apply(stored);
 document.addEventListener('click',e=>{
  const t=e.target.closest('[data-appearance27]');if(t)open(t)
 });
 if(document.getElementById('root'))window.setInterval(()=>{
  const t=document.querySelector('time[data-today27]');if(t)scan(t)
 },60000);
 const observer=new MutationObserver(changes=>{
  const added=new Set();
  for(const change of changes){
   if(!change.target.isConnected||change.target===document.body&&change.type!=='childList')continue;
   const host=change.target.nodeType===3?change.target.parentElement:change.target;
   if(!host||host.closest(ignore)||(host.tagName==='TEXTAREA'&&change.type!=='attributes'))continue;
   if(change.type==='attributes')localize(change.target,change.attributeName);
   else if(change.type==='characterData')localize(change.target);
   else for(const n of change.addedNodes)if(n.isConnected)added.add(n)
  }
  for(const n of added)if(!added.has(n.parentNode))scan(n)
 });
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
})();
