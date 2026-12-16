/* Shared filter state for the register and the map. A filter always narrows the same
   set of locations, irrespective of how those locations are displayed. */
const fltSpec={
 status:['Статус','circle-check','Все статусы'],
 level:['Рыночный уровень','chart-column-big','Все уровни'],
 mode:['Класс партнёра','gauge','Все классы'],
 roomSize:['Размер помещения','house','Все размеры'],
 crew:['Наши операторы на выезд','users-round','Любая численность'],
 agent:['Агент','user-round','Все агенты'],
 environments:['Environments','layers','Все категории'],
 matchOrder:['Заказ','package','Все локации'],
 memo:['Юридическое соглашение','file-text','Любой статус'],
 permit:['Право на сбор данных','shield-check','Любой статус'],
 phone:['Телефон на локации','phone','Все локации'],
 country:['Страна','globe','Все страны'],
 city:['Город','building-2','Все города'],
 district:['Район','map','Все районы'],
 gps:['Координаты GPS','map-pin','Все точки'],
 io:['Среда','house','Любая среда'],
 min:['Устройств от','smartphone'],
 max:['Стоимость часа до, $','dollar-sign'],
 q:['Поиск по локациям','search']
};
const fltCaptions={
 gps:{exact:'Точный GPS',approx:'Примерный GPS',none:'Без GPS'},
 phone:{yes:'Телефон указан',no:'Нет телефона'},
 io:{Indoor:'В помещении',Outdoor:'На улице',Mixed:'Смешанная'}
};
const fltKeySet=(k,v=f)=>k==='environments'?!!v.environments||!!v.l1||(v.l2!==''&&v.l2!=null):v[k]!==''&&v[k]!=null;
const fltFields=Object.keys(fltSpec);
const fltRead=(s,k)=>s?.[k]??'';
function hasFilters(){return fltFields.some(k=>k!=='status'&&fltKeySet(k))}
function fltPatch(key,value){
 const patch={[key]:String(value)};if(key==='q'&&!value)patch.noIdeas='';
 if(key==='environments')return envPatch14(value);
 if(key==='l1')return envPatch14(envAll14(value));
 if(key==='l2')return envPatch14(value);
 if(key==='country')patch.city='';
 if(key==='city'||key==='country')patch.district='';
 return patch;
}
function fltOptions(k,v=f){
 const pool=db.locs;
 switch(k){
  case 'agent':return [...agOpts(),['unassigned','Без агента']];
  case 'country':return UZregions().map(c=>[c,countryName(c)]);
  case 'city':case 'district':
   return uniq(pool.filter(l=>(!v.country||l.country===v.country)&&(k==='city'||!v.city||l.city===v.city)).map(l=>l[k]).filter(Boolean)).sort((a,b)=>a.localeCompare(b,'ru')).map(a=>[a,a]);
  case 'status':return Object.entries(statusNames);
  case 'mode':return modeOptions11();
  case 'roomSize':return [...Object.entries(roomSizes13),['unknown','Не указан']];
  case 'crew':return [...uniq([1,2,...pool.map(siteCrew13).filter(n=>n!==null)]).sort((a,b)=>a-b).map(n=>[String(n),crewCaption13(n)]),['unknown',crewCaption13(null)]];
  case 'level':return [...levelOptions9(),['unrated','Не оценена']];
  case 'l1':return uniq(TAX.map(t=>t[0])).sort().map(x=>[x,x]);
  case 'l2':return TAX.map(([p,n],j)=>[String(j),n,p]).filter(x=>!v.l1||x[2]===v.l1).sort((a,b)=>a[1].localeCompare(b[1]));
  case 'matchOrder':return db.orders.map(o=>[o.id,o.name]);
  case 'memo':return Object.entries(memoNames);
  case 'permit':return Object.entries(permitNames);
  default:return Object.entries(fltCaptions[k]||{});
 }
}
function fltText(k){
 const value=f[k];
 if(k==='environments')return envSummary14(envIds14());
 if(k==='q')return '«'+value+'»'+(f.noIdeas?' · Без гипотез':'');
 if(k==='max')return 'До '+money(value)+'/ч';
 if(k==='min')return 'От '+value+' устр.';
 if(k==='agent')return aname(value);
 return fltOptions(k).find(x=>x[0]===String(value))?.[1]||String(value);
}
function quickAccess(){
 return '<div class="fltShort" role="group" aria-label="Быстрые фильтры">'+[['country','Страна'],['environments','Environments'],['matchOrder','Заказ']].map(([key,label])=>{
  const on=fltKeySet(key);
  return btn('fltPop',key,label+ico('chevron-down',12),'fltTrigger'+(on?' isOn':''),fltSpec[key][0]+(on?' · '+fltText(key):''),'aria-controls="float"')
 }).join('')+'</div>'
}
function chips(){
 const active=fltFields.filter(k=>k!=='status'&&k!=='q'&&fltKeySet(k));
 if(!active.length)return '';
 const parts=active.map(key=>{
  if(key==='environments')return envChips14();
  const label=fltSpec[key][0],txt=fltText(key);
  const prefix=({level:'Уровень',mode:'Класс партнёра',roomSize:'Помещение',crew:'Выезд',permit:'Право на сбор',memo:'Соглашение',matchOrder:'Заказ',district:'Район'})[key];
  return btn('fltRemove',key,(prefix?'<span class="fltPre">'+prefix+'</span>':ico(fltSpec[key][1],13))+'<span class="clip">'+esc(txt)+'</span>'+ico('x',12),'chip fltChip','Снять фильтр · '+label+' · '+txt)
 });
 if(active.length>1||f.status||(active.includes('environments')&&envGroups14(envIds14()).length>1))parts.push(btn('clear','','Сбросить','txt'));
 if(f.agent&&ag(f.agent))parts.push(btn('agent',f.agent,ico('user-round',14)+'Карточка агента','txt link'));
 return '<div class="chips fltChips">'+parts.join('')+'</div>';
}
/* Count a location once, even if several matching L2s share an L1. */
function fltCounts(key){
 const v={...f,...fltPatch(key,'')},counts=new Map();
 if(key==='matchOrder'){
  const base=filtered(v);
  for(const o of db.orders)counts.set(o.id,base.filter(l=>matchScope(l,o)&&(l.cats.length?l.cats:[null]).some(i=>matchesCat(l,i,v)&&o.requirements.some(r=>matchCategory(l,i,o,r)))).length);
  return counts;
 }
 for(const l of filtered(v)){
  const values=key==='mode'?modeLeaves19(l,v).map(i=>partnerClass28(l,i)):
   key==='l1'||key==='l2'?l.cats.filter(i=>matchesCat(l,i,v)).map(i=>key==='l1'?TAX[i][0]:String(i)):
   [key==='roomSize'?(l.roomSize||'unknown'):key==='crew'?String(siteCrew13(l)??'unknown'):key==='level'?(l.level||'unrated'):key==='gps'?sOf(l):key==='phone'?(onsitePhones(l)?'yes':'no'):key==='memo'?memoState(l):key==='permit'?permitState(l):key==='agent'?(l.agent||'unassigned'):l[key]];
  for(const a of new Set(values))if(a)counts.set(a,(counts.get(a)||0)+1)
 }
 return counts;
}
function fltRootRows(){
 return btn('fltAdvanced','',ico('list-filter-plus',16)+'Все фильтры<span class="spacer"></span>'+ico('sliders-horizontal',14),'choice fltItem fltMore','Расширенные фильтры')+
 fltFields.filter(k=>k!=='q').map(k=>{
  const active=fltKeySet(k),[title,icon]=fltSpec[k];
  return btn('fltPath',k,ico(icon,16)+'<span>'+title+'</span><span class="spacer"></span>'+(active?'<small class="clip">'+esc(fltText(k))+'</small>':'')+ico('chevron-right',14),'choice fltItem'+(active?' isOn':'')+(['status','memo','country','min'].includes(k)?' fltSplit':''))
 }).join('');
}
function fltOptionRows(k){
 const optsHere=fltOptions(k),[title,,clear]=fltSpec[k],counts=fltCounts(k),has=fltKeySet(k);
 if(!optsHere.length&&!has){
  const reason=k==='matchOrder'?'Когда появятся заказы, здесь можно будет выбрать один из них.':k==='district'?'В карточках ещё не указаны районы.':'Нет доступных значений.';
  return '<p class="fltEmpty">'+reason+'</p>'
 }
 if(k==='l1'||k==='l2')optsHere.sort((a,b)=>(counts.get(b[0])||0)-(counts.get(a[0])||0));
 return btn('fltRemove',k,'<span>'+clear+'</span><span class="spacer"></span>'+(!has?ico('check',15):''),'choice fltItem fltDefault')+optsHere.map(([value,label,sub])=>{
  const active=String(f[k])===value;
  const symbol=k==='mode'?ico(partnerDefs28[value][2],14):k==='level'?levelGlyph9(value):k==='status'?dotStatus(value):k==='country'?flag(value):k==='agent'?avatar(value):'';
  const order=k==='matchOrder'?db.orders.find(o=>o.id===value):null;
  const extra=k==='l2'&&!f.l1?sub:order?ordRegion(order)+' · '+ordHours(order):'';
  const n='<small class="fltN">'+(counts.get(value)||0)+'</small>';
  return btn('fltValue',JSON.stringify([k,value]),symbol+'<span class="fltOptText">'+esc(label)+(extra?'<small>'+esc(extra)+'</small>':'')+'</span><span class="spacer"></span>'+(active?ico('check',15):'')+n,'choice fltItem'+(active?' isOn':''),label);
 }).join('')
}
function fltTextInput(k,v){
 if(k==='min')return inp(k,v,'Любое количество','type="number" min="0" step="1" max="99999" inputmode="numeric"');
 if(k==='max')return rateInput(k,v,'Любая стоимость');
 return inp(k,v,'Процесс, материал, название…','type="search" maxlength="300" autocomplete="off"')
}
function fltMarkup(k){
 if(k==='environments')return envEditor14();
 const manual=['q','min','max'].includes(k),head=k?'<div class="fltTop">'+ib('fltPath','','chevron-left','Все фильтры')+'<b>'+fltSpec[k][0]+'</b><div class="spacer"></div>'+ib('dismiss','','x','Закрыть')+'</div>':'';
 if(manual)return head+'<form id="fltValueForm" class="fltManual">'+fltTextInput(k,f[k])+'<div role="alert" class="fltError" hidden></div><div>'+(fltKeySet(k)?btn('fltRemove',k,'Сбросить','txt'):'')+'<span class="spacer"></span><button class="btn violet" type="submit">Применить</button></div></form>';
 const rows=k?fltOptionRows(k):fltRootRows();
 const label=k?'Найти значение…':'Добавить фильтр…';
 const search=!k||rows.includes('fltItem')?'<div class="fltFind">'+(k?ico('search',15):'')+'<input id="fltFind" placeholder="'+label+'" aria-label="'+label+'" autocomplete="off" type="search" maxlength="200">'+(!k?ib('dismiss','','x','Закрыть фильтры'):'')+'</div>':'';
 return head+search+'<div class="fltRows">'+rows+'<p id="fltMissing" class="fltEmpty" hidden>Нет совпадений</p></div>'+(!k&&(hasFilters()||f.status)?'<div class="fltBottom">'+btn('clear','','Сбросить все фильтры','txt')+'</div>':'');
}
let fltAnchor=null;
function quickFilter(el,initialKey=''){
 if(!el||initialKey&&!Object.hasOwn(fltSpec,initialKey))return;
 fltAnchor=el;
 pop(fltAnchor,fltMarkup(initialKey),'fltPopup');
 const popup=$('.fltPopup',menu);
 popup.setAttribute('role','region');
 popup.setAttribute('aria-label',initialKey?fltSpec[initialKey][0]:'Фильтры');
 const input=$('input',popup);
 if(input&&(innerWidth>650||!['fltFind','envSearch14'].includes(input.id)))input.focus({preventScroll:true});
 if(initialKey==='environments'){popup.addEventListener('keydown',envKeys14);return}
 popup.addEventListener('keydown',e=>{
  const fromInput=e.target.id==='fltFind';
  if(e.isComposing)return;
  if(initialKey&&fromInput&&e.key==='ArrowLeft'&&!e.target.value){e.preventDefault();quickFilter(fltAnchor);return}
  if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
  const rows=$$('.fltItem:not([hidden])',popup);
  if(!rows.length)return;
  if(e.key==='Enter'){
   if(fromInput&&e.target.value.trim()){e.preventDefault();rows[0].click()}
   return;
  }
  e.preventDefault();
  const index=rows.indexOf(e.target),next=index+(e.key==='ArrowDown'?1:-1);
  if(index===0&&next<0&&input)input.focus();
  else rows[index<0?(e.key==='ArrowDown'?0:rows.length-1):(next+rows.length)%rows.length].focus();
 });
 $('#fltValueForm',popup)?.addEventListener('submit',e=>{
  e.preventDefault();const control=$('input',e.target),key=control.name;
  const value=fltParse(key,control.value.trim());
  if(value===null){
   const msg=$('.fltError',e.target);msg.hidden=false;msg.textContent='Проверьте значение.';control.focus();return
  }
  go(view,fltPatch(key,value),true);
 });
}
function filterAction(a,k,el){
 if(a.startsWith('fltEnv'))return envAction14(a,k,el);
 switch(a){
  case 'fltPop':return quickFilter(el,k);
  case 'fltPath':return quickFilter(fltAnchor,k);
  case 'fltAdvanced':return fltAdvanced();
  case 'fltValue':{const [fieldName,value]=JSON.parse(k);return go(view,fltPatch(fieldName,value),true)}
  case 'fltRemove':return go(view,fltPatch(k,''),true)
 }
}
function fltParse(k,value){
 if(value==='')return '';
 if(k==='max'){const n=readRate(value);return n===null?null:String(n)}
 if(k==='min')return /^\d{1,5}$/.test(value)?String(+value):null;
 return value;
}
function fltAdvanced(){
 const fields=['q','environments','matchOrder','status','level','mode','roomSize','crew','country','city','district','io','agent','gps','min','max','memo','permit','phone'];
 const html=fields.map(k=>{
  if(k==='environments')return envEditor14(true);
  const [label,,empty]=fltSpec[k],rows=fltOptions(k);
  const control=empty?sel(k,rows,f[k],!rows.length&&k==='matchOrder'?'Пока нет заказов':!rows.length&&k==='district'?'Районы не указаны':empty):fltTextInput(k,f[k]);
  return field(label,control,k==='q'?'span2':'')
 }).join('');
 modal('filter','Фильтры','<div class="formgrid fltGrid">'+html+'</div>','Применить',true);
 const header=$('.dhead h2',menu);
 $('.envEditor14',menu).addEventListener('keydown',envKeys14);
 header.insertAdjacentHTML('afterend','<span class="fltLive" role="status"></span>');
 fltPreview();
}
function fltData(){
 const form=$('#modal',menu),data={};
 for(const k of fltFields)data[k]=form.elements.namedItem(k)?.value.trim()||'';
 data.max=fltParse('max',data.max);data.min=fltParse('min',data.min);
 return {...data,...envPatch14(data.environments)};
}
function fltPreview(refresh=true){
 const target=$('.fltLive',menu);if(!target)return;
 const d=fltData();
 if(refresh)envRefresh14();
 target.textContent=(d.max===null||d.min===null)?'':sites(filtered({...f,...d}).length)
}
function filterInput(x){
 if(x.id==='envSearch14')return envRefresh14(null,true);
 if(x.id==='fltFind'){
  const q=fold(x.value),rows=$$('.fltRows .fltItem',menu);
  let found=0;
  for(const row of rows){
   const aliases={roomSize:'помещение комната размер маленькое среднее большое',crew:'состав бригады наши операторы на выезд люди',mode:'класс партнёр партнер partner class hamkor sinfi самостоятельно автономный смена сбор контроль наблюдение оператор сопровождение 5 часов на устройство качество',level:'уровень локации редкость интерес premium high rated normal low interest рынок',environments:'категория категории l1 l2 л1 л2 л 1 л 2 среда',matchOrder:'заказы',permit:'разрешение юридическое соглашение документ',memo:'договор подписание документ',phone:'контакты ответственный',city:'адрес',district:'адрес',country:'адрес',gps:'точка на карте гпс',max:'цена ставка',min:'вместимость',io:'улица помещение'};
   const text=fold(row.textContent+' '+(aliases[row.dataset.key]||''));
   row.hidden=!!q&&(row.classList.contains('fltDefault')||!text.includes(q));
   if(!row.hidden)found++;
  }
  $('#fltMissing',menu).hidden=!!found;
 }else if(fly==='filter'&&x.tagName==='INPUT')fltPreview();
}
function filterChange(x){
 if(fly!=='filter'||x.tagName!=='SELECT')return;
 const form=$('#modal',menu);
 function reset(k,value=''){
  const rows=fltOptions(k,fltData());
  form.elements.namedItem(k).innerHTML=opts(rows,value,!rows.length&&k==='district'?'Районы не указаны':fltSpec[k][2]);
 }
 if(x.name==='country')reset('city');
 if(x.name==='city'||x.name==='country')reset('district');
 fltPreview();
}
function filterSubmit(data){
 const patch={};for(const key of fltFields)patch[key]=fltParse(key,fltRead(data,key));
 if(patch.min===null)return error('Введите целое количество устройств от 0 до 99 999.');
 if(patch.max===null)return error('Укажите стоимость от 0 до 99 999 $ с точностью до цента.');
 Object.assign(patch,envPatch14(envIds14(data)));
 if(!patch.q)patch.noIdeas='';go(view,patch,true);
}
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.code!=='KeyF'||fly||!['map','list','cats'].includes(view)||e.target.closest('input,textarea,select,[contenteditable]'))return;
 const trigger=$('.bar [data-act="filters"]');
 if(trigger){e.preventDefault();act('filters','',trigger)}
});

