/* The assignment belongs to a visit. Slot is an identity within the order's
   local operating date, independent of the HR person or Telegram account. */
function shiftEntry18(o,d,n){
 const saved=opSaved15(o,d,n),p=proposal16(o,d,n);
 return saved||p?.approved||p
}
function dualDay18(o,d){return !!shiftEntry18(o,d,2)}
function selectedShift18(o,d){
 if(!dualDay18(o,d))return 1;
 if([1,2].includes(f.opShift18))return f.opShift18;
 const first=opSaved15(o,d,1),second=opSaved15(o,d,2);
 if(first&&(!second||first.jobs.every(opDone15)))return 2;
 return 1
}
function shiftCfg18(raw,d,n=1){
 const run=opSaved15(raw,d,n),p=proposal16(raw,d,n);
 if(run||p?.approved)return clone((run||p.approved).cfg);
 const cfg=flowCfg16(raw,d,p);
 if(!p&&n===2){
  const first=shiftEntry18(raw,d,1)?.cfg;
  if(first)for(const k of ['devices','wage','kmRate','yieldPct','baseId'])cfg[k]=first[k];
  Object.assign(cfg,{start:840,end:1200,target:0,team:[],overrides16:[]})
 }
 return {...cfg,shift18:n}
}
function window18(c){return opClock15(c.start)+'–'+opClock15(c.end)}
function shiftLimits18(o,d,c){
 const n=shiftNo18(c),other=shiftEntry18(o,d,3-n)?.cfg;
 if(other&&(n===1?c.end>other.start:c.start<other.end))return 'Смены пересекаются. '+(n===1?'Завершите первую до '+opClock15(other.start):'Начните вторую с '+opClock15(other.end)+' или позже')+'.';
 return ''
}
function shiftDraft18(o,d,n,c,end,custom){
 const p=proposal16(o,d,n);
 return {...p,orderId:o.id,date:d,end,cfg:{...clone(c),shift18:n},custom:custom||p?.custom||[],updated:Date.now()}
}
function shiftLocked18(o,d,n){return !!(opSaved15(o,d,n)||proposal16(o,d,n)?.approved)}
function shiftPair18(ctx,first,second){
 const {o,raw,r}=ctx,d=r.date,one=shiftLocked18(raw,d,1),two=shiftLocked18(raw,d,2);
 const a=shiftCfg18(raw,d,1),b=shiftCfg18(raw,d,2);
 if(one&&a.end>=1440)return 'Первая смена заканчивается в полночь. Для второй нужен интервал до конца дня.';
 if(!one)Object.assign(a,{start:first.start,end:first.end,target:first.target});
 if(!two)Object.assign(b,{start:second.start,end:second.end,target:second.target});
 if(!opValidCfg15(a)||!opValidCfg15(b))return 'Укажите часы в пределах одного дня. Окончание должно быть позже начала.';
 if(a.end>b.start)return 'Смены одного заказа пересекаются. Начните вторую после окончания первой.';
 const existed=dualDay18(raw,d);
 const orig=shiftCfg18(raw,d,1),existing=[null,proposal16(raw,d,1),proposal16(raw,d,2)];
 if(!flowPersist16(()=>{
  db.proposals16=proposals16().filter(p=>p.orderId!==o.id||p.date!==d||shiftNo18(p)===1&&one||shiftNo18(p)===2&&two);
  const end=raw.plan?.end||o.plan.end;
  for(const [n,c,lock] of [[1,a,one],[2,b,two]]){
   if(lock)continue;
   const old=existing[n];
   const draft={...old,orderId:o.id,date:d,end,cfg:clone(c),custom:clone(old?.custom||existing[1]?.custom||[]),updated:Date.now()};
   if(n===1&&!existed)draft.single18={start:orig.start,end:orig.end,target:orig.target};
   db.proposals16.push(draft)
  }
  log('order',o.id,o.name,'Две смены',dt(d)+' · '+window18(a)+' и '+window18(b))
 }))return 'Не удалось сохранить смены. Проверьте данные.';
 f.opDate=d;f.opShift18=one?2:two?1:existed?shiftNo18(r):1;
 return ''
}
// Preview only. Neither a second shift nor another order is blocked by a
// draft. When reviewing both drafts we show the remainder after the first.
function shiftPreview18(o,d,cfg){
 const before=shiftNo18(cfg)===2&&!shiftLocked18(o,d,1)&&proposal16(o,d,1);
 if(!before)return calculate16(o,d,cfg);
 const draft=calculate16(o,d,shiftCfg18(o,d,1));
 if(!draft.jobs.length)return calculate16(o,d,cfg);
 const result=calculate16(o,d,cfg,null,[draft]);
 result.previewAfter18=draft.hours;
 return result
}
function shiftControls18(o,r,mode){
 const d=r.date,n=shiftNo18(r),dual=dualDay18(o,d);
 const counterpart=shiftEntry18(o,d,3-n);
 const extra=dual&&n===1&&!counterpart?.jobs?calculate16(o,d,shiftCfg18(o,d,2),null,r.forecast16?[r]:[]):null;
 const part=i=>{
  const row=i===n?r:extra?{...extra,forecast16:true}:counterpart;
  if(!row)return '';
  const title='Смена '+i,plan=row.jobs?hr7(row.hours):row.cfg.target?'цель '+hr7(row.cfg.target):'остаток';
  const state=row.approved16?'Подтверждена':row.jobs&&!row.forecast16?row.jobs.every(opDone15)?'Завершена':'Запущена':'Черновик';
  return btn('shift18Pick',String(i),'<span class="shDot18 '+(row.approved16?'held':row.jobs&&!row.forecast16?'live':'')+'"></span><b>'+title+'</b> '+window18(row.cfg)+(dual?'<span>· '+plan+'</span>':''),'shSlot18',title+' · '+window18(row.cfg)+' · '+state,'aria-pressed="'+(n===i)+'"')
 };
 const editable=!(shiftLocked18(o,d,1)&&(shiftLocked18(o,d,2)||shiftEntry18(o,d,1).cfg.end>=1440));
 const link=dual?btn('shift18Edit','',ico('clock-3',14)+'Время смен','shAdd18','Настроить обе смены'):btn('shift18Edit','',ico('plus',14)+'Вторая смена','shAdd18');
 const warning=r.previewAfter18?'<div class="shHint18">'+ico('info',14)+'Расчёт после первой смены ('+hr7(r.previewAfter18)+'). Подтвердите её, чтобы закрепить остаток.'+btn('shift18Pick','1','К первой смене','txt link')+'</div>':'';
 const other=extra||counterpart;
 let total='';
 if(dual&&other?.jobs){
  const hours=(lifeUnits8(r.hours)+lifeUnits8(other.hours))/100;
  total='<span class="shTotal18">За день <b>'+hr7(hours)+'</b></span>';
 }
 return '<div class="shRow18">'+part(1)+(dual?part(2):'')+(editable?link:'')+'<span class="spacer"></span>'+total+
 (mode==='edit'?'':btn('shift18Team','',ico('users-round',14)+'Загрузка команды','shAdd18','Загрузка команды за '+dt(d)))+'</div>'+warning
}
// Prefer a balanced, feasible split. The second run spends only the
// remaining order and uses the same team's real time and catchment.
function suggestSplit18(o,d,a,b,total){
 if(!(total>0)||a.end<=a.start||a.end>b.start)return null;
 const units=lifeUnits8(total);
 let best=null;
 const deficit=(v,c)=>v.jobs.reduce((n,j)=>n+j.blockers.length+(c.strictReserve16===0?0:
  Math.max(0,dispatchQuota15(j.status,c)-j.reserves.filter(x=>!x.blockers.length).length)),0);
 for(const share of [50,60,40,70,30,80,20]){
  const target=Math.ceil(units*share/100)/100;
  const one=calculate16(o,d,{...a,target});
  const two=calculate16(o,d,b,null,[one]);
  const missing=deficit(one,a)+deficit(two,b);
  const h1=lifeUnits8(one.hours),h2=lifeUnits8(two.hours);
  const rank=[+!!missing,-(h1+h2),missing,Math.abs(h1-h2)];
  if(!best||dispatchCompare15(rank,best.rank)<0)best={rank,target,first:one.hours,second:two.hours,missing};
  if(!missing&&h1+h2>=units&&Math.abs(h1-h2)<2)break
 }
 return best
}
function shiftEditor18(o,r){
 const d=r.date,dual=dualDay18(o,d),one=shiftLocked18(o,d,1),two=shiftLocked18(o,d,2),a=shiftCfg18(o,d,1),b=shiftCfg18(o,d,2);
 const old=window18(a);let suggested=null;
 if(!dual){
  if(!one){
   const goal=a.target||r.target;
   if(a.start===480&&a.end===1080){a.end=840;b.start=840;b.end=1200}
   else if(a.end-a.start>1){b.end=a.end;a.end=b.start=Math.floor((a.start+a.end)/2)}
   if(!a.target)suggested=suggestSplit18(o,d,a,b,goal);
   a.target=a.target||suggested?.target||Math.ceil(lifeUnits8(goal)/2)/100;
  }else{b.start=a.end;b.end=Math.min(1440,Math.max(a.end+240,b.end))}
 }
 const input=(k,n,v)=>field(k,inp(n,opClock15(v===1440?0:v),'','type="time" required'));
 const row=(c,n,lock)=>'<fieldset '+(lock?'disabled':'')+'><legend>Смена '+n+(lock?' · закреплена':'')+'</legend><div class="shTimeGrid18">'+input('Начало','start'+n,c.start)+input('Окончание','end'+n,c.end)+field('Цель, ч',inp('target'+n,c.target||'','Весь остаток','type="number" min="0" max="1000000" step="0.01"'))+'</div></fieldset>';
 return '<form id="shForm18" class="opForm15 shSetup18"><div class="opRow15"><h2>Две смены</h2><span class="spacer"></span>'+dt(d)+' · Ташкент</div>'+
 '<p>Для каждой смены можно выбрать свою команду и локации. Оператор может работать на нескольких заказах, если успевает доехать до следующей точки.</p>'+
 (!dual&&!one?'<p>Сейчас одна смена '+old+'. Проверьте часы и первую цель перед расчётом.</p>':'')+
 (suggested?'<div class="shSuggest18">'+ico('calendar-check',15)+'<span><b>Рекомендуемый план</b> · '+hr7(suggested.first)+' и '+hr7(suggested.second)+
 (suggested.missing?' · проверьте резерв и доступность':'')+'</span></div>':'')+
 row(a,1,one)+row(b,2,two)+'<p>Оставьте цель пустой для распределения оставшихся часов. Окончание в 00:00 означает полночь в конце дня. Одни и те же устройства можно использовать повторно после освобождения.</p>'+
 '<div class="opError15" role="alert"></div><div class="opRow15">'+
 (dual&&!two?btn('shift18Drop','','Убрать вторую смену','txt opWarn15'):'')+
 '<span class="spacer"></span>'+btn('shift18Cancel','','Отмена','txt')+'<button type="submit" class="btn violet">Рассчитать две смены</button></div></form>'
}
function shiftAction18(a,k){
 if(view!=='planning'||f.opDemo)return;
 const ctx=currentShift16(),{o,r,raw}=ctx;if(!r)return;
 const mode=f.opTab,d=r.date;
 if(a==='shift18Team')return go('people',{hrSchedule18:true,hrDate:d,hrMonth:d.slice(0,7)});
 if(a==='shift18Edit'){f.shReturn18=mode;f.opTab='shifts';return opRefreshUi15()}
 if(a==='shift18Cancel'){f.opTab=f.shReturn18||'gantt';return opRefreshUi15()}
 if(a==='shift18Pick'&&(+k===1||+k===2&&dualDay18(raw,d))){
  f.opDate=d;f.opShift18=+k;opDraft15=null;
  if(mode==='shifts'||mode==='live'&&!opSaved15(o,d,+k)||mode==='night'&&opSaved15(o,d,+k)||mode==='edit'&&shiftLocked18(raw,d,+k))f.opTab='gantt';
  return opRefreshUi15()
 }
 if(a==='shift18Drop'&&dualDay18(o,d)&&!shiftLocked18(o,d,2)){
  return askInline('Удалить черновик второй смены за '+dt(d)+'? Её назначения будут потеряны.','Убрать смену',()=>{
   if(shiftLocked18(o,d,2))return toast('Смена уже подтверждена.');
   if(flowPersist16(()=>{
    const first=proposal16(o,d,1),second=proposal16(o,d,2);
    if(first&&!first.approved&&first.single18){Object.assign(first.cfg,first.single18);delete first.single18}
    db.proposals16=proposals16().filter(p=>p!==second);
    log('order',o.id,o.name,'Одна смена',dt(d))
   })){f.opShift18=1;f.opTab='gantt';opRefreshUi15()}
  })
 }
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='shForm18')return;
 e.preventDefault();
 const form=e.target,ctx=currentShift16();
 if(!ctx.r||view!=='planning')return;
 const take=n=>({start:dispatchClock15(form.elements['start'+n].value),end:dispatchClock15(form.elements['end'+n].value==='00:00'?1440:form.elements['end'+n].value),target:Number(form.elements['target'+n].value)});
 const error=shiftPair18(ctx,take(1),take(2));
 if(error){$('.opError15',form).textContent=error;return}
 f.opTab=f.shReturn18==='night'?'night':'gantt';opRefreshUi15();
 toast('Смены рассчитаны. Подтвердите каждую отдельно.')
});

