/* The five views share the same shift scope. Inbox-specific filters do
   not hide a shift in the timeline, personnel view or audit trail. */
const rvBtn22=(a,k,icon,label,c='txt',title='')=>btn(a,k,(icon?ico(icon,14):'')+'<span>'+esc(label)+'</span>',c,title||label);
const rvWords22={time:'clock-alert',marks:'clock',volume:'chart-no-axes-combined',reserve:'shield-alert',route:'route',telegram:'send-horizontal'};
function rvSelect22(key,label,options){
 const values=new Map(options.filter(v=>v[0]));
 if(f[key]&&!values.has(f[key]))values.set(f[key],'Нет в выборке');
 return '<select data-rv17="'+key+'" class="'+(f[key]?'on':'')+'" aria-label="'+esc(label)+'">'+opts([...values],f[key]||'',label)+'</select>'
}
function rvFilters22(m){
 const {feed}=m,all=[...feed.visits,...feed.events.map(x=>x.visit),...feed.items.map(x=>x.visit)],runs=all.map(v=>v.r);
 const people=feed.visits.flatMap(v=>v.j.crew.map(p=>[p.personId,p.name]));
 for(const ev of [...feed.events,...feed.items])if(ev.pid&&!ev.visit.j)people.push([ev.pid,rvWho17(ev.visit,ev.pid)]);
 const dates=uniq(runs.map(r=>r.date)).sort().reverse().map(d=>[d,dailyDate15(d,true)]);
 const scope=rvSelect22('reviewDate17','Все даты',dates)+rvSelect22('rvOrder17','Все заказы',all.map(v=>[v.r.orderId,v.order?.name||'Заказ']))+
 rvSelect22('rvShift18','Все смены',[['1','Смена 1'],['2','Смена 2']]);
 const signals=m.status==='signals',more=['rvSite17','rvPerson17','rvState17',...(signals?['rvKind22','rvSeverity22','rvOwner22']:[])];
 const n=more.filter(k=>f[k]).length;
 const adv=rvSelect22('rvSite17','Все локации',feed.visits.map(v=>[v.j.siteId,v.j.name]))+
  rvSelect22('rvPerson17','Все операторы',people)+rvSelect22('rvState17','Статус выезда',Object.entries(opStates15))+
  (signals?rvSelect22('rvKind22','Все типы',Object.entries(rvCategories22))+rvSelect22('rvSeverity22','Важность',[['bad','Критично'],['warn','Внимание']])+
   rvSelect22('rvOwner22','Ответственные',[['-','Не назначен'],...feed.items.map(x=>rvCase22(feed,x)).filter(x=>x.owner).map(x=>[x.owner,x.ownerName])]):'');
 const clear=rvCaseFields22.some(k=>f[k])||signals&&(rvSignalFields22.some(k=>f[k])||f.rvQuery22);
 return '<div class="rcFilter22">'+(signals?'<label>'+ico('search',14)+'<input id="rvQuery22" type="search" aria-label="Поиск по сигналам" placeholder="Сигнал, локация, сотрудник…" value="'+esc(f.rvQuery22)+'"></label>':'<span class="spacer"></span>')+
  scope+rvBtn22('rv22Filters','','sliders-horizontal','Фильтры'+(n?' · '+n:''),'btn'+(f.rvFilters22||n?' on':''))+
  (clear?ib('rv17Clear','','x','Сбросить фильтры','',14):'')+'</div>'+
 '<div class="rcAdvanced22" '+(!f.rvFilters22?'hidden':'')+'>'+adv+'</div>'
}
function rvSummaryUI22(m){
 const b=m.metrics,pct=b.plan?Math.min(100,Math.round(b.fact/b.plan*100)):0;
 const stat=(name,value,note,c='')=>'<div class="'+c+'"><small>'+name+'</small><b>'+value+'</b><span>'+note+'</span></div>';
 return '<div class="rcStats22">'+stat('Открытые сигналы',b.open,'Новые · '+b.fresh)+
 stat('Критические',b.critical,b.critical?'Требуют решения':'Нет открытых',b.critical?'red':'')+
 stat('Идёт запись',b.active,b.devices+' устр. на записи','mint')+
 stat('Выезды завершены',b.done+' <em>/ '+m.jobs.length+'</em>',count(b.team,'оператор','оператора','операторов'))+
 stat(f.rvPerson17?'Сбор бригад':'Собрано',hr7(b.fact)+' <em>/ '+hr7(b.plan)+'</em>',
 '<i class="rcBar22"><i style="width:'+pct+'%"></i></i>'+pct+'%','collect')+'</div>'
}
function rvNav22(m){
 const tabs=[['signals','inbox','Сигналы',m.signals.length],['team','users-round','Сотрудники',m.metrics.team],
 ['metrics','chart-no-axes-combined','План / факт',m.jobs.length],['events','history','Журнал',m.events.length],['decisions','message-square-check','Решения',m.decisions.length]];
 return '<div class="rcNav22">'+tabs.map(([key,icon,title,n])=>btn('rv17Tab',key,ico(icon,14)+esc(title)+'<span>'+n+'</span>','pill'+(m.status===key?' on':''),'','aria-pressed="'+(m.status===key)+'"')).join('')+'</div>'
}
function rvBadge22(x){
 return '<span class="rcBadge22 '+x.status+'"><i></i>'+rvSingle17[x.status]+'</span>'
}
const rvCaseIcon22=x=>'<i class="rcIcon22 '+(x.status==='resolved'?'closed':x.priority)+'">'+ico(x.status==='resolved'?'circle-check':rvWords22[x.category22]||'activity',16)+'</i>';
function rvRow22(x,m){
 const v=x.visit,who=x.ownerName|| (x.pid?rvWho17(v,x.pid):v.j?.crew[0]?.name);
 const caption=[v.j?.name||v.order?.name||'Смена',who].filter(Boolean).join(' · ');
 const selected=m.selected?.id===x.id;
 return btn('rv22Select',x.id,rvCaseIcon22(x)+'<span class="rcRowBody22"><b>'+esc(x.title)+'</b><span>'+esc(caption)+'</span>'+
  '<span class="rcMeta22">'+rvBadge22(x)+'<small>'+esc(rvCategories22[x.category22])+' · '+esc(shiftLabel18(v.r))+'</small></span></span>'+
  '<span class="rcWhen22">'+rvClock17(x.minute)+'<small>'+dt(v.r.date).slice(0,5)+'</small></span>',
 'rcRow22'+(selected?' sel':'')+(x.status==='new'?' fresh':''),x.title+' · '+caption,'aria-pressed="'+selected+'" aria-description="'+esc(x.text)+'"')
}
function rvInsight22(x){
 const {visit:v}=x,j=v.j,t=v.timings,e=x.event;
 if(!j)return '';
 const box=(a,b)=>'<div><small>'+a+'</small><b>'+b+'</b></div>';
 let cells='';
 if(x.category22==='reserve'&&Number.isInteger(e?.free)){
  cells=box('Освободилось',e.free+' устр.')+box('В резерве',e.moved+' устр.')+box('Без назначения',(e.free-e.moved)+' устр.')
 }else if(x.category22==='volume'){
  cells=box('План выезда',hr7(j.hours))+box('Факт',j.state==='done'?hr7(j.actual):'—')+
   box('Осталось',j.state==='done'?hr7(Math.max(0,lifeUnits8(j.hours)-lifeUnits8(j.actual))/100):'—')
 }else if(x.personal25){
  const s=t.legs.find(l=>l.p.personId===x.pid)?.setup25;
  cells=box('Начало настройки',rvClock17(s?.start))+box('Окончание',rvClock17(s?.end))+
    box('План → факт',(t.setupPlan??'—')+' → '+(s?.minutes??'—')+' мин')
 }else if(x.category22==='time'&&e&&['arrive','start'].includes(e.type)){
  const l=t.legs.find(l=>l.p.personId===e.personId),road=e.type==='arrive';
  const plan=road?l?.plan:t.setupPlan,actual=road?l?.road:t.setup;
  if(Number.isInteger(plan)&&Number.isInteger(actual))cells=box(road?'Дорога по плану':'Настройка по плану',plan+' мин')+box('Факт',actual+' мин')+box('Разница',(actual>plan?'+':'')+(actual-plan)+' мин')
 }
 if(!cells)cells=box('Устройства',number(j.devices))+box('План записи',hr7(j.hours))+box('Старт',rvClock17(v.base.start)+' → '+rvClock17(t.start));
 return '<div class="rcNumbers22">'+cells+'</div>'
}
function rvLog22(x){
 const list=x.visit.log||[];
 if(!list.length)return '';
 const ops=list.slice().sort((a,b)=>a.minute-b.minute);
 return '<section class="rcSection22"><h3>Ход выезда</h3><div class="rcPath22">'+ops.map(e=>{
  const name=rvWho17(x.visit,e.personId),ev=rvEvent17(e,x.visit.r,x.visit.j,x.visit.base,x.visit.timings);
  const elapsed=e.type==='setupEnd'&&x.visit.timings?.legs.find(l=>l.p.personId===e.personId)?.setup25?.minutes;
  return '<div class="'+(x.event===e?'focused':'')+'"><time>'+rvClock17(e.minute)+'</time><i></i><span>'+esc(ev.title)+
   (e.type==='done'?' · '+hr7(e.hours):Number.isInteger(elapsed)?' · '+elapsed+' мин':'')+'<small>'+esc(name)+' · '+rvSource22(e)+'</small></span>'+
   (ev.delay?'<b>+'+ev.delay+' мин</b>':Number.isInteger(ev.expected)?'<small>План '+rvClock17(ev.expected)+'</small>':'')+'</div>'
 }).join('')+'</div></section>'
}
function rvTrail22(h){
 return '<div class="rcTrail22"><div><b>'+esc(rvStatusText22[h.action])+'</b>'+(h.ownerName?' · '+esc(h.ownerName):'')+'</div><small>'+rvMoment22(h.at)+'</small>'+
  (h.note?'<p translate="no">'+esc(h.note)+'</p>':'')+'</div>'
}
function rvInspector22(x,m){
 const v=x.visit,j=v.j,closed=x.status==='resolved';
 const act=(a,icon,label,style='btn')=>rvBtn22(a,x.id,icon,label,style);
 const options=(closed?act('rv17Reopen','undo-2','Вернуть в работу'):((x.status==='new'||x.status==='seen')?act('rv17Ack','circle-dot','Взять в работу'):'')+
  act('rv22Resolve','check','Решить','btn violet'));
 const place=[dt(v.r.date),journalShift18(v.r),v.order?.name].filter(Boolean).join(' · ');
 const subtitle=j?[j.name,j.process].filter(Boolean).join(' · '):v.order?.name;
 const names=x.personal25?rvWho17(v,x.pid):j?.crew.map(l=>l.name).join(', ')||(x.pid?rvWho17(v,x.pid):'');
 const meta=(icon,k,txt)=>'<div class="rcLine22">'+ico(icon,14)+'<small>'+k+'</small><span>'+txt+'</span></div>';
 const fact=x.category22==='volume'&&x.text===('Собрано '+hr7(x.event?.hours||0)+' из '+hr7(j?.hours||0))?'':x.text;
 return '<article class="rcDetail22" aria-label="Детали сигнала"><div class="rcDetailHead22">'+
 '<div class="rcKicker22">'+ib('rv22Back','','chevron-left','К списку сигналов','rcBack22',15)+
 '<span class="'+x.priority+'">'+ico(x.priority==='bad'?'circle-alert':'triangle-alert',14)+(x.priority==='bad'?'Критично':'Внимание')+'</span>'+rvBadge22(x)+
 '<span class="spacer"></span>'+(x.status==='new'?ib('rv17Seen',x.id,'check-check','Отметить прочитанным','',15):'')+
 rvOpen17(v,j?'К выезду':'К смене')+'</div><h2>'+esc(x.title)+'</h2><p>'+esc(place)+'</p></div>'+
 '<div class="rcDetailBody22">'+
 (subtitle?meta('map-pin',j?'Локация':'Заказ',esc(subtitle)):'')+(names?meta('users-round',x.personal25?'Оператор':'Бригада',esc(names)):'')+
 meta('user-round','Ответственный',closed?esc(x.ownerName||'Не назначен'):act('rv22Assign',x.ownerName?'pencil':'user-round-plus',x.ownerName||'Назначить','txt link'))+
 rvInsight22(x)+(fact?'<p class="rcText22">'+esc(fact)+'</p>':'')+
 (!closed&&x.advice22?'<div class="rcAdvice22">'+ico('arrow-right',15)+'<span>'+esc(x.advice22)+'</span></div>':'')+
 '<div class="rcActions22">'+act('rv22Note','message-square-plus','Комментарий','txt')+'<span class="spacer"></span>'+options+'</div>'+
 (x.history.length?'<section class="rcSection22"><h3>Решения и комментарии</h3>'+x.history.map(rvTrail22).join('')+'</section>':'')+rvLog22(x)+'</div></article>'
}
function rvBlank22(m,title,text){
 const empty=!m.feed.visits.length&&!m.feed.items.length&&!m.feed.events.length;
 return '<div class="rvBlank17">'+ico('circle-check',27)+'<b>'+title+'</b><small>'+esc(empty?'Здесь появятся события запущенных смен и вечерней рассылки.':text)+'</small>'+
  (empty?rvBtn22('rv22Sample','','circle-play','Посмотреть пример','btn')+rvBtn22('go','planning','calendar-days','Все планы','txt link'):
   (rvCaseFields22.concat(rvSignalFields22,'rvQuery22').some(k=>f[k])?rvBtn22('rv17Clear','','x','Сбросить фильтры','txt link'):''))+'</div>'
}
function rvPane22(m){
 const {feed,list,selected,signals,jobs,events,decisions,status}=m,limit=f.rvLimit17||100;
 const more=rows=>rows.length>limit?btn('rv17More','','Показать ещё · '+(rows.length-limit),'txt link rvMore17'):'';
 if(status==='team')return rvTeam22(jobs,signals);
 if(status==='metrics')return jobs.length?'<div class="rvLegend17">План → факт. Личная настройка измеряется по отметкам каждого оператора. Подготовка бригады длится от последнего прибытия до запуска записи. Скорость рассчитана по плановому расстоянию. Прочерк означает, что замера нет.</div>'+
   jobs.slice(0,limit).map(rvVisit17).join('')+more(jobs):rvBlank22(m,'Выездов не найдено','Измените фильтр выездов.');
 if(status==='events')return events.length?events.slice(0,limit).map(rvTransaction17).join('')+more(events):rvBlank22(m,'Нет отметок','Попробуйте выбрать другую смену.');
 if(status==='decisions')return decisions.length?decisions.slice(0,limit).map(h=>'<article class="rcDecision22">'+
  '<div><b>'+esc(h.title)+'</b><small>'+esc([h.name,h.orderName,dt(h.date),'Смена '+h.shift].filter(Boolean).join(' · '))+'</small></div>'+
  rvTrail22(h)+(feed.items.some(x=>x.id===h.id)?rvBtn22('rv22Jump',h.id,'arrow-right','К сигналу','txt link'):'')+'</article>').join('')+more(decisions):
   rvBlank22(m,'Решений пока нет','Здесь сохраняются назначения, комментарии и решения по сигналам.');
 const groups=[['','Все'],['new','Новые'],['ack','В работе'],['resolved','Решены']];
 const line='<div class="rcCases22">'+groups.map(([key,label])=>btn('rv17Status',key,label,'txt'+(key===(f.rvCase17||'')?' on':''))).join('')+'<span class="spacer"></span>'+
 (list.some(x=>x.status==='new')?ib('rv17SeenAll','','check-check','Отметить прочитанными в выборке','',15):'')+'</div>';
 return '<div class="rcSplit22'+(f.rvPeek22?' peek':'')+'"><div class="rcInbox22">'+line+
 (list.length?'<div class="rcList22">'+list.slice(0,limit).map(x=>rvRow22(x,m)).join('')+more(list)+'</div>':
 rvBlank22(m,'Нет сигналов',signals.length?'Попробуйте изменить фильтры.':'Отклонений по этой выборке пока нет.'))+'</div>'+
 (selected?rvInspector22(selected,m):'<div class="rcDetail22 rcEmpty22">'+ico('inbox',28)+'<b>Нет выбранного сигнала</b></div>')+'</div>'
}
function rvContent17(feed){
 const m=rvModel22(feed),n=rvEnabled17(feed.prefs),demo=feed.prefs.fixture;
 const notice=demo?'Пример смены · изменения до перезагрузки':rvError17||(typeof tgStale15!=='undefined'&&tgStale15?'Смена изменилась в другой вкладке. Обновите страницу.':'')||(feed.prefs.temporary?'Изменения доступны только в этой вкладке.':'');
 const cls=demo?' demo':'';
 const headerLine='<div class="rcHead22"><h1>'+ico('git-pull-request',16)+'Reviews</h1>'+
  (demo?'<span class="rcDemo22">Пример смены</span>':'')+'<span class="spacer"></span>'+
  (demo?rvBtn22('rv22Real','','arrow-right-left','К моим сменам','txt'):rvBtn22('rv22Bell','',n?'bell-ring':'bell',n?'Включены':'Уведомления','btn'))+
  rvBtn22('rv22CSV','','download','CSV','btn','Скачать CSV')+ib('rv17Reload','','refresh-cw','Обновить','',14)+'</div>';
 return headerLine+rvNav22(m)+rvSummaryUI22(m)+rvFilters22(m)+
 (notice&&(!demo||rvError17)?'<div class="rcNotice22">'+esc(notice)+'</div>':'')+
 '<div class="rcContent22 '+m.status+'">'+rvPane22(m)+'</div>'+
 '<div class="rcFoot22'+cls+'"><span>'+ico(demo?'flask-conical':'clock',13)+(demo?'Пример до перезагрузки':('Время Ташкента · '+(n?'Уведомления включены':'Обновление каждые 30 с')))+'</span>'+
  '<span class="spacer"></span>'+(m.metrics.gap?'<span class="rcGap22">Дефицит · '+hr7(m.metrics.gap)+'</span>':'')+
  '<span>'+count(m.jobs.length,'выезд','выезда','выездов')+'</span></div>'
}
function reviewsPage17(){
 const feed=rvPageFeed17();
 rvMark17=rvContent17(feed);
 return '<div class="bodyScroll rvBody17 rvCenter22" id="reviews17">'+rvMark17+'</div>'
}
function rvPaint22(area,content,force){
 const positions=['.rcContent22','.rcList22','.rcDetail22','.rcNav22'].map(q=>{const n=area.querySelector?.(q);return [q,n?.scrollTop||0,n?.scrollLeft||0]});
 const active=document.activeElement,search=active?.id==='rvQuery22',field=active?.dataset?.rv17;
 const selection=search?[active.selectionStart,active.selectionEnd]:null;
 const y=area.scrollTop;
 area.innerHTML=content;rvMark17=content;
 if(search){
  const el=area.querySelector?.('#rvQuery22');el?.focus({preventScroll:true});el?.setSelectionRange(...selection)
 }else if(field&&/^[a-zA-Z0-9]+$/.test(field))area.querySelector?.('[data-rv17="'+field+'"]')?.focus({preventScroll:true});
 area.scrollTop=force?0:y;
 for(const [q,t,l] of positions){
  const n=area.querySelector?.(q);
  if(n&&(!force||q==='.rcNav22')){n.scrollTop=t;n.scrollLeft=l}
 }
}
function rvClear22(signalsOnly=false){
 for(const field of [...(signalsOnly?[]:rvCaseFields22),...rvSignalFields22,'rvQuery22','rvFocus17','rvLimit17','rvPeek22','rvMember22','rvFilters22'])delete f[field]
}
function rvActPage22(a,k,feed){
 let reset=true;
 if(a==='rv17Status')f.rvCase17=k;
 if(a==='rv17Tab'){f.rvTab17=k;delete f.rvMember22}
 if(a==='rv17Clear')rvClear22();
 if(a==='rv17More'){f.rvLimit17=(f.rvLimit17||100)+100;reset=false}
 const action={rv17Seen:'seen',rv17SeenAll:'seen',rv17Ack:'ack',rv17Resolve:'resolved',rv17Reopen:'reopen'}[a];
 if(action){
  const list=a==='rv17SeenAll'?rvModel22(feed).list.filter(x=>x.status==='new'):feed.items.filter(x=>x.id===k);
  const error=rvStore22(feed,list,action);
  if(error)return toast(error);
  if(a!=='rv17SeenAll')f.rvFocus17=k;
  reset=false
 }
 if(reset){delete f.rvFocus17;delete f.rvPeek22;delete f.rvLimit17}
 tabSave();reviewsPulse17(reset)
}
function rvDialog22(action,feed,raw){
 if($('#rvDialog22'))return;
 const bell=action==='bell',assign=action==='assign',resolve=action==='resolved',x=raw&&rvCase22(feed,raw);
 if(!bell&&!x)return toast('Сигнал уже не активен.');
 const title=bell?'Уведомления Reviews':assign?'Назначить ответственного':resolve?'Закрыть сигнал':'Добавить комментарий';
 const people=rvPeople22(feed);
 const enabled=rvEnabled17(feed.prefs);
 const choices=[['none','Выключены'],['all','Все новые сигналы'],['critical','Только критические']];
 const body=bell?
  '<p>Пока приложение открыто, браузер может сообщать о новых отклонениях. Имена сотрудников, локации и заказ в уведомление не попадут.</p>'+
  (rvSupported17()&&Notification.permission!=='denied'?'<label><span>Показывать уведомления</span><select name="level">'+opts(choices,enabled?feed.prefs.critical?'critical':'all':'none')+'</select></label>':
   '<p>Уведомления браузера недоступны. Сигналы остаются в Reviews.</p>'):
  '<p>'+esc([x.title,x.visit.j?.name,dt(x.visit.r.date)].filter(Boolean).join(' · '))+'</p>'+
  (assign?'<label><span>Сотрудник</span><select name="owner" required autofocus>'+opts(people.map(p=>[p.id,p.name+(p.position?' · '+p.position:'')]),x.owner,'Выберите сотрудника')+'</select></label>'+
    '<p>Назначение сохранится в Reviews. Сообщение в Telegram не отправляется.</p>':'')+
  '<label><span>'+(resolve?'Как решили проблему?':assign?'Комментарий, если нужен':'Комментарий')+'</span><textarea name="note" rows="4" maxlength="900" '+(assign?'':'required autofocus')+' placeholder="'+
  (resolve?'Что проверили и о чём договорились':'Запишите детали для разбора')+'"></textarea></label>'+
  (resolve?'<p>Закрытие сигнала сохранит решение. Данные смены и начисления останутся прежними.</p>':'');
 const dialog=document.createElement('dialog');
 dialog.id='rvDialog22';dialog.setAttribute('aria-labelledby','rvHeading22');
 dialog.innerHTML='<form><header><h2 id="rvHeading22">'+title+'</h2><button type="button" aria-label="Закрыть" class="ib">'+ico('x',16)+'</button></header>'+
  '<section>'+body+'<div role="alert"></div></section><footer><button type="button" class="btn">Отмена</button><span class="spacer"></span>'+
  '<button type="submit" class="btn violet">'+(assign?'Назначить':resolve?'Отметить решённым':'Сохранить')+'</button></footer></form>';
 document.body.append(dialog);
 const form=dialog.querySelector('form'),close=()=>{if(dialog.open)dialog.close();dialog.remove()};
 let dirty=false,done=false;
 const cancel=()=>{if(dirty)warningDialog12('Введённые данные будут потеряны.','Не сохранять',close,'discard');else close()};
 dialog.addEventListener('input',e=>{dirty=true;e.stopPropagation()});
 dialog.addEventListener('change',e=>{dirty=true;e.stopPropagation()});
 dialog.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('button[type="button"]'))cancel()});
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!e.repeat)cancel()}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()});
 form.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();
  if(done)return;
  const fail=message=>dialog.querySelector('[role=alert]').textContent=message;
  const current=rvPageFeed17();
  if(current.prefs!==feed.prefs)return fail('Сменилась база. Откройте сигнал заново.');
  if(bell){
   const level=form.elements.level?.value||'none';
   done=true;close();
   if(enabled&&current.prefs.critical&&level==='all'){
    for(const row of current.items)if(row.priority!=='bad'&&row.status==='new'){
     current.prefs.entries[row.id]={...current.prefs.entries[row.id],sent:true,at:Date.now()}
    }
   }
   current.prefs.critical=level==='critical';
   if(enabled!==(level!=='none'))await rvToggle17();
   else{rvSave17(current.prefs);reviewsPulse17(true)}
   return
  }
  const latest=current.items.find(v=>v.id===x.id);
  // The elapsed-minute counter advances while a decision is typed.
  const stableText=t=>String(t).replace(/· прошло \d+ мин\./,'· прошло … мин.');
  if(!latest||latest.status!==x.status||latest.title!==x.title||stableText(latest.text)!==stableText(x.text)||latest.at!==x.at||
    rvCase22(current,latest).history.length!==x.history.length)return fail('Сигнал изменился. Закройте окно и сверьте последние отметки.');
  const note=form.elements.note.value.trim();
  if(!assign&&!note)return fail('Опишите решение или добавьте комментарий.');
  const error=rvStore22(current,[latest],action,{owner:form.elements.owner?.value,note});
  if(error)return fail(error);
  done=true;close();f.rvFocus17=x.id;tabSave();reviewsPulse17();
  toast(current.prefs.temporary?'Запись доступна только в этой вкладке.':resolve?'Сигнал закрыт':assign?'Ответственный назначен':'Комментарий добавлен')
 });
 dialog.showModal()
}
function rvAction22(a,k){
 if(view!=='planning'||!f.opReviews)return;
 if(a==='rv22Sample'){rvSample22();return go('planning',{opReviews:true,demoReview17:true})}
 if(a==='rv22Real')return go('planning',{opReviews:true});
 const feed=rvPageFeed17();
 if(a==='rv22Bell'&&!feed.prefs.fixture)return rvDialog22('bell',feed);
 if(a==='rv22CSV'){
  const m=rvModel22(feed);
  return download('EGOX-Reviews-'+m.status+'-'+(f.reviewDate17||'all')+'.csv','text/csv;charset=utf-8',rvCsv22(m))
 }
 if(a==='rv22Assign'||a==='rv22Resolve'||a==='rv22Note')return rvDialog22(({rv22Assign:'assign',rv22Resolve:'resolved',rv22Note:'note'})[a],feed,feed.items.find(x=>x.id===k));
 if(a==='rv22Filters')f.rvFilters22=!f.rvFilters22;
 if(a==='rv22Member')f.rvMember22=f.rvMember22===k?'':k;
 if(a==='rv22Back')f.rvPeek22=false;
 if(a==='rv22Jump'){rvClear22();f.rvTab17='signals'}
 if(a==='rv22Select'||a==='rv22Jump'){f.rvFocus17=k;f.rvPeek22=true}
 tabSave();reviewsPulse17(a==='rv22Jump');
 if(a==='rv22Select'||a==='rv22Jump'){
  const detail=$('.rcDetail22');if(detail)detail.scrollTop=0;
  if(a==='rv22Jump')$('.rcRow22.sel')?.scrollIntoView?.({block:'nearest'})
 }
}
document.addEventListener('change',e=>{
 const key=e.target.dataset?.rv17;
 if(view!=='planning'||!f.opReviews||!['reviewDate17','rvOrder17','rvShift18','rvSite17','rvPerson17','rvState17',...rvSignalFields22].includes(key))return;
 f[key]=e.target.value;
 for(const v of ['rvPeek22','rvLimit17','rvFocus17','rvMember22'])delete f[v];
 tabSave();reviewsPulse17(true)
});
document.addEventListener('input',e=>{
 if(e.target.id!=='rvQuery22'||view!=='planning'||!f.opReviews)return;
 f.rvQuery22=e.target.value;delete f.rvPeek22;delete f.rvLimit17;delete f.rvFocus17;
 tabSave();reviewsPulse17(true)
});

