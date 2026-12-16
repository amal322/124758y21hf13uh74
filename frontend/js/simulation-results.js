function simSupply17(ctx,v,r){
 const m=r.formats,w=r.wanted,d=r.daily,countPeople=r.crew;
 const people=r.roster;
 const bar=(label,need,have,caption)=>{
  const pct=have?100*Math.min(1,need/have):need?100:0;
  return '<div class="simBar17"><span>'+label+'</span><b class="'+(need>have?'simWarn':'')+'">'+number(need)+' / '+number(have)+'</b><div><i style="width:'+pct+'%;background:'+(need>have?'#deaa70':'#8e92f5')+'"></i></div><small>'+caption+'</small></div>'
 };
 const resources='<div class="simStock17">'+bar('Операторы',countPeople,people,'На смену · минимум по графику HR')+
  bar('Устройства',r.fleet,ctx.run.cfg.devices,'На смену · парк')+
  bar('Автономные точки',d.selfSites,m.a.sites,d.auto+' устр. · '+m.a.slots+' мест')+
  bar('С дежурством',d.staySites,m.b.sites,d.supervised+' устр. · '+m.b.slots+' мест')+'</div>';
 const deadline=!r.deadline?'Выберите дедлайн для расчёта минимального состава.':
  !r.remaining?'Остаток не требует новых смен.':!w?'К сроку нет рабочих дней. Измените календарь.':
  'К сроку нужно '+simH15(r.must)+'/день. На смену '+
   [count(w.people,'оператор','оператора','операторов'),count(r.required,'устройство','устройства','устройств'),sites(w.sites)].join(' · ')+'.';
 const delta=w?[
  w.people>r.crew?'операторы +'+(w.people-r.crew):'',
  r.required>r.fleet?'устройства +'+(r.required-r.fleet):'',
  w.missingSelf?'автономные точки +'+w.missingSelf:'',
  w.missingStay?'точки с дежурством +'+w.missingStay:''
 ].filter(Boolean):[];
 const profile=r.periods.length>1?'<div class="simWindows18">'+r.periods.map(x=>'<div><b>Смена '+x.number+'</b><span>'+simClock18(x)+'</span><span>'+x.used+' устр. · '+sites(x.sites)+(x.gap?' <small class="simWarn">Не хватает ≈ '+x.gap+'</small>':'')+'</span><b>'+simH15(x.first)+'</b></div>').join('')+
  '</div><p>Первый полный день прогноза. Парк переходит между сменами. Один и тот же оператор может выполнять задания разных заказов в свободное время по графику HR.</p>':'';
 return simBox17('Ресурсы',resources+profile+
  '<div class="simAdvice17">'+ico('target',16)+'<span>'+deadline+(delta.length?'<b class="simWarn">Нужно добавить · '+delta.join(' · ')+'</b>':'')+'</span></div>'+
  '<p>На площадках задействовано до '+count(r.used,'работника','работников','работников')+' за смену. Выезды '+d.mobile+' · дежурства '+d.staying+'.</p>'+
  '<div class="simCheck">'+simButton15('check',ico('route',14)+(r.periods.length>1?'Проверить смены в первый день':'Проверить смену на команде'),'btn')+'<span data-check15></span></div>','Нужно / доступно')
}
function simDaysTable17(ctx,v,r){
 const total=Math.max(0,r.days-Number(!v.fromStart17&&!!ctx.pending)),pages=Math.ceil(total/7);
 if(!total)return simBox17('Рабочие дни','<p>Следующие смены не требуются.</p>');
 const page=Math.max(0,Math.min(ctx.offset,pages-1)),offset=7*page;
 const rows=[];
 for(let i=offset;i<Math.min(total,offset+7);i++){
  const date=simFinish15(r.date,v.week,i+1),gross=Math.min(r.dayRate,r.remaining-i*r.dayRate);
  let balance=gross;
  const slots=r.periods.map(x=>{
   const amount=Math.min(x.rate,balance);balance-=amount;
   return {...x,amount}
  }).filter(x=>x.amount>1e-8);
  const shifts=slots.length,cost=slots.reduce((n,x)=>n+x.pay+r.driveDay+v.fixed,0)+v.site*gross;
  const row='<span>'+dt(date)+'</span><span>'+shifts+'</span><span>'+simH15(gross)+'</span><span>'+simH15(gross*r.quality)+'</span><span>'+simH15(Math.max(0,r.remaining-(i+1)*r.dayRate))+'</span><span>'+simUSD15(v.site==null?null:cost)+'</span>';
  const detail=slots.map(x=>{
   const amount=x.amount,devices=Math.ceil(amount/x.productive-1e-8);
   return '<p>Смена '+x.number+' · '+simClock18(x)+' · '+r.crew+' оп. · '+devices+' устр. · '+simH15(amount)+' · '+simUSD15(v.site==null?null:x.pay+r.driveDay+v.fixed+amount*v.site)+'</p>'
  }).join('');
  rows.push('<details class="simDay17" '+(i===offset?'open':'')+'><summary class="simDayRow17 '+(r.deadline&&date>r.deadline?'simWarn':'')+'">'+row+'</summary>'+detail+'</details>')
 }
 const pager='<div class="simActions17">'+(page?simButton15('days','Назад','btn','Предыдущие дни',page-1):'')+
  '<span class="spacer"></span><span>'+(offset+1)+'–'+Math.min(total,offset+7)+' из '+total+'</span>'+
  (page+1<pages?simButton15('days','Далее','btn','Следующие дни',page+1):'')+'</div>';
 return simBox17('Распределение по дням','<div class="simGrid"><div><div class="simDayRow17 simHead"><span>День</span><span>Смен</span><span>Сбор</span><span>Приёмка</span><span>Остаток</span><span>Бюджет</span></div>'+
  rows.join('')+'</div></div>'+pager+'<p>Раскройте день, чтобы посмотреть смены. Сроки и расходы указаны для будущих смен.</p>',simH15(r.remaining))
}
function simHours17(ctx){
 const {run}=ctx,rows=[];
 for(let h=Math.floor(run.cfg.start/60);h<Math.ceil(run.cfg.end/60);h++){
  const from=h*60,to=from+60,ids=new Set();
  let active=0,recording=0;
  for(const j of run.jobs){
   if(['cancelled','issue'].includes(j.state))continue;
   for(const p of j.crew)if(p.depart<to&&Math.max(p.projectedFree??0,p.free,p.handoff18?.end??0)>from)ids.add(p.personId);
   const t=Math.max(0,Math.min(to,j.end)-Math.max(from,j.start));
   if(t>0){active+=j.devices;recording+=t*j.hours/(j.end-j.start)}
  }
  rows.push({h,staff:ids.size,active,recording})
 }
 const col=(n,max,c)=>'<span><i style="height:'+100*n/max+'%;background:'+c+'"></i></span>';
 const bars=rows.map(x=>'<div title="'+x.h+':00 · '+x.staff+' оп. · '+x.active+' устр. · '+simH15(x.recording)+'">'+
  col(x.staff,Math.max(1,ctx.planned.operators),'#76cdb0')+col(x.active,Math.max(1,ctx.planned.devices),'#9496ff')+'<small>'+x.h+'</small></div>').join('');
 return simBox17('Почасовая нагрузка','<div class="simLegend"><span><i style="background:#76cdb0"></i>Операторы</span><span><i style="background:#9496ff"></i>Устройства</span></div>'+
  '<div class="simBins17">'+bars+'</div><p>Доля задействованных операторов и устройств по часам в выбранном маршруте. Изменение калькулятора не меняет фактические назначения.</p>'+
  '<div class="simHours17">'+rows.map(x=>'<div><b>'+x.h+':00</b><span>'+x.staff+' оп.</span><span>'+x.active+' устр.</span><span>'+simH15(x.recording)+'</span></div>').join('')+'</div>','Смена '+(run.cfg.shift18||1)+' · '+dt(run.date))
}
function simRoutes18(ctx){
 if(!ctx.companion)return simHours17(ctx);
 return [ctx.run,ctx.companion].sort((a,b)=>a.cfg.start-b.cfg.start).map(run=>simHours17({run,planned:cost15(run)})).join('')
}
function simCompare17(ctx,v,r,ref){
 const table=(name,x,id,css,basis)=>{
  // A saved variant can become infeasible after an HR or location change.
  // Keep it available to open, fix, or remove.
  if(x?.error&&id)return '<div class="simRow"><span>'+simButton15('open',esc(name),'simOpen','Загрузить вариант · '+name,id)+
   '</span><span class="simWarn" style="grid-column:span 4">'+esc(x.error)+'</span>'+simButton15('delete',ico('trash-2',14),'ib','Удалить вариант · '+name,id)+'</div>';
  if(!x||x.error)return '';
  const label=esc(name)+'<small>'+count(x.periods.length,'смена','смены','смен')+' · '+x.crew+' оп. · '+x.fleet+' устр. · '+(basis==='net'?'принято':'собрано')+(x.calc.fromStart17?' · '+simH15(x.calc.volume17)+' с нуля':' · остаток')+'</small>';
  return '<div class="simRow '+css+'"><span>'+(id?simButton15('open',label,'simOpen','Загрузить вариант · '+name,id):label)+'</span><span>'+simH15(x.dayRate)+'</span>'+
  '<span class="'+(x.slack<0?'simWarn':'')+'">'+simEnd15(x)+'</span><span>'+simUSD15(x.total)+'</span><span>'+simUSD15(x.costPer)+'</span>'+
  (id?simButton15('delete',ico('trash-2',14),'ib','Удалить вариант · '+name,id):'')+'</div>'
 };
 return simBox17('Сравнение сценариев','<div class="simGrid"><div><div class="simRow simHead"><span>Вариант</span><span>В день</span><span>Финиш</span><span>Бюджет</span><span>$/прин. ч</span></div>'+
  table(ctx.history?'По факту':'По маршруту',ref,'','',v.basis)+table('Расчёт',r,'','simActive',v.basis)+
  ctx.saved.map(s=>table(s.name,simProject17(ctx,s.values),s.id,'',s.values.basis)).join('')+'</div></div>'+
  '<p>Выберите название сохранённого варианта, чтобы изменить копию.</p>',v.fromStart17?'Весь заказ':'По остатку')
}
function simResult15(ctx,v){
 const {demand:d,model:m,base,run}=ctx;
 const r=simProject17(ctx,v),ref=simProject17(ctx,{...base,...ctx.scope[v.fromStart17||0],fromStart17:v.fromStart17,volume17:v.volume17??d.target,basis:v.basis,deadline:v.deadline});
 if(r.error)return '<p class="simAttention" role="alert">'+esc(r.error)+'</p>'+simShift16(ctx);
 const kpi=(label,value,note,cls)=>'<div><small>'+label+'</small><b class="'+(cls||'')+'">'+value+'</b><small>'+note+'</small></div>';
 const finish=simEnd15(r);
 const budget=ref.total!=null&&r.total!=null?simRound15(r.total-ref.total):null;
 const delta=!budget?(v.fromStart17?'На '+simH15(v.volume17):'По текущему остатку'):(budget>0?'+':'−')+simUSD15(Math.abs(budget))+' к базе';
 const timing=!r.deadline?'Без дедлайна':!r.days?'Сбор не требуется':r.slack<0?'Позже на '+Math.abs(r.slack)+' раб. дн.':r.slack?'Запас '+r.slack+' раб. дн.':'Точно в срок';
 const top='<div class="simKpis">'+
  kpi('Завершение',finish,timing,r.slack<0||r.insufficient?'simWarn':'simGood')+
  kpi('Рабочие дни',number(r.days),count(r.shifts,'смена','смены','смен')+' · '+simH15(r.dayRate)+'/день')+
  kpi('Локации на смену',number(r.sites),r.gap?'Не хватает ≈ '+r.gap:'В базе '+(r.formats.a.sites+r.formats.b.sites),r.gap?'simWarn':'')+
  kpi('Бюджет проекта',simUSD15(r.total),delta,budget<0?'simGood':'')+'</div>';
 const warning=[];
 if(r.periods.some(x=>x.first>0&&x.formats.unknown))warning.push('Для части заказа не указан класс партнёра. Пока в расчёт включено сопровождение. Уточните класс в «Локациях».');
 else if(r.periods.some(x=>x.first>0&&x.formats.unchecked))warning.push('Часть площадок требует проверки. Их места исключены из доступных ресурсов.');
 if(r.periods.some(x=>x.first>0&&x.formats.per+1e-6<Math.min(v.per,x.hours)))warning.push('Темп ограничен выработкой по категориям и временем работы площадок.');
 if(r.insufficient)warning.push('Для запуска нужны дополнительные операторы. Прогноз условный.');
 if(r.deficit>.005)warning.push('До дедлайна не хватит '+simH15(r.deficit)+'.');
 if(v.goal>r.cap)warning.push('Цель выше доступной мощности.');
 if(r.periods.some(x=>v.per>x.hours))warning.push('Часы на устройство ограничены длительностью смены.');
 if(r.active>0&&r.active<r.fleet)warning.push('Команда обслужит '+r.active+' из '+r.fleet+' устройств. Для всего парка нужно '+r.full.people+' оп. за смену.');
 if(r.gap)warning.push('Для такого темпа нужны дополнительные площадки. Дата условная.');
 if(r.fleet>run.cfg.devices)warning.push('Дополнительных устройств вне парка — '+(r.fleet-run.cfg.devices)+'.');
 if(v.date<day()||v.date<(ctx.o.plan?.start||''))warning.push('Начало раньше текущей даты или старта заказа.');
 if(r.date!==v.date)warning.push('После начатой смены расчёт продолжается с '+dt(r.date)+'.');
 if(v.deadline!==ctx.due)warning.push('Срок варианта изменён. Срок заказа остаётся прежним.');
 if(r.remaining&&r.crew>r.roster)warning.push('Не хватает состава по HR. Проверьте комплектование.');
 if(run.cfg.maxHours16>0&&v.per>run.cfg.maxHours16)warning.push('В правилах лимит на устройство — '+simH15(run.cfg.maxHours16)+'.');
 if(run.cfg.budget16>0&&v.site!=null&&r.remaining&&r.periods.some(x=>x.first>0&&x.pay+r.driveDay+v.fixed+x.first*v.site>run.cfg.budget16+.005))warning.push('Прогноз выше лимита смены '+simUSD15(run.cfg.budget16)+'.');
 if(!v.fromStart17&&d.collected>d.accepted)warning.push('Собрано без зачёта '+simH15(d.collected-d.accepted)+'.');
 const quality=simBox17('Качество и резерв','<div class="simStock17">'+
  kpi('Зачтётся',simH15(r.netHours),'Приёмка '+simN15(v.yield)+'%')+
  kpi('Брак',simH15(r.need*(1-r.quality)),simN15(100-v.yield)+'% новых часов')+
  kpi('Резерв',m.found+' / '+m.reserve,'По маршруту',m.found<m.reserve?'simWarn':'')+
  kpi('Сбои',m.incidents,'В текущей смене')+'</div>',
  'Потери времени '+simN15(v.lost17)+'%');
 const chart='<div class="simViz17">'+simTrend17(r,ref)+simExpenses17(r)+'</div>';
 const notes=[...new Set([...warning,...ctx.warn])];
 const info=(notes.length?'<p class="simAttention">'+notes.map(esc).join(' ')+'</p>':'')+
  '<p class="simHint">Прогноз повторяет заданный рабочий день. Нагрузка учитывает дорогу, настройку и дежурство. Вместимость площадок оценена по каталогу на '+dt(run.date)+'. Оплата и пробег начисляются за каждую используемую смену. Брони других заказов и графики операторов учитываются при проверке маршрутов первого дня. Вариант не меняет заказ или назначения.</p>';
 const content=ctx.page==='days'?simDaysTable17(ctx,v,r):ctx.page==='hours'?simRoutes18(ctx):ctx.page==='compare'?simCompare17(ctx,v,r,ref):
  chart+simSupply17(ctx,v,r)+quality+simCompare17(ctx,v,r,ref);
 return top+content+simShift16(ctx,v.fromStart17)+info
}
function simCheck15(ctx,v){
 const r=simProject17(ctx,v);
 if(r.error||!r.days)return r.error||'Целевой объём уже закрыт.';
 if(!r.remaining)return 'Остаток уже назначен в текущей смене.';
 const date=simFinish15(r.date,v.week,1),{run}=ctx;
 // Scale the simulated first shift in the original category proportions.
 // Cumulative rounding keeps the exact requested total in hundredths.
 let o=ctx.o;
 if(v.fromStart17){
  const factor=(v.volume17??ctx.demand.target)/ctx.demand.target;
  let prefix=0,last=0;
  const lines=o.plan.lines.map(l=>{
   prefix+=l.target;
   const total=Math.round(prefix*factor*100),target=(total-last)/100;
   last=total;
   return {...l,target,collected:0,accepted:0}
  });
  o={...o,requirements:o.requirements.map((req,i)=>({...req,hours:lines[i].target})),plan:{...o.plan,lines}}
 }
 if(!date||date<day()||date<(o.plan?.start||'')||ctx.due&&date>ctx.due)return 'Первая смена вне оставшегося периода заказа.';
 const busy=typeof capacityRuns16==='function'?capacityRuns16():opRuns15();
 const pendingIds=new Set(ctx.pending?.runs?.map(t=>t.id));
 const prior=busy.filter(x=>x.orderId!==o.id||!v.fromStart17&&!pendingIds.has(x.id)&&
  (x.date!==date||v.shifts===1&&(x.cfg?.shift18||1)!==(run.cfg.shift18||1)));
 if(ctx.pending&&!v.fromStart17){
  // Close pending assignments in a simulation snapshot only. Their hours have
  // already reduced the remaining project target exactly once.
  for(const t of ctx.pending.runs)prior.push({...t,jobs:t.jobs.map(j=>opDone15(j)?j:{...j,state:'done',actual:j.hours})})
 }
 const messages=[],operators=new Set();
 let total=0,dayCost=0,dayDevices=0,asked=0;
 for(const slot of r.periods){
  asked+=slot.first;
  const h=simRound15(Math.min(slot.rate,asked-total));
  if(h<.009)continue;
  const assigned=new Set([run,ctx.companion].filter(t=>t&&(t.cfg.shift18||1)===slot.number).flatMap(t=>t.jobs.flatMap(j=>j.crew.map(x=>x.personId))));
  const cfg={...run.cfg,overrides16:[],team:[],...ctx.shifts18[slot.number-1],target:h,mix17:-1,duty17:0,
   start:slot.start,end:slot.end,shift18:slot.number};
  if(v.fromStart17||date!==day())delete cfg.startFrom16;
  const ledger=dispatchLedger15(o,date,prior,cfg);
  const available=roster15(date,cfg,ctx.team18(slot.number),ledger.busy,cfg.startFrom16||0);
  const free=p=>p.windows18?.reduce((n,x)=>n+x.end-x.at,0)??p.end-p.at;
  const crew=available.sort((a,b)=>free(b)-free(a)||+assigned.has(b.p.id)-+assigned.has(a.p.id)).slice(0,r.crew).map(x=>x.p);
  cfg.team=crew.map(p=>p.id);
  const result=dispatch15(o,date,cfg,crew,prior,{realOnly:true,devices:slot.active});
  const diff=Math.max(0,simRound15(h-result.hours)),notes=[];
  const trial={...result,orderId:o.id,date,cfg,events:[],approved16:true};
  if(typeof scheduleConflicts18==='function')notes.push(...scheduleConflicts18(trial,prior));
  const cost=cost15(trial);
  if(diff)notes.push('Дефицит '+simH15(diff)+'. '+(result.alerts?.[0]||'Проверьте доступные площадки.'));
  if(cfg.strictReserve16){
   const missing=result.jobs.reduce((n,j)=>n+Math.max(0,dispatchQuota15(j.status,cfg)-j.reserves.filter(b=>!b.blockers.length).length),0);
   if(missing)notes.push('Не хватает запасных площадок — '+missing+'.')
  }
  if(cost.unknown.length)notes.push('Оценка расходов неполная.');
  if(r.crew>crew.length)notes.push('Не все операторы доступны.');
  if(r.fleet>cfg.devices)notes.push('Дополнительные устройства не входят в текущий парк.');
  if(cfg.budget16>0&&cost.total>cfg.budget16)notes.push('Выше лимита '+simUSD15(cfg.budget16)+'.');
  messages.push(['','Первая смена','Вторая смена','Третья смена'][slot.number]+' · '+simClock18(slot)+' · '+count(crew.length,'оператор','оператора','операторов')+' по графику HR. Назначено в расчёте '+simH15(result.hours)+' из '+simH15(h)+'. '+
   (result.jobs.length?'По ставкам маршрута '+simUSD15(cost.total)+'. ':'')+(notes.length?notes.join(' '):'Для этой смены достаточно ресурсов.'));
  total+=result.hours;dayCost+=cost.total;dayDevices=Math.max(dayDevices,result.devices);
  for(const job of result.jobs)for(const p of job.crew)operators.add(p.personId);
  // Work committed in the morning must not be offered a second time.
  // The second route starts from real last stops, including other orders.
  prior.push(trial)
 }
 if(!messages.length)return 'Объём смены меньше 0,01 ч.';
 if(v.shifts>1)messages.push('За день · '+simH15(total)+' из '+simH15(asked)+' · '+count(operators.size,'оператор','оператора','операторов')+' без повторов · до '+dayDevices+' устр. одновременно · '+simUSD15(dayCost)+' по маршрутам.');
 return dt(date)+' · '+messages.join('\n')
}
let simContext15;
function scenario15(o,run){
 const ctx=simContext15=simBuild15(o,run),d=ctx.demand;
 const tabs=[['dash','Обзор','panels-top-left'],['days','По дням','calendar-days'],['hours','По часам','chart-column'],['compare','Сценарии','layers']];
 return '<div class="sim15" data-order="'+esc(o.id)+'"><div class="simPane"><div class="simMain17"><div class="simMeta">'+
  tabs.map(([id,label,icon])=>simButton15('tab',ico(icon,14)+label,'simPage17'+(id==='dash'?' selected':''),label,id)).join('')+
  '<span class="spacer"></span>'+simButton15('tools',ico('calculator',15)+'Калькулятор','btn simMobile17')+
  '</div><div class="simBase17"><span>Заказ <b>'+simH15(d.target)+'</b></span><span>Собрано <b>'+simH15(d.collected)+'</b></span><span>Принято <b>'+simH15(d.accepted)+'</b></span></div>'+
  '<div class="simOutput" aria-live="polite">'+simResult15(ctx,ctx.base)+'</div></div>'+
  '<div class="simEditor">'+simForm15(ctx.base,'Вариант '+(ctx.saved.length+1),ctx)+'</div></div></div>'
}
function simUpdate15(panel,ctx){
 const v=simRead15(panel),error=simIssue15(v);
 $('[data-amount17]',panel).hidden=!v.fromStart17;
 $('[data-next18]',panel).hidden=v.shifts!==2;
 $('[data-times18]',panel).textContent=error?'':simWindows18(v,ctx.run.cfg).map(simClock18).join(' · ');
 for(const [k,b] of [['addCrew17','crew'],['addFleet17','devices']]){
  $('[data-total17="'+k+'"]',panel).textContent=number((v[k]||0)+(v[b]||0))
 }
 $('[data-formats19]',panel).innerHTML=simModeCard19(ctx,v);
 for(const b of $$('[data-sim15="tab"]',panel))b.classList.toggle('selected',b.dataset.ref===ctx.page);
 $('.simOutput',panel).innerHTML=simResult15(ctx,v);
 const save=$('[data-sim15="save"]',panel);
 if(save)save.disabled=!!error;
 return v
}
document.addEventListener('input',e=>{
 const panel=e.target.closest?.('.sim15');
 if(panel&&e.target.name!=='label'&&panel.dataset.order===simContext15?.o.id){
  delete e.target.dataset.precise;
  if(e.target.name==='fromStart17'){
   const scope=simContext15.scope[+e.target.value];
   $('[name="spent"]',panel).value=scope.spent;
   $('[name="date"]',panel).value=scope.date
  }
  if(e.target.name==='shifts'){
   const ctx=simContext15,values=+e.target.value===2?simDefaults18(ctx):
    +e.target.value===3?{start18:0,shiftHours17:8}:{start18:ctx.run.cfg.start,shiftHours17:ctx.base.shiftHours17};
   for(const [k,n] of Object.entries(values)){
    const node=$('[name="'+k+'"]',panel);
    delete node.dataset.precise;
    if(k==='start18'||k==='next18')node.value=opClock15(n);
    else{node.value=String(simRound15(n)).replace('.',',');node.dataset.precise=n}
   }
  }
  simContext15.offset=0;
  simUpdate15(panel,simContext15)
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest?.('[data-sim15]'),ctx=simContext15;
 if(!el||!ctx)return;
 const panel=el.closest('.sim15'),key=el.dataset.sim15;
 if(!panel||panel.dataset.order!==ctx.o.id)return;
 const edit=$('.simEditor',panel),row=ctx.saved.find(s=>s.id===el.dataset.ref);
 const v=simRead15(panel);
 const ref=el.dataset.ref;
 if(key==='tools'){panel.classList.toggle('simTools17');return}
 if(key==='example'){
  $('[name="fromStart17"][value="1"]',panel).checked=true;
  $('[name="volume17"]',panel).value='10000';
  $('[name="deadline"]',panel).value='2027-03-23';
  $('[name="spent"]',panel).value=0;
  $('[name="date"]',panel).value=ctx.scope[1].date;
  ctx.offset=0;ctx.page='dash';$('.simOutput',panel).scrollTop=0;
  simUpdate15(panel,ctx);return
 }
 if(['step','deadline','tab','days'].includes(key)){
  if(key==='step'){
   const [k,n]=ref.split('|');
   $('[name="'+k+'"]',panel).value=Math.min(99999,Math.max(0,(v[k]||0)+Number(n)))
  }
  if(key==='deadline')$('[name="deadline"]',panel).value=ref;
  if(key==='tab'){ctx.page=ref;$('.simOutput',panel).scrollTop=0}
  ctx.offset=key==='days'?+ref:0;
  simUpdate15(panel,ctx);return
 }
 if(key==='check'){
  const check=()=>simCheck15(ctx,v);
  $('[data-check15]',panel).textContent=ctx.demo?withDemo15(check):check()
  return
 }
 if(key==='open'||key==='reset'){
  edit.innerHTML=simForm15(row?.values||ctx.base,row?'Копия · '+row.name:'Вариант '+(ctx.saved.length+1),ctx);
  ctx.offset=0;simUpdate15(panel,ctx);
  if(row)panel.classList.add('simTools17');
  return
 }
 if(!ctx.canSave||db!==ctx.store||!db.orders.some(x=>x.id===ctx.o.id))return;
 const persistRow=msg=>{
  persist();
  ctx.saved=simBuild15(ctx.o,ctx.run).saved;
  simUpdate15(panel,ctx);toast(storable?msg:'Изменения только в этой вкладке. Скачайте копию данных.')
 };
 if(key==='save'&&!simIssue15(v)){
  const input=$('[name="label"]',panel),name=input.value.trim();
  if(!name){input.focus();return toast('Введите название сценария.')}
  if(ctx.saved.some(x=>x.name.toLowerCase()===name.toLowerCase()))return toast('Укажите другое название варианта.');
  const start=ctx.scope[v.fromStart17];
  (db.scenarios15??=[]).push({id:id(),orderId:ctx.o.id,name,values:v,autoSpent:v.spent===start.spent,autoDate:v.date===start.date});
  persistRow('Сценарий сохранён');
  let seq=ctx.saved.length+1;
  while(ctx.saved.some(s=>s.name==='Вариант '+seq))seq++;
  input.value='Вариант '+seq
 }
 if(key==='delete'&&row)warningDialog12('Удалить сценарий «'+row.name+'»? План и назначения сохранятся.','Удалить',()=>{
  if(ctx.store!==db)return;
  db.scenarios15=db.scenarios15.filter(x=>x.id!==row.id);
  persistRow('Сценарий удалён')
 },'delete')
});

