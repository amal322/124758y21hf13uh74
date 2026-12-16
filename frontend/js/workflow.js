/* A forecast is not a shift. One persisted proposal per order/day/shift may hold a
   reservation. Only launch commits the order baseline and opens the event log. */
const isTraining16=()=>typeof trainingMode16==='function'&&trainingMode16();
const proposals16=()=>db.proposals16||[];
const proposal16=(o,d,n=1)=>proposals16().find(p=>p.orderId===o.id&&p.date===d&&shiftNo18(p)===n);
function approvalFor16(o){return proposals16().filter(p=>p.approved&&p.orderId===o.id).sort((a,b)=>a.date.localeCompare(b.date)||shiftNo18(a)-shiftNo18(b))[0]}
function capacityRuns16(){
 return [...opRuns15(),...proposals16().filter(p=>p.approved).map(p=>p.approved)]
}
function validOverrides16(rows){
 return rows===undefined||Array.isArray(rows)&&new Set(rows.map(x=>x?.siteId)).size===rows.length&&rows.every(x=>x&&opId15(x.siteId)&&
 ['normal','high','low','exclude'].includes(x.priority)&&opStrings15(x.people)&&x.people.every(opId15)&&new Set(x.people).size===x.people.length)
}
function validProposals16(data){
 const a=data.proposals16;if(a===undefined)return true;
 try{
  if(!Array.isArray(a)||new Set(a.map(opSlot15)).size!==a.length)return false;
  const slots=new Map([...a,...(data.runs15||[])].map(v=>[opSlot15(v),v]));
  for(const row of slots.values())if(shiftNo18(row)===2){
   const earlier=slots.get(row.orderId+'|'+row.date+'|1');
   if(!earlier||earlier.cfg.end>row.cfg.start)return false
  }
  return a.every(p=>{
   const o=data.orders.find(x=>x.id===p.orderId);
   if(!o||p.custom!==undefined&&(!opStrings15(p.custom)||p.custom.some(k=>!['wage','devices','kmRate','yieldPct'].includes(k)))||!lifeDate8(p.date)||!lifeDate8(p.end)||p.date>p.end||!opValidCfg15(p.cfg)||!validOverrides16(p.cfg.overrides16)||
    (data.runs15||[]).some(x=>opSlot15(x)===opSlot15(p)))return false;
   if(p.history!==undefined&&(!Array.isArray(p.history)||!p.history.every(t=>Number.isSafeInteger(t.at)&&Array.isArray(t.jobs)&&Number.isSafeInteger(t.logicVersion))))return false;
   const r=p.approved;
   if(!r)return true;
   if(!['review','active'].includes(o.stage)||!Array.isArray(p.snapshot?.lines)||r.target<=0)return false;
   if(p.basedOn16!==undefined&&(!opStrings15(p.basedOn16)||!p.basedOn16.every(opId15)))return false;
   if(!r.approved16||r.live||r.events.length||opSlot15(p)!==opSlot15(r)||!r.jobs.length||r.jobs.some(j=>j.state!=='planned')||
    JSON.stringify(r.cfg)!==JSON.stringify(p.cfg)||!Number.isSafeInteger(r.approvedAt16)||typeof p.signature!=='string')return false;
   return validRuns15({orders:[{id:o.id,plan:p.snapshot}],runs15:[r]})
  })
 }catch{return false}
}
function flowMin16(o){
 const raw=orderById7(o.id),older=raw&&approvalFor16(raw)?.date;
 // Retain access to an unlaunched reservation after midnight so the
 // dispatcher can explicitly release it before starting a replacement.
 return raw?.plan?.start||(older&&older<day()?older:day())
}
function projectedOrder16(raw,d,end){
 if(raw.plan)return raw;
 // Missing owner and overdue orders may still be inspected, never approved.
 const projected=makeLife8({...raw,owner:raw.owner?.trim()||'—',due:''},orderPlan7(raw),d,end,true);
 if(!projected.next)return null;
 return {...raw,plan:projected.next.plan}
}
function flowDefaultDay16(raw){
 const selected=approvalFor16(raw)?.date;
 if(selected)return selected;
 if(opSaved15(raw,day()))return day();
 const start=raw.plan?.start||day(),last=raw.plan?.end||raw.due;
 const cfg=opConfig15(raw);
 const today=day(),first=!isTraining16()&&opMinute15()+30>=cfg.end&&(!last||last>today)?opPlus15(today,1):today;
 return last&&last<first?last:first<start?start:first
}
function flowCfg16(raw,d,p){
 if(p?.approved)return clone(p.approved.cfg);
 const base=opConfig15(raw),cfg=clone(p?.cfg||base);
 // Global rules apply to drafts. Only deliberate per-day overrides take precedence.
 Object.assign(cfg,logicCurrent15().values);
 // Use automatic road estimates for new drafts even after importing legacy preferences.
 for(const k of logicRoad17)cfg[k]=logicInitial15.values[k];
 for(const k of ['wage','devices','kmRate','yieldPct'])if(!p?.custom?.includes(k))cfg[k]=base[k];
 if(!isTraining16()&&d===day())cfg.startFrom16=opMinute15()+5;
 else delete cfg.startFrom16;
 return cfg
}
function calculate16(o,d,cfg,priorIds=null,extra=[]){
 const prior=capacityRuns16().filter(r=>(r.orderId!==o.id||r.date!==d||shiftNo18(r)!==shiftNo18(cfg))&&(!priorIds||r.date!==d||priorIds.includes(r.id))).concat(extra);
 const v=dispatch15(o,d,cfg,db.people,prior,{realOnly:true});
 return {...v,id:'run_'+id(),logicVersion:logicCurrent15().version,orderId:o.id,date:d,cfg:clone(cfg),baseline:clone(v.jobs),events:[],live:false,rev:0,createdAt:Date.now()}
}
function currentShift16(){
 const raw=orderById7(f.orderId);
 if(!raw||!['review','active'].includes(raw.stage)||f.opDemo)return {};
 const min=flowMin16(raw),max=raw.plan?.end||raw.due;
 const requested=lifeDate8(f.opDate)?f.opDate:flowDefaultDay16(raw);
 const d=max&&max<requested?max:requested<min?min:requested;
 const n=selectedShift18(raw,d),p=proposal16(raw,d,n),end=raw.plan?.end||approvalFor16(raw)?.end||(p?.end>=d&&(!raw.due||p.end<=raw.due)?p.end:raw.due||opPlus15(d,6));
 const o=projectedOrder16(raw,d,end);
 if(!o)return {raw};
 const saved=opSaved15(o,d,n);
 if(saved||p?.approved)return {raw,o,p,r:saved||p.approved};
 if(!opDraft15||opDraft15.orderId!==raw.id||opDraft15.date!==d||shiftNo18(opDraft15)!==n||!opDraft15.forecast16){
  opDraft15=shiftPreview18(o,d,shiftCfg18(raw,d,n));opDraft15.forecast16=true
 }
 return {raw,o,p,r:opDraft15}
}
function isEditable16(o,r){return !!(o&&r&&!r.approved16&&!opSaved15(o,r.date,shiftNo18(r))&&db!==opDemoDb15&&!f.opDemo)}
function flowPersist16(action){
 if(typeof tgStale15!=='undefined'&&tgStale15){toast('Изменения в другой вкладке. Обновите страницу перед сохранением.');return false}
 if((!storable||readError)&&!isTraining16()){toast('Хранилище недоступно. Скачайте копию базы.');return false}
 const prev=clone(db);
 try{
  action();if(!validProposals16(db)||!validRuns15(db))throw Error('Не удалось проверить данные смены.');
  persist();if(!storable&&!isTraining16())throw Error('Недостаточно места. Изменение отменено.')
 }catch(e){db=prev;opDraft15=null;toast(e.message);return false}
 return true
}
function writeDraft16(ctx,cfg,end,custom){
 const {raw,o,p,r}=ctx;
 if(!isEditable16(o,r)||!opValidCfg15(cfg)||shiftNo18(cfg)!==shiftNo18(r)||shiftLimits18(o,r.date,cfg)||!validOverrides16(cfg.overrides16))return false;
 return flowPersist16(()=>{
  const next=shiftDraft18(raw,r.date,shiftNo18(r),cfg,end||o.plan.end,custom);
  const sibling=proposal16(raw,r.date,3-shiftNo18(r));
  if(sibling&&!sibling.approved)sibling.end=next.end;
  db.proposals16=[...proposals16().filter(v=>v!==p),next];f.opDate=r.date
 })
}
function applyEdits16(rows){
 const ctx=currentShift16();
 if(!ctx.r||!validOverrides16(rows)||!writeDraft16(ctx,{...ctx.r.cfg,overrides16:clone(rows)}))return false;
 f.opJob='';f.opPerson='';render(false);return true
}
function flowFinger16(raw,o,r){
 // Ignore generated IDs only. A change to a requirement, crew, rate, hours,
 // travel, backup, deadline or allocation forces an explicit second review.
 return JSON.stringify([raw.name,raw.owner,raw.due,raw.requirements,raw.locationIds,raw.maxRate,raw.siteLimit,raw.hoursPerDevice,raw.country,raw.city,
  o.plan.start,o.plan.end,o.plan.lines,r.target,r.hours,r.devices,r.cfg,r.jobs.map(({id,...v})=>v)])
}
function flowErrors16(ctx){
 const {o,raw,r,p}=ctx,errors=[],cfg=r.cfg;
 if(!raw.owner?.trim())errors.push('Укажите владельца заказа.');
 if(r.date<day()&&!isTraining16())errors.push(r.approved16?'Нажмите «Изменить план» и выберите новую дату.':'Выберите текущую или будущую дату.');
 if(!isTraining16()&&r.date===day()&&r.jobs.some(j=>j.crew.some(c=>c.depart<opMinute15())))errors.push('Время выезда прошло. Обновите расчёт.');
 if(db.drafts12?.some(d=>d.order?.id===o.id))errors.push('Сохраните или удалите черновик изменений в заказе.');
 if(!raw.plan&&approvalFor16(raw)&&approvalFor16(raw).date!==r.date&&!p?.approved)errors.push('Первая смена уже подтверждена на '+dt(approvalFor16(raw).date)+'. Запустите её или нажмите «Изменить план».');
 const limit=shiftLimits18(o,r.date,cfg);
 if(limit)errors.push(limit);
 if(r.previewAfter18)errors.push('Сначала подтвердите первую смену, чтобы закрепить остаток заказа.');
 if(!r.jobs.length)errors.push('Нет доступных выездов.');
 const missing=r.jobs.reduce((s,j)=>s+Math.max(0,dispatchQuota15(j.status,cfg)-j.reserves.filter(b=>!b.blockers.length).length),0);
 if(missing&&cfg.strictReserve16!==0)errors.push('Не хватает запасных площадок — '+missing+'. Проверьте резерв и правила.');
 if(cfg.minCover16>0&&lifeUnits8(r.hours)*100<lifeUnits8(r.target)*cfg.minCover16)errors.push('Покрытие ниже '+cfg.minCover16+'% цели смены.');
 if(cfg.budget16>0&&(cost15(r).unknown.length||cost15(r).total>cfg.budget16))errors.push('Расходы превышают лимит '+opMoney15(cfg.budget16)+' или известны не все ставки.');
 for(const j of r.jobs)for(const reason of uniq([...j.blockers,...opBlocked15(o,r,j)]))errors.push(j.name+' · '+reason);
 for(const x of cfg.overrides16||[])if(x.people.length&&!r.jobs.some(j=>j.siteId===x.siteId&&JSON.stringify(j.crew.map(q=>q.personId))===JSON.stringify(x.people)))errors.push((findLoc(x.siteId)?.name||'Площадка')+' · не выполнено закрепление команды. Проверьте назначение в параметрах смены.');
 return uniq(errors)
}
function flowRecheck16(ctx){
 const {raw,o,p,r}=ctx,errors=flowErrors16(ctx);
 if(errors.length)return errors;
 // Other orders can subsequently book a second trip by the same operator.
 // Never treat that later stop as the origin of the trip being rechecked.
 // Rebuild against original predecessors, then verify the entire live ledger.
 // Progress from the first shift is accounted for by the ledger. Comparing
 // volatile counters in the signature would invalidate the second shift on
 // every completion even when its assigned volume is still exactly right.
 let spec=o;
 if(p?.approved&&p.snapshot&&dualDay18(raw,r.date)){
  const lines=o.plan.lines.map((l,i)=>({...l,collected:p.snapshot.lines[i]?.collected,accepted:p.snapshot.lines[i]?.accepted}));
  spec={...o,plan:{...o.plan,lines}}
 }
 const fresh=calculate16(o,r.date,r.cfg,p?.approved&&p.basedOn16),stamp=flowFinger16(raw,spec,r);
 if(p?.approved){
  const prior=capacityRuns16().filter(t=>t.id!==r.id);
  const issues=scheduleConflicts18(r,prior);
  if(issues.length)return issues;
  const ledger=dispatchLedger15(o,r.date,prior,r.cfg);
  for(const [i,line] of o.plan.lines.entries()){
   const promised=r.jobs.reduce((n,j)=>n+(j.line===i?lifeUnits8(j.hours):0),0);
   if(promised&&promised+ledger.pending[i]+Math.max(ledger.known[i],lifeUnits8(line.collected))>lifeUnits8(line.target))return ['В других сменах уже распределены часы этого процесса. Пересчитайте план.'];
  }
 }
 if((p?.approved&&p.signature!==stamp)||stamp!==flowFinger16(raw,spec,fresh))return ['Изменились условия заказа или доступность ресурсов. Пересчитайте и подтвердите план заново.'];
 return []
}
function confirmShift16(ctx){
 const {raw,o,p,r}=ctx;
 if(!isEditable16(o,r))return false;
 const errors=flowRecheck16(ctx);
 if(errors.length){toast(errors[0]);return false}
 const frozen=clone(r);delete frozen.forecast16;
 frozen.approved16=true;frozen.approvedAt16=Date.now();
 const next={...p,orderId:o.id,date:r.date,end:o.plan.end,cfg:clone(r.cfg),approved:frozen,basedOn16:capacityRuns16().filter(x=>x.date===r.date).map(x=>x.id),signature:flowFinger16(raw,o,r),snapshot:clone(o.plan)};
 const saved=flowPersist16(()=>{
  db.proposals16=[...proposals16().filter(v=>v!==p),next];
  log('order',o.id,o.name,'План подтверждён',dt(r.date)+' · '+shiftLabel18(r)+' · '+hr7(r.hours)+' · правила v'+r.logicVersion);
  f.opDate=r.date;f.opShift18=shiftNo18(r)
 })
 if(saved&&!isTraining16()&&typeof opAvailability18==='function')void opAvailability18(r.date);
 return saved
}
function reviseShift16(ctx){
 const {raw,p,r}=ctx;
 if(!p?.approved||!r.approved16||opSaved15(raw,r.date,shiftNo18(r)))return false;
 const saved=flowPersist16(()=>{
  (p.history??=[]).push({night17:r.night17,jobs:clone(r.jobs),at:r.approvedAt16,logicVersion:r.logicVersion});
  delete p.approved;delete p.basedOn16;delete p.signature;delete p.snapshot;
  log('order',raw.id,raw.name,'План открыт для изменений',dt(r.date)+' · '+shiftLabel18(r))
 })
 if(saved&&!isTraining16()&&typeof opAvailability18==='function')void opAvailability18(r.date);
 return saved
}
function launchShift16(ctx){
 const {o,raw,r,p}=ctx;
 if(!r?.approved16||p?.approved!==r||opSaved15(o,r.date,shiftNo18(r)))return false;
 if(!isTraining16()&&r.night17&&(r.date!==day()||r.night17.revoking||nightBusy17.has(r.id)))return false;
 const errors=flowRecheck16(ctx);
 if(errors.length){toast(errors[0]);return false}
 const at=Date.now(),first=!raw.plan;
 return flowPersist16(()=>{
  if(first){raw.plan={...clone(o.plan),launchedAt:new Date(at).toISOString()};raw.stage='active'}
  if(!validLife8(raw))throw Error('Проверьте исходные данные заказа.');
  const run={...clone(r),approved16:false,launchedAt16:at,setup25:true,earlier15:(p.history||[]).filter(h=>h.jobs.every(j=>raw.plan.lines[j.line]))};
  run.baseline=clone(run.jobs);run.createdAt=run.approvedAt16;
  db.proposals16=proposals16().filter(v=>v!==p&&!(first&&v.orderId===raw.id&&(v.date<raw.plan.start||v.date>raw.plan.end)));
  opStore15(run);
  log('order',o.id,o.name,first?'План и первая смена запущены':'Смена запущена',dt(r.date)+' · '+shiftLabel18(r)+' · '+hr7(r.hours)+' · '+r.jobs.length+' выездов');
  f.opDate=r.date;f.opShift18=shiftNo18(r)
 })
}
function flowPage16(raw){
 const {o,r}=currentShift16();
 if(!o||!r)return header('Планирование')+empty('Расчёт недоступен','Проверьте даты и требования заказа.',btn('pl11Home','','К планам','btn'),'calendar-range');
 return opPage15(o,null,r)
}
function flowButtons16(o,r,mode){
 if(mode==='shifts')return '';
 const night=btn('night17Here','',ico('moon',14)+'Рассылка','btn','Вечерняя планёрка и маршруты по операторам');
 if(r.approved16){
  const hold=!!r.night17&&!isTraining16()&&(r.date>day()||r.night17.revoking||nightBusy17.has(r.id));
  return night+btn('flow16Revise','',ico('undo-2',14)+'Изменить план','txt')+
   btn('flow16Start','',ico('play',14)+(hold&&r.date>day()?'Старт '+dt(r.date):'Запустить смену'),'btn violet',hold?'Дождитесь даты смены и завершения рассылки':'',hold?'disabled':'')
 }
 return ['settings','shifts'].includes(mode)?'':night+btn('flow16Calculate','',ico('rotate-ccw',14),'btn','Обновить расчёт')+
  btn('flow16Confirm','',ico('calendar-check',14)+'Подтвердить план','btn violet','',''+(r.jobs.length&&!r.previewAfter18?'':'disabled'))
}
function flowStrip16(o,r,saved){
 if(saved){
  const bread=r.jobs.find(j=>j.siteId==='samsa'&&j.devices===20&&j.state==='planned');
  const started=r.jobs.find(j=>j.siteId==='samsa'&&j.originalDevices);
  if(isTraining16()&&started)return incidentStrip17(r,started);
  if(isTraining16()&&bread)return '<div class="opDemo15">'+ico('circle-play',15)+'<span><b>Самсушная</b> · Вышли 15 работников из 20. Куда отправить 5 устройств?</span><div class="spacer"></div>'+btn('flow16Incident','', 'Разыграть сбой'+ico('arrow-right',13),'opPlay15')+'</div>';
  return ''
 }
 const ctx=currentShift16(),errors=(r.approved16?flowRecheck16(ctx):flowErrors16(ctx)).filter(v=>v!=='Нет доступных выездов.'&&!(r.previewAfter18&&v.startsWith('Сначала подтвердите первую смену')));
 const link=(key,txt)=>btn('op15Tab',key,txt+ico('chevron-right',12),'txt link');
 const mark=!!r.approved16;
 const steps=['Составить план','Подтверждение','Старт смены'].map((label,i)=>'<span class="'+(i===(mark?1:0)?'here':i===0&&mark?'ok':'')+'"><i>'+(i===0&&mark?ico('check',12):i+1)+'</i>'+label+'</span>').join('<em></em>');
 const row=(!storable?'<div class="guard16">Изменения доступны только в этой вкладке. Скачайте копию базы перед закрытием.</div>':'')+'<div class="wf16"><div class="seq16">'+steps+'</div><span class="spacer"></span>'+
 (mark?'Ресурсы забронированы · v'+r.logicVersion:'Логика v'+r.logicVersion+' · '+(r.cfg.overrides16?.length?'Ручных назначений и приоритетов · '+r.cfg.overrides16.length:'Автоподбор'))+
 (!ctx.raw.plan?link('project','Проверка заказа'):'')+'</div>';
 return row+(errors.length?'<div class="guard16" role="status">'+ico('shield-alert',15)+'<div><b>До '+(mark?'старта':'подтверждения')+'</b> '+esc(errors[0])+
 (errors.length>1?'<details><summary>Ещё '+(errors.length-1)+'</summary>'+errors.slice(1).map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':'')+'</div></div>':'')
}
function flowProject16(o,r){
 const raw=orderById7(o.id),p=orderPlan7(raw);
 return '<div class="planning9 opReview15"><div class="planningInner9"><h2 translate="no">'+esc(raw.name)+'</h2>'+orderMeta9(raw,true)+regOwner9(raw)+
 '<p class="opMuted15">Сбор с '+dt(r.date)+' по '+dt(o.plan.end)+' · '+planRate9(r.date,o.plan.end,p.hours)+'</p>'+
 feasPanel15(raw,p)+planningRows9(p)+planWork12(raw,p)+'</div></div>'
}
function flowEnd16(o,r){
 if(orderById7(o.id)?.plan||approvalFor16(o))return '';
 return field('Собрать до',inp('finish16',o.plan.end,'','type="date" min="'+r.date+'" '+(o.due?'max="'+o.due+'"':'')+' required'))
}
function flowAction16(a,k,el){
 if(view!=='planning'||f.opDemo)return;
 const ctx=currentShift16(),{raw,o,r,p}=ctx;
 if(!o||!r)return;
 const update=(message,mode='gantt')=>{f.opTab=mode;opRefreshUi15();toast(message)};
 if(a==='flow16Incident'&&isTraining16()&&opSaved15(o,r.date,shiftNo18(r))===r&&r.jobs.some(x=>x.siteId==='samsa'&&x.devices===20&&x.state==='planned')){
  if(flowPersist16(()=>{
   opSimulate15(o,r,'samsa');
   log('order',o.id,o.name,'Учебный сбой',dt(r.date)+' · Вышли 15 из 20')
  })){update('План обновлён по факту. Сравните с исходным в «План / факт».','gantt');reviewsPulse17()}
  return
 }
 if(a==='flow16Calculate'&&isEditable16(o,r)){
  opDraft15=null;return update('Расчёт обновлён. Ручные назначения сохранены.',f.opTab||'gantt')
 }
 if(['flow16Revise','flow16Start'].includes(a)&&nightBusy17.has(r.id))return toast('Дождитесь результата рассылки.');
 if(a==='flow16Revise'&&r.night17&&!isTraining16())return nightRevoke17(ctx);
 if(a==='flow16Revise'&&reviseShift16(ctx))return update('Бронь снята. Предыдущая версия сохранена.','edit');
 if(a==='flow16Confirm'&&confirmShift16(ctx))return update('План подтверждён. Смена ещё не запущена.');
 if(a==='flow16Start'&&r.approved16){
  const errors=flowRecheck16(ctx);
  if(errors.length)return toast(errors[0]);
  const s=opSummary15(r);
  const live=!isTraining16()&&r.date===day()&&r.night17&&telegramReady15()&&r.jobs.every(j=>j.crew.every(c=>telegramReady15(c.personId)));
  const text=[o.name+' · '+dt(r.date)+' · '+shiftLabel18(r)+' · '+window18(r.cfg),sites(r.jobs.length)+' · '+s.people+' опер. · '+r.devices+' устр. · '+hr7(r.hours)+' · '+opMoney15(s.cost.total),
    r.unfilled?'Вне этой смены остаётся '+hr7(r.unfilled)+' из цели смены.':'',
    s.reserve<s.needed?'Резерв неполный. Проверьте риски.':'',!raw.plan?'Период заказа '+dt(r.date)+' – '+dt(o.plan.end)+'. Требования и даты будут зафиксированы.':'',
    'После старта откроется учёт факта. '+(isTraining16()?'Учебные данные остаются в этой базе.':live?'Чтобы выдать операторам задания с кнопками и включить автоматические обновления маршрутов, выберите «Запустить и отправить в Telegram». Каждый увидит свои адреса, координаты и время.':'Отправка в Telegram включается отдельно.')].filter(Boolean).join('\n');
  return askInline(text,'Запустить смену',()=>{
   const now=currentShift16();
   if(!now.r||now.r.id!==r.id)return toast('Смена изменилась. Проверьте план.');
   if(launchShift16(now))update('Смена запущена. Можно отмечать выезды.')
  },'launch',live?{label:'Запустить и отправить в Telegram',action:async()=>{
   const fresh=currentShift16();
   if(fresh.r?.id!==r.id||!launchShift16(fresh))return toast('Проверьте дату и назначения.');
   const started=opSaved15(fresh.raw,r.date,shiftNo18(r));
   f.opTab='gantt';opRefreshUi15();await opPublish15(fresh.raw,started)
  }}:undefined)
 }
}

