/* Evening hand-off. The approval, itinerary publication and live start
   are separate transactions. Only the explicit send button calls the bot. */
const nightBusy17=new Set(),nightErrors17=new Map();
const nightTomorrow17=()=>opPlus15(day(),1);
function nightDay17(raw){
 const booked=approvalFor16(raw);
 // The unlaunched order's first approval fixes its plan start. For an
 // active order an older booking must not hide tomorrow's two shifts.
 if(booked&&!raw.plan)return booked.date;
 const tomorrow=nightTomorrow17(),first=raw.plan?.start||day(),last=planDate11(raw);
 return first>tomorrow?first:last&&last<tomorrow?last:tomorrow
}
function nightPicker17(){
 const rows=planRows11().filter(x=>x.stage!=='done');
 return header('Вечерняя планёрка',rows.length)+'<div class="bodyScroll opChoice15 nightChoice17"><h2>План на завтра · '+dt(nightTomorrow17())+'</h2>'+
 '<p>Выберите заказ и смену. Подтвердите маршруты и отправьте их операторам. Каждую смену запускайте отдельно в день выезда.</p>'+
 rows.map(({o,t})=>{
  const d=nightDay17(o),slots=dualDay18(o,d)?[1,2]:[1];
  return '<section class="nightOrder18"><div>'+ico('package',16)+'<b class="clip">'+esc(o.name)+'</b><span class="spacer"></span><small>'+hr7(t.remaining)+' в остатке · '+dt(d)+'</small></div>'+
   slots.map(n=>{
    const p=proposal16(o,d,n),saved=opSaved15(o,d,n),cfg=saved?.cfg||p?.cfg||shiftCfg18(o,d,n);
    const state=saved?saved.jobs.every(opDone15)?'Завершена':'Запущена':p?.approved?.night17?'Проверить рассылку':p?.approved?'Подтверждена':'Рассчитать';
    const label='Смена '+n+' · '+opClock15(cfg.start)+'–'+opClock15(cfg.end);
    return btn(n===1?'night17Order':'night17Second',o.id,'<span>'+label+'</span><span class="spacer"></span><span>'+state+'</span>'+ico('chevron-right',14),'opChoiceRow15',o.name+' · '+label+' · '+dt(d))
   }).join('')+'</section>'
 }).join('')+(!rows.length?'<p>Возьмите заказ в работу. Для пробы можно открыть учебную базу.</p>'+btn('training16Toggle','','Учебная база','btn violet'):'')+'</div>'
}
// The dispatcher sees the surrounding visits on the same day. Outbound
// itineraries below contain only the selected order and shift.
function nightOther18(r){
 const byPerson=new Map();
 for(const other of capacityRuns16()){
  if(other.date!==r.date||opSlot15(other)===opSlot15(r))continue;
  const order=orderById7(other.orderId);
  if(!order)continue;
  for(const j of other.jobs){
   if(!opActive15(j))continue;
   for(const p of j.crew){
    if(!byPerson.has(p.personId))byPerson.set(p.personId,[]);
    byPerson.get(p.personId).push({other,j,p,order})
   }
  }
 }
 for(const list of byPerson.values())list.sort((a,b)=>a.p.depart-b.p.depart);
 return byPerson
}
function nightOtherLinks18(list){
 if(!list?.length)return '';
 return '<div class="nightOther18"><small>Другие назначения в этот день</small>'+list.map(({other,j,p,order})=>{
  const range=opClock15(p.depart)+'–'+opClock15(Math.max(p.free,p.projectedFree||0));
  const label=range+' · '+order.name+' · '+shiftLabel18(other)+' · '+j.name;
  return btn('night17Other',other.id,esc(label)+ico('arrow-up-right',12),'txt link',label)
 }).join('')+'</div>'
}
function nightRoutes17(r){
 const groups=new Map();
 for(const j of r.jobs)for(const [idx,p] of j.crew.entries()){
  if(!groups.has(p.personId))groups.set(p.personId,{personId:p.personId,name:p.name,stops:[]});
  groups.get(p.personId).stops.push({j,p,lead:idx===0})
 }
 for(const g of groups.values())g.stops.sort((a,b)=>a.p.depart-b.p.depart);
 return [...groups.values()].sort((a,b)=>a.stops[0].p.depart-b.stops[0].p.depart||a.name.localeCompare(b.name,'ru'))
}
function nightPayload17(o,r){
 const payload=opPayload15(o,r);
 const tasks=payload.tasks.map(t=>{
  const job=r.jobs.find(v=>v.id===t.id),leg=job.crew.find(p=>p.personId===t.personId);
  const text=t.text.split('\n').filter(s=>!s.startsWith('Пришлите фото')&&!s.startsWith('Подтвердите выезд')).join('\n');
  const textUz=(t.textUz||'').split('\n').filter(s=>!s.startsWith('Tayyor joyning')&&!s.startsWith('Jo\'nab ketish')).join('\n');
  return {...t,depart:leg.depart,text:text+'\n'+(t.lead?'После запуска смены подтвердите прибытие, пришлите фото без лиц и отметьте начало и завершение записи.':'После запуска смены подтвердите выезд и прибытие. Запись ведёт старший.'),
   ...(t.textUz?{textUz:textUz+'\n'+(t.lead?'Smena boshlangach, yetib kelganingizni tasdiqlang, yuzlarsiz rasm yuboring va yozuv boshlanishi hamda tugashini belgilang.':'Smena boshlangach, jo\'nab ketish va yetib kelishni tasdiqlang. Yozuvni mas\'ul olib boradi.')}:{})}
 });
 return {...payload,tasks,confirmed:r.approved16===true,started:!!opSaved15(o,r.date,shiftNo18(r)),date:r.date,training:isTraining16()}
}
function nightPage17(o,r){
 const training=isTraining16(),yes=!!r.approved16,busy=nightBusy17.has(r.id),routes=nightRoutes17(r),stamp=r.night17;
 const ctx=currentShift16(),errors=yes?flowRecheck16(ctx):flowErrors16(ctx),s=opSummary15(r);
 const tg=telegramReady15(),dateOk=[day(),nightTomorrow17()].includes(r.date);
 const ready=routes.filter(g=>training||telegramReady15(g.personId)).length;
 const label={unpaired:'Нет привязки',pending:'В очереди',sent:'Отправлено',failed:'Ошибка',sample:'Демо · готово',withdrawn:'Отозвано',prepared:'Подготовлено'};
 const entries=stamp?.operators||[],done=entries.filter(x=>['sent','sample'].includes(x.status)).length;
 const final=done===routes.length&&!!routes.length,revoking=!!stamp?.revoking;
 const block=busy||!routes.length||errors.length||!training&&(!tg||!ready||!dateOk)||final||revoking;
 const dayTitle=r.date===nightTomorrow17()?'Завтра':r.date===day()?'Сегодня':dt(r.date);
 const intro='<div class="nightIntro17"><span>'+ico('moon',15)+'Вечерняя планёрка</span><h2>'+dayTitle+' · '+journalShift18(r)+'</h2><p>'+sites(r.jobs.length)+' · '+r.devices+' устр. · '+hr7(r.hours)+' · '+opMoney15(s.cost.total)+' · Ташкент, UTC+5</p></div>';
 const feedback=nightErrors17.get(r.id);
 const issue=errors[0]||feedback||(!training&&!dateOk?'Отправлять можно сегодня или на завтра. До этого можно сохранить план.':!training&&!tg?'Для рассылки подключите бот Telegram. План можно подтвердить отдельно.':!training&&ready<routes.length?'Без привязки к Telegram — '+(routes.length-ready)+'. Задания получат только привязанные операторы.':'');
 const hint=training?'Учебная рассылка. Сообщения останутся здесь.':'Каждый получит только свои адреса, время, роль и инструкции. Статус отправки подтверждает Telegram, прочтение не отслеживается.';
 const stage=busy?'Обновляем статусы…':revoking?'Отзыв маршрутов':final?'Маршруты готовы':yes?'План подтверждён':'Проверьте назначения';
 const step='<section class="nightProgress17" aria-live="polite"><div class="opRow15"><b>'+stage+'</b><span class="spacer"></span><span>'+(stamp?(training?'Подготовлено ':'Отправлено ')+done:'Операторы '+ready)+' из '+routes.length+'</span></div>'+
 '<progress max="'+Math.max(1,routes.length)+'" value="'+done+'"></progress><p>'+hint+'</p>'+
 (issue?'<div class="nightWarn17">'+ico('triangle-alert',15)+'<span>'+esc(issue)+'</span></div>':'')+
 '<div class="nightButtons17">'+btn('op15Tab','gantt',ico('chart-gantt',14)+'Проверить Гант','txt link')+
 (!yes?btn('op15Tab','edit','Локации и команда','txt link'):btn('flow16Revise','',revoking?'Повторить отзыв':'Изменить план','txt','',''+(busy?'disabled':'')))+
 (!training&&(!tg||ready<routes.length)?btn('op15Connect','telegram','Настроить Telegram','btn'):'')+
 '<span class="spacer"></span>'+
 (!yes?btn('flow16Confirm','','Сохранить без рассылки','btn','',''+(errors.length||busy?'disabled':'')):'')+
 (stamp&&!training&&!final?btn('night17Check','','Обновить статус','btn','',''+(busy||!tg?'disabled':'')):'')+
 (!final&&!revoking?btn('night17Send','',ico('send',14)+(busy?'Подготовка…':stamp?'Повторить рассылку':yes?'Разослать маршруты':'Сохранить и разослать'),'btn violet','',''+(block?'disabled':'')):'')+
 (yes&&!revoking&&!busy&&(training||r.date===day())?btn('flow16Start','',ico('play',13)+'Запустить смену','btn '+(final?'violet':'')):'')+
  '</div>'+(yes&&!training&&r.date>day()?'<p>В день выезда откройте план и нажмите «Запустить смену». Тогда станут доступны задания с кнопками в Telegram.</p>':'')+'</section>';
 const others=nightOther18(r);
 const cards=routes.map((g,i)=>{
  const info=entries.find(v=>v.personId===g.personId);
  const status=info?.status||(training||telegramReady15(g.personId)?'prepared':'unpaired');
  const clock=opClock15;
  return '<section class="nightCard17"><div class="opRow15"><span class="nightUser17">'+ico('user-round',15)+'</span><b>'+esc(g.name)+'</b><small>'+count(g.stops.length,'выезд','выезда','выездов')+'</small><span class="spacer"></span><span class="nightTag17 '+esc(status)+'">'+(status==='pending'?ico('loader-circle',13):status==='sent'||status==='sample'?ico('check-check',13):'')+esc(label[status]||'Проверить')+'</span></div>'+
  (info?.error?'<p class="nightWarn17">'+esc(info.error)+'</p>':'')+
  g.stops.map(({p,j,lead})=>{
   const l=findLoc(j.siteId),addr=l&&[l.city,siteAddress(l)||l.address].filter(Boolean).join(' · ');
   return '<div class="nightLeg17"><div>'+clock(p.depart)+' → '+clock(p.arrive)+'<small>'+number(p.arrive-p.depart)+' мин в пути</small></div><div><b>'+esc(p.from)+' → '+esc(j.name)+'</b><small>'+esc(addr||'Уточните адрес')+'</small><small>'+esc(j.process)+' · '+(lead?'Старший':'Помощник')+' · '+j.devices+' устр. на площадке</small></div><div>Настройка · '+clock(j.start-j.setup)+'–'+clock(j.start)+'<small>Запись · '+clock(j.start)+'–'+clock(j.end)+'</small><small>'+(p.free>j.start?'Остаться до ':'Свободен в ')+clock(p.free)+'</small></div></div>'
  }).join('')+nightOtherLinks18(others.get(g.personId))+'</section>'
 }).join('');
 return '<div class="night17" data-night-id="'+esc(r.id)+'">'+intro+step+'<div class="opRow15 nightSub17">'+ico('send',14)+'<b>Личные маршруты · '+routes.length+'</b><span class="spacer"></span><small>Отметки откроются после старта</small></div>'+cards+'</div>'
}
function nightPaint17(r){
 if(view!=='planning'||f.opTab!=='night'||f.orderId!==r.orderId||fly||$('#confirm12'))return;
 if((!lifeDate8(f.opDate)||f.opDate===r.date)&&(!f.opShift18||+f.opShift18===shiftNo18(r)))render(false)
}
function nightStore17(r,operators,revoking=false){
 const found=proposals16().find(p=>p.approved?.id===r.id);
 if(found?.approved!==r||tgStale15)throw Error('План изменился. Проверьте сохранённую версию.');
 const before=r.night17;
 if(!flowPersist16(()=>{
  r.night17={training:isTraining16(),operators:clone(operators),at:Date.now(),revoking};
  const delta=operators.filter(x=>!before?.operators?.some(y=>y.personId===x.personId&&x.status===y.status));
  if(delta.length){
   const n=delta.filter(x=>['sent','sample'].includes(x.status)).length;
   log('order',r.orderId,orderById7(r.orderId).name,revoking?'Отзыв маршрутов':isTraining16()?'Учебная рассылка':'Рассылка Telegram',dt(r.date)+' · '+shiftLabel18(r)+' · обновлено '+delta.length+' · '+(revoking?'отозвано '+delta.filter(v=>v.status==='withdrawn').length:'готово '+n))
  }
 }))throw Error('Проверьте сохранение статусов.')
}
function nightWait17(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function nightExecute17(ctx,mode){
 let {o,r}=ctx;
 if(!r||isTraining16()&&mode!=='send'||nightBusy17.has(r.id)||opSaved15(o,r.date,shiftNo18(r)))return;
 if(mode==='send'){
  if(!r.approved16){if(!confirmShift16(ctx))return;ctx=currentShift16();o=ctx.o;r=ctx.r}
  const err=flowRecheck16(ctx)[0];if(err)return toast(err)
 }
 if(!r.approved16)return;
 const scope=r.id,date=r.date;
 nightBusy17.add(scope);nightErrors17.delete(scope);
 const withdraw=mode==='withdraw'||(mode==='check'&&r.night17?.revoking);
 try{
  if(mode==='send'&&!r.night17)nightStore17(r,nightRoutes17(r).map(g=>({personId:g.personId,status:'pending'})));
  nightPaint17(r);
  if(isTraining16()){
   const ops=nightRoutes17(r).map(g=>({personId:g.personId,status:'pending'}));
   for(const item of ops){
    await nightWait17(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:260);
    item.status='sample';nightStore17(r,ops);nightPaint17(r)
   }
  }else{
   const q={scope,date};
   let report=mode==='send'?await telegramBrief17(nightPayload17(o,r)):withdraw&&mode==='withdraw'?await telegramWithdraw17(q):await telegramBriefStatus17(q);
   for(let n=0;;n++){
    if(!report.operators.length&&r.night17?.operators?.length)throw Error('У сервиса нет журнала этой рассылки. Уточните статус у команды перед повторной отправкой.');
    nightStore17(r,report.operators,withdraw);nightPaint17(r);
    if(!report.pending||n>=12)break;
    await nightWait17(1000);report=await telegramBriefStatus17(q)
   }
   if(withdraw){
    if(report.operators.every(v=>v.status==='withdrawn')){
     const selected=view==='planning'&&currentShift16().r?.id===r.id;
     if(reviseShift16(ctx)){if(selected){f.opTab='edit';opRefreshUi15()}toast('Маршруты отозваны. Можно изменить план.')}
    }else throw Error('Не все отмены подтверждены. Обновите статусы или повторите отзыв.')
   }
  }
 }catch(e){nightErrors17.set(scope,e.message);toast(e.message)}
 finally{nightBusy17.delete(scope);nightPaint17(r);reviewsPulse17()}
}
function nightRevoke17(ctx){
 const {r}=ctx;
 const unsynced=!telegramReady15()||nightErrors17.has(r.id);
 return askInline('Снять бронь и отозвать маршруты на '+dt(r.date)+' · '+journalShift18(r)+'? Бот отправит уведомления об отмене получателям. Если связь недоступна, предупредите их вручную.','Отозвать и изменить',()=>nightExecute17(ctx,'withdraw'),'stop15',
  unsynced?{label:'Уже предупредил вручную',action:()=>{if(reviseShift16(ctx)){f.opTab='edit';opRefreshUi15()}}}:undefined)
}
function nightAction17(a,k){
 if(a==='night17Open')return go('planning',{opNight17:true});
 if(a==='night17Order'||a==='night17Second'){
  const raw=orderById7(k);if(!raw)return;
  const d=nightDay17(raw),n=a==='night17Second'?2:1;
  if(n===2&&!dualDay18(raw,d))return;
  return go('planning',{orderId:k,opDate:d,opShift18:n,opTab:opSaved15(raw,d,n)?'gantt':'night'})
 }
 if(view!=='planning'||f.opDemo)return;
 const ctx=currentShift16(),{o,r}=ctx;
 if(!r||opSaved15(o,r.date,shiftNo18(r)))return;
 if(a==='night17Here'){f.opDate=r.date;f.opTab='night';return opRefreshUi15()}
 if(f.opTab!=='night')return;
 if(a==='night17Other'){
  const other=capacityRuns16().find(x=>x.id===k&&x.date===r.date);
  if(other)return go('planning',{orderId:other.orderId,opDate:other.date,opShift18:shiftNo18(other),opTab:other.approved16?'night':'gantt'});
  return
 }
 if(a==='night17Check')return nightExecute17(ctx,'check');
 if(a!=='night17Send'||nightBusy17.has(r.id))return;
 if(isTraining16())return nightExecute17(ctx,'send');
 const names=nightRoutes17(r).filter(g=>telegramReady15(g.personId)).map(g=>g.name);
 if(!names.length)return toast('Подключите Telegram и привяжите операторов.');
 const stamp=flowFinger16(ctx.raw,o,r);
 return askInline('Маршруты на '+dt(r.date)+' · '+journalShift18(r)+' получат в Telegram '+names.join(', ')+'. Каждому уйдут название заказа, его адреса, время, роль, координаты и объём. Смена останется на паузе до отдельного запуска.','Отправить в Telegram',()=>{
  const fresh=currentShift16();
  if(fresh.r?.id!==r.id||stamp!==flowFinger16(fresh.raw,fresh.o,fresh.r))return toast('План изменился. Проверьте назначения заново.');
  return nightExecute17(fresh,'send')
 },'publish15')
}

