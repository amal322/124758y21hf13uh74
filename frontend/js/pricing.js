function rateInput(name,value,hint,must=false){return inp(name,value??'',hint,'inputmode="decimal" maxlength="8" '+(must?'required':'')+' autocomplete="off"')}
function catRates(cats,rates,canDrop){
 return cats.map(i=>'<div class="existingCat"><span class="clip" title="'+esc(TAX[i].join(' / '))+'">'+esc(TAX[i][0])+'<span class="muted"> / </span><b>'+esc(TAX[i][1])+'</b></span><label class="priceEdit"><span>$</span>'+rateInput('r_'+i,rates[i],$('[name=rate]',menu).value||'3')+'</label>'+(canDrop?ib('dropCat',i,'x','Убрать категорию','',14):'')+'</div>').join('')
}
function catFields(){let parent=$('[name="catParent"]').value,child=$('[name="catChild"]');$('#currentCats').innerHTML=catRates(edit.cats,edit.rates,true);let pairs=TAX.map((a,i)=>[i,a[1]]).filter(([i])=>TAX[i][0]===parent&&!edit.cats.includes(i));child.innerHTML=opts(pairs,'',parent&&!pairs.length?'Все L2 добавлены':'Выберите L2');child.disabled=!pairs.length;processSync12();syncModeCats19(edit.cats)}
function gpsInput(v){
 if(!v)return [null,null];
 let s=String(v).trim();try{s=decodeURIComponent(s).trim()}catch{}
 const pair=(a,b)=>{
  const lat=Number(a.replace(',','.')),lng=Number(b.replace(',','.'));
  return Math.abs(lat)<=90&&Math.abs(lng)<=180?[lat,lng]:null
 };
 // Localized decimal commas require a space or semicolon between the coordinates.
 const manual=s.match(/^([+-]?\d{1,3}(?:[.,]\d+)?)\s*(?:;|\s)\s*([+-]?\d{1,3}(?:[.,]\d+)?)$/)||
  s.match(/^([+-]?\d{1,3}(?:\.\d+)?)\s*,\s*([+-]?\d{1,3}(?:\.\d+)?)$/);
 if(manual)return pair(manual[1],manual[2]);
 // The route link shown in the location card specifies an explicit destination.
 const dest=s.match(/[?&]destination=(-?\d{1,3}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)(?=[&#]|$)/i);
 if(dest)return pair(dest[1],dest[2]);
 const osm=s.match(/[?&]mlat=(-?[\d.]+)/i),osmLon=s.match(/[?&]mlon=(-?[\d.]+)/i);
 if(osm&&osmLon)return pair(osm[1],osmLon[1]);
 const osmHash=s.match(/#map=[\d.]+\/(-?[\d.]+)\/(-?[\d.]+)/);
 if(osmHash)return pair(osmHash[1],osmHash[2]);
 const y=s.match(/[?&](?:pt|query|q)=(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)(?=[^\d.]|$)/i)||
  s.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/i)||
  s.match(/(?:@|[?&](?:q|ll|query|pt|m)=|\/)(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)(?=[^\d.]|$)/i);
 if(!y)return null;
 const reverse=/(?:^|[./])(?:2gis|yandex|yango)\./i.test(s.split(/[?#]/)[0])&&!y[0].startsWith('@');
 return reverse?pair(y[2],y[1]):pair(y[1],y[2])
}
function siteFormError(k,message){
 const form=$('#modal');
 if(form?.elements?.[k])form.elements[k].focus();
 return error(message)
}
function statusHelp5(value){
 return value?dotStatus(value)+esc(statusHint[value]):'Выберите статус по информации агента или по факту съёмки.'
}
function saveLocation(d){
 if(!validLevel9(d))return siteFormError('level','Выберите рыночный уровень из списка.');
 if(!Object.hasOwn(statusNames,d.status))return siteFormError('status','Выберите статус локации.');
 let pricing=readPricing(d,edit.cats);if(!pricing)return;let old=findLoc(edit.id), coordinates=gpsInput(d.gps);if(!d.name||!d.city)return error('Укажите название и город.');if(!coordinates||d.exact&&!d.gps)return error('Нужны широта и долгота. Вставьте пару чисел или полную ссылку с координатами.');if((d.from||d.to)&&(!d.from||!d.to||d.from===d.to))return error('Укажите начало и конец рабочего дня.');if(!Number.isInteger(+d.cap)||+d.cap<0||+d.cap>99999)return error('Укажите целое число устройств.');
 const mode=readModes19(d,edit.cats,old);
 if(mode.error){
  if(mode.field!=='collectionHours')modeError19($('#modal'),mode);
  return siteFormError(mode.field,mode.error)
 }
 const extra=Object.fromEntries(extraLocFields.map(k=>[k,String(d[k]??'').trim()]));
 if(!addressFields.some(k=>Object.hasOwn(d,k)))extra.addressFree=d.address||'';
 d.address=siteAddress(extra);
 for(const k of ['phone','extraPhone'])if(d[k]&&d[k]!==old?.[k]&&!onsitePhone(d[k]))return siteFormError(k,'Проверьте '+(k==='phone'?'телефон ответственного':'дополнительный телефон')+'. Укажите от 5 до 15 цифр.');
 if(extra.email&&extra.email!==old?.email&&!/^[^\s@?&#]+@[^\s@?&#]+$/.test(extra.email))return siteFormError('email','Проверьте электронную почту.');
 if(extra.telegram){
  const tg=handleOf(extra.telegram);
  if(!tg&&extra.telegram!==old?.telegram)return siteFormError('telegram','Укажите имя Telegram в формате @username или ссылку t.me.');
  if(tg)extra.telegram='@'+tg;
 }
 const clash=db.locs.find(l=>l.id!==edit.id&&l.country===d.country&&fold(l.city)===fold(d.city)&&fold(l.name)===fold(d.name)&&(!l.address||!d.address||fold(l.address)===fold(d.address)));
 if(clash)return error('Такая площадка уже есть в этом городе. Для филиала укажите отдельное название или адрес.');
 if(old&&(old.country!==d.country||fold(old.city)!==fold(d.city))&&old.lat!==null&&coordinates[0]===old.lat&&coordinates[1]===old.lng)return error('Вы изменили город или страну. Обновите или удалите старые координаты.');
 let l={...old,...extra,...ctxDraftValues(d,old),id:old?.id||id(),name:d.name,org:d.org,city:d.city,country:d.country,address:d.address,agent:d.agent,status:d.status,level:d.level??old?.level??'',...pricing,cap:Number(d.cap),hours:d.from?d.from+'–'+d.to:'',cats:[...edit.cats],task:d.task,lat:coordinates[0],lng:coordinates[1],exact:!!d.exact,io:d.io,note:d.note,contact:d.contact,phone:d.phone,fav:old?.fav||false};
 applyModes19(l,mode);
 if(Object.hasOwn(d,'roomSize')){
  const room=readRoom13(d);
  if(room.error)return siteFormError(room.field,room.error);
  applyRoom13(l,room)
 }
 if(d.prPresent12==='1'){
  const parsed=processRead12(d,l.cats);
  if(parsed.error)return siteFormError(parsed.field,parsed.error);
  if(parsed.rows.length)l.processes=parsed.rows;else delete l.processes
 }
 if(!validProcesses12(l))return error('Проверьте процессы и их привязку к категориям L2.');
 if(!validContext(l))return error('Проверьте длину контекста и список гипотез.');
 if(old?.memo?.state==='draft'){
   const m=old.memo;
   l.memo={...m,site:memoSite(l),partner:(!m.partner||m.partner===old.org)?(l.org||'').trim():m.partner,
     scope:(!m.scope||m.scope===old.task)?(l.task||'').trim():m.scope}
 }
 if(old){if(old.agent!==l.agent)recordTransfer(old,l.agent);db.locs[db.locs.indexOf(old)]=l}else db.locs.unshift(l);
 if(old&&old.status==='red'&&l.status!=='red'&&incidentOpen17(l))l.incident17.closedAt=Date.now();
 let changes=old?Object.entries({name:'Название',org:'Организация',city:'Город',country:'Страна',address:'Адрес',status:'Статус',level:'Рыночный уровень',collection:'Класс партнёра',collectionByL2:'Класс партнёра по L2',roomSize:'Размер помещения',crew:'Наши операторы',rate:'Ставка',rates:'Ставки L1/L2',cap:'Вместимость',hours:'Часы работы',cats:'L1 / L2',task:'Что снимаем',processes:'Процессы за смену',context:'Контекст',ideas:'Гипотезы',lat:'GPS',lng:'GPS',exact:'GPS',io:'Среда',note:'Заметки',contact:'Контакт',phone:'Телефон',role:'Должность',extraPhone:'Дополнительный телефон',email:'Электронная почта',telegram:'Telegram'}).filter(([k])=>JSON.stringify(old[k]??'')!==JSON.stringify(l[k]??'')).map(([k,v])=>k==='status'?statusNames[old[k]]+' → '+statusNames[l[k]]:k==='level'?v+' · '+(levelLabel9(old)||'Не оценена')+' → '+(levelLabel9(l)||'Не оценена'):['collection','collectionByL2'].includes(k)?modeChanges19(old,l):['roomSize','crew'].includes(k)?'Выезд · '+(roomText13(old)||'Не указано')+' → '+(roomText13(l)||'Не указано'):k==='rate'?money(old[k])+' → '+money(l[k]):v):[];
 if(old&&permitState(old)==='yes'&&permitState(l)!=='yes')changes.push('Проверьте юридическое соглашение');
 if(!old||changes.length)log('loc',l.id,l.name,old?'Карточка обновлена':'Локация добавлена',old?uniq(changes).join(', '):[l.city,aname(l.agent),levelLabel9(l),modeLabel11(l),roomText13(l)].filter(Boolean).join(' · '));
 if(!old&&l.agent)log('agent',l.agent,aname(l.agent),'Локация закреплена',l.name);
 track();if(view!=='orders'||!old){if(!['list','map'].includes(view))view='list';if(!filtered().includes(l))f=blankFilters()}picked={type:'loc',id:l.id};mapFocus=l.id;groupRows=null;commit(old?'Изменения сохранены':'Локация создана',!old)
}
function storeAgent(key=''){let a=ag(key);modal('agent',a?'Изменить агента':'Новый агент','<div class="formgrid">'+field('Имя агента',inp('name',a?.name,'Имя и фамилия','required maxlength="90"'),'span2')+field('Основной регион',sel('country',countryChoices,a?.country||f.country||'UZ'))+field('Телефон или Telegram',inp('phone',a?.phone,'+998 или @username','maxlength="120"'))+field('Заметки','<textarea name="note" maxlength="2500">'+esc(a?.note||'')+'</textarea>','span2')+'</div>',a?'Сохранить':'Создать агента');edit={id:key}}
function saveAgent(d){let a=ag(edit.id);if(!d.name||db.agents.some(x=>x!==a&&fold(x.name)===fold(d.name)))return error('Укажите уникальное имя агента.');let n={id:a?.id||id(),name:d.name,country:d.country,phone:d.phone,note:d.note};if(a)Object.assign(a,n);else db.agents.push(n);log('agent',n.id,n.name,a?'Контакты обновлены':'Агент добавлен',countryName(n.country));track();if(!['list','map','cats','agents'].includes(view)){view='list';f=blankFilters()}mobileNav=false;picked={type:'agent',id:n.id};commit('Агент сохранён')}
function recordTransfer(l,to){
 let prev=l.agent;log('loc',l.id,l.name,'Агент изменён',aname(prev)+' → '+aname(to));if(prev)log('agent',prev,aname(prev),'Локация откреплена',l.name);if(to)log('agent',to,aname(to),'Локация закреплена',l.name)
}
function assignTo(keys=[],agent=null){
 let list=db.locs.filter(l=>agent===null?keys.includes(l.id):l.agent!==agent);
 if(!list.length)return toast('Доступных локаций нет');
 let fixed=agent!==null, body=fixed?inp('search','','Найти локацию','type="search" autocomplete="off" id="pickSearch"'):field('Новый агент',sel('target',agOpts(),list.length===1?list[0].agent:'','Без агента'));
 body+='<div class="transferList">'+list.map(l=>'<label class="transfer"><input type="checkbox" value="'+l.id+'" name="transfer" '+(!fixed?'checked':'')+'><span class="clip">'+esc(l.name)+'<small>'+esc(l.city)+' · '+esc(aname(l.agent))+'</small></span></label>').join('')+'</div><p class="muted">У выбранных площадок сменится агент. История назначений сохранится.</p>';
 modal('assign',fixed?'Закрепить за агентом · '+esc(aname(agent)):'Назначить агента',body,'Применить');edit={agent}
}
function assignSubmit(d,approved=false){let target=edit.agent??d.target,ls=$$('[name="transfer"]:checked',menu).map(el=>findLoc(el.value)).filter(l=>l&&l.agent!==target);if(!ls.length)return error('Выберите площадки и нового агента.');if(!target&&ls.length>1&&!approved)return askInline('Снять назначение с '+ls.length+' локаций?', 'Снять',()=>assignSubmit(d,true));for(let l of ls){recordTransfer(l,target);l.agent=target}
 if(picked?.type==='loc'&&!filtered().includes(findLoc(picked.id)))f.agent='';groupRows=null;commit('Обновлено · '+sites(ls.length))}
function dataDialog(){if(onServer23)return data23();modal('data','Данные на устройстве','<p class="bodytext">Исходные данные из «Поле» от 14 декабря 2026 года. Проверьте координаты перед выездом. Начальная стоимость часа сбора — $3.</p><p class="bodytext">'+(storable?'Изменения сохраняются в этом браузере. Для переноса на другое устройство скачайте копию со всеми записями.':'Хранилище браузера недоступно. Скачайте копию перед закрытием.')+'</p><p class="bodytext">Копия включает контакты, тексты договоров и данные о выплатах. Храните её в защищённом месте.</p><div class="datalinks">'+choice('export','','Скачать копию в JSON','download')+choice('import','registry','Обновить локации и агентов из JSON','map-pin')+choice('import','','Восстановить всю базу из JSON','upload')+choice('csv','','Локации в CSV · '+filtered().length,'file-spreadsheet')+'</div>','')}

function togglePicker(){
 const el=$('#pickmap'),area=$('#pickarea'),t=$('[data-act=togglePicker] span');
 if(picker){picker.destroy();picker=null;area.hidden=true;t.textContent='Указать на карте';return}
 let form=$('#modal').elements,pos=gpsInput(form.gps.value.trim())||[null,null];
 t.textContent='Свернуть карту';area.hidden=false;
 picker=startPicker(el,{lat:pos[0],lng:pos[1],country:form.country.value,city:form.city.value.trim(),onPick:(lat,lng)=>{
   form.gps.value=lat+', '+lng;form.exact.checked=false;inForm=true;$('.err').hidden=true;
 }});
 area.closest('.formblock').scrollIntoView({block:'start'});
}
function readPricing(d,cats,fail=error){
 const rate=readRate(d.rate),rates={};
 if(rate===null)return fail('Введите сумму от 0 до 99 999 $ с точностью до цента.', 'rate');
 for(const c of cats){
  const field='r_'+c,v=d[field];
  if(v==null||v==='')continue;
  const n=readRate(v);
  if(n===null)return fail('Проверьте ставку для '+TAX[c][1]+'.',field);
  rates[c]=n
 }
 return {rate,rates}
}
function closeInlineRate(refocus=true){
 const form=$('form.rate5');if(!form)return false;
 form.remove();
 if(refocus)form.trigger?.focus({preventScroll:true});
 return true
}
function rateForm(keys,el){
 const rows=keys.map(findLoc).filter(Boolean);
 if(!rows.length)return;
 const bulk=rows.length>1;
 const anchor=el?.closest('.multiBar,.prop,.locrow')||
  (bulk?$('.multiBar'):$$('.locrow').find(r=>r.dataset.key===rows[0].id)||$('.props [data-act=rate]')?.closest('.prop'));
 if(!anchor)return;
 const same=anchor.matches('.multiBar')?anchor.previousElementSibling:anchor.nextElementSibling;
 if(same?.matches('form.rate5')){closeInlineRate();return}
 closeInlineRate(false);
 const form=document.createElement('form');
 form.className='rate5';
 form.noValidate=true;
 form.setAttribute('aria-label','Стоимость часа сбора · '+(bulk?sites(rows.length):rows[0].name));
 form.trigger=anchor.querySelector('[data-act=rate],[data-act=rowmenu]');
 const base=uniq(rows.map(l=>l.rate)),cats=uniq(rows.flatMap(l=>l.cats));
 const decimal=n=>String(n).replace('.',',');
 function category(c){
  const affected=rows.filter(l=>l.cats.includes(c)),prices=uniq(affected.map(l=>l.rates[c]));
  const mixed=prices.length>1,v=mixed||prices[0]==null?'':decimal(prices[0]);
  const [parent,title]=TAX[c],defaults=uniq(affected.map(l=>l.rate));
  return '<div class="rate5line"><label><span>'+esc(parent)+' / <strong>'+esc(title)+'</strong>'+
   (bulk?' · '+sites(affected.length):'')+'</span>'+inp('r_'+c,v,'','inputmode="decimal" autocomplete="off" data-base="'+(defaults.length===1?decimal(defaults[0]):'Разные')+'" '+(mixed?'data-mixed':''))+'</label>'+
   '<button type="button" class="ib" data-inherit="r_'+c+'"'+tip('Вернуть базовую ставку · '+title)+'>'+ico('undo-2',14)+'</button></div>'
 }
 form.innerHTML='<label class="rate5base"><span>Базовая ставка, $/ч'+(bulk?' · '+sites(rows.length):'')+'</span>'+
  inp('rate',base.length===1?decimal(base[0]):'',base.length>1?'Разные':'3,00','inputmode="decimal" autocomplete="off"')+'</label>'+
  (cats.length?'<div class="rate5cats">'+cats.map(category).join('')+'</div>':'')+
  '<div class="rate5bottom"><span class="rate5hint">'+(bulk?'Меняются только указанные ставки.':cats.length?'Пустое поле категории наследует базовую ставку.':'')+'</span>'+
  '<span class="rate5error" role="alert" hidden></span><button type="button" class="txt" data-cancel>Отмена</button><button type="submit" class="btn violet">Сохранить</button></div>';
 const main=form.elements.rate;
 function refresh(){
  for(const input of $$('.rate5line input',form)){
   const mixed=input.hasAttribute('data-mixed');
   input.placeholder=mixed?'Разные':main.value.trim()||input.dataset.base;
   $('button',input.closest('.rate5line')).disabled=!mixed&&!input.value
  }
  $('.rate5error',form).hidden=true;
  $$('[aria-invalid]',form).forEach(i=>i.removeAttribute('aria-invalid'))
 }
 function fail(text,key){
  const msg=$('.rate5error',form);msg.textContent=text;msg.hidden=false;
  const input=form.elements[key];input.setAttribute('aria-invalid','true');input.focus();input.select();
  return false
 }
 form.addEventListener('input',e=>{form.dirty5=true;clearCheck5();e.target.removeAttribute('data-mixed');refresh()});
 form.addEventListener('click',e=>{
  if(e.target.closest('[data-cancel]'))return dismissRate12();
  const reset=e.target.closest('[data-inherit]');
  if(!reset)return;
  const input=form.elements[reset.dataset.inherit];
  form.dirty5=true;clearCheck5();input.value='';input.removeAttribute('data-mixed');refresh();input.focus()
 });
 form.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!e.repeat&&!clearCheck5())dismissRate12()}
 });
 form.addEventListener('submit',e=>{
  e.preventDefault();e.stopPropagation();
  const data={};
  for(const input of $$('input:not([data-mixed])',form))data[input.name]=input.value.trim();
  if(base.length===1&&data.rate==='')return fail('Введите базовую ставку.','rate');
  rateSubmit(data,keys,fail)
 });
 if(anchor.matches('.multiBar'))anchor.before(form);else anchor.after(form);
 refresh();main.focus({preventScroll:true});main.select();
 form.scrollIntoView({block:'nearest',inline:'nearest'})
}
function rateSubmit(d,keys=edit.keys,fail=error){
 const ls=keys.map(findLoc).filter(Boolean),updates=[];
 if(!ls.length)return;
 // Validate the entire selection before updating any of its locations.
 for(const l of ls){
  const fields={...d};
  if(ls.length>1){
   if(fields.rate==='')fields.rate=l.rate;
   for(const c of l.cats)if(!Object.hasOwn(fields,'r_'+c))fields['r_'+c]=l.rates[c]
  }
  const p=readPricing(fields,l.cats,fail);
  if(!p)return;
  updates.push([l,p])
 }
 for(const [l,p] of updates){
  const notes=[];
  if(l.rate!==p.rate)notes.push(money(l.rate)+' → '+money(p.rate));
  for(const c of l.cats)if(l.rates[c]!==p.rates[c])notes.push(TAX[c][1]+' · '+(p.rates[c]==null?'базовая':money(p.rates[c])));
  l.rates=p.rates;l.rate=p.rate;
  if(notes.length)log('loc',l.id,l.name,'Стоимость часа изменена',notes.join(', '))
 }
 if(f.max!==''&&ls.some(l=>!filtered().includes(l)))f.max='';
 commit('Ставка сохранена')
}
function chooseStatus(k,el){
 const l=k==='all'?null:findLoc(k);
 pop(el,Object.entries(statusNames).map(([s,t])=>choice('applyStatus',k+'|'+s,dotStatus(s)+'<span>'+t+'<small>'+esc(statusHint[s])+'</small></span>','',l?.status===s)).join(''),'statusMenu')
}
function applyStatus(k){
 const [key,next]=k.split('|'),rows=(key==='all'?[...checked]:[key]).map(findLoc);
 if(!Object.hasOwn(statusNames,next))return;
 for(let l of rows){if(l.status===next)continue;log('loc',l.id,l.name,'Статус изменён',statusNames[l.status]+' → '+statusNames[next]);if(l.status==='red'&&next!=='red'&&incidentOpen17(l))l.incident17.closedAt=Date.now();l.status=next}
 if(f.status&&f.status!==next)f.status='';
 commit('Статус обновлён · '+sites(rows.length))
}

