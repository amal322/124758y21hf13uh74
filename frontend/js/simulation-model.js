// Snapshot both shifts while the correct workspace (including demo) is active.
// The route identifies venues and tasks. Their live L2 classification is the
// same one used for dispatch, never the mix saved with a historical scenario.
function simCatalog19(o,run,companion,shifts){
 const lines=o.plan?.lines||o.requirements.map(r=>({target:r.hours}));
 const order={...o,plan:{...o.plan,lines:lines.map(l=>({...l,sites:l.sites||[]}))}};
 return shifts.map((cfg,k)=>{
  const source=[run,companion].find(t=>t&&(t.cfg.shift18||1)===k+1);
  const policy={...run.cfg,overrides16:[],...cfg,mix17:-1,duty17:0};
  return order.requirements.map((req,i)=>{
   const options=dispatchCandidates15(order,i,run.date,null,policy);
   const jobs=(source?.jobs||[]).filter(j=>j.line===i&&!['issue','cancelled'].includes(j.state));
   return options.filter(x=>!policy.greenOnly16||x.l.status==='green').map(x=>{
    const job=jobs.find(j=>j.siteId===x.l.id&&(j.l2==null||j.l2===x.p.l2)&&(!j.process||j.process===x.p.name));
    const plan=lines[i].sites?.find(t=>t.id===x.l.id);
    return {id:x.l.id,venue:x.l.name,l2:x.p.l2,cap:x.cap,crew:x.crew,per:x.per/100,mode:x.mode,partnerClass:partnerClass28(x.l,x.p.l2),
     ready:!x.blockers.length,windows:x.windows,rank:shiftPriority16(x),
     assigned:job?.hours||0,planned:plan?.hours||0,preferred:x.preferred}
   })
  })
 })
}
// Weight each line by the work still needed in that category. A bakery with
// five fallback venues must not outweigh a single workshop of equal volume.
function simFormats19(ctx,v,slot){
 const {o,model}=ctx,seen=new Map(),items=[],groups=[model.a,model.b].map(g=>({...g,sites:0,slots:0,operators:0}));
 const catalog=ctx.catalog19[slot.number-1]||ctx.catalog19[0];
 const lines=o.plan?.lines||o.requirements.map(r=>({target:r.hours}));
 let units=0,autonomous=0,total=0,unchecked=0,unknown=0;
 for(const [i,line] of lines.entries()){
  const net=v.basis==='net',held=ctx.pending?.lines?.[i]?.hours||0;
  const need=(line.target-((net?line.accepted:line.collected)??0))/(net?v.yield/100:1);
  const h=v.fromStart17?line.target*(v.volume17??ctx.demand.target)/ctx.demand.target:Math.max(0,need-held);
  if(!(h>1e-8))continue;
  const available=new Map();
  for(const x of catalog[i]){
   const window=Math.max(0,...x.windows.map(([from,to])=>Math.min(to,slot.end)-Math.max(from,slot.start)));
   if(!window)continue;
   const per=Math.min(x.per,window/60);
   const rank=[+!x.ready,+!x.assigned,x.rank,+!x.planned,+!x.preferred,-per*x.cap];
   const prev=available.get(x.id);
   if(!prev||dispatchCompare15(rank,prev.score)<0)available.set(x.id,{...x,per,score:rank})
  }
  const options=[...available.values()].sort((a,b)=>dispatchCompare15(a.score,b.score));
  // Several L2s can share a venue. Its assigned operation has precedence
  // over an alternative match on an earlier line of the same order.
  for(const x of options)if(x.ready&&(!seen.has(x.id)||dispatchCompare15(x.score,seen.get(x.id).score)<0))seen.set(x.id,x);
  const pool=options.some(x=>x.ready)?options.filter(x=>x.ready):options;
  const key=pool.some(x=>x.assigned)?'assigned':pool.some(x=>x.planned)?'planned':pool.some(x=>x.preferred)?'preferred':'';
  // With no known format reserve supervision, but credit no confirmed seats.
  const selected=key?pool.filter(x=>x[key]):pool.slice(0,1);
  if(!selected.length)selected.push({mode:'unknown',per:v.per,l2:o.requirements[i].l2});
  const weight=x=>['assigned','planned'].includes(key)?x[key]:x.cap*x.per||1;
  const sum=selected.reduce((n,x)=>n+weight(x),0);
  for(const x of selected){
   const hours=h*weight(x)/sum,devices=hours/x.per;
   const label=TAX[x.l2]?.[1]||o.requirements[i].topic||o.requirements[i].l1||'Позиция '+(i+1);
   items.push({label,mode:x.mode,partnerClass:x.partnerClass||x.mode,hours,id:x.id,l2:x.l2,venue:x.venue,per:x.per});
   if(!x.ready)unchecked+=hours;
   if(x.mode==='unknown')unknown+=hours;
   units+=devices;total+=hours;
   if(mobileMode17(x.mode))autonomous+=devices
  }
 }
 for(const x of seen.values()){
  const g=groups[+!mobileMode17(x.mode)];
  g.sites++;g.slots+=x.cap;g.operators+=x.crew
 }
 const [a,b]=groups;
 for(const g of groups){
  const matching=items.filter(x=>mobileMode17(x.mode)===(g===a)&&seen.get(x.id)?.l2===x.l2).map(x=>seen.get(x.id)).filter(Boolean);
  const venues=[...new Set(matching)];
  if(venues.length){
   g.size=venues.reduce((n,x)=>n+x.cap,0)/venues.length;
   if(g===b)g.watch=60*venues.reduce((n,x)=>n+x.crew,0)/(venues.length*g.size)
  }else if(g.sites)g.size=g.slots/g.sites
 }
 return {a,b,items,ratio:units?autonomous/units:0,per:units?total/units:v.per,unchecked,unknown}
}
// Calibrate operator time against actual trips without imposing the old
// route's proportions on the future workload.
function simProfile17(o,run,base){
 const groups=[0,1].map(()=>({n:0,devices:0,travel:0,stay:0,hours:0}));
 const config=run.cfg;
 const stay=m=>Number(!mobileMode17(m));
 let reserve=0,found=0;
 for(const j of run.jobs){
  if(['issue','cancelled'].includes(j.state)||!j.devices)continue;
  const g=groups[stay(j.mode)];
  g.n++;g.devices+=j.devices;g.hours+=j.hours;
  for(const p of j.crew){
   g.travel+=Math.max(0,(j.start??p.free)-p.depart)+(p.handoff18?.min||0);
   g.stay+=Math.max(0,p.free-(j.start??p.free))
  }
  const quota=dispatchQuota15(j.status,config);
  reserve+=quota;found+=Math.min(quota,(j.reserves||[]).filter(b=>!b.blockers?.length).length)
 }
 const [a,b]=groups;
 const avg=(a.devices+b.devices)/Math.max(1,a.n+b.n)||1;
 for(const g of groups){
  g.size=g.n?g.devices/g.n:avg;
  g.delivery=g.devices?Math.max(.1,g.travel/g.devices):(config.setup||5)+(config.buffer||0)/g.size;
  g.watch=g!==b?0:g.hours&&g.stay?g.stay/g.hours:60/g.size
 }
 const ratio=a.devices+b.devices?a.devices/(a.devices+b.devices):0;
 const shift=(ratio*a.delivery+(1-ratio)*(b.delivery+b.watch*base.per))*base.devices/base.crew;
 const incidents=run.jobs.filter(j=>j.state==='issue'||run.events?.some(e=>e.jobId===j.id&&e.type==='issue')).length;
 return {a,b,ratio,shift:Math.max(.1,shift),reserve,found,incidents}
}
// Fleet, mobilization time and the two types of staff constrain throughput.
// Identified venues remain a separate check: the calculator can model adding
// locations without presenting them as existing or approved.
function simProject17(ctx,v){
 const issue=simIssue15(v);
 if(issue)return {error:issue};
 const {shift}=ctx.model;
 const crew=v.crew+v.addCrew17,fleet=v.devices+v.addFleet17;
 const periods=simWindows18(v,ctx.run.cfg).map(x=>{
  const formats=simFormats19(ctx,v,x),{a,b,ratio:mix}=formats;
  const unit=shift*x.hours/ctx.base.shiftHours17;
  const per=Math.min(v.per,formats.per,x.hours);
  const split=n=>{
   const auto=Math.round(n*mix),supervised=n-auto;
   const moving=auto*a.delivery/unit,watching=supervised*(b.delivery+b.watch*per)/unit;
   const round=s=>Math.max(0,Math.ceil(s-1e-8));
   return {auto,supervised,people:round(moving+watching),mobile:round(moving),staying:round(watching),
    selfSites:round(auto/a.size),staySites:round(supervised/b.size)}
  };
  const productive=per*(1-v.lost17/100);
  let lo=0,hi=fleet;
  while(lo<hi){
   const n=Math.ceil((lo+hi)/2);
   if(split(n).people>crew)hi=n-1;else lo=n
  }
  return {...x,formats,split,productive,active:lo,cap:lo*productive,pay:Math.min(v.paid,x.hours)*crew*v.wage}
 });
 const cap=periods.reduce((n,x)=>n+x.cap,0),lim=Math.min(v.goal||cap,cap);
 for(const x of periods)x.rate=cap?x.cap*lim/cap:0;
 // These totals already include the calculator increments.
 const calc={...v,crew,devices:fleet,addCrew17:0,addFleet17:0,per:v.per,goal:lim};
 const deadline=v.deadline||'';
 const target=v.volume17??ctx.demand.target;
 const r=simCalc15(deadline,v.fromStart17?{target,net:target,raw:target,accepted:0,collected:0}:ctx.demand,calc,v.fromStart17?null:ctx.pending,periods);
 if(r.error)return r;
 const missing=(n,available,size)=>Math.ceil(Math.max(0,n-available)/size);
 let remaining=r.remaining;
 for(const x of periods){
  x.first=Math.min(x.rate,remaining);
  x.used=Math.max(0,Math.ceil(x.first/x.productive-1e-8));
  const d=x.split(x.used),{a,b}=x.formats;
  x.sites=d.selfSites+d.staySites;
  x.gap=missing(d.auto,a.slots,a.size)+missing(d.supervised,b.slots,b.size);
  remaining=Math.max(0,remaining-x.first);
 }
 const activePeriods=periods.filter(x=>x.first>1e-8);
 // Later shifts can require fewer devices but run out of accessible sites.
 const peak=periods.reduce((max,x)=>x.gap>max.gap||x.gap===max.gap&&x.sites>max.sites?x:max);
 const {split,productive,formats,gap}=peak,{ratio:mix}=formats;
 const used=Math.max(...periods.map(x=>x.used)),sites=Math.max(...periods.map(x=>x.sites));
 const full=periods.map(x=>x.split(fleet)).sort((a,b)=>b.people-a.people)[0],daily=split(peak.used);
 const throughput=periods.reduce((n,x)=>n+x.productive,0);
 const required=r.must===null?null:Math.max(0,Math.ceil(r.must/throughput-1e-8));
 const requested=required===null?[]:periods.map(x=>({...x.split(required),formats:x.formats}));
 const wanted=requested.length?{
  people:Math.max(...requested.map(y=>y.people)),
  sites:Math.max(...requested.map(y=>y.selfSites+y.staySites)),
  missingSelf:Math.max(0,...requested.map(y=>y.selfSites-y.formats.a.sites)),
  missingStay:Math.max(0,...requested.map(y=>y.staySites-y.formats.b.sites))
 }:null;
 const availability=activePeriods.flatMap(x=>v.week.map(i=>ctx.team18(x.number).filter(p=>p.week?.includes(i)&&
  x.start<(p.dispatch?.end??1440)&&x.end>(p.dispatch?.start??0)).length));
 const roster=availability.length?Math.min(...availability):ctx.people.length;
 return {...r,deadline,crew,fleet,cap,periods,roster,active:Math.min(...periods.map(x=>x.active)),used,daily,full,sites,required,wanted,gap,mix,formats,productive,calc,
  insufficient:r.remaining>0&&periods.some(x=>!x.active),quality:v.yield/100,
  payDay:peak.pay,driveDay:v.km*v.kmRate}
}
function simModeCard19(ctx,v){
 const data=new Map();
 // An unrelated blank cost field must not hide the source of a mode.
 const valid=simIssue15({...v,site:v.site??0})?ctx.base:v;
 const slots=simWindows18(valid,ctx.run.cfg);
 for(const slot of slots){
  for(const x of simFormats19(ctx,valid,slot).items){
   if(!data.has(x.label))data.set(x.label,new Map());
   const row=data.get(x.label);
   if(!row.has(x.partnerClass))row.set(x.partnerClass,{shifts:new Set(),sources:new Set()});
   const m=row.get(x.partnerClass);
   m.shifts.add(slot.number);
   if(x.venue)m.sources.add(x.venue+' · до '+simH15(x.per)+'/устр.')
  }
 }
 const list=[...data].map(([label,modes])=>'<div class="simMode19"><span>'+esc(label)+'</span>'+
  [...modes].map(([k,{shifts,sources}])=>{
   const names=[...sources],text=names[0]||'Нет подходящей площадки';
   return '<small class="'+k+'">'+ico(partnerDefs28[k][2],12)+esc(partnerDefs28[k][0])+
    (shifts.size===slots.length?'':' · смена '+[...shifts].join(', '))+'</small>'+
    '<span class="simModeSite19"'+tip(names.join(' / '))+'>'+esc(text)+(names.length>1?' и ещё '+(names.length-1):'')+'</span>'
  }).join('')+'</div>');
 return '<small>'+(list.length?'По категориям и площадкам из «Локаций»':'Остаток по категориям уже покрыт.')+'</small>'+list.join('')
}
function simForm15(v,name,ctx){
 const windows=simWindows18(v,ctx.run.cfg),pair18=simDefaults18(ctx);
 v={...pair18,...v,start18:windows[0].start,next18:windows[1]?.start??pair18.next18,length18:windows[1]?.hours??pair18.length18};
 const input=(k,title)=>{
  const [label,,,int]=simKeys15[k]||simExtras17[k];
  const value=Number.isFinite(v[k])?String(simRound15(v[k])).replace('.',','):'';
  const precision=Number.isFinite(v[k])&&simRound15(v[k])!==v[k]?'data-precise="'+v[k]+'"':'';
  return field(title||label,inp(k,value,'Укажите','autocomplete="off" maxlength="20" inputmode="'+(int?'numeric':'decimal')+'" '+precision))
 };
 const pair=(...keys)=>'<div class="simPair">'+keys.map(x=>typeof x==='string'?input(x):input(...x)).join('')+'</div>';
 const group=(title,icon,body,open=true)=>'<details class="simGroup17" '+(open?'open':'')+'><summary>'+ico(icon,15)+title+'<span class="spacer"></span>'+ico('chevron-down',13)+'</summary><div>'+body+'</div></details>';
 const step=(key,label,base,by)=>'<div class="simStep17"><span>'+label+' <b data-total17="'+key+'">'+(v[key]+base)+'</b></span>'+
  simButton15('step','−','ib','Уменьшить · '+label,key+'|'+(-by))+
  '<label>+'+inp(key,v[key],'0','inputmode="numeric" maxlength="5" aria-label="Добавить · '+label+'"')+'</label>'+
  simButton15('step','+','ib','Добавить · '+label,key+'|'+by)+'</div>';
 const shiftOptions=[[1,'Одна смена'],[2,'Две смены']];
 if(v.shifts===3)shiftOptions.push([3,'Три смены · архив']);
 const time=(k,label)=>field(label,inp(k,opClock15(v[k]),'','type="time" required'));
 const clocks='<div class="simPair">'+time('start18','Начало')+input('shiftHours17','Длительность, ч')+'</div>'+
  '<div class="simPair" data-next18 '+(v.shifts===2?'':'hidden')+'>'+time('next18','Начало второй')+input('length18','Длительность, ч')+'</div>';
 const saved=ctx.canSave?'<div class="simSave">'+inp('label',name,'Название варианта','maxlength="70" aria-label="Название варианта"')+
  simButton15('save',ico('plus',14)+'Сохранить','btn violet')+'</div>':'<p class="simNote17">'+(ctx.demo?'В примере сценарии не сохраняются.':'Сначала сохраните заказ.')+'</p>';
 return '<div class="simTitle simTop17">'+ico('calculator',16)+'<b>Калькулятор</b><span class="spacer"></span>'+simButton15('reset',ico('undo-2',14)+'Сбросить','txt')+simButton15('tools','Обзор','btn simMobile17')+'</div>'+
  '<div class="simFields17">'+
  '<div class="simScope17">'+[[0,'По остатку'],[1,'С нуля']].map(([id,text])=>'<label><input type="radio" name="fromStart17" value="'+id+'" '+(v.fromStart17===id?'checked':'')+'><span>'+text+'</span></label>').join('')+'</div>'+
  '<div class="simVolume17"><div data-amount17 '+(v.fromStart17?'':'hidden')+'>'+input('volume17')+'</div>'+
  simButton15('example','10 000 ч к 23 марта','simLink17','С нуля · до 23 марта 2027')+'</div>'+
  group('Календарь','calendar-days','<div class="simPair">'+field('Начало',inp('date',v.date,'','type="date" required'))+
  field('Дедлайн',inp('deadline',v.deadline,'','type="date"'))+'</div>'+
  '<div class="simActions17">'+simButton15('deadline','23 марта 2027','simLink17','Выбрать дату','2027-03-23')+
  (ctx.due?simButton15('deadline','Как в заказе','simLink17','Вернуть срок заказа',ctx.due):'')+'</div>'+
  '<div role="group" aria-label="Рабочие дни" class="simWeek">'+hrDays10.map((x,i)=>'<label><input type="checkbox" name="week" value="'+i+'" '+(v.week.includes(i)?'checked':'')+'><span>'+x+'</span></label>').join('')+'</div>')+
  group('Рабочий день','clock',sel('shifts',shiftOptions,v.shifts,undefined,'aria-label="Смен в день"')+clocks+
   '<small data-times18>'+windows.map(simClock18).join(' · ')+'</small>'+pair(['per','Лимит, ч/устр.'],['goal','Лимит, ч/день'])+
   '<small>Лимит на устройство ограничивает среднюю выработку площадок. При 0 ч/день используем всю доступную смену.</small>')+
  group('Команда и устройства','users',step('addCrew17','Операторы',v.crew,1)+step('addFleet17','Устройства',v.devices,5)+
  '<small>Прибавка к базовому составу на одну смену</small>')+
  group('Класс партнёра','map-pin','<div data-formats19>'+simModeCard19(ctx,v)+'</div>')+
  group('Качество и потери','shield-check',pair('yield','lost17')+
   field('Зачёт часов',sel('basis',[['raw','Собрано'],['net','Принято клиентом']],v.basis))+
   '<small>Потеря времени снижает темп до приёмки. Для цели по принятым часам учитываем досъёмку.</small>')+
  group('Состав смены','settings-2',pair('crew','devices')+'<small>Базовый состав до прибавки.</small>',false)+
  group('Ставки и расходы','wallet',pair('site','wage',['paid','Оплата, ч/чел.'],['km','Пробег, км'],'kmRate','fixed')+input('spent')+
   '<small>Оплата и пробег за смену. Понесённые расходы учитываются один раз.</small>',v.site===null)+
  '</div>'+saved
}
function simRead15(panel){
 const data={};
 const value=k=>$('[name="'+k+'"]',panel).value.trim();
 for(const k of [...Object.keys(simKeys15),'addCrew17','addFleet17','lost17','shiftHours17']){
  const node=$('[name="'+k+'"]',panel);
  const t=node.dataset.precise??value(k).replace(',','.');
  data[k]=/^(?:\d+\.?\d*|\.\d+)$/.test(t)?Number(t):k==='site'&&t?NaN:null
 }
 data.date=value('date');data.basis=value('basis');
 data.start18=dispatchClock15(value('start18'));
 if(data.shifts===2){
  data.next18=dispatchClock15(value('next18'));
  const second=$('[name="length18"]',panel);
  const t=second.dataset.precise??second.value.trim().replace(',','.');
  data.length18=/^(?:\d+\.?\d*|\.\d+)$/.test(t)?Number(t):null
 }
 data.deadline=value('deadline');
 data.fromStart17=+$('[name="fromStart17"]:checked',panel).value;
 const volume=value('volume17').replace(/\s/g,'').replace(',','.');
 if(data.fromStart17)data.volume17=/^(?:\d+\.?\d*|\.\d+)$/.test(volume)?Number(volume):null;
 data.week=$$('[name="week"]:checked',panel).map(x=>+x.value);
 return data
}
function simShift16(ctx,fromStart=false){
 const {run,planned:p,actual:a,pending}=ctx;
 const plan=ctx.demo?'Пример':run.approved16?'План подтверждён':ctx.draft?'До запуска':!ctx.persisted?'Предварительный расчёт':'';
 const label=p.unknown.length?'Неполная оценка':plan;
 const cost=(name,value)=>'<span>'+name+' <b>'+simUSD15(value)+'</b></span>';
 return '<div class="simSection simLedger16"><div class="simTitle"><b>Смена '+(run.cfg.shift18||1)+' · '+dt(run.date)+' · '+simClock18(run.cfg)+'</b>'+
  (label?'<span>· '+label+'</span>':'')+'<span class="spacer"></span><b>'+simUSD15(p.total)+'</b></div>'+
  '<div class="simLegend">'+cost('Площадки',p.site)+cost('Операторы',p.labor)+cost('Проезд',p.travel)+'</div>'+
  '<p>По назначениям · '+simH15(p.hours)+' сбора · '+simH15(p.operatorHours)+' работы · '+simN15(p.km)+' км</p>'+
  (a.hours||a.total?'<p>По завершённым выездам · '+simH15(a.hours)+' · '+simUSD15(a.total)+'</p>':'')+
  (fromStart?'<p>Выбранный объём распределяется по категориям исходного заказа. Отметки и расходы текущей смены исключены.</p>':pending?'<p>Уже назначено на '+dt(pending.date)+' · '+simH15(pending.hours)+' за '+simUSD15(pending.total)+'. Прогноз следующих полных дней начинается после этой даты.</p>':'')+
  (ctx.draft&&!ctx.demo?'<p>Сохранение варианта не запускает заказ и не меняет назначения.</p>':'')+'</div>'
}
const simBox17=(title,body,note='',cls='')=>'<section class="simBox17 '+cls+'"><div class="simTitle"><b>'+title+'</b><span class="spacer"></span><span>'+note+'</span></div>'+body+'</section>';
function simTrend17(r,ref){
 if(!r.remaining||!r.finish)return simBox17('Темп сбора','<p>Нет следующих смен для прогноза.</p>');
 const horizon=x=>Math.max(1,Math.round((Date.parse(x)-Date.parse(r.date))/86400000)+1);
 const current=horizon(r.finish),limit=r.deadline&&r.deadline>=r.date?horizon(r.deadline):0;
 const last=Math.max(current,ref?.finish?horizon(ref.finish):0,limit&&limit<=current*2?limit:0);
 const x=n=>48+450*n/last,y=n=>118-100*n;
 const guide=[0,.5,1].map(p=>'<line x1="48" x2="498" y1="'+y(p)+'" y2="'+y(p)+'" stroke="#33343b"/><text x="40" y="'+(y(p)+4)+'" text-anchor="end">'+simN15(r.remaining*p)+'</text>').join('');
 const line=(v,fill)=>{
  if(!v?.remaining||!v.finish)return '';
  const days=horizon(v.finish),steps=Math.min(days,44),points=['48,118'];
  for(let i=1;i<=steps;i++){
   const at=Math.round(i*days/steps),date=simDay15(v.date,at-1);
   const z=simDays15(v.date,date,v.calc.week)*v.dayRate;
   points.push(x(at)+','+y(Math.min(1,z/v.remaining)))
  }
  if(days<last)points.push('498,18');
  return (fill?'<polygon points="'+points.join(' ')+' 498,118" fill="url(#simArea17)"/>':'')+
   '<polyline points="'+points.join(' ')+'" fill="none" stroke="'+(fill?'#9699ff':'#83d8bd')+'" stroke-width="2.5" '+(fill?'':'stroke-dasharray="5 4"')+'/>'+
   (fill?'<circle cx="'+x(days)+'" cy="18" r="4.5" fill="#a5a7ff" stroke="#1c1c21" stroke-width="2"/>':'')
 };
 const marks=[0,...last>=3?[Math.floor(last/2)]:[],last].map(n=>'<text x="'+x(n)+'" y="140" text-anchor="'+(n===0?'start':n===last?'end':'middle')+'">'+(n===0?'Старт':dt(simDay15(r.date,n-1)).slice(0,5))+'</text>').join('');
 const svg='<svg class="simTrend17" viewBox="0 0 514 150" role="img" aria-label="Прогноз сбора '+simH15(r.remaining)+' к '+dt(r.finish)+'">'+
  '<defs><linearGradient id="simArea17" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#9195fc" stop-opacity=".28"/><stop stop-color="#9195fc" offset="1" stop-opacity=".02"/></linearGradient></defs>'+
  guide+line(r,true)+line(ref,false)+marks+
  (limit>0&&limit<=last?'<line x1="'+x(limit)+'" x2="'+x(limit)+'" y1="8" y2="119" stroke="#efb573" stroke-dasharray="4 4"/>':'')+'</svg>';
 return simBox17('Накопленный сбор',svg+'<div class="simLegend"><span><i style="background:#9699ff"></i>Вариант</span><span><i style="background:#83d8bd"></i>База</span>'+
  (r.deadline?'<span><i style="background:#efb573"></i>Срок '+dt(r.deadline).slice(0,5)+'</span>':'')+'</div>',simH15(r.remaining),'simChart17')
}
function simExpenses17(r){
 if(r.total==null)return simBox17('Расходы','<p>Укажите ставку площадки для расчёта бюджета.</p>');
 const groups=[['Площадки',r.site,'#9397ff'],['Операторы',r.pay,'#74cfb1'],['Поездки',r.travel,'#e9b075'],['Прочее',r.fixed,'#c69be9'],['Факт',r.spent,'#75809b']];
 let pos=0;
 const stops=groups.map(([,amount,color])=>color+' '+pos+'% '+(pos+=r.total?100*amount/r.total:0)+'%').join(',');
 const pie='<div class="simPie17" style="background:'+(r.total?'conic-gradient('+stops+')':'#33343a')+'"><div><small>$/прин. ч</small><b>'+simUSD15(r.costPer)+'</b></div></div>';
 return simBox17('Расходы','<div class="simBreak17">'+pie+'<div class="simLegend">'+groups.map(([name,n,color])=>'<span><i style="background:'+color+'"></i>'+name+'<b>'+simUSD15(n)+'</b></span>').join('')+'</div></div>','USD','simExpense17')
}
