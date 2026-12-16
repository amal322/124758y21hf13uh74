/* Payroll uses the launched shift journal only. A reservation, baseline or
   planned handoff is not evidence of attendance. Accepted hours are entered
   separately since the order's acceptance record has no individual split. */
function payFacts21(month,data=db){
 const facts=new Map(),orders=new Map((data.orders||[]).map(o=>[o.id,o.name]));
 const rates=new Map((data.people||[]).map(p=>[p.id,p.dispatch?.rate]));
 const clock=t=>Number.isInteger(t)&&t>=0&&t<=1440;
 const source=e=>e.source==='telegram'?'Telegram':e.source==='manual'?'Вручную':e.source==='demo'?'Демо':'Журнал смены';
 for(const run of data.runs15||[]){
  if(run.approved16||!run.date.startsWith(month+'-'))continue;
  const events=new Map();
  for(const e of run.events||[]){
   if(e.scope&&e.scope!==run.id)continue;
   if(!events.has(e.jobId))events.set(e.jobId,[]);
   events.get(e.jobId).push(e)
  }
  for(const j of run.jobs){
   const halted=j.state==='issue'||j.state==='cancelled',done=j.state==='done';
   const journal=events.get(j.id)||[],crew=j.crew;
   if(!crew.length||(!journal.length&&j.state==='planned'))continue;
   const lead=crew[0].personId,shared=journal.filter(e=>e.personId===lead&&['start','issue','done'].includes(e.type));
   const endType=halted?'issue':mobileMode17(j.mode)||j.mode==='self'?'start':'done';
   // Earlier partial incidents reduce the load but do not release the crew.
   const end=shared.filter(e=>e.type===endType).at(-1);
   const to=clock(end?.minute)?end.minute:halted&&clock(j.releasedAt)?j.releasedAt:null;
   const recorded=shared.find(e=>e.type==='done')?.hours;
   const units=done&&lifeNumber8(j.actual)?lifeUnits8(j.actual):0;
   for(const [i,leg] of crew.entries()){
    const pid=leg.personId,personal=journal.filter(e=>e.personId===pid);
    const out=personal.find(e=>e.type==='depart'),arrival=personal.find(e=>e.type==='arrive');
    // A helper can leave before the lead. Conversely a cancelled outing
    // must not give a paid leg to colleagues who never set off.
    if(!out&&!arrival&&(halted||j.state==='planned'||!done&&j.state!=='recording'&&pid!==lead))continue;
    const from=clock(out?.minute)?out.minute:null;
    const raw=leg.rate??rates.get(pid)??run.cfg?.wage,rate=isRate(raw)?raw:null;
    const issues=[];
    if(from===null)issues.push('Нет отметки выезда');
    if(to===null)issues.push(halted?'Нет времени завершения выезда':endType==='start'?'Нет старта записи':'Нет завершения записи');
    else if(from!==null&&to<=from)issues.push('Проверьте последовательность отметок');
    if(arrival&&(from!==null&&arrival.minute<from||to!==null&&arrival.minute>to))issues.push('Проверьте время прибытия');
    if(rate===null)issues.push('Нет ставки за выезд');
    if(!done&&!halted&&to!==null)issues.push('Запись ещё не завершена');
    if(done&&(!lifeNumber8(j.actual)||recorded!=null&&recorded!==j.actual))issues.push('Проверьте фактический сбор');
    if(personal.filter(e=>e.type==='depart').length>1||!halted&&shared.filter(e=>e.type===endType).length>1)issues.push('Повторные отметки');
    // Match kSplit31, including the remainder of a hundredth of an hour.
    const collected=(Math.floor(units/crew.length)+(i<units%crew.length?1:0))/100;
    const sources=[...new Set([...personal,...shared].map(source))].join(' · ')||'Журнал смены';
    const visit={date:run.date,orderId:run.orderId,orderName:orders.get(run.orderId)||'Заказ',shift:shiftNo18(run),
     jobId:j.id,site:j.name,from,to,minutes:0,collected,rate,work:null,state:j.state,source:sources,issues};
    if(!facts.has(pid))facts.set(pid,{minutes:0,collected:0,work:0,visits:[],issues:[]});
    facts.get(pid).visits.push(visit)
   }
  }
 }
 for(const row of facts.values()){
  let last=null,units=0,minuteCents=0;
  row.visits.sort((a,b)=>a.date.localeCompare(b.date)||(a.from??1441)-(b.from??1441)||a.shift-b.shift||a.orderId.localeCompare(b.orderId)||a.jobId.localeCompare(b.jobId));
  for(const v of row.visits){
   if(last&&last.date!==v.date)last=null;
   if(v.from!==null&&v.to!==null&&v.to>v.from){
    if(last&&last.to>v.from){
     const warning='Пересечение выездов · время учтено один раз';
     if(!last.issues.includes(warning))last.issues.push(warning);
     v.issues.push(warning)
    }
    v.minutes=v.to-Math.min(v.to,Math.max(v.from,last?.to??0));
    if(!last||last.to<v.to)last=v
   }
   units+=lifeUnits8(v.collected);row.minutes+=v.minutes;
   // Round once per month. Each visit's cents are the change in running
   // subtotal, so an itemized payslip and its total always agree.
   if(v.rate===null)row.work=null;
   else {
    const before=Math.round(minuteCents/60);
    minuteCents+=v.minutes*lifeUnits8(v.rate);
    v.work=(Math.round(minuteCents/60)-before)/100
   }
  }
  row.collected=units/100;
  if(row.work!==null)row.work=Math.round(minuteCents/60)/100;
  row.issues=[...new Set(row.visits.flatMap(v=>v.issues))]
 }
 return facts
}

