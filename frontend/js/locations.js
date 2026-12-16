function onsitePhone(s){
 const v=String(s??'').trim();
 if(!/^\+?[\d() .\u00a0\u202f-]+$/.test(v))return '';
 const n=v.replace(/\D/g,'');
 return n.length>=5&&n.length<=15?(v.startsWith('+')?'+':'')+n:''
}
function onsitePhones(l){return onsitePhone(l.phone)||onsitePhone(l.extraPhone)}
function handleOf(s){
 const m=String(s??'').trim().match(/^(?:@|(?:https?:\/\/)?(?:www\.)?t\.me\/)?([a-z][a-z\d_]{2,31})\/?$/i);
 return m?m[1]:''
}
function oldHandle(l){
 return !l.telegram&&/^(?:@|(?:https?:\/\/)?(?:www\.)?t\.me\/)/i.test(l.phone||'')&&handleOf(l.phone)||''
}
function onsiteLink(phone){
 const n=onsitePhone(phone);
 return n?'<a href="tel:'+n+'" class="siteDial" title="Позвонить">'+ico('phone',13)+esc(phone)+'</a>':esc(phone)
}
function siteAddress(d){
 const withLabel=(v,label,re)=>v?(re.test(v)?v:label+' '+v):'';
 return [d.postcode,d.region,d.district,d.street,withLabel(d.house,'д.',/^(?:д\.?\s*\d|дом(?:\s|\d|$)|№)/i),
  withLabel(d.unit,'корпус / офис',/^(?:корп|кв\.|оф\.|офис|каб\.|здание|строение|помещение)/i),
  withLabel(d.entrance,'вход',/^(?:вход|подъезд)/i),withLabel(d.floor,'этаж',/этаж/i),d.landmark,d.addressFree].filter(Boolean).join(', ')
}
function oldAddress(l){return l.addressFree??(!addressFields.some(k=>l[k])?l.address||'':'')}
function siteContactBlock(l){
 const k=l.id,tg=handleOf(l.telegram)||oldHandle(l),phone=oldHandle(l)?'':l.phone,email=l.email||'';
 const message=tg?'<a class="siteDial" href="https://t.me/'+tg+'" target="_blank" rel="noopener noreferrer">@'+tg+'</a>':esc(l.telegram);
 const mail=/^[^\s?&#@]+@[^\s?&#@]+$/.test(email)?'<a class="siteDial" href="mailto:'+esc(encodeURIComponent(email).replace('%40','@'))+'">'+esc(email)+'</a>':esc(email);
 const who=[l.contact,l.role].filter(Boolean).join(' · ');
 return '<div class="block siteContact">'+lineTitle('Ответственный на локации',ib('editContact',k,'pencil','Изменить контакты'))+
  (who?'<p>'+esc(who)+'</p>':'')+'<div class="siteLines">'+
  (phone?onsiteLink(phone):'')+(l.extraPhone?onsiteLink(l.extraPhone):'')+
  (!onsitePhones(l)?btn('editContact',k,ico('phone',14)+'Указать телефон','txt link'):'')+
  (mail||message?'<div class="siteDigital">'+[message,mail].filter(Boolean).join('')+'</div>':'')+'</div></div>'
}
function siteAddressBlock(l){
 let key=l.id;
 return '<div class="block siteAddress">'+lineTitle('Адрес',ib('editAddress',key,'pencil','Изменить адрес'))+
 '<p class="bodytext">'+esc([countryName(l.country),l.city,l.address].filter(Boolean).join(', '))+'</p>'+
 (!l.address?btn('editAddress',key,'Добавить улицу и дом','txt link'):'')+
 '<div class="gps">'+ico('map-pin',15)+gpsLabel(l)+(l.lat!=null?' · '+esc(l.lat)+', '+esc(l.lng):'')+'</div><div class="actions">'+
 (!['orders','planning','contracts'].includes(view)&&l.lat!=null?btn('openMap',l.id,ico('map',14)+'На карте','btn'):'')+
 (l.exact?btn('editGPS',key,'Изменить GPS','txt link')+'<a class="btn" rel="noreferrer" target="_blank" href="https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(l.lat+','+l.lng)+'">Маршрут '+ico('arrow-up-right',14)+'</a>':btn('editGPS',key,'Указать точку','txt link'))+'</div></div>'
}
function detailPanel(){
let {type,id:key}=picked, loc=type==='loc',item=entity(type,key);if(!item)return '';
let logRows=db.events.filter(e=>e.type===type&&e.id===key),a=ag(item.agent),history=logRows.length?'<details><summary>История изменений · '+logRows.length+'</summary>'+historyRows(logRows)+'</details>':'';
let inner='';
if(loc){
let l=item;
inner='<div class="detailTitle">'+ico(iconFor(l),21)+'<h2 translate="no">'+esc(l.name)+'</h2></div>'+incidentPanel17(l)+(l.org?'<p class="subtitle" translate="no">'+esc(l.org)+'</p>':'')+'<div class="props">'+snip('Статус',btn('changeStatus',key,status(l.status)+ico('chevron-down',13),'propbtn'))+snip('Уровень',levelButton9(l,'propbtn'))+snip('Класс партнёра',modeButton11(l,'propbtn'))+snip('Помещение',roomButton13(l,'propbtn'))+snip('Базовая ставка',btn('rate',key,money(l.rate)+' / ч '+ico('pencil',12),'propbtn'))+snip('Агент',btn(a?'agent':'assign',a?.id||l.id,aginline(l.agent),'propbtn')+ib('assign',l.id,'chevron-down','Сменить агента','',13))+snip('На локации',onsitePhones(l)?onsiteLink(onsitePhone(l.phone)?l.phone:l.extraPhone):btn('editContact',l.id,ico('phone',13)+'Добавить номер','propbtn link'))+snip('Город',btn('city',JSON.stringify([l.country,l.city]),flag(l.country)+esc(l.city),'propbtn',countryName(l.country)))+snip('Вместимость',count(l.cap,'устройство','устройства','устройств'))+snip('Часы работы',esc(l.hours||'—'))+snip('Среда',({Indoor:'В помещении',Outdoor:'На улице',Mixed:'Смешанная'})[l.io]||'—')+'</div>'+
processBlock12(l)+contextBlock(l)+memoBlock(l)+siteContactBlock(l)+siteAddressBlock(l)+
'<div class="block">'+lineTitle('Категории L1 / L2')+(l.cats.map(i=>btn('ownCat',i,'<span><small>'+esc(TAX[i][0])+'</small><b>'+esc(TAX[i][1])+'</b>'+(l.collectionByL2?'<small>'+esc(modeText11(l,i))+'</small>':'')+'</span><span class="spacer"></span><span class="hourTag">'+money(priceFor(l,i))+'/ч</span>'+ico('chevron-right',14),'catlink')).join('')||btn('editLoc',key,'Указать категорию','txt link'))+'</div>'+
(l.note?'<div class="block">'+lineTitle('Заметки')+'<p class="bodytext" translate="no">'+esc(l.note)+'</p></div>':'')+history+(l.origin?'<p class="origin">Источник · '+esc(l.origin)+'</p>':'');
}else{
let a=item,r=portfolio(a.id),pairs=cats(r),g=r.filter(l=>l.status==='green'),y=r.filter(l=>l.status==='yellow');
inner='<div class="detailTitle">'+avatar(a.id,true)+'<h2 translate="no">'+esc(a.name)+'</h2></div><div class="props">'+snip('Регион',flag(a.country)+' '+esc(countryName(a.country)))+(a.phone?snip('Контакт',esc(a.phone)):'')+snip('Локации',sites(r.length)+' · '+places(cap(r)))+snip('Покрытие',L1(pairs).length+' L1 · '+pairs.length+' L2')+snip('Уже снимали',dotStatus('green')+sites(g.length)+' · '+places(cap(g)))+snip('Готовы',dotStatus('yellow')+sites(y.length))+'</div>'+
(a.note?'<p class="bodytext" translate="no">'+esc(a.note)+'</p>':'')+'<div class="actions">'+btn('agentMode',a.id,ico('list',14)+'Список','btn')+btn('agentMap',a.id,ico('map',14)+'Карта','btn')+btn('agentCats',a.id,ico('layers',14)+'Покрытие','btn')+'</div>'+
'<div class="block">'+lineTitle('Локации',ib('newForAgent',a.id,'plus','Добавить локацию агенту'))+btn('selectForAgent',a.id,ico('link',14)+'Закрепить из реестра','txt link')+(r.length?byFreq(r.map(l=>JSON.stringify([l.country,l.city]))).map(k=>{
 let [c,city]=JSON.parse(k),list=r.filter(l=>l.country===c&&l.city===city);return '<div class="agentCity">'+flag(c)+esc(city)+'<span class="qty">'+list.length+'</span></div>'+list.map(l=>btn('loc',l.id,dotStatus(l.status)+'<span class="clip" translate="no">'+esc(l.name)+'</span><span class="spacer"></span><span class="qty">'+l.cap+'</span>','minirow')).join('')}).join(''):empty('Пока нет локаций','Добавьте первую площадку или выберите её из реестра.',btn('newForAgent',a.id,'Добавить локацию','btn violet')) )+'</div>'+history;
}
return '<aside class="inspector"><div class="detop">'+ib('closePick','','x','Закрыть карточку')+'<span>'+(loc?'Локация':'Агент')+'</span><div class="spacer"></div>'+btn(loc?'editLoc':'editAgent',key,ico('pencil',14)+'Изменить','txt')+'</div><div class="detBody">'+inner+'</div></aside>'}
function choice(a,k,title,icon,check=false){return btn(a,k,(icon?ico(icon,15):'')+title+'<span class="spacer"></span>'+(check?ico('check',14):''),'choice')}
function error(msg){let el=$('.err');if(el){el.hidden=false;el.textContent=msg}else toast(msg);return false}
function siteFormAddress(d){
 const knownDistricts=uniq(db.locs.filter(l=>l.country===d.country&&l.city===d.city&&l.district).map(l=>l.district));
 const legacy=oldAddress(d);
 return '<section id="site-address" class="formblock">'+lineTitle('Адрес площадки')+'<div class="formgrid">'+
  field('Область / регион',inp('region',d.region,'Регион','maxlength="100"'))+
  field('Район',inp('district',d.district,'Район или округ','list="siteDistricts" maxlength="100"')+'<datalist id="siteDistricts">'+opts(knownDistricts)+'</datalist>')+
  field('Улица',inp('street',d.street,'Название улицы','maxlength="150"'))+
  field('Дом',inp('house',d.house,'Номер дома','maxlength="35"'))+
  field('Корпус / офис',inp('unit',d.unit,'Корпус или офис','maxlength="70"'))+
  field('Вход / подъезд',inp('entrance',d.entrance,'Вход или подъезд','maxlength="75"'))+
  field('Этаж',inp('floor',d.floor,'Этаж','maxlength="30"'))+
  field('Почтовый индекс',inp('postcode',d.postcode,'Индекс','maxlength="20"'))+
  field('Ориентир',inp('landmark',d.landmark,'Как найти вход','maxlength="240"'),'span2')+
  (legacy?field('Прежний адрес',inp('addressFree',legacy,'','maxlength="500"')+'<small>После переноса адреса в поля выше очистите эту строку.</small>','span2'):'')+
  '</div></section><div class="formblock">'+lineTitle('Координаты',btn('togglePicker','',ico('map-pin',14)+'<span>Указать на карте</span>','txt link','Выбрать точку на карте'))+
  '<div class="formgrid">'+field('Широта и долгота',inp('gps',d.lat==null?'':d.lat+', '+d.lng,'41.311, 69.279 или ссылка на карту','maxlength="1200"'),'span2')+
  '<div class="span2" id="pickarea" hidden><div id="pickmap"></div><p class="muted">Нажмите на здание или перетащите метку к нужному входу.</p></div><label class="checkline span2"><input type="checkbox" name="exact" '+(d.exact?'checked':'')+'>Точные координаты проверены</label></div></div>'
}
function siteFormContacts(d){
 const old=oldHandle(d);
 return '<section id="site-contacts" class="formblock">'+lineTitle('Ответственный на локации')+'<div class="formgrid">'+
  field('Имя и фамилия',inp('contact',d.contact,'Контакт на площадке','maxlength="120"'))+
  field('Должность',inp('role',d.role,'Роль в организации','maxlength="120"'))+
  field('Телефон ответственного',inp('phone',old?'':d.phone,'+998 90 000 00 00','type="tel" maxlength="40"'))+
  field('Дополнительный телефон',inp('extraPhone',d.extraPhone,'Другой номер','type="tel" maxlength="40"'))+
  field('Telegram',inp('telegram',old?'@'+old:d.telegram,'@username','maxlength="90"'))+
  field('Электронная почта',inp('email',d.email,'name@company.com','type="email" maxlength="254"'))+
  field('Юридическое лицо',inp('org',d.org,'Название организации','maxlength="180"'),'span2')+
  field('Заметки','<textarea name="note" rows="3" maxlength="3000">'+esc(d.note)+'</textarea>','span2')+
  '</div></section>'
}
function siteFormNav(where){
 const body=$('.dbody',menu);
 if(!body?.insertAdjacentHTML)return;
 const items=[['main','Основное'],['process','Процессы'],['context','Контекст'],['address','Адрес и GPS'],['contacts','Контакты']];
 body.insertAdjacentHTML('beforebegin','<nav class="siteNav" aria-label="Разделы локации">'+items.map(([k,label])=>'<button type="button" data-jump="'+k+'">'+label+'</button>').join('')+'</nav>');
 const nav=$('.siteNav',menu),buttons=$$('button',nav);
 function jump(k){
  const node=$('#site-'+k,body);
  if(!node)return;
  body.scrollTop=k==='main'?0:body.scrollTop+node.getBoundingClientRect().top-body.getBoundingClientRect().top-4;
  if(innerWidth>650)$(k==='context'?'[name=context]':k==='process'?(!edit.cats.length?'[name=catParent]':$('.processRow12',node)?'.processRow12 input':'[data-act=addProcess12]'):'input',node)?.focus({preventScroll:true});
  mark()
 }
 function mark(){
  const top=body.getBoundingClientRect().top;
  const atBottom=body.scrollTop>0&&body.scrollHeight-body.scrollTop-body.clientHeight<=3;
  const key=atBottom?'contacts':items.reduce((prev,[k])=>$('#site-'+k,body).getBoundingClientRect().top-top<36?k:prev,'main');
  for(const b of buttons)b.classList.toggle('on',b.dataset.jump===key)
 }
 for(const b of buttons)b.addEventListener('click',()=>jump(b.dataset.jump));
 body.addEventListener('scroll',mark,{passive:true});
 if(items.some(([k])=>k===where))jump(where);else mark();
}
function storeLoc(key='',dir={},focusMap=false){
 const l=findLoc(key),a=ag(dir.agent||f.agent), d=l||{name:'',country:dir.country||f.country||a?.country||'UZ',agent:dir.agent??a?.id??'',status:'',city:dir.city??f.city??'',district:f.district||'',cats:f.l2!==''?[Number(f.l2)]:[],rate:3,rates:{},hours:'',io:'',exact:false,lat:null,lng:null};
 let [from,to]=(d.hours||'').split('–');
 modal('loc',l?'Изменить локацию':'Новая локация','<section id="site-main" class="formgrid">'+
 field('Название',inp('name',d.name,'Название заведения','required maxlength="130"'),'span2')+
 field('Страна',sel('country',countryChoices,d.country))+
 field('Город',inp('city',d.city,'Город','required list="towns" maxlength="90"')+'<datalist id="towns">'+opts(uniq(db.locs.filter(l=>l.country===d.country).map(l=>l.city)))+'</datalist>')+
 field('Агент',sel('agent',agOpts(),d.agent,'Без агента'))+
 field('Статус',sel('status',Object.entries(statusNames),d.status,l?undefined:'Выберите статус','required'))+
 '<span class="statusHelp5 span2">'+statusHelp5(d.status)+'</span>'+
 levelField9(d)+modeFields11(d)+roomFields13(d)+
 field('Вместимость, устройств',inp('cap',d.cap,'0','type="number" min="0" required step="1" max="99999"'))+
 field('Стоимость часа сбора, $',rateInput('rate',d.rate,'3,00',true))+
 field('Время работы','<span class="pair">'+inp('from',from,'','type="time"')+inp('to',to,'','type="time"')+'</span>')+
 field('Среда',sel('io',[['Indoor','В помещении'],['Outdoor','На улице'],['Mixed','Смешанная']],d.io,'Не указана'))+'</section>'+
 '<section id="site-process" class="formblock">'+lineTitle('Покрытие L1 / L2','Ставка категории, $/ч')+'<div id="currentCats"></div><div class="catadd">'+sel('catParent',L1(TAX.map((_,i)=>i)).sort(),f.l1,'Выберите L1')+sel('catChild',[],'','Выберите L2','disabled')+'</div>'+field('Что снимаем',inp('task',d.task,'Общее описание работ','maxlength="600"'))+processEditor12(d)+'</section>'+
 ctxEditor(d,false)+siteFormAddress(d)+siteFormContacts(d),l?'Сохранить':'Создать локацию',true);
 edit={id:key,cats:[...d.cats],rates:{...d.rates}};catFields();siteFormNav(focusMap);if(focusMap===true)togglePicker();
 const form=$('#modal',menu);
 bindMode11(form);bindRoom13(form);
 form?.elements?.level?.addEventListener('change',e=>{$('#levelHint9',menu).textContent=levelHint9(e.target.value)});
 form?.elements?.city?.addEventListener('input',()=>{
  $('#siteDistricts',menu).innerHTML=opts(uniq(db.locs.filter(x=>x.country===form.elements.country.value&&fold(x.city)===fold(form.elements.city.value)&&x.district).map(x=>x.district)))
 });
}
