/* Read only the saved shift journal. A preview and a newly computed
   scenario cannot change a day's baseline, reported totals or routes. */
function dailySaved15(){
 if(typeof opDemoDb15!=='undefined'&&opDemoDb15===db)return [];
 return [...opRuns15()].sort((a,b)=>b.date.localeCompare(a.date)||a.cfg.start-b.cfg.start||shiftNo18(a)-shiftNo18(b)||(b.createdAt||0)-(a.createdAt||0))
}
const journalShift18=r=>shiftLabel18(r)+' · '+opClock15(r.cfg.start)+'–'+opClock15(r.cfg.end);
function dailyGroups15(rows){
 const groups=new Map();
 for(const r of rows){
  if(!groups.has(r.date))groups.set(r.date,[]);
  groups.get(r.date).push(r)
 }
 return groups
}
function dailyDate15(d,compact=false){
 const rel=d===day()?'Сегодня':d===opPlus15(day(),-1)?'Вчера':d===opPlus15(day(),1)?'Завтра':'';
 const stamp=new Date(d+'T00:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:compact?'short':'long',timeZone:'UTC',...(d.slice(0,4)!==day().slice(0,4)?{year:'numeric'}:{})});
 return rel?rel+' · '+stamp:stamp
}
function dailySide15(){
 const groups=dailyGroups15(dailySaved15());
 const all=navItem13('daily15All','','history','История смен',groups.size,!!f.opHistory&&!f.dailyDate);
 if(!groups.size)return all;
 const recent=[...groups].slice(0,5).map(([d,rows])=>{
  const active=f.opHistory?f.dailyDate===d:!f.opDemo&&f.opTab==='fact'&&f.opDate===d&&rows.some(r=>f.orderId===r.orderId);
  return navItem13('daily15Day',d,'calendar-days',dailyDate15(d,true),rows.length,active)
 }).join('');
 return all+navsection('daily15Recent','Недавние',recent)
}
function dailyTotals15(rows){
 let baseline=0,plan=0,fact=0;
 for(const r of rows){
  for(const j of r.baseline)baseline+=lifeUnits8(j.hours);
  for(const j of r.jobs){if(opActive15(j))plan+=lifeUnits8(j.hours);fact+=lifeUnits8(j.actual||0)}
 }
 return {baseline:baseline/100,plan:plan/100,fact:fact/100,delta:(fact-baseline)/100}
}
function dailyHours15(rows){
 const t=dailyTotals15(rows);
 return [['План',hr7(t.baseline)],['Сейчас',hr7(t.plan)],['Факт',hr7(t.fact)],['К плану',(t.delta>0?'+':'')+hr7(t.delta)]].map(([label,value],i)=>
  '<span class="dhVal'+(i===3?(t.delta<0?' dhLost':' dhOk'):'')+'" data-col="'+label+'">'+value+'</span>').join('')
}
function dailyState15(r){
 if(r.jobs.length&&r.jobs.every(opDone15))return r.jobs.some(j=>j.state==='done')?['closed','Завершена','circle-check']:['closed','Без сбора','circle-x'];
 if(r.date<day())return ['open','Не закрыта','clock-3'];
 if(r.events.length||r.live)return ['open','В работе','circle-play'];
 return ['open','Запланирована','calendar-clock']
}
function dailyStamp15(ms){
 return Number.isFinite(ms)&&Math.abs(ms)<8.64e15?pretty(ms):''
}
function dailyDetails15(r){
 const byId=new Map(r.jobs.map(j=>[j.id,j])),base=new Map(r.baseline.map(j=>[j.id,j]));
 const h=hr7,clock=opClock15;
 const row=(icon,title,meta='',accent='')=>'<div class="dhItem '+accent+'">'+ico(icon,14)+'<div><b>'+esc(title)+'</b>'+(meta?'<small>'+esc(meta)+'</small>':'')+'</div></div>';
 const note=(from,to,unit='')=>from+' → '+to+unit;
 const crew=j=>j.crew.map(p=>p.name).join(', ');
 function diff(old,j){
  if(!old)return [j.fromJob?'Замена для «'+(byId.get(j.fromJob)?.name||'выезд')+'»':'Добавлена площадка',
    crew(j),clock(j.start),j.devices+' устр.',h(j.hours)].join(' · ');
  const changes=[];
  if(!opActive15(j))changes.push(j.state==='issue'?'Сбор не начат':'Снято с маршрута');
  const n=opActive15(j)?j.devices:0,volume=opActive15(j)?j.hours:0;
  if(old.devices!==n)changes.push(note(old.devices,n,' устр.'));
  if(old.hours!==volume)changes.push(note(h(old.hours),h(volume)));
  if(old.start!==j.start)changes.push('Старт '+note(clock(old.start),clock(j.start)));
  if(old.end!==j.end)changes.push('Финиш '+note(clock(old.end),clock(j.end)));
  if(old.rate!==j.rate)changes.push('Ставка '+note(opMoney15(old.rate),opMoney15(j.rate),'/ч'));
  if(crew(j)!==crew(old))changes.push(note(crew(old),crew(j)));
  for(const p of j.crew){
   const prev=old.crew.find(a=>a.personId===p.personId);
   if(!prev)continue;
   if(p.from!==prev.from)changes.push(p.name+' · точка выезда '+note(prev.from,p.from));
   if(prev.depart!==p.depart)changes.push(p.name+' · выезд '+note(clock(prev.depart),clock(p.depart)))
  }
  return changes.join(' · ')
 }
 const changes=r.jobs.map(j=>{
  const text=diff(base.get(j.id),j);
  return text?row(j.fromJob?'route':'history',j.name,text):''
 }).join('');
 const older=Array.isArray(r.earlier15)?r.earlier15:[],versions=[...older,{at:r.createdAt,jobs:r.baseline,logicVersion:r.logicVersion}];
 const versionsHtml=versions.map((v,i)=>{
  const list=v.jobs||[];
  const newer=versions[i+1];
  const title=['План '+(i+1),dailyStamp15(v.at),Number.isInteger(v.logicVersion)?'Логика v'+v.logicVersion:'',h(list.reduce((s,j)=>s+lifeUnits8(j.hours),0)/100),count(list.length,'выезд','выезда','выездов')].filter(Boolean).join(' · ');
  if(!newer)return row('calendar-check',title,'План для сравнения с фактом'+(r.launchedAt16?' · Подтверждён '+dailyStamp15(r.approvedAt16)+' · Запущен '+dailyStamp15(r.launchedAt16):''));
  // Rebuilt shifts get new job IDs. Match the location and process instead.
  const key=j=>JSON.stringify([j.siteId,j.line,j.process]);
  const oldMap=new Map(list.map(j=>[key(j),j]));
  const shifted=newer.jobs.map(j=>{
   const old=oldMap.get(key(j)),msg=diff(old,j);
   oldMap.delete(key(j));
   return msg?row('route',j.name,msg):''
  }).join('');
  const removed=[...oldMap.values()].map(j=>row('minus',j.name,'Исключена · '+h(j.hours))).join('');
  const lines=list.map(j=>row('map-pin',j.name,[j.process,crew(j),clock(j.start)+'–'+clock(j.end),j.devices+' устр.',h(j.hours)].filter(Boolean).join(' · '))).join('');
  return '<details class="dhVersion"><summary>'+ico('chevron-right',14)+esc(title)+'</summary>'+lines+'<p>Переход к плану '+(i+2)+'</p>'+(shifted||removed?shifted+removed:row('check','Назначения сохранились'))+'</details>'
 }).join('');
 const eventHtml=[...r.events].sort((a,b)=>a.minute-b.minute||a.at-b.at).map(e=>{
  const j=byId.get(e.jobId);if(!j)return '';
  const orig=base.get(j.id)||j.baseline||j,worker=j.crew.find(p=>p.personId===e.personId);
  const leg=orig.crew?.find(p=>p.personId===e.personId)||worker;
  const planned={depart:leg?.depart,arrive:leg?.arrive,setupStart:orig.start-(orig.setup??j.setup),setupEnd:orig.start,start:orig.start,done:orig.end}[e.type];
  const delta=e.minute-planned;
  const desc=[worker?.name,e.source==='telegram'?'Telegram':'Вручную'];
  if(Number.isFinite(planned)&&base.has(j.id))desc.push(delta?'По плану '+clock(planned)+' · '+(delta>0?'+':'')+delta+' мин':'По плану');
  if(e.type==='done'&&Number.isFinite(e.hours))desc.push('Собрано '+h(e.hours));
  if(e.type==='issue'){
   if(Number.isInteger(e.free))desc.push('Свободно '+e.free+' устр.');
   if(Number.isInteger(e.moved))desc.push('Перенесено '+e.moved+' устр.');
   if(Array.isArray(e.replacements)){
    const names=e.replacements.map(k=>byId.get(k)?.name).filter(Boolean);
    if(names.length)desc.push('Куда — '+names.join(', '))
   }
   if(e.by)desc.push(e.by);
   if(e.reason)desc.push(e.reason)
  }
  if(e.note)desc.push(e.note);
  for(const a of Array.isArray(e.adjusted15)?e.adjusted15:[])if(byId.has(a.id))desc.push(byId.get(a.id).name+' · старт '+note(clock(a.from),clock(a.to)));
  return '<div class="dhEvent"><time>'+clock(e.minute)+'</time>'+row(({depart:'navigation',arrive:'map-pin',photo:'camera',start:'circle-play',issue:'circle-alert',done:'circle-check'})[e.type]||'clock',
   (opLabels15[e.type]||'Событие')+' · '+j.name,desc.filter(Boolean).join(' · '),e.type==='issue'?'dhLost':'')+'</div>'
 }).join('');
 return '<div class="dhDetails"><section><h3>Версии плана</h3>'+versionsHtml+
   '<h3>Изменения за смену</h3>'+(changes||'<p>Назначения и время выездов не менялись.</p>')+
   '</section><section><h3>Факт · '+r.events.length+'</h3>'+(eventHtml||'<p>Отметок от операторов пока нет.</p>')+'</section></div>'
}
function dailyPage15(){
 const rows=dailySaved15(),groups=dailyGroups15(rows);
 const title=header('История смен',groups.size,null,ib('daily15Refresh','','refresh-cw','Обновить историю'));
 if(!rows.length)return title+'<section class="bodyScroll dhEmpty">'+empty('Пока нет сохранённых смен','После сохранения смены здесь будут доступны план, факт и изменения по дням.',btn('go','planning','Все планы','btn'),'calendar-days')+'</section>';
 const orders=new Map(db.orders.map(o=>[o.id,o.name]));
 const selected=f.dailyOrder||'',date=f.dailyDate||'',stage=f.dailyStage||'',shift=f.dailyShift18||'';
 const list=rows.filter(r=>(!selected||selected===r.orderId)&&(!date||date===r.date)&&(!shift||shiftNo18(r)===+shift));
 const visible=list.filter(r=>!stage||dailyState15(r)[0]===stage);
 const tabs=[['','Все'],['open','Открытые'],['closed','Завершённые']].map(([k,title])=>{
  const n=k?list.filter(r=>dailyState15(r)[0]===k).length:list.length;
  return btn('daily15Stage',k,title+'<span class="ncount">'+n+'</span>','pill '+(stage===k?'on':''),'','aria-pressed="'+(stage===k)+'"')
 }).join('');
 const chooser=(id,values,v,text)=>sel(id,values,v,text,'id="'+id+'" aria-label="'+text+'"');
 const controls='<div class="dhTools"><div class="pills">'+tabs+'</div><span class="spacer"></span>'+
  chooser('daily15Order',uniq(rows.map(r=>r.orderId)).map(k=>[k,orders.get(k)||'Заказ']),selected,'Все заказы')+
  chooser('daily15Date',[...groups.keys()].map(d=>[d,dt(d)]),date,'Все даты')+
  chooser('daily18Shift',[['1','Смена 1'],['2','Смена 2']],shift,'Все смены')+(date||selected||stage||shift?ib('daily15All','','x','Сбросить фильтры'):'')+'</div>';
 const head='<div class="dhGrid dhHeader"><span>Заказ</span><span>Статус</span><span>План</span><span>Сейчас</span><span>Факт</span><span>К плану</span><span>Изменения</span></div>';
 const table=[...dailyGroups15(visible)].map(([d,rs])=>{
  const dayGroup='<div class="dhGrid dhGroup">'+btn('daily15Day',d,ico('calendar-days',14)+esc(dailyDate15(d)),'dhDay','Открыть '+dt(d))+
   '<small>'+count(rs.length,'смена','смены','смен')+'</small>'+dailyHours15(rs)+'</div>';
  return dayGroup+rs.map(r=>{
   const [state,label,icon]=dailyState15(r),name=orders.get(r.orderId)||'Заказ';
   const summary=[count(r.events.length,'отметка','отметки','отметок'),count(r.jobs.filter(x=>x.fromJob).length,'замена','замены','замен')];
   const open=f.dailyOpen===r.id;
   return '<article><div class="dhGrid dhLine">'+
    btn('daily15Open',r.id,'<span class="clip">'+esc(name)+'<small>'+journalShift18(r)+'</small></span>'+ico('chevron-right',13),'dhJump','План и факт · '+name+' · '+dt(d)+' · '+journalShift18(r))+
    '<span class="dhState '+(state==='closed'?'dhOk':r.date<day()?'dhLost':'')+'">'+ico(icon,13)+label+'</span>'+dailyHours15([r])+
    btn('daily15Toggle',r.id,'<span>'+summary[0]+'<small>'+summary[1]+'</small></span>'+ico('chevron-down',14),'dhExpand','Изменения · '+name+' · '+dt(d)+' · '+journalShift18(r),'aria-expanded="'+open+'"')+
    '</div><div class="dhExtra"'+(open?'':' hidden')+'>'+(open?dailyDetails15(r):'')+'</div></article>'
  }).join('')
 }).join('');
 return title+'<div class="dh15">'+controls+'<div class="bodyScroll dhBody">'+(visible.length?head+table+
   '<div class="dhFoot">«Сейчас» учитывает замены и пересчёты. Отклонение считается от плана, сохранённого перед выездом. Время указано по Ташкенту.</div>':
   empty('Нет смен по этим фильтрам','Попробуйте выбрать другой день или заказ.',btn('daily15All','','Сбросить фильтры','btn'),'calendar-days'))+'</div></div>'
}
function dailyAction15(a,k,el){
 if(view!=='planning')return;
 const runs=dailySaved15(),r=runs.find(x=>x.id===k);
 const filters={opHistory:true,dailyOrder:f.dailyOrder||'',dailyDate:f.dailyDate||'',dailyStage:f.dailyStage||'',dailyShift18:f.dailyShift18||''};
 const open=run=>go('planning',{orderId:run.orderId,opDate:run.date,opShift18:shiftNo18(run),opTab:'fact'});
 if(a==='daily15All')return go('planning',{opHistory:true});
 if(a==='daily15Day'){
  const fromTable=el?.classList?.contains('dhDay');
  const list=runs.filter(x=>x.date===k&&(!fromTable||(!filters.dailyOrder||x.orderId===filters.dailyOrder)&&(!filters.dailyStage||dailyState15(x)[0]===filters.dailyStage)&&(!filters.dailyShift18||shiftNo18(x)===+filters.dailyShift18)));
  if(list.length===1)return open(list[0]);
  if(list.length)return go('planning',{...(fromTable?filters:{}),opHistory:true,dailyDate:k})
 }
 if(a==='daily15Open'&&r)return open(r);
 if(!f.opHistory)return;
 if(a==='daily15Stage'&&['','open','closed'].includes(k))return go('planning',{...filters,dailyStage:k});
 if(a==='daily15Refresh')return render();
 if(a==='daily15Toggle'&&el&&r){
  const panel=$('.dhExtra',el.closest('article'));
  if(!panel)return;
  panel.hidden=!panel.hidden;
  el.setAttribute('aria-expanded',String(!panel.hidden));
  panel.innerHTML=panel.hidden?'':dailyDetails15(r);
  f.dailyOpen=panel.hidden?'':r.id;tabSave()
 }
}
document.addEventListener('change',e=>{
 const field={daily15Order:'dailyOrder',daily15Date:'dailyDate',daily18Shift:'dailyShift18'}[e.target.id];
 if(view!=='planning'||!f.opHistory||!field)return;
 go('planning',{opHistory:true,dailyOrder:f.dailyOrder,dailyDate:f.dailyDate,dailyStage:f.dailyStage,dailyShift18:f.dailyShift18,[field]:e.target.value})
});

