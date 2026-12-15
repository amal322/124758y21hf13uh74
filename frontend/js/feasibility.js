/* Preflight is read-only. Forecast rows exist only inside the trial ledger.
   Sending a request to the model is a separate, explicit action. */
function feasWindows18(o,date){
 if(typeof shiftCfg18!=='function')return [opConfig15(o)];
 return (dualDay18(o,date)?[1,2]:[1]).map(n=>shiftCfg18(o,date,n))
}
function feasTrial15(o,m,minute){
 const base=opConfig15(o),prior=typeof capacityRuns16==='function'?capacityRuns16().filter(x=>x.orderId!==o.id):[...opRuns15()];
 const days=Math.min(7,m.days||0);
 const t={trialFleet:base.devices,trialDays:days,trialHours:0,trialShortfall:m.target,
  firstShiftOn:null,firstShiftHours:0,firstShiftDevices:0,trialFirstShiftTeam:0,trialAvailable:0,firstShiftBackupsMissing:0};
 for(let i=0;i<days&&m.people&&t.trialShortfall>0;i++){
  const date=opPlus15(m.start,i);
  const after=i||typeof trainingMode16==='function'&&trainingMode16()?0:minute;
  for(const source of feasWindows18(o,date)){
   if(!t.trialShortfall)break;
   // Freeze the preflight's clock so reviewing an estimate doesn't change it.
   const cfg={...source,startFrom16:after};
   const r=dispatch15(o,date,cfg,db.people,prior,{realOnly:true,after});
   const jobs=r.jobs.filter(j=>!j.blockers.length);
   if(!jobs.length)continue;
   const hours=jobs.reduce((s,j)=>s+lifeUnits8(j.hours),0)/100;
   if(!t.firstShiftOn)Object.assign(t,{
    trialFleet:cfg.devices,firstShiftOn:date,firstShiftHours:hours,firstShiftDevices:jobs.reduce((s,j)=>s+j.devices,0),
    trialFirstShiftTeam:new Set(jobs.flatMap(j=>j.crew.map(p=>p.personId))).size,trialAvailable:r.available,
    firstShiftBackupsMissing:jobs.reduce((s,j)=>s+Math.max(0,dispatchQuota15(j.status,cfg)-j.reserves.filter(b=>!b.blockers.length).length),0)
   });
   t.trialHours=hrRound10(t.trialHours+hours);
   t.trialShortfall=hrRound10(Math.max(0,m.target-t.trialHours));
   prior.push({orderId:o.id,date,cfg,jobs:jobs.map(j=>({...j,state:'done',actual:j.hours}))})
  }
 }
 return t
}
function feasReport15(o,p=orderPlan7(o),minute=opMinute15()){
 const m=hrRiskData10(o,p,day(),o.due);
 const matches=p.lines.flatMap(row=>row.matches.filter(x=>x.hours>0));
 const chosen=[...new Map(matches.map(x=>[x.loc.id,x.loc])).values()];
 const gaps=p.lines.filter(row=>row.gap>0);
 const signed=ctItemsFor10(o).some(c=>ctStatus10(c)==='signed'&&(!o.due||!c.until||c.until>=o.due));
 const missingWorkers=new Set(matches.filter(x=>!x.work?.some(w=>w.hours>0&&w.workers>0)).map(x=>x.loc.id));
 const checks=[
  ['gpsMissing','точный GPS',l=>!l.exact||!geoOK15(l)],
  ['permissionsMissing','соглашение на сбор',l=>permitState(l)!=='yes'],
  ['permissionsExpiring','продление соглашения',l=>o.due&&l.memo?.until&&l.memo.until<o.due&&permitState(l)==='yes'],
  ['processesMissing','часы и работники по процессам',l=>missingWorkers.has(l.id)],
  ['siteHoursUnknown','время работы',l=>!venueWindows15(l.hours).length]
 ];
 const siteNotes=[];
 for(const [key,label,check] of checks){
  const bad=chosen.filter(check);m[key]=bad.length;
  if(bad.length)siteNotes.push(label+' — '+bad.map(l=>l.name).join(', '))
 }
 Object.assign(m,{contractMissing:+!signed,missingCategories:gaps.length,
  neededPerDay:m.days?Math.ceil(lifeUnits8(m.target)/m.days)/100:null},feasTrial15(o,m,minute));
 const critical=[],todo=[];
 if(!m.target)critical.push('Укажите объём сбора в заказе.');
 if(!m.days)critical.push(o.due?'Срок уже прошёл. Согласуйте новую дату сдачи.':'Укажите дату сдачи для проверки загрузки и маршрутов.');
 if(!m.people)critical.push('Добавьте доступных операторов в HR и укажите их графики и точки выезда.');
 if(m.gap)critical.push('Подберите площадки ещё на '+hr7(m.gap)+' — '+gaps.map(x=>(reqName7(x.r)||'Позиция '+(x.index+1))+' · '+hr7(x.gap)).join(', ')+'.');
 if(m.unknownPeople)todo.push('Нет истории выполнения задач у части команды ('+m.unknownPeople+' чел.). Сверьте нормативы выработки.');
 if(m.shortfall)critical.push('По графику команды не хватает '+hr7(m.shortfall)+'. '+(m.morePeople?'При текущей выработке потребуется ещё около '+count(m.morePeople,'оператора','операторов','операторов')+'. ':'')+
  (m.nightCapacity?'Проверьте возможность ночных смен до '+hr7(m.nightCapacity)+' с учётом режима площадок.':'Добавьте смены или перенесите срок.'));
 if(m.trialDays&&m.target&&m.people&&m.trialShortfall){
  const all=m.days===m.trialDays;
  if(all||m.trialHours<m.target*m.trialDays/m.days){
   (all?critical:todo).push((all?'Пробный график до сдачи не покрывает '+hr7(m.trialShortfall)+'.':'В первые '+m.trialDays+' дн. темп ниже требуемого.')+
    (!m.firstShiftOn?' Нет доступных выездов. Проверьте адреса выезда операторов, графики площадок и данные процессов.':' Проверьте парк устройств, занятость бригад и доступные смены.'))
  }
 }
 if(m.reserve)todo.push('Подтвердите резерв на '+hr7(m.reserve)+' перед обещанием объёма клиенту.');
 if(siteNotes.length)todo.push('Уточните по площадкам — '+siteNotes.join('. ')+'.');
 if(m.firstShiftBackupsMissing)todo.push('На первую смену не хватает запасных площадок — '+m.firstShiftBackupsMissing+'. Подберите замены по тем же процессам.');
 if(m.otherGap||m.backlog)todo.push('Сверьте очередь других заказов. Просрочено '+hr7(m.backlog)+', дефицит к сроку '+hr7(m.otherGap||0)+'.');
 todo.push(...crewRisks13(m));
 if(!signed)todo.push('Проверьте договор с клиентом. В заказе нет подписанного контракта, покрывающего срок.');
 if(!o.owner?.trim())todo.push('Назначьте владельца заказа справа.');
 const verdict=critical.length?'Пока не подтверждать клиенту':todo.length?'Можно взять с условиями':'Можно взять по текущей оценке';
 return {m,critical,todo,verdict,minute}
}
// Keep the exact aggregate inputs shown to the reviewer in memory only.
const feasSeen15=new WeakMap;
const feasCache16=new Map();
function autoRisk16(){
 if(!integr8.auto10||!integr8.llm||typeof isTraining16==='function'&&isTraining16()||fly||!['planning','orders'].includes(view))return;
 const area=$('#feasModel15');
 if(!area||area.dataset.requested||area.dataset.busy||!f.feasOpen15||f.feasOpen15!==f.orderId)return;
 area.dataset.requested='1';
 return feasAction15('feas15Assess',f.orderId,null,true)
}
function feasPanel15(o,p){
 if(o.plan)return '';
 const open=f.feasOpen15===o.id;
 const head=btn(open?'feas15Close':'feas15Open',o.id,ico(open?'chevron-down':'chevron-right',14)+'Проверка заказа'+(!open?'<small>Срок, команда и риски</small>':''),'txt','', 'aria-expanded="'+open+'"');
 if(!open)return '<div class="feas15">'+head+'</div>';
 const r=feasReport15(o,p),{m,critical,todo,verdict}=r;
 feasSeen15.set(o,JSON.stringify(r));
 const stat=(label,value)=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 const notes=(rows,cls)=>rows.length?'<ul class="'+cls+'">'+rows.map(row=>'<li>'+esc(row)+'</li>').join('')+'</ul>':'';
 const draft=(o.stage||'draft')==='draft';
 const pending=db.drafts12?.some(d=>d.order?.id===o.id);
 const dualDays=Array.from({length:m.trialDays},(_,i)=>opPlus15(m.start,i)).filter(d=>typeof dualDay18==='function'&&dualDay18(o,d));
 const next=draft&&o.owner?.trim()?btn('feas15Accept',o.id,'Подтвердить и взять в работу'+ico('arrow-right',13),'btn violet'):'';
 return '<section class="feas15 open" id="feasReport15" data-minute="'+r.minute+'" data-order="'+esc(o.id)+'">'+
 '<header>'+head+'<strong class="'+(critical.length?'late7':todo.length?'reserve7':'main7')+'">'+verdict+'</strong></header>'+
 '<div class="feasMetrics15">'+stat('Нужно в день',m.days?hr7(m.neededPerDay):'Нет срока')+
 stat('Свободно до сдачи',m.free==null?'Нет оценки':hr7(m.free)+' / '+hr7(m.target))+
 stat('На других заказах',m.otherHours==null?'Нет оценки':hr7(m.otherHours))+
 stat('Пробный график'+(m.trialDays?' · '+m.trialDays+' дн.':''),m.trialDays?hr7(m.trialHours):'Нет оценки')+'</div>'+
 (m.trialDays?'<p>Парк '+m.trialFleet+' устр. · '+(m.firstShiftOn?'Первый выезд '+dt(m.firstShiftOn)+' · '+m.trialFirstShiftTeam+' из '+m.trialAvailable+' операторов · '+m.firstShiftDevices+' устр. · '+hr7(m.firstShiftHours):'Пока без выездов')+'. Расчёт по доступным площадкам с учётом дороги и настройки. Без бронирования.</p>':'')+
 (dualDays.length?'<p>Две смены по плану · '+dualDays.map(d=>dt(d)).join(', ')+'. Для каждой смены проверены свободные часы общих операторов и остаток заказа.</p>':'')+
 (pending?'<p class="reserve7">Проверена сохранённая версия без правок из черновика.</p>':'')+
 notes(critical,'feasCritical15')+notes(todo,'')+
 '<div class="feasModel15" id="feasModel15" aria-live="polite">'+(integr8.llm?'Расчёт выполнен локально. Модель получит только даты и сводные показатели без имён и ставок.':'Локальная оценка. Для анализа моделью подключите LLM в разделе «Подключения».')+'</div>'+
 '<footer>'+btn('feas15Assess',o.id,ico('sparkles',14)+'Оценить риски с ИИ','txt link')+next+'</footer></section>'
}
async function feasAction15(a,k,el,automatic=false){
 const o=orderById7(k);
 if(!['orders','planning'].includes(view)||!o||o.plan||fly)return;
 if(a==='ordRegReview'){
  if(shownRegistry12()&&(o.stage||'draft')==='draft')go('orders',{orderId:k,ordersPage:'details',feasOpen15:k},true);
  return
 }
 if(f.orderId!==k)return;
 if(['ordLifeReview','feas15Open','feas15Close'].includes(a)){
  f.feasOpen15=a==='feas15Close'?'':k;
  render(true);return
 }
 const panel=$('#feasReport15'),area=$('#feasModel15');
 if(f.feasOpen15!==k||!panel||panel.dataset.order!==k||!area)return;
 if(a!=='feas15Accept'&&(a!=='feas15Assess'||area.dataset.busy))return;
 const report=()=>feasReport15(orderById7(k),undefined,+panel.dataset.minute);
 const r=report(),stamp=JSON.stringify(r);
 if(stamp!==feasSeen15.get(o)){
  render(true);return toast('Условия изменились. Проверьте обновлённую оценку.')
 }
 if(a==='feas15Accept'){
  if(area.dataset.busy)return toast('Дождитесь оценки рисков.');
  f.feasOpen15='';return lifecycleAct8('ordLifeReview',k,el)
 }
 if(!integr8.llm){area.textContent='Модель не подключена. Доступен локальный расчёт выше. Настройте LLM в разделе «Подключения».';return}
 const model=integr8.models?.risks||integr8.model;
 area.dataset.requested='1';area.dataset.busy='1';area.textContent='Модель оценивает риски и условия выполнения…';
 try{
  const signature=JSON.stringify([k,model,r.m]);
  const req=automatic&&feasCache16.get(signature)||api8('assist',{kind:'risks',metrics:r.m});
  if(automatic){
   if(feasCache16.size>=20)feasCache16.delete(feasCache16.keys().next().value);
   feasCache16.set(signature,req);
   req.catch(()=>feasCache16.delete(signature))
  }
  const data=(await req).result;
  if(automatic&&!integr8.auto10)return;
  if(!area.isConnected||!['orders','planning'].includes(view)||f.orderId!==k||f.feasOpen15!==k||!orderById7(k)||orderById7(k).plan)return;
  if(!integr8.llm||model!==(integr8.models?.risks||integr8.model)||stamp!==JSON.stringify(report())){render(true);return}
  if(!data?.summary)throw Error();
  const list=(label,items)=>Array.isArray(items)&&items.length?'<b>'+label+'</b><ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
  area.innerHTML='<b>Оценка ИИ</b><p>'+esc(data.summary)+'</p>'+list('Риски',data.risks)+list('Что потребуется',data.actions)
 }catch{
  if(area.isConnected)area.textContent='Не удалось получить ответ модели. Локальный расчёт сохранён выше. Проверьте подключение и повторите запрос.'
 }finally{delete area.dataset.busy}
}

