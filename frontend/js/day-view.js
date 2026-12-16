/* Day workspace — a single order, date and set of assignments drive every view. */
const opTabs15=[['gantt','Гант','chart-no-axes-gantt'],['list','Маршруты','route'],['board','Канбан','columns-3'],['fact','План / факт','chart-no-axes-combined'],['reserve','Резерв','shield-check'],['project','Заказ','package']];
function opSide15(){
 const sim=f.opSim||f.opTab==='scenario',sample=f.opDemo||f.demoReview17;
 return navItem13('night17Open','','moon','Вечерняя планёрка',null,!!f.opNight17||f.opTab==='night')+
  navItem13('rv17Open',sample?'demo':'','git-pull-request','Reviews',sample?withDemo15(()=>reviewsCount17()):reviewsCount17(),!!f.opReviews).replace('class="nc"','class="nc" data-rv17-count')+
  navItem13('op15Sim','','calculator','Симулятор',null,!!sim)+
  navItem13('logic15Open','','sliders-horizontal','Логика планирования',null,!!f.opLogic)+
  navItem13('op15Demo','','chart-gantt','Пример смены',null,!!f.opDemo&&!sim)
}
function opPickSim15(){
 const plans=planRows11().filter(x=>x.stage!=='done');
 return header('Симулятор',plans.length)+'<div class="bodyScroll opChoice15"><h2>Сравнить сценарии</h2><p>Выберите заказ для прогноза объёма, срока и стоимости. Расчёты не меняют его план.</p>'+
 plans.map(({o,t})=>btn('op15SimOrder',o.id,ico('package',16)+'<span class="clip" translate="no">'+esc(o.name)+'</span><span class="spacer"></span>'+hr7(t.remaining)+' в остатке'+ico('chevron-right',14),'opChoiceRow15')).join('')+
 btn('op15DemoSim','',ico('calculator',16)+'Пример смены<span class="spacer"></span>218 ч'+ico('chevron-right',14),'opChoiceRow15')+'</div>'
}
function opDemoPage15(){return withDemo15((o,r)=>opPage15(o,r))}
function simulatorHead19(o,demo){
 const fromPicker=f.simOrigin19==='picker';
 const back=fromPicker?ib('op15Sim','','chevron-left','Выбрать заказ', '',15):
   ib('op15BackSim','','chevron-left','Вернуться к плану','',15);
 return '<div class="opHead15 simHead19">'+back+ico('calculator',16)+'<b>Симулятор</b><span class="simSep19">/</span>'+
  '<span class="clip" title="'+esc(o.name)+'">'+esc(o.name)+'</span>'+(demo?'<span class="opTag15 sample">Демо</span>':'')+
  '<span class="spacer"></span>'+(fromPicker?'':btn('op15Sim','',ico('chevrons-up-down',14)+'Выбрать заказ','txt','Сменить заказ для расчёта'))+'</div>'
}
function opHead15(o,r,mode,saved,demo){
 if(mode==='scenario')return simulatorHead19(o,demo);
 const d=r.date;
 const dateSel=demo?'<span class="opMuted15">'+dt(d)+'</span>':
  '<div class="opDate15">'+ib('op15Day','-1','chevron-left','Предыдущий день','',14,d<=flowMin16(o)?'disabled':'')+
  '<input type="date" id="opDate15" aria-label="Дата смены" min="'+flowMin16(o)+'" max="'+o.plan.end+'" value="'+d+'">'+
  ib('op15Day','1','chevron-right','Следующий день','',14,d>=o.plan.end?'disabled':'')+'</div>';
 const options=demo?btn('op15Reset','',ico('rotate-ccw',14)+'Сначала','txt','Сбросить пример'):(
  (mode==='project'?ib('ordExport',o.id,'download','Выгрузить заказ в CSV'):'')+
  (r.jobs.length?ib('op15Export','','file-down','Скачать маршруты смены в CSV'):'')+
  ib('op15Tab','settings','settings-2','Параметры смены','opIcon15'+(mode==='settings'?' opOn15':''))+
  (saved?btn('op15Tab','live',ico('send',14)+(r.live&&liveScopes15.has(r.id)?'В эфире':'Telegram'),'btn '+(r.live?'opGreen15':'')):
    (mode==='night'?'':flowButtons16(o,r,mode))));
 const nav=opTabs15.filter(([k])=>!demo||k!=='project').map(([k,name,icon])=>btn('op15Tab',k,ico(icon,14)+name,'opTab15',name,'aria-pressed="'+(mode===k)+'"')).join('');
 return '<div class="opHead15">'+ib('pl11Home','','chevron-left','Все планы','',15)+'<b class="clip" translate="no">'+esc(o.name)+'</b>'+
  '<span class="opTag15'+(demo?' sample':'')+'">'+(demo?'Демо':saved?(r.jobs.every(opDone15)?'Завершена':'Запущена'):r.approved16?'Подтверждён':'Черновик')+'</span><span class="spacer"></span>'+dateSel+options+'</div>'+
  '<div class="opBar15">'+nav+'<div class="spacer"></div>'+btn('op15Tab','scenario',ico('calculator',14)+'Симулятор','opTab15','Открыть симулятор заказа')+'</div>'
}
function opKpis15(r){
 const s=opSummary15(r);
 const field=(name,value,note,key,css='')=>btn('op15Tab',key,'<span>'+name+'</span><b class="'+css+'">'+value+'</b><small>'+note+'</small>','opMetric15');
 return '<div class="opStats15">'+field('План смены',hr7(r.hours),r.unfilled?'Дефицит '+hr7(r.unfilled):sites(s.jobs.length),'list',r.unfilled?'opAmber15':'')+
 (r.approved16||r.forecast16?field('Цель смены',hr7(r.target),r.target?number(Math.round(r.hours/r.target*1000)/10)+'% в плане':'Нет остатка','fact'):field('Собрано',hr7(s.facts),'из '+hr7(s.planned)+' на старте','fact'))+
 field('Операторы',s.people+' <em>/ '+r.available+'</em>','на выезде / доступны','list')+
 field('Устройства',r.devices+' <em>/ '+r.cfg.devices+'</em>','на смене / в парке','list')+
 field('Резерв',s.reserve+' <em>/ '+s.needed+'</em>','проверено / нужно','reserve',s.reserve<s.needed?'opAmber15':'opGreen15')+
 field('Стоимость смены',opMoney15(s.cost.total),s.cost.unknown.length?'Неполная оценка':number(+s.cost.km.toFixed(1))+' км · '+hr7(+s.cost.operatorHours.toFixed(1))+' работы','scenario')+'</div>'
}
function opDemoStrip15(r){
 const e=r.events.find(e=>e.type==='issue'&&r.jobs.find(j=>j.id===e.jobId)?.siteId==='example0');
 const bakery=r.jobs.find(j=>j.siteId==='example0');
 const moved=r.jobs.filter(j=>j.fromJob===bakery?.id);
 if(e)return incidentStrip17(r,bakery);
 if(!e&&['recording','done','issue'].includes(bakery.state))return '<div class="opDemo15">Учебная смена · Чтобы проверить нехватку работников, запустите пример сначала.</div>';
 return '<div class="opDemo15">'+ico(e?'check-check':'circle-play',15)+
  (e?'<span><b>Пекарня «Зар» · '+bakery.devices+' из 20</b> · '+(moved.length?moved.map(j=>esc(j.crew[0].name)+' → '+esc(j.name)+' · '+j.devices+' устр., '+hr7(j.hours)).join(' · '):'Свободные устройства остались без назначения.')+'</span>':
  '<span><b>Учебная смена</b> · В пекарню вышли 15 работников из 20. Куда отправить 5 устройств?</span>')+
  '<div class="spacer"></div>'+(e?btn('op15Job',moved[0]?.id||bakery.id,(moved.length?'Открыть замену':'Открыть выезд')+ico('arrow-right',13),'txt link'):
  btn('op15ExampleIssue','','Разыграть сбой'+ico('arrow-right',13),'opPlay15'))+'</div>'
}
function opNotices15(o,r){
 const checks=r.jobs.flatMap(j=>opBlocked15(o,r,j).map(reason=>j.name+' · '+reason));
 const notes=uniq([...r.alerts,...checks,...(r.date<day()&&r.jobs.some(j=>!opDone15(j))?['Прошедшая смена. Проверьте, все ли отметки внесены.']:[])]);
 const latest=r.events.filter(e=>e.type==='issue').at(-1);
 if(!r.available&&r.target>0&&!r.jobs.length)return '';
 const change=latest&&!f.opDemo?'<div class="opChange15">'+ico('route',14)+'<b>Перенос · '+opClock15(latest.minute)+'</b> '+(latest.moved||0)+' из '+latest.free+' устр. · '+esc(latest.by||'')+' '+esc(latest.reason||'')+'</div>':'';
 return change+(notes.length?'<details class="opAlert15"><summary>'+ico('triangle-alert',14)+'<span class="clip">'+esc(notes[0])+'</span>'+(notes.length>1?'<small>Ещё '+(notes.length-1)+'</small>':'')+ico('chevron-down',13)+'</summary><div>'+notes.map(v=>'<p>'+esc(v)+'</p>').join('')+'</div></details>':'')
}
function opProject15(o,r){
 const rows=opRuns15().filter(t=>t.orderId===o.id).sort((a,b)=>a.date.localeCompare(b.date)||shiftNo18(a)-shiftNo18(b));
 const row=(t,c,v)=>btn('op15SavedDate',t.date+'|'+shiftNo18(t),'<b>'+dt(t.date)+' · '+shiftLabel18(t)+'</b><span>'+hr7(c.hours)+'</span><span>'+hr7(v.hours)+'</span><span>'+opMoney15(c.total)+'</span><span>'+opMoney15(v.total)+'</span>'+ico('chevron-right',13),'opLine15');
 return '<div class="planning9 opReview15"><div class="planningInner9"><h2 translate="no">'+esc(o.name)+'</h2>'+orderMeta9(o,true)+regOwner9(o)+
 (rows.length?'<section class="opArchive15"><h3>Смены заказа</h3><div class="opLine15 dim"><span>Дата</span><span>План</span><span>Факт</span><span>Бюджет</span><span>По факту</span></div>'+
 rows.map(t=>row(t,cost15(t),cost15(t,true))).join('')+'<p>Расходы по факту оцениваются по отметкам завершённых и сорванных выездов. Километраж расчётный.</p></section>':'')+
 orderLifecycle8(o,orderPlan7(o))+'</div></div>'
}
function opSettings15(o,r,saved){
 const locked=!!(saved||r.approved16),logic=logicCurrent15();
 const c=locked?r.cfg:{...r.cfg,...logic.values};
 const control=k=>{const [label,lo,hi,step]=opNumRules15[k];return field(label,inp(k,c[k],'','type="number" min="'+lo+'" max="'+hi+'" step="'+step+'" required'))};
 const input=(k,name)=>field(name,inp(k,opClock15(c[k]===1440?0:c[k]),'','type="time" required'));
 const grid=html=>'<div class="opGrid15">'+html+'</div>';
 const dow=(new Date(r.date+'T00:00Z').getUTCDay()+6)%7;
 return '<form class="opForm15" id="opCfg15" autocomplete="off"><div class="opRow15"><h2>Параметры смены</h2><span class="spacer"></span>'+dt(r.date)+'</div>'+
  (locked?'<p class="opAmber15">Параметры зафиксированы. До старта их можно изменить кнопкой «Изменить план».</p>':'')+
  '<div class="opRow15">'+btn('logic15Open','',ico('sliders-horizontal',14)+'Логика планирования','txt link')+'<span class="spacer"></span>Версия '+(locked?r.logicVersion||1:logic.version)+'</div>'+
  '<p>На работника '+c.setup+' мин · запас на зелёную '+c.greenReserve+', на жёлтую '+c.yellowReserve+'.'+(saved&&!locked&&r.logicVersion!==logic.version?' Смена сохранена с версией '+(r.logicVersion||1)+'. Новые правила применятся после пересчёта.':'')+'</p>'+
  '<fieldset '+(locked?'disabled':'')+'><h3>Время и объём</h3>'+
  grid(flowEnd16(o,r)+input('start','Начало, Ташкент')+input('end','Конец, Ташкент')+control('target')+control('devices')+control('yieldPct'))+
  '<p>При цели 0 система распределит оставшиеся часы. Устройства можно использовать повторно в следующую смену. Оператор доступен в свободные часы между заказами, включая время на дорогу.</p>'+
  '<div class="opRow15"><h3>Операторы</h3><span class="spacer"></span>'+(locked?'':btn('op15Tab','edit',ico('users-round',14)+'Назначить на локации','txt link'))+btn('hr10New','',ico('plus',14)+'Сотрудник','txt link')+'</div>'+
  '<div class="opCrewGrid15">'+operators20().map(p=>{
   const off=p.paused||!p.week.includes(dow)||p.capacity<=p.external;
   return '<label><input type="checkbox" name="team" value="'+esc(p.id)+'" '+(!c.team.length||c.team.includes(p.id)?'checked ':'')+(off?'disabled':'')+'><span>'+esc(p.name)+'<small>'+esc(off?'Нет в смене':(p.dispatch?.base||'Общая база')+' · '+opClock15(p.dispatch?.start??c.start)+'–'+opClock15(p.dispatch?.end??c.end))+'</small></span></label>'
  }).join('')+'</div><p>График, личная точка выезда и ставка задаются в HR. Внешняя нагрузка сокращает доступную смену.</p>'+
  field('Общая точка выезда для сотрудников без личной базы',sel('baseId',db.locs.filter(l=>l.lat!=null).map(l=>[l.id,l.name+' · '+gpsLabel(l)]),c.baseId,'Не указана'))+
  '<h3>Расходы</h3>'+grid(control('wage')+control('kmRate'))+
  '<p>Время в пути рассчитывается автоматически по координатам. Пробки и время возврата на базу не учтены. Ставка оператора используется, если в HR нет индивидуальной.</p></fieldset>'+
  '<div role="alert" class="opError15"></div><div class="opRow15">'+btn('op15Tab','gantt','К графику','txt')+'<span class="spacer"></span>'+
  (locked?'':'<button class="btn violet" type="submit">Пересчитать смену</button>')+'</div></form>'
}
function opLive15(o,r){
 const payload=opPayload15(o,r),on=r.live&&liveScopes15.has(r.id);
 const staff=uniq(r.jobs.flatMap(j=>j.crew.map(p=>p.personId))),ready=staff.filter(p=>telegramReady15(p)).length;
 const allowed=r.date===day()&&telegramReady15()&&staff.length===ready&&!payload.blocked.length&&r.jobs.some(j=>!opDone15(j));
 return '<div class="opForm15"><div class="opRow15">'+ico('send',19)+'<h2>Telegram</h2><span class="spacer"></span><span class="'+(on?'opGreen15':'opMuted15')+'">'+
  (on?'Автообновление включено':r.live?'Подтвердите возобновление':'Отправка выключена')+'</span></div>'+
 '<p>Каждый оператор отмечает выезд и прибытие'+(r.setup25?', затем начало и конец своей настройки':'')+'. Старший отправляет фото, отмечает старт и завершение записи. При нехватке работников он сообщает число свободных устройств.</p>'+
 '<h3>Получатели · '+ready+' из '+staff.length+'</h3>'+staff.map(k=>'<div class="opPair15">'+ico('user-round',15)+esc(db.people.find(p=>p.id===k)?.name||'Оператор удалён')+'<span class="spacer"></span>'+
 (telegramReady15(k)?'<span class="opGreen15">Привязан</span>':'<span class="opAmber15">Нет привязки</span>')+'</div>').join('')+
 '<div class="opRow15">'+btn('op15Connect','telegram',ico('plug',14)+'Настройки Telegram','txt link')+'</div>'+
 '<h3>Пересчёт по факту</h3><p>Время следующих выездов меняется при задержке. Для замены система проверяет резерв, остаток часов и занятость. '+
 (r.cfg.aiRoutes16===0?'Сравнение маршрутов моделью отключено в правилах смены.':integr8.llm?'Модель сравнивает допустимые варианты по обезличенным показателям. При сбое действует локальный расчёт.':'Работает локальный расчёт. Подключите OpenAI для выбора из проверенных маршрутов.')+'</p>'+
 btn('op15Connect','openai',ico('sparkles',14)+'Настроить модель','txt link')+
 (isTraining16()?'<p class="opAmber15">В учебной базе отправка отключена. Откройте выезд, чтобы отметить действия вручную.</p>':r.date!==day()?'<p class="opAmber15">Отправка доступна в день смены.</p>':'')+
 (payload.blocked.length?'<p class="opAmber15">До отправки проверьте задания. '+payload.blocked.map(esc).join(' · ')+'</p>':'')+
 '<p>Оставьте локальный сервис и вкладку EGOX открытыми. Фотографии Telegram доступны до отключения бота. «Старт» фиксирует время, устройства запускает оператор.</p>'+
 '<div class="opRow15">'+(r.live?btn('op15Stop','','Остановить отправку','btn opWarn15'):'')+'<span class="spacer"></span>'+
 btn('op15Publish','',ico('send',14)+(on?'Повторить отправку':r.live?'Возобновить':'Отправить смену'),'btn violet','',''+(allowed?'':'disabled'))+'</div></div>'
}
function opEmpty15(o,r){
 if(!r.target)return empty('Все часы распределены','Для выбранной смены не осталось свободного объёма. Проверьте план и фактический сбор в других сменах.',btn('op15Tab','project','К заказу','btn'),'calendar-range');
 if(!r.available&&r.target>0)return editAvailability18(o,r);
 const noPeople=!db.people.some(operator20),noCrew=!r.available;
 const title=noPeople?'Добавьте операторов':noCrew?'На эту дату нет свободных операторов':lifeTotals8(o).remaining?'Нет подходящих выездов':'Сбор завершён';
 return empty(title,noPeople?'Для расчёта нужны сотрудники, график и точки выезда из HR & Payroll.':noCrew?'Проверьте дату, график и занятость на других заказах.':'Проверьте остаток заказа, доступность площадок и параметры смены.',
 noPeople?btn('hr10New','',ico('plus',14)+'Добавить оператора','btn violet'):btn('op15Tab','settings',ico('settings-2',14)+'Параметры смены','btn'),'calendar-range')
}
function opPage15(o,fixture,provided){
 const demo=!!fixture,r=fixture||provided||opRun15(o),saved=!!opSaved15(o,r.date,shiftNo18(r)),mode=f.opTab==='edit'&&!isEditable16(o,r)?'gantt':f.opTab||'gantt';
 const job=r.jobs.find(x=>x.id===f.opJob);
 const main=['gantt','list','board','fact','reserve'].includes(mode);
 const body=mode==='shifts'&&!demo?shiftEditor18(o,r):mode==='night'&&!demo&&!saved?nightPage17(o,r):mode==='edit'?editPane16(o,r):mode==='scenario'?scenario15(o,r):mode==='project'&&!demo?(orderById7(o.id)?.plan?opProject15(o,r):flowProject16(o,r)):mode==='settings'&&!demo?opSettings15(o,r,saved):mode==='live'&&saved&&!demo?opLive15(o,r):
  r.jobs.length?timeline15(mode,r,o):opEmpty15(o,r);
 const warning=opSyncErrors15.get(r.id)||'';
 return '<section class="opPane15">'+opHead15(o,r,mode,saved,demo)+
  (!demo&&!['scenario','shifts'].includes(mode)?shiftControls18(o,r,mode):'')+
  '<div class="opSync15" id="opSyncMessage15" data-key="'+esc(r.id)+'" '+(!warning?'hidden':'')+'>'+esc(warning)+'</div>'+
  '<div class="opPlease15" id="op15Refresh" hidden>Поступили новые отметки. '+btn('op15Reload','','Обновить','txt link')+'</div>'+
  '<div class="opSplit15 '+(job&&main?'selected':'')+'"><div class="bodyScroll opScroll15">'+
  (!demo&&(main||mode==='edit')?flowStrip16(o,r,saved):'')+(main?opKpis15(r)+(demo?opDemoStrip15(r):'')+opNotices15(o,r):'')+body+'</div>'+
  (job&&main?opInspector15(o,r,job,saved,demo):'')+'</div></section>'
}
function opInspector15(o,r,j,saved,demo){
 const site=findLoc(j.siteId),events=r.events.filter(e=>e.jobId===j.id),errors=opBlocked15(o,r,j);
 const pair=(a,b)=>'<div class="opPair15"><span>'+a+'</span><span class="spacer"></span><b>'+b+'</b></div>';
 const at=opClock15;
 const phase=opStates15[j.state];
 const lead=j.crew[0],person=j.crew.find(p=>p.personId===f.opPerson)||lead;
 const next=opNext25(r,j,person.personId);
 const alt=person!==lead;
 const rehearsal=demo||isTraining16();
 const planned=({depart:person.depart,arrive:person.arrive,setupStart:j.start-j.setup,setupEnd:j.start,photo:j.start,start:j.start,done:j.end})[next];
 const clock=rehearsal?Math.max(planned??j.start,...events.filter(e=>e.personId===person.personId||next==='start').map(e=>e.minute)):opMinute15();
 const task=opPayload15(o,r).tasks.find(t=>t.id===j.id&&t.personId===person.personId);
 const options=j.crew.map((p,i)=>[p.personId,p.name+(i?' · помощник':' · старший')]);
 const setupRow=p=>{
  if(!r.setup25)return '';
  const stamp=type=>events.find(e=>e.personId===p.personId&&e.type===type)?.minute;
  const begin=stamp('setupStart'),end=stamp('setupEnd');
  const closed=opDone15(j)||j.state==='recording';
  if(begin===undefined)return closed&&stamp('arrive')!==undefined?'<small class="opAmber15">Нет отметок настройки</small>':'';
  const text=end!==undefined?at(begin)+'–'+at(end)+' · '+(end-begin)+' мин':at(begin)+(closed?' · нет завершения':' · в работе');
  return '<small class="'+(end!==undefined?'opGreen15':closed?'opAmber15':'')+'">Настройка · '+text+'</small>'
 };
 const unconfirmed=r.setup25&&next==='start'?j.crew.slice(1).filter(p=>opSetup25(r,j,p.personId)!==2):[];
 const form='<div class="opProof15" id="opControl15"><h4>Отметить за оператора</h4>'+
  (j.crew.length>1?sel('opWorker15',options,person.personId,undefined,'aria-label="Оператор"'):'')+
  '<div class="opRow15"><span>Время</span><input type="time" id="opClock15" value="'+at(clock??j.start)+'" aria-label="Время события"></div>'+
  (alt&&!next?'<p>Следующие этапы отмечает старший.</p>':
   (next==='done'?field('Собрано, ч',inp('opHours15',j.hours,'','type="number" min="0" step="0.01" max="'+j.hours+'"')):'')+
   (next==='photo'&&!rehearsal?'<input type="file" accept="image/jpeg,image/png,image/webp" id="opPhoto15" aria-label="Фотография площадки">':'')+
   (unconfirmed.length?'<p class="opAmber15">Настройку ещё не подтвердили — '+esc(unconfirmed.map(p=>p.name).join(', '))+'. После старта записи эти отметки ввести уже нельзя.</p>':'')+
   (next?btn('op15Mark',next,ico(next==='photo'?'camera':next==='start'?'play':'check',14)+({depart:'Выехал',arrive:'На месте',setupStart:'Начать настройку',setupEnd:'Завершить настройку',photo:rehearsal?'Подтвердить фото · демо':'Подтвердить фото',start:'Старт записи',done:'Завершить запись'})[next],'btn violet'):'')+
   (!alt&&j.state!=='recording'?'<details class="opIssue15"><summary>'+ico('triangle-alert',14)+'Проблема на площадке</summary>'+
    field('Свободных устройств',inp('opFree15',j.devices,'','type="number" min="1" max="'+j.devices+'" step="1"'))+
    field('Что случилось',inp('opNote15','','Причина, по желанию','maxlength="300"'))+
    btn('op15Mark','issue','Подобрать замену','btn opWarn15')+'</details>':''))+'</div>';
 return '<aside class="opDrawer15"><div class="opRow15"><span class="opMuted15">'+esc(phase)+'</span><span class="spacer"></span>'+ib('op15Close','','x','Закрыть выезд')+'</div>'+
  '<h2>'+dotStatus(j.state==='issue'?'red':j.status)+esc(j.name)+'</h2><p>'+esc(j.process)+' · '+esc(site?.city)+'</p>'+
  (site&&incidentOpen17(site)?incidentPanel17(site,true):'')+
  pair('Устройства',j.devices+(j.originalDevices?' из '+j.originalDevices:''))+
  pair('Сбор',hr7(j.hours)+' · '+opMoney15(Math.round(j.rate*j.hours*100)/100))+
  pair('Площадка',esc(roomSizes13[j.roomSize]||'Не указано'))+
  pair('Работники',esc(j.workers??'Уточнить'))+pair('Класс партнёра',esc(partnerJob28(j)))+
  pair('Настройка',at(j.start-j.setup)+'–'+at(j.start)+' · '+j.setup+' мин')+
  pair('Запись',at(j.start)+'–'+at(j.end))+
  '<h4>Маршрут</h4>'+j.crew.map((p,i)=>'<div class="opStop15"><b>'+esc(p.name)+(i?'':' · старший')+'</b><small>'+at(p.depart)+' · '+esc(p.from)+'</small><small>'+at(p.arrive)+' · '+esc(j.name)+' · такси '+(p.arrive-p.depart)+' мин · '+(p.unknown?'оценка':number(p.km)+' км')+'</small><small>'+at(p.projectedFree??p.free)+' · свободен</small>'+setupRow(p)+'</div>').join('')+
  (!demo&&site?.exact?'<a class="opGeo15" target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat='+site.lat+'&mlon='+site.lng+'#map=18/'+site.lat+'/'+site.lng+'">'+ico('map-pin',13)+esc(site.address||'Координаты площадки')+ico('arrow-up-right',13)+'</a>':'')+
  (!demo&&site?.phone?'<p>'+esc([site.contact,site.phone].filter(Boolean).join(' · '))+'</p>':'')+
  (errors.length?'<div class="opBlock15">'+errors.map(esc).join('<br>')+'</div>':'')+
  (opDone15(j)?'':!saved?(r.approved16?'<p>Отметки откроются после старта смены.</p>':btn('edit16Open',j.siteId,ico('pencil',14)+'Изменить назначение','btn')):!demo&&r.live?'<p>Отметки принимает Telegram.</p>':!rehearsal&&r.date>day()?'<p>Отметки откроются в день смены.</p>':!errors.length||j.state==='recording'?form:'')+
  (task&&!opDone15(j)?'<details class="opSampleTask15"><summary>'+ico('send',14)+'Задание в Telegram'+ico('chevron-down',13)+'</summary><pre>'+esc(task.text)+'</pre>'+(demo?'<small>Пример сообщения. Отправка отключена.</small>':'')+'</details>':'')+
  '<h4>Журнал</h4>'+events.map(e=>'<div class="opEvent15"><span>'+at(e.minute)+'</span><div>'+esc(opLabels15[e.type])+
   (e.type==='done'?' · '+hr7(e.hours):e.type==='issue'?' · перенос '+(e.moved||0)+' из '+e.free+' устр.':'')+
   (e.photo&&!rehearsal?btn('op15Photo',e.id,'Смотреть фото','txt link'):'')+'<small>'+esc(j.crew.find(c=>c.personId===e.personId)?.name)+' · '+(demo?'Демо':e.source==='telegram'?'Telegram':'Вручную')+'</small>'+
   (e.note?'<p translate="no">'+esc(e.note)+'</p>':'')+(e.reason?'<p>'+esc(e.reason)+'</p>':'')+'</div></div>').join('')+
  (!events.length?'<p>Отметок пока нет.</p>':'')+'<div id="opPhotoViewer15"></div>'+
  '<h4>Резерв · '+j.reserves.length+' из '+dispatchQuota15(j.status,r.cfg)+'</h4>'+
  j.reserves.map(v=>pair(esc(v.name),v.devices+' устр. · '+hr7(v.hours))).join('')+
  r.jobs.filter(x=>x.fromJob===j.id).map(v=>btn('op15Job',v.id,'Замена · '+esc(v.name)+ico('arrow-right',13),'txt link')).join('')+'</aside>'
}
function opExport15(o,r){
 const header=['Дата','Смена','Заказ','Оператор','Откуда','Куда','Следующая точка выезда','Процесс','Выезд','На месте','Запись','Конец','Освободится','Км','Устройства на площадке','Часы плана','Собрано','Резерв','Блокировки'];
 const rows=r.jobs.flatMap(j=>j.crew.map((p,i)=>[r.date,shiftLabel18(r),o.name,p.name,p.from,j.name,p.handoff18?.to||'',j.process,...[p.depart,p.arrive,j.start,j.end,p.handoff18?.end??p.free].map(opClock15),+(p.km+(p.handoff18?.km||0)).toFixed(2),...(i?['','','']:[j.devices,j.hours,j.actual]),j.reserves.map(b=>b.name).join(' / '),opBlocked15(o,r,j).join(' / ')]));
 const cell=v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+String(v??'').replaceAll('"','""')+'"';
 download('EGOX-Shift-'+r.date+'-'+shiftNo18(r)+'.csv','text/csv;charset=utf-8','\ufeff'+[header,...rows].map(row=>row.map(cell).join(';')).join('\r\n'))
}
function opRefreshUi15(reset=true){
 if(reset){f.opJob='';f.opPerson=''}
 render(reset)
}
function opSimulate15(o,r,site='example0'){
 const bakery=r.jobs.find(j=>j.siteId===site),pid=bakery?.crew[0].personId;
 if(!bakery||opDone15(bakery)||bakery.state==='recording'||bakery.devices<5)return;
 const apply=(personId,type,minute)=>opApply15(o,r,{scope:r.id,id:id(),source:'demo',...(type==='photo'?{photo:'sample'}:{}),personId,jobId:bakery.id,type,at:Date.parse(r.date+'T00:00:00+05:00')+minute*60000,minute,free:5,note:type==='issue'?'Вышли 15 работников из 20.':''});
 for(const p of bakery.crew){
  if(opPhase15(r,r.jobs.find(j=>j.id===bakery.id),p.personId)==='planned')apply(p.personId,'depart',p.depart);
  if(opPhase15(r,r.jobs.find(j=>j.id===bakery.id),p.personId)==='enroute')apply(p.personId,'arrive',p.arrive)
 }
 apply(pid,'issue',Math.max(bakery.crew[0].arrive,...r.events.filter(e=>e.jobId===bakery.id).map(e=>e.minute)));
 const updated=r.jobs.find(j=>j.id===bakery.id);
 if(r.setup25){
  const last=()=>Math.max(...r.events.filter(e=>e.jobId===updated.id).map(e=>e.minute));
  for(const p of updated.crew)if(opNext25(r,updated,p.personId)==='setupStart')apply(p.personId,'setupStart',Math.max(updated.start-updated.setup,last()));
  const end=Math.max(updated.start,last());
  for(const p of [...updated.crew].reverse())if(opNext25(r,updated,p.personId)==='setupEnd'){
   const quicker=p===updated.crew[1]&&end-last()>=5;
   apply(p.personId,'setupEnd',quicker?end-4:end)
  }
 }
 if(updated.state==='arrived')apply(pid,'photo',Math.max(updated.start,r.events.at(-1).minute));
 if(updated.state==='ready')apply(pid,'start',Math.max(updated.start,r.events.at(-1).minute))
}
async function opManual15(o,r,j,type,demo){
 const rehearsal=demo||isTraining16(),minute=dispatchClock15($('#opClock15')?.value);
 const data={id:id(),jobId:j.id,scope:r.id,personId:f.opPerson||j.crew[0].personId,source:demo?'demo':'manual',type,minute,at:Date.parse(r.date+'T00:00:00+05:00')+minute*60000};
 if(!Number.isInteger(minute)||minute>=1440)return toast('Укажите время события.');
 if(!rehearsal&&data.at>Date.now())return toast('Факт нельзя указать на будущее время.');
 if(type==='issue'){
  data.free=$('[name=opFree15]').valueAsNumber;data.note=$('[name=opNote15]').value.trim().slice(0,300)
 }
 if(type==='done')data.hours=$('[name=opHours15]').valueAsNumber;
 const file=$('#opPhoto15')?.files?.[0];
 if(type==='photo'){
  if(!rehearsal&&(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>6e6||!file.size))return toast('Прикрепите фото JPG, PNG или WebP до 6 МБ.');
  data.photo=rehearsal?'sample':'local-'+id()
 }
 const error=opEventError15(r,j,data);
 if(error)return toast(error);
 async function mark(){
  if(demo){
   withDemo15(()=>opApply15(o,r,data));return opRefreshUi15(false)
  }
  if(type==='photo'&&!rehearsal){
   try{
    const image=new Image(),url=URL.createObjectURL(file);image.src=url;
    try{await image.decode()}finally{URL.revokeObjectURL(url)}
    await opProof15(data.photo,file)
   }catch{return toast('Не удалось проверить или сохранить фото.')}
  }
  $('#op15Dirty')?.remove();
  await opRecord15(data)
 }
 if(['issue','done'].includes(type)&&!demo)return askInline(type==='done'?'Записать '+hr7(data.hours)+' в факт по заказу?':'Освободить '+data.free+' устр. и перестроить маршрут? Изменение попадёт в журнал смены.',type==='done'?'Записать факт':'Перенести',mark,'fact15');
 return mark()
}
async function opShowPhoto15(e){
 const node=$('#opPhotoViewer15');if(!node||!e?.photo)return;
 try{
  const local=e.source==='manual',data=local?await opProof15(e.photo):await telegramPhoto15(e.photo);
  if(!data)throw Error('Фото отсутствует в этом браузере.');
  const image=new Image();image.alt='Подтверждение настройки';image.src=local?URL.createObjectURL(data):data;
  if(local)image.onload=image.onerror=()=>URL.revokeObjectURL(image.src);
  node.replaceChildren(image)
 }catch(err){node.textContent=err.message}
}
function opConfigure15(form){
 const ctx=currentShift16(),{raw,o,r,p}=ctx;
 if(!o||!isEditable16(o,r)||view!=='planning'||f.opDemo)return;
 const d=r.date,formData=new FormData(form),c=clone(r.cfg);
 for(const k of Object.keys(opNumRules15))if(!Object.hasOwn(logicDefs15,k))c[k]=Number(formData.get(k));
 for(const k of ['start','end'])c[k]=dispatchClock15(formData.get(k));
 if(c.end===0)c.end=1440;
 c.baseId=formData.get('baseId')||'';
 const choices=$$('input[name=team]:enabled',form);c.team=formData.getAll('team');
 const err=$('.opError15',form);
 if(choices.length&&!c.team.length)return err.textContent='Выберите хотя бы одного доступного оператора.';
 if(c.team.length===choices.length)c.team=[];
 if(!opValidCfg15(c))return err.textContent='Проверьте параметры и время окончания. Смена должна завершиться в тот же день.';
 const limit=shiftLimits18(o,d,c);
 if(limit)return err.textContent=limit;
 const end=raw.plan?.end||approvalFor16(raw)?.end||formData.get('finish16');
 if(!lifeDate8(end)||end<d||raw.due&&end>raw.due)return err.textContent='Проверьте дату окончания сбора и срок заказа.';
 const base=opConfig15(raw),custom=['devices','wage','kmRate','yieldPct'].filter(k=>c[k]!==base[k]);
 if(!writeDraft16(ctx,c,end,custom))return err.textContent='Не удалось сохранить расчёт.';
 f.opTab='gantt';opRefreshUi15();toast('Расчёт обновлён. Проверьте план перед подтверждением.')
}
function opChangeDay15(o,value){
 const [date,n]=String(value).split('|');value=date;
 if(!o?.plan||!lifeDate8(value)||value<flowMin16(o)||value>o.plan.end)return toast('Дата вне периода заказа.');
 f.opDate=value;f.opShift18=n?+n:1;opDraft15=null;f.opTab=f.opTab==='night'&&!opSaved15(o,value,selectedShift18(o,value))?'night':'gantt';opRefreshUi15()
}
function opAction15(a,k,el){
 if(view!=='planning')return;
 if(a==='op15Demo'||a==='op15DemoSim')return go('planning',{opDemo:true,opTab:a==='op15Demo'?'gantt':'scenario',simOrigin19:a==='op15DemoSim'?'picker':''});
 const demo=!!f.opDemo;
 if(a==='op15Sim')return go('planning',{opSim:true});
 if(a==='op15SimOrder')return go('planning',{orderId:k,opTab:'scenario',simOrigin19:'picker'});
 if(a==='op15Reset'&&demo){opDemoDb15=null;rvTemp17.entries=Object.create(null);f.opTab='gantt';return opRefreshUi15()}
 if(a==='op15Connect'&&!demo)return go('connections',{provider:k});
 if(a==='op15BackSim'){
  f.opTab=opTabs15.some(([key])=>key===f.simOrigin19)?f.simOrigin19:'gantt';
  delete f.simOrigin19;return opRefreshUi15()
 }
 if(a==='op15Tab'){
  if(k==='scenario')f.simOrigin19=f.opTab||'gantt';
  else delete f.simOrigin19;
  f.opTab=k;if(k==='project')f.feasOpen15=f.orderId;return opRefreshUi15()
 }
 if(a==='op15Person'){f.opPerson=k;return opRefreshUi15(false)}
 if(a==='op15Job'){f.opJob=k;f.opPerson='';return opRefreshUi15(false)}
 if(a==='op15Close'||a==='op15Reload'){f.opJob='';f.opPerson='';return opRefreshUi15(false)}
 if(demo){
  if(a==='op15ExampleIssue'){withDemo15(opSimulate15);f.opTab='gantt';return opRefreshUi15()}
  if(a==='op15Mark'){
   const [o,r]=withDemo15((o,r)=>[o,r]);const j=r.jobs.find(v=>v.id===f.opJob);
   if(j)return opManual15(o,r,j,k,true)
  }
  return
 }
 const {o,r}=currentShift16();if(!o||!r)return;
 const saved=opSaved15(o,r.date,shiftNo18(r)),j=r.jobs.find(v=>v.id===f.opJob);
 if(a==='op15Day')return opChangeDay15(o,opPlus15(r.date,+k));
 if(a==='op15SavedDate')return opChangeDay15(o,k);
 if(a==='op15Export')return opExport15(o,r);
 if(!saved||opBusy15.has(r.id))return;
 if(a==='op15Mark'&&j&&!r.live)return opManual15(o,r,j,k,false);
 if(a==='op15Photo')return opShowPhoto15(r.events.find(v=>v.id===k));
 if(a==='op15Publish'&&isTraining16())return toast('Учебные задания не отправляются в Telegram.');
 if(a==='op15Publish')return askInline('Отправить операторам расписание, адреса, координаты и число устройств на '+dt(r.date)+' · '+shiftLabel18(r)+'? Бот будет передавать отметки и фотографии, а изменения маршрута будут отправляться автоматически.'+(integr8.llm&&r.cfg.aiRoutes16!==0?' При сбоях модель получит обезличенные числа для сравнения маршрутов.':''),'Отправить',()=>opPublish15(o,r),'publish15');
 if(a==='op15Stop')return askInline('Снять активные задания смены в Telegram и отключить новые отправки? Отметки в журнале сохранятся.','Остановить',()=>opPublish15(o,r,true),'stop15')
}
document.addEventListener('change',e=>{
 if(view!=='planning')return;
 if(e.target.id==='opDate15'){
  const date=e.target.value;e.target.value=e.target.defaultValue;
  return act('op15SavedDate',date,e.target)
 }
 if(e.target.name==='opWorker15'){const k=e.target.value;e.target.value=f.opPerson||e.target.options[0].value;act('op15Person',k,e.target)}
});
document.addEventListener('submit',e=>{if(e.target.id==='opCfg15'){e.preventDefault();opConfigure15(e.target)}});
document.addEventListener('input',e=>{
 if(view==='planning'&&e.target.name!=='opWorker15'&&e.target.closest?.('#opControl15,#opCfg15,#shForm18')&&!$('#op15Dirty'))e.target.insertAdjacentHTML('afterend','<i hidden id="op15Dirty"></i>')
});
function opGuard15(a,k,el){
 if(view!=='planning'||['op15Photo','op15Mark','op15Export','ordExport','logic15Reset','hr10Risk'].includes(a))return false;
 const dirty=$('#op15Dirty'),logic=$('#logicForm15');
 if(!dirty&&logic?.dataset.dirty!=='1')return false;
 if(a.startsWith('advice15'))return false;
 askInline('Выйти без сохранения изменений?','Не сохранять',()=>{
  dirty?.remove();if(logic)logic.dataset.dirty='0';
  act(a,k,el)
 });
 return true
}

