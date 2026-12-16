/* Shift projections share one immutable order of stops. The same reference
   connects the operator's travel bar to the recording lane and the reserve. */
// At a checkpoint a recorder is on during [start,end). The schedule is in
// data-hours, so prorate the allocated volume rather than charging every
// device for rounded wall-clock minutes. Only a completion reports actuals.
function timelinePoints17(jobs,events,times){
 const unique=new Map(jobs.map(j=>[j.id,j]));
 const done=new Map(events.filter(e=>e.type==='done'&&Number.isInteger(e.minute)).map(e=>[e.jobId,e.minute]));
 return times.map(t=>{
  let devices=0,units=0,confirmed=0;
  for(const j of unique.values()){
   if(['issue','cancelled'].includes(j.state))continue;
   if(done.has(j.id)&&done.get(j.id)<=t)confirmed+=Math.round((j.actual||0)*100);
   if(t<j.start||j.end<=j.start||j.devices<=0||j.hours<=0)continue;
   const volume=Math.round(j.hours*100);
   if(t>=j.end)units+=volume;
   else {devices+=j.devices;units+=volume*(t-j.start)/(j.end-j.start)}
  }
  return {time:t,devices,planned:Math.round(units)/100,actual:confirmed/100}
 })
}
// Keep the open branches and zoom level across inspector rerenders. These
// affect only the display, never the persisted dispatch or its priorities.
const tlView17={id:'',open:new Set(),zoom:false};
function timeline15(mode,run,o){
 const first=j=>Math.min(j.start-j.setup,...j.crew.map(p=>p.depart));
 const jobs=[...(run?.jobs||[])].sort((a,b)=>first(a)-first(b)||a.start-b.start);
 const originals=new Map((Array.isArray(run?.baseline)?run.baseline:[]).map(j=>[j.id,j]));
 // Never renumber a published stop when a delay changes its position or
 // replacement jobs are inserted before later departures.
 const num=new Map([...originals.values()].sort((a,b)=>first(a)-first(b)||a.start-b.start).map((j,i)=>[j.id,i+1]));
 for(const j of run?.jobs||[])if(!num.has(j.id))num.set(j.id,num.size+1);
 const events=new Map;
 for(const ev of run?.events||[]){
  if(!Number.isInteger(ev.minute)||ev.minute<0||ev.minute>1440)continue;
  if(!events.has(ev.jobId))events.set(ev.jobId,new Map);
  const row=events.get(ev.jobId);
  row.set(ev.type,ev.minute);
  if(ev.personId)row.set(ev.type+'-'+ev.personId,ev.minute)
 }
 const stamp=(j,type,p=null)=>events.get(j.id)?.get(type+(p?'-'+p.personId:''));
 const ref=j=>'<i class="tlId">'+num.get(j.id)+'</i>';
 const badge=s=>'<i class="tlLight '+(['green','yellow','red'].includes(s)?s:'')+'"'+tip(statusNames[s]||'Статус не указан')+'></i>';
 const label=s=>'<span class="tlClip" title="'+esc(s)+'">'+esc(s)+'</span>';
 const sub=s=>'<small class="tlSub tlClip" title="'+esc(s)+'">'+esc(s)+'</small>';
 const cash=usd=>Number.isFinite(usd)?ordUSD(Math.round(usd*100)/100):'—';
 const hours=n=>hr7(Math.round(100*n)/100);
 const devices=n=>number(n)+' устр.';
 const km=p=>Number.isFinite(p.km)&&!p.unknown?'≈ '+number(Math.round(p.km*10)/10)+' км':'Путь не уточнён';
 const time=n=>Number.isFinite(n)?String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):'—';
 const span=(a,b)=>time(a)+'–'+time(b);
 const len=n=>n<60?n+' мин':Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':'');
 const taxi=p=>'Такси · '+number(Math.max(0,p.arrive-p.depart))+' мин';
 const stateMap={
  planned:['К выполнению','circle-dashed',''],enroute:['В пути','navigation','tlMoving'],
  arrived:['На месте','map-pin','tlMoving'],ready:['К старту','camera','tlMoving'],
  recording:['Идёт запись','circle-dot','tlOk'],issue:['Проблема','circle-alert','tlBad'],
  done:['Завершено','circle-check','tlOk'],cancelled:['Отменено','circle-x','']
 };
 const state=j=>{
  const [fallback,ic,cls]=stateMap[j.state]||stateMap.planned;
  return [typeof opStates15!=='undefined'?opStates15[j.state]||fallback:fallback,ic,cls]
 };
 const status=j=>'<span class="tlState tlIcon '+state(j)[2]+'">'+ico(state(j)[1],13)+state(j)[0]+'</span>';
 const process=j=>j.process||((o?.requirements?.[j.line]&&reqName7(o.requirements[j.line]))||'Требование '+(j.line+1));
 const team=j=>j.crew.map(p=>p.name).join(', ')||'Нет оператора';
 const runTitle=j=>j.name+' · '+process(j)+' · '+partnerJob28(j)+' · '+span(j.start,j.end)+' · '+team(j)+' · '+devices(j.devices)+' · '+state(j)[0];
 const jobBtn=(j,html,cls,title=runTitle(j),attrs='')=>btn('op15Job',j.id,html,cls,title,attrs+(f.opJob===j.id?' aria-current="true"':''));
 const failed=j=>j.state==='cancelled'||j.state==='issue';
 const revised=j=>{
  const base=originals.get(j.id)||j.baseline;
  return [j.fromJob?'Замена № '+(num.get(j.fromJob)||'—'):'',j.originalDevices!=null?'Было '+devices(j.originalDevices):'',
   base&&base.start!==j.start?'Старт с '+time(base.start)+' на '+time(j.start):''].filter(Boolean).join(' · ')
 };
 const alarm=j=>(j.blockers?.length?'Требует проверки · '+j.blockers[0]:j.issues?.[0])||'';
 const next=j=>({planned:'Подтвердить выезд',enroute:'Подтвердить прибытие',arrived:run.setup25?(['Начать настройку','Завершить настройку','Приложить фото'][opSetup25(run,j,j.crew[0].personId)]):'Приложить фото',ready:'Начать запись',recording:'Внести факт',issue:'Проверить замену',cancelled:'Задание снято',done:hours(j.actual||0)+' собрано'})[j.state];
 const baseline=j=>j.fromJob?0:(j.originalHours??j.hours);
 const current=j=>failed(j)?(j.actual||0):j.hours;
 const actual=j=>j.actual||0;
 const sum=(arr,key)=>arr.reduce((n,j)=>n+Math.round(key(j)*100),0)/100;
 const signed=n=>Math.abs(n)<.005?'0 ч':(n<0?'−':'+')+hours(Math.abs(n));
 const people=new Map;
 for(const j of jobs)for(const p of j.crew){
  if(!people.has(p.personId))people.set(p.personId,{id:p.personId,name:p.name,legs:[]});
  people.get(p.personId).legs.push({j,p})
 }
 const operators=[...people.values()];
 for(const x of operators)x.legs.sort((a,b)=>a.p.depart-b.p.depart);
 const initial=x=>'<i aria-hidden="true" class="avatar av'+([...String(x.id)].reduce((s,c)=>s+c.charCodeAt(0),0)%6)+'">'+esc(x.name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase())+'</i>';
 const who=(x,text)=>'<span class="tlIdentity">'+initial(x)+'<span>'+label(x.name)+sub(text)+'</span></span>';
 // Show the same delayed availability and the return leg used in dispatch.
 const projected=p=>Math.max(p.free,p.projectedFree??0);
 const release18=p=>Math.max(projected(p),p.handoff18?.end??0);
 const handoffLabel18=p=>p.handoff18?'Переезд к следующему заданию · '+span(p.handoff18.at,p.handoff18.end)+' → '+p.handoff18.to+' · '+p.handoff18.min+' мин':'';
 const legInfo=(p,j)=>{
  const wait=Math.max(0,j.start-j.setup-p.arrive);
  return [p.name+' · '+p.from+' → '+j.name,span(p.depart,p.arrive)+' · '+taxi(p)+' · '+km(p),
   wait?'Ожидание '+len(wait):'',span(j.start-j.setup,j.start)+' настройка',devices(j.devices),
   failed(j)?'':p.handoff18?handoffLabel18(p):p.free>j.start?'Сопровождение до '+time(projected(p)):'Свободен с '+time(projected(p)),state(j)[0],revised(j),alarm(j)].filter(Boolean).join(' · ')
 };
 const noJobs='<div class="tlEmpty">'+ico('calendar-clock',21)+'<b>Нет назначений на этот день</b><p>Проверьте доступность команды, часы работы площадок и остаток по заказу.</p></div>';
 function gantt(){
  const viewId=run.id||run.orderId+'|'+run.date,view=tlView17;
  if(view.id!==viewId){view.id=viewId;view.open.clear();view.zoom=false}
  const legs=j=>Array.isArray(j.crew)?j.crew:[];
  const assigned=new Map(jobs.map(j=>[j.siteId,j])),byId=new Map(jobs.map(j=>[j.id,j]));
  const issues=new Map();
  for(const e of run.events||[])if(e.type==='issue'){
   if(!issues.has(e.jobId))issues.set(e.jobId,[]);
   issues.get(e.jobId).push(e)
  }
  function depth(j){
   const seen=new Set();
   while(j?.fromJob&&!seen.has(j.id)){seen.add(j.id);j=byId.get(j.fromJob)}
   return seen.size
  }
  const roman=n=>['','I','II','III','IV','V'][n]||n;
  const mark=n=>'Резерв '+roman(n);
  const pending=arr=>(arr||[]).filter(b=>!assigned.has(b.siteId));
  let lo=run.cfg?.start??480,hi=run.cfg?.end??1080;
  function extend(j){
   for(const n of [j.start,j.end,...legs(j).flatMap(p=>[p.depart,release18(p)])])if(Number.isFinite(n)){
    lo=Math.min(lo,n);hi=Math.max(hi,n)
   }
  }
  for(const j of jobs){
   extend(j);
   for(const b of pending(j.reserves)){extend(b);for(const v of pending(b.next17))extend(v)}
   for(const n of events.get(j.id)?.values()||[]){lo=Math.min(lo,n);hi=Math.max(hi,n)}
  }
  const start=Math.max(0,Math.min(1380,Math.floor(lo/60)*60)),end=Math.min(1440,Math.ceil(Math.max(hi,start+60)/60)*60);
  const ticks=(end-start)/60,times=Array.from({length:ticks+1},(_,i)=>start+i*60);
  const pct=m=>100*m/(end-start)+'%';
  const range=(a,b)=>'left:'+pct(a-start)+';width:'+pct(b-a);
  const points=timelinePoints17(jobs,run.events||[],times);
  const measured=(run.events||[]).some(e=>e.type==='done');
  const readings=(name,value,kind)=>'<div class="tlAxis g17Kpi '+kind+'" role="row"><span class="tlPin" role="rowheader">'+name+'</span><div class="tlScale" role="presentation">'+
   points.map(v=>'<span role="cell" title="'+time(v.time)+' · '+name+' · '+value(v)+'">'+value(v)+'</span>').join('')+'</div></div>';
  const grid='<div class="g17Clock" role="table" aria-label="Показатели на начало каждого часа">'+
   readings('Время',v=>time(v.time),'g17Hours')+readings('Устройств на записи',v=>number(v.devices),'g17Count')+
   readings('План к этому часу',v=>hours(v.planned),'g17Target')+
   (measured?readings('Факт к этому часу',v=>hours(v.actual),'g17Result'):'')+'</div>';
  const legend='<div class="tlStrip tlLegend g17Legend">'+
   [['Road','Такси'],['Setup','Настройка'],['Watch','Сопровождение'],['Record','Запись'],['Backup','Резерв'],['Alert','Сбой']].map(([k,v])=>
    '<span class="tlIcon"><i class="tl'+k+'"></i>'+v+'</span>').join('')+
   (events.size?'<span class="tlIcon"><i class="tlActual"></i>Факт</span>':'')+
   '<span class="spacer"></span>'+
   (jobs.some(j=>pending(j.reserves).length)?'<button type="button" data-g17="all" aria-pressed="false">Все резервы</button>':'')+
   '<button type="button" data-g17="zoom" aria-pressed="'+view.zoom+'">'+ico('search',13)+' Крупнее</button></div>';
  function trace(j,p=null){
   const depart=stamp(j,p?'depart':'start',p);
   if(depart===undefined)return '';
   const finish=failed(j)?stamp(j,'issue'):stamp(j,p&&p.free===j.start?'start':'done');
   const title=(p?'Выезд':'Старт')+' по факту · '+time(depart)+(finish!=null?'–'+time(finish):'');
   return '<i title="'+title+'" class="tlTrace" style="'+range(depart,Math.max(depart,finish??depart))+'"></i>'
  }
  const names={Road:'Такси',Wait:'Ожидание',Setup:'Настройка',Watch:'Сопровождение',Record:'Запись',Backup:'Резерв',Alert:'Сбой'};
  function bar(j,a,b,items,title,extra='',labelText=''){
   if(!(b>a))return '';
   const fill=items.filter(([k,n])=>n>0).map(([k,n])=>'<i class="tlSegment tl'+k+'" style="flex:'+n+' 1 0"><span>'+
     esc(labelText||names[k]+' · '+(k==='Road'?n+' мин':len(n)))+'</span></i>').join('');
   const css='tlBand'+(j&&failed(j)?j.state==='issue'?' tlIssue':' tlMuted':'')+extra;
   const style='style="'+range(a,b)+'"';
   return j?jobBtn(j,fill,css,title,style):'<span class="'+css+'" '+style+' title="'+esc(title)+'">'+fill+'</span>'
  }
  const trip=(p,j)=>[['Road',p.arrive-p.depart],['Wait',j.start-j.setup-p.arrive],['Setup',j.setup],['Watch',p.free-j.start],['Wait',projected(p)-p.free],['Road',p.handoff18?.min||0]];
  const stage=(k,text)=>'<span class="g17Stage '+k+'">'+esc(text)+'</span>';
  const track=(pin,body,kind='')=>'<div class="tlTrack '+kind+'">'+pin+'<div class="tlLane">'+body+'</div></div>';
  const details=(key,summary,body,css)=>'<details class="'+css+'" data-tl17="'+esc(key)+'" '+(view.open.has(key)?'open':'')+'><summary>'+
   ico('chevron-right',13)+summary+'</summary>'+body+'</details>';
  const compare=details('operators','Операторы · '+operators.length+'<small>Все выезды каждого сотрудника</small>',operators.map(x=>{
   const active=x.legs.filter(({j})=>!failed(j));
   const busy=active.reduce((n,{p})=>n+Math.max(0,release18(p)-p.depart),0);
   const bars=active.map(({p,j})=>bar(j,p.depart,release18(p),trip(p,j),legInfo(p,j),' g17CompareBand','№ '+num.get(j.id)+' · '+j.name)+trace(j,p)).join('');
   return track('<div class="tlPin">'+who(x,count(active.length,'выезд','выезда','выездов')+' · '+len(busy))+'</div>',
    bars+'<div class="g17Caps">'+(active.map(({p,j})=>jobBtn(j,'№ '+num.get(j.id)+' '+time(p.depart)+' '+esc(j.name),'g17Link')).join('')||'Нет активных выездов')+'</div>','g17CompareRow')
  }).join(''),'g17Compare');
  function operator(j,p,i,potential){
   const watch=p.free>j.start,wait=j.start-j.setup-p.arrive;
   const title=[p.name,p.from+' → '+j.name,span(p.depart,p.arrive),taxi(p),km(p),'Настройка '+len(j.setup),watch?'Сопровождение до '+time(projected(p)):'Свободен с '+time(release18(p)),handoffLabel18(p)].filter(Boolean).join(' · ');
   const begin=potential?undefined:stamp(j,'setupStart',p),endSetup=stamp(j,'setupEnd',p);
   const fact=begin===undefined?'':' · Факт '+time(begin)+(endSetup===undefined?(failed(j)||['recording','done'].includes(j.state)?' · нет конца':' · в работе'):'–'+time(endSetup)+' ('+len(endSetup-begin)+')');
   const person=who({name:p.name,id:p.personId},(i?'Помощник':'Старший')+' · '+time(p.depart)+' → '+time(p.arrive));
   const pin=potential?'<div class="tlPin">'+person+'</div>':jobBtn(j,person,'tlPin',title);
   const stages=stage('Road',time(p.depart)+' · Такси '+(p.arrive-p.depart)+' мин'+(p.km>0&&!p.unknown?' · '+km(p):''))+(wait>0?stage('Wait','Ожидание '+len(wait)):'')+
     stage('Setup',time(j.start-j.setup)+' · Настройка '+len(j.setup)+fact)+
     (watch?stage('Watch','Сопровождение до '+time(projected(p))):p.handoff18?'':'<span>Свободен с '+time(projected(p))+'</span>')+
     (p.handoff18?stage('Road',handoffLabel18(p)):'');
   return track(pin,'<div class="g17Caps" title="'+esc(title)+'">'+(failed(j)?'<span class="tlBad">По исходному плану</span>':'')+
    stages+'</div>'+bar(potential?null:j,p.depart,release18(p),trip(p,j),title)+(potential?'':trace(j,p)),'g17Operator')
  }
  function record(j,potential,partial){
   const off=failed(j),text=off?(j.state==='issue'?'Сбой · запись отменена':'Запись отменена'):potential?'Возможная запись':'Запись';
   const total=devices(off?j.originalDevices??j.devices:j.devices)+' · '+hours(off?j.originalHours??j.hours:j.hours);
   const title=text+' · '+partnerJob28(j)+' · '+span(j.start,j.end)+' · '+total;
   const body=ico('video',15)+'<span>'+label(text)+sub(total)+'</span>';
   const pin=potential?'<div class="tlPin">'+body+'</div>':jobBtn(j,body,'tlPin',title);
   const kind=off?'Alert':potential?'Backup':'Record';
   const stripe=bar(potential?null:j,j.start,j.end,[[kind,j.end-j.start]],title,partial?' g17Residual':'',
    (off?'Отменено · ':'')+span(j.start,j.end)+' · '+total);
   return track(pin,'<div class="g17Caps">'+stage(kind,span(j.start,j.end))+
    (j.state==='done'?'<span class="tlOk">Факт · '+hours(actual(j))+'</span>':'')+'</div>'+stripe+(potential?'':trace(j)),'tlSiteTrack g17Capture')
  }
  function options(parent,list,level,key,nest=true){
   const choices=pending(list);
   if(!choices.length)return '';
   const hint=mark(level)+' · '+sites(choices.length);
   const body=choices.map((b,i)=>{
    const crew=legs(b),eta=crew.length?Math.max(...crew.map(p=>p.arrive)):null;
    const detailsText=eta!=null?'Прибытие '+time(eta):'Прибытие не рассчитано';
    const caption=['Из «'+parent.name+'»',partnerJob28(b),detailsText,devices(b.devices),hours(b.hours),km(b),b.blockers?.[0]].filter(Boolean).join(' · ');
    const key2=key+'-'+i;
    return '<div class="g17Option"><div class="g17Title"><b translate="no">'+esc(b.name)+'</b><span>'+esc(caption)+'</span></div>'+
     crew.map((p,n)=>operator(b,p,n,true)).join('')+
     (!crew.length?'<div class="g17NoTeam">Состав '+(Number.isInteger(b.crew)?'· '+crewCaption13(b.crew):'не указан')+' · имена уточните до выезда</div>':'')+
     (Number.isFinite(b.start)&&Number.isFinite(b.end)?record(b,true,false):'')+
     (nest?options(b,b.next17,level+1,key2,false):'')+'</div>'
   }).join('');
   return details(key,'<b>'+hint+'</b><span class="tlClip">'+esc(choices.map(b=>b.name).join(' · '))+'</span><small>Вне плана</small>',body,'g17Backups')
  }
  const sitesHtml=jobs.map(j=>{
   const level=depth(j),alerts=issues.get(j.id)||[],partial=!failed(j)&&(j.originalDevices>j.devices||alerts.length>0);
   const incident=j.state==='issue'||partial,at=stamp(j,'issue');
   const role=level?'Замена '+roman(level)+' · вместо № '+(num.get(j.fromJob)||'—'):'Основная';
   const title=jobBtn(j,ref(j)+'<strong translate="no">'+esc(j.name)+'</strong><span class="g17Role">'+role+'</span>'+
     '<span class="tlClip">'+esc(process(j))+'</span><span class="spacer"></span>'+status(j)+ico('chevron-right',13),'g17Title',role+' · '+runTitle(j));
   const moved=alerts.reduce((n,e)=>n+(e.moved||0),0),free=alerts.reduce((n,e)=>n+(e.free||0),0);
   const note=incident?[partial?'Частичный сбой':'Сбой',at!=null?time(at):'',
    devices(j.originalDevices??originals.get(j.id)?.devices??j.devices+free)+' → '+devices(j.state==='issue'?0:j.devices),
    alerts.length?'Перенесено '+devices(moved):'',free>moved?'Без назначения '+devices(free-moved):'',alerts.at(-1)?.note].filter(Boolean).join(' · '):'';
   const reserves=failed(j)||j.state==='done'?'':options(j,j.reserves,level+1,'job-'+j.id);
   return '<section class="g17Visit'+(level?' g17Activated':'')+(incident?' g17Incident':'')+'">'+title+
    (note?'<div class="g17Failure">'+ico('circle-alert',13)+esc(note)+'</div>':'')+
    legs(j).map((p,i)=>operator(j,p,i,false)).join('')+record(j,false,partial)+
    (reserves||(!failed(j)&&j.state!=='done'?'<div class="g17Missing">Нет свободного резерва</div>':''))+'</section>'
  }).join('');
  return legend+'<div class="tlSurface g17Surface'+(view.zoom?' g17Zoom':'')+'" tabindex="0" role="region" aria-label="Гант по выездам, операторам и площадкам">'+
    '<div class="tlChart" style="--tl-hours:'+ticks+';--tl-cols:'+(ticks+1)+'">'+grid+compare+sitesHtml+'</div></div>'+
    '<div class="tlHint">'+ico('info',14)+'<span>Устройства считаются во время записи. Часы накапливаются с начала смены. Резерв учитывается только после назначения.'+
    (measured?' Факт появляется при сдаче часов.':'')+' Нажмите на полосу для просмотра выезда.</span></div>'
 }
 function routes(){
  const row=({j,p})=>{
   const wait=j.start-j.setup-p.arrive, watch=p.free>j.start;
   const warn=alarm(j);
   const assigned=j.crew[0]===p||failed(j)||j.state==='done'||j.state==='recording'?j:{state:
    stamp(j,'arrive',p)!==undefined?'arrived':stamp(j,'depart',p)!==undefined?'enroute':'planned'};
   const stops='<span class="tlStops">'+ref(j)+'<span>'+sub(p.from+' →')+
     '<b class="tlStopName">'+badge(j.status)+label(j.name)+'</b>'+sub(process(j))+'</span></span>';
   const actualTimes=[['Выезд',stamp(j,'depart',p)],['На месте',stamp(j,'arrive',p)],['Начало настройки',stamp(j,'setupStart',p)],['Конец настройки',stamp(j,'setupEnd',p)],
      ['Фото',stamp(j,'photo',p)],['Старт',stamp(j,'start',p)],['Проблема',stamp(j,'issue',p)],['Финиш',stamp(j,'done',p)]]
      .filter(([,n])=>n!==undefined).sort((a,b)=>a[1]-b[1]);
   const facts=actualTimes.length?'<span class="tlLegFacts">'+ico('check-check',13)+'Факт · '+
    actualTimes.map(([k,n])=>k+' '+time(n)).join(' · ')+'</span>':'';
   return jobBtn(j,stops+
    '<span data-title="В пути"><b>'+span(p.depart,p.arrive)+'</b>'+sub(taxi(p))+sub(km(p))+'</span>'+
    '<span data-title="Настройка"><b>'+span(j.start-j.setup,j.start)+'</b>'+sub(len(j.setup)+(wait>0?' · ожидание '+len(wait):''))+'</span>'+
    '<span data-title="Запись"><b>'+span(j.start,j.end)+'</b>'+sub(devices(j.devices)+' · '+hours(j.hours))+'</span>'+
    '<span data-title="Свободен"><b>'+time(failed(j)?j.releasedAt:release18(p))+'</b>'+sub(failed(j)?state(j)[0]:p.handoff18?handoffLabel18(p):watch?'Сопровождение':j.mode==='unknown'?'Класс не указан':'Передача')+'</span>'+
    '<span data-title="Статус">'+status(assigned)+sub(revised(j)||(j.crew[0]===p?'Ответственный':'Помощник'))+'</span>'+ico('chevron-right',14)+
    facts+(warn?'<span class="tlRouteWarning tlWarn">'+ico('circle-alert',13)+esc(warn)+'</span>':''),
    'tlLeg tlLine',legInfo(p,j))
  };
  return '<div class="tlStrip">'+ico('car-front',14)+'Время на такси — оценка с учётом запаса на дорогу.</div>'+
   '<div class="tlLine tlLegHead">'+['Откуда и куда','В пути','Настройка','Запись','Свободен','Задание',''].map(t=>'<span>'+t+'</span>').join('')+'</div>'+
    operators.map(x=>{
     const travel=x.legs.reduce((n,{p})=>n+p.arrive-p.depart+(p.handoff18?.min||0),0);
     const range=span(x.legs[0].p.depart,release18(x.legs.at(-1).p));
     return '<details class="tlRoute" open><summary>'+ico('chevron-right',14)+who(x,range)+
       '<span class="spacer"></span><small>'+count(x.legs.length,'выезд','выезда','выездов')+' · В пути '+len(travel)+'</small></summary>'+
       x.legs.map(row).join('')+'</details>'
    }).join('')
 }
 function board(){
  const groups=[['К выполнению',['planned'],'circle-dashed'],['В пути и на месте',['enroute','arrived','ready'],'navigation'],
   ['Запись',['recording'],'circle-play'],['Проблемы',['issue'],'circle-alert'],['Закрыто',['done','cancelled'],'circle-check']];
  return '<div class="tlSurface" tabindex="0" role="region" aria-label="Задания по этапам"><div class="tlBoard">'+groups.map(([name,states,icon])=>{
   const set=jobs.filter(j=>states.includes(j.state));
   const cards=set.map(j=>{
    const warn=alarm(j);
    return jobBtn(j,'<span class="tlCardWhen">'+ref(j)+time(first(j))+' → '+time(j.start)+'<span class="spacer"></span>'+badge(j.status)+'</span>'+
      '<b translate="no">'+esc(j.name)+'</b><small>'+esc(process(j))+'</small>'+
      '<span class="tlCardTeam">'+ico('users',13)+esc(team(j))+'</span>'+
      '<span class="tlIcon">'+ico('video',13)+span(j.start,j.end)+'</span><small>'+devices(j.devices)+' · '+hours(j.hours)+'</small>'+
      (revised(j)?'<small class="tlMoving">'+esc(revised(j))+'</small>':'')+
      (warn?'<small class="tlWarn">'+esc(warn)+'</small>':'')+
      '<span class="tlCardNext">'+status(j)+'<small>'+esc(next(j))+'</small></span>','tlCard',runTitle(j)+' · '+next(j))
   }).join('');
   return '<section><h3>'+ico(icon,14)+name+'<small>'+set.length+'</small></h3>'+(cards||'<p>Нет заданий</p>')+'</section>'
  }).join('')+'</div></div>'
 }
 function fact(){
  const initial=j=>originals.get(j.id)?.hours??baseline(j);
  const groups=new Map();
  for(const j of jobs){
   if(!groups.has(j.line))groups.set(j.line,[]);
   groups.get(j.line).push(j);
  }
  const amounts=arr=>{
   const a=sum(arr,initial),b=sum(arr,current),c=sum(arr,actual),delta=c-a;
   return '<span class="tlAmount" data-title="Исходный план">'+hours(a)+'</span>'+
    '<span class="tlAmount" data-title="Сейчас">'+hours(b)+'</span>'+
    '<span class="tlAmount" data-title="Факт">'+hours(c)+'</span>'+
    '<span class="tlAmount '+(delta<-.005?'tlWarn':delta>.005?'tlOk':'tlSub')+'" data-title="К плану">'+signed(delta)+'</span>'
  };
  const totalCost=sum(jobs,j=>initial(j)*(originals.get(j.id)?.rate??j.rate));
  const cost=sum(jobs,j=>current(j)*j.rate),spent=sum(jobs,j=>actual(j)*j.rate);
  const caption='<div class="tlStrip tlSummary">Сбор на площадках <span>По плану <b>'+cash(totalCost)+'</b></span><span>Сейчас <b>'+cash(cost)+'</b></span><span>По факту <b>'+cash(spent)+'</b></span><span class="spacer"></span><span>Без дороги и оплаты операторов</span></div>';
  const header='<div class="tlFact tlFactHead">'+['Процесс и локация','План','Сейчас','Факт','К плану','Старт','Финиш','Статус',''].map(n=>'<span>'+n+'</span>').join('')+'</div>';
  const details=[...groups].sort(([a],[b])=>a-b).map(([i,set])=>{
   const requirement=o?.requirements?.[i];
   const name=requirement?(requirement.topic||TAX[requirement.l2]?.[1]||reqName7(requirement)):process(set[0]);
   const line=o?.plan?.lines?.[i];
   const left=line?'Остаток заказа · '+hours(Math.max(0,line.target-line.collected)):'';
   const rows=set.map(j=>{
    const facts=events.get(j.id)||new Map,base=originals.get(j.id)||j.baseline||j;
    const moment=(title,expected,type)=>{
     const real=facts.get(type);
     return '<span class="tlMoment" data-title="'+title+'"><b>'+time(real)+'</b>'+sub('План '+(j.fromJob?'—':time(expected)))+'</span>'
    };
    const note=[j.process,team(j),revised(j)].filter(Boolean).join(' · ');
    return jobBtn(j,'<span class="tlStops">'+ref(j)+'<span><b class="tlStopName">'+badge(j.status)+label(j.name)+'</b>'+sub(note)+'</span></span>'+
     amounts([j])+moment('Старт',base.start,'start')+moment('Финиш',base.end,'done')+
     '<span class="tlFactState">'+status(j)+(facts.has('photo')?sub('Фото '+time(facts.get('photo'))):'')+'</span>'+ico('chevron-right',13),
     'tlFact tlFactRow',runTitle(j)+' · Исходный план '+hours(initial(j))+' · По факту '+hours(actual(j)))
   }).join('');
   return '<details class="tlFactSection" open><summary class="tlFact tlFactTitle"><span class="tlIcon">'+ico('chevron-right',13)+label(name)+'</span>'+
    amounts(set)+'<small class="tlClip">'+left+'</small></summary>'+rows+'</details>'
  }).join('');
  return caption+header+details+'<div class="tlFact tlTotal"><b>За день</b>'+amounts(jobs)+'</div>'+
   '<div class="tlHint">'+ico('info',14)+'<span>План фиксируется при подтверждении смены. «Сейчас» учитывает замены. Факт складывается из подтверждённых часов, отклонение считается от исходного плана.</span></div>'
 }
 function reserve(){
  const candidates=new Map(jobs.map(j=>[j.id,j.reserves||[]]));
  const transfers=new Map;
  for(const j of jobs)if(j.fromJob){
   if(!transfers.has(j.fromJob))transfers.set(j.fromJob,[]);
   transfers.get(j.fromJob).push(j)
  }
  const placesUsed=new Set(jobs.map(j=>j.siteId));
  const green=run.cfg?.greenReserve??1,yellow=run.cfg?.yellowReserve??3;
  const required=j=>j.status==='green'?green:yellow;
  const quota=k=>count(k,'замена','замены','замен');
  const ready=b=>!placesUsed.has(b.siteId)&&!b.blockers?.length&&b.hours>0&&b.devices>0;
  const available=j=>new Set(candidates.get(j.id).filter(ready).map(b=>b.siteId)).size;
  const active=jobs.filter(j=>!failed(j));
  const gap=active.reduce((n,j)=>n+Math.max(0,required(j)-available(j)),0);
  const caption='<div class="tlStrip"><span class="tlIcon">'+badge('green')+'Уже снимали · '+quota(green)+'</span><span class="tlIcon">'+badge('yellow')+
   'Готовы к съёмке · '+quota(yellow)+'</span><span class="spacer"></span>'+(active.length?'<span class="'+(gap?'tlWarn':'tlOk')+'">'+
   (gap?'Нужно ещё · '+gap:'По количеству достаточно')+'</span>':'')+'</div>';
  const cards=jobs.map(j=>{
   const list=candidates.get(j.id),n=available(j),need=required(j);
   const changed=transfers.get(j.id)||[];
   const replacements=new Map(changed.map(other=>[other.siteId,other]));
   const chip=failed(j)||j.state==='done'?status(j):'<span class="tlIcon '+(n<need?'tlWarn':'tlOk')+'">'+ico(n<need?'circle-alert':'check',13)+n+' из '+need+'</span>';
   const free=list.filter(ready);
   // The same team may be needed at multiple alternatives. Report a
   // single-stop ceiling; never promise a sum of incompatible options.
   const max=free.reduce((best,b)=>Math.max(best,b.devices),0);
   const full=free.some(b=>b.devices>=j.devices&&b.hours>=j.hours);
   const capacity=n&&!failed(j)&&j.state!=='done'?'<p class="tlRoom '+(full?'':'tlWarn')+'">'+
    (max<j.devices?'Одна замена примет до '+devices(max)+' из '+number(j.devices):full?'Есть замена на весь объём':'Устройства поместятся, но одной площадки не хватит на весь объём часов')+
    (max<j.devices?' · При полном отказе понадобится несколько площадок':'')+'</p>':'';
   const row=b=>{
    const used=placesUsed.has(b.siteId),taken=replacements.get(b.siteId);
    const schedule=Number.isInteger(b.start)&&Number.isInteger(b.end)?span(b.start,b.end)+(Array.isArray(b.crew)?' · '+team(b):Number.isInteger(b.crew)&&b.crew>0?' · '+count(b.crew,'оператор','оператора','операторов'):''):'';
    const why=taken?'Назначена замена № '+num.get(taken.id):used?'Уже в смене':b.blockers?.[0]||schedule||b.issues?.[0]||b.process||'';
    return jobBtn(taken||j,'<span><b class="tlStopName">'+badge(b.status||'yellow')+label(b.name)+'</b>'+
      (why?'<small class="tlClip '+(taken?'tlOk':used||b.blockers?.length?'tlWarn':'')+'">'+esc(why)+'</small>':'')+'</span>'+
      '<span class="tlAmount">'+km(b)+'</span><span class="tlAmount">'+devices(b.devices)+'</span>'+
      '<span class="tlAmount">'+hours(b.hours)+'</span><span class="tlAmount">'+cash(b.rate)+'/ч</span>'+ico('chevron-right',13),
      'tlAlternative',j.name+' → '+b.name+' · '+km(b)+' · '+devices(b.devices)+' · '+hours(b.hours)+(why?' · '+why:''))
   };
   // Activated alternatives leave the reserve list. Keep the assignment
   // linked to its parent with the actual number of devices transferred.
   const rows=changed.map(x=>row({...x,km:x.crew[0].km,unknown:x.crew[0].unknown})).join('')+
     list.filter(b=>!replacements.has(b.siteId)).map(row).join('');
   return '<section class="tlReserve">'+jobBtn(j,ref(j)+'<span><b class="tlStopName">'+badge(j.status)+label(j.name)+'</b>'+
    sub(process(j)+' · '+devices(j.devices)+' · '+hours(j.hours))+'</span><span class="spacer"></span>'+chip,'tlReserveMain')+
    (rows?rows+capacity:need?'<p>Не найдено подходящих жёлтых площадок по этому требованию.</p>':'<p>Для этой площадки резерв отключён.</p>')+'</section>'
  }).join('');
  return caption+'<div class="tlReserveGrid">'+cards+'</div>'+
    '<div class="tlHint">'+ico('info',14)+'<span>До назначения варианты замены не входят в план часов. При нехватке работников откройте задание и укажите число свободных устройств.</span></div>'
 }
 const content=!jobs.length?noJobs:mode==='list'?routes():mode==='board'?board():mode==='fact'?fact():mode==='reserve'?reserve():gantt();
 return '<div class="tl15">'+content+'</div>'
}
// Keep linked itinerary and recording segments discoverable with the keyboard too.
function tlFocus15(e){
 const el=e.target.closest?.('.tl15 .tlChart [data-act="op15Job"]');
 if(!el||el.contains(e.relatedTarget))return;
 const frame=el.closest('.tl15'),on=e.type==='mouseover'||e.type==='focusin';
 for(const row of $$('[data-act="op15Job"]',frame))row.classList.toggle('tlLinked',on&&row.dataset.key===el.dataset.key);
 const text=$('.tlHint span',frame);
 if(text){
  if(!text.dataset.hint)text.dataset.hint=text.textContent;
  text.textContent=on?el.title:text.dataset.hint
 }
}
for(const ev of ['mouseover','mouseout','focusin','focusout'])document.addEventListener(ev,tlFocus15);

document.addEventListener('toggle',e=>{
 const d=e.target;
 if(!d.matches?.('.tlChart details[data-tl17]'))return;
 if(d.open)tlView17.open.add(d.dataset.tl17);
 else tlView17.open.delete(d.dataset.tl17);
 const chart=d.closest('.tlChart');
 const btn=chart?.closest('.tl15')?.querySelector('[data-g17="all"]');
 if(btn)btn.setAttribute('aria-pressed',String(!chart.querySelector('.g17Backups:not([open])')))
},true);
document.addEventListener('click',e=>{
 const control=e.target.closest?.('.tl15 [data-g17]');
 if(!control)return;
 const area=control.closest('.tl15').querySelector('.g17Surface');
 if(control.dataset.g17==='zoom'){
  tlView17.zoom=area.classList.toggle('g17Zoom');
  control.setAttribute('aria-pressed',String(tlView17.zoom))
 }else{
  const open=!!area.querySelector('.g17Backups:not([open])');
  for(const d of $$('.g17Backups',area))d.open=open;
  control.setAttribute('aria-pressed',String(open))
 }
});

