/* Capacity uses collection-hours per working day. Other plans consume only
   their outstanding collection hours. Fees and acceptance stay separate. */
const hrDays10=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const hrKey10=s=>typeof s==='string'&&/^[a-z0-9_-]{1,80}$/i.test(s);
const hrMonth10=s=>typeof s==='string'&&/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(s);
function validPeople10(data){
 const rows=data?.people;
 if(!Array.isArray(rows))return false;
 const ids=new Set;
 const tasks=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e6;
 return rows.every(p=>{
  if(!p||!hrKey10(p.id)||ids.has(p.id))return false;
  ids.add(p.id);
  if(typeof validProfile20==='function'&&!validProfile20(p))return false;
  return typeof p.name==='string'&&p.name.trim()!==''&&p.name.length<=100&&
   Array.isArray(p.week)&&p.week.length>0&&new Set(p.week).size===p.week.length&&p.week.every(d=>Number.isInteger(d)&&d>=0&&d<7)&&
   [p.capacity,p.external,p.night].every(lifeNumber8)&&p.external<=p.capacity&&typeof p.paused==='boolean'&&
   (p.dispatch===undefined||validDispatchPerson15(p))&&
   tasks(p.tasks)&&tasks(p.onTime)&&p.onTime<=p.tasks&&p.pay!==null&&typeof p.pay==='object'&&!Array.isArray(p.pay)&&
   Object.entries(p.pay).every(([m,r])=>hrMonth10(m)&&r&&[r.collected,r.accepted].every(lifeNumber8)&&r.accepted<=r.collected&&
    (r.salary==null||isRate(r.salary))&&[r.rate,r.bonus].every(x=>x===null||isRate(x)))
 })
}
const hrPct10=(a,b)=>b?number(Math.round(a/b*1000)/10)+'%':'—';
const hrPerf10=p=>p.tasks?p.onTime/p.tasks:1;
const hrFree10=p=>p.paused?0:(p.capacity-p.external)*hrPerf10(p);
const hrRound10=x=>Math.round((x+1e-8)*100)/100;
const hrPay10=r=>{
 if(!r)return null;
 const fee=(h,k)=>h===0?0:k===null?null:Math.round(lifeUnits8(h)*lifeUnits8(k)/100)/100;
 const base=fee(r.collected,r.rate),bonus=fee(r.accepted,r.bonus);
 return {base,bonus,total:base===null||bonus===null?null:hrRound10(base+bonus)}
};
const hrCash10=x=>x==null?'—':ordUSD(x);
const hrMonthValue10=()=>hrMonth10(f.hrMonth)?f.hrMonth:day().slice(0,7);
function hrForm10(p,month){
 const operator=p?operator20(p):!!f.newOperator20, salary=salaryAt20(p,month);
 const parent=f.hrKpi?'Выезды и KPI':f.hrSchedule18?'Загрузка':f.hrPay20?'Payroll':f.hrDirectory20?'Сотрудники':'Команда';
 const work='<fieldset data-person-fieldwork20 '+(operator?'':'hidden disabled')+'>';
 const prev=p?.pay[Object.keys(p.pay).filter(m=>m<=month).sort().pop()];
 const r=p?.pay[month]||{rate:prev?.rate,bonus:prev?.bonus};
 const input=(key,label,value,opts='')=>field(label,inp(key,value??'','','type="number" min="0" max="1000000" step="0.01" '+opts));
 const num=(key,label,value)=>field(label,inp(key,value??0,'','type="number" min="0" max="1000000" step="1" required'));
 return '<form id="hrForm10" data-person="'+esc(p?.id)+'" autocomplete="off">'+
 '<div class="hrTop10">'+btn('hr10Close','',ico('chevron-left',14)+parent,'txt')+'<h2>'+(p?'Карточка сотрудника':f.newHead20?'Новый руководитель':f.newOperator20?'Новый оператор':'Новый сотрудник')+'</h2><span class="spacer"></span>'+(p?btn('hr10MetricFocus',p.id,ico('gauge',15)+'KPI','txt'):'')+'</div>'+
 personIdentity20(p,operator)+work+
 '<h3>График выездов</h3><div class="hrWeek10">'+hrDays10.map((label,d)=>'<label><input type="checkbox" name="week" value="'+d+'" '+((p?p.week.includes(d):d<5)?'checked':'')+'><span>'+label+'</span></label>').join('')+
 '<label class="hrPause10"><input type="checkbox" name="paused" '+(p?.paused?'checked':'')+'>Вне планирования</label></div>'+
 (typeof hrDispatchForm15==='function'?hrDispatchForm15(p):'')+
 '<h3>Выработка и нагрузка</h3><div class="hrCols10 three">'+input('capacity','Сбор, ч в день',p&&operator?p.capacity:40,'required')+input('external','Вне заказов, ч в день',p?.external??0,'required')+input('night','Резерв ночью, ч в день',p?.night??0,'required')+'</div>'+
 '<p>Укажите выработку в часах данных за рабочий день. Из неё вычитаются только сторонние задачи. Действующие заказы учитываются автоматически. В ночной резерв внесите только согласованный дополнительный объём.</p>'+
 '<div class="hrCols10">'+num('tasks','Задач со сроком за 30 дней',p?.tasks)+num('onTime','Из них выполнено в срок',p?.onTime)+'</div>'+
 '<p>Это исходные данные для прогноза выработки. Фактическое время и результат выездов рассчитываются отдельно по отметкам в смене.</p>'+
 '</fieldset><h3>Условия оплаты за '+month.slice(5)+'.'+month.slice(0,4)+'</h3>'+
 '<div class="salary20">'+field('Оклад, $ в месяц',inp('salary',salary??'','Без оклада','inputmode="decimal" maxlength="8"'))+
 '<p>Оклад действует с выбранного месяца до следующего изменения.</p></div>'+
 work+'<div class="hrCols10">'+
 input('rate','Ставка за сбор, $/ч',r.rate)+input('bonus','Бонус за приёмку, $/ч',r.bonus)+'</div>'+
 '<p>В Payroll объём сбора берётся из завершённых выездов. Принятые часы и ручные итоги можно указать в расчёте за месяц.</p></fieldset>'+
 '<p>Ставки из карточки применяются к новым расчётам. Утверждённые суммы и индивидуальные условия за месяц сохраняются отдельно.</p>'+
 '<div class="hrStats10" id="hrPreview10" hidden></div><div class="hrError10" role="alert"></div>'+
 '<div class="hrTop10"><span class="spacer"></span>'+btn('hr10Close','','Отмена','txt')+'<button class="btn violet" type="submit">Сохранить</button></div></form>'
}
function hrPreview10(r,operator=$('#hrForm10')?.elements?.operator?.checked??true){
 const pay=hrPay10({collected:0,accepted:0,...r,rate:r.rate??null,bonus:r.bonus??null});
 const total=pay.total===null?null:hrRound10(pay.total+(r.salary??0));
 return 'Оклад <b>'+hrCash10(r.salary)+'</b>'+
  (operator||r.collected||r.accepted?'За сбор <b>'+hrCash10(pay.base)+'</b>Бонус <b>'+hrCash10(pay.bonus)+'</b>':'')+
  'Итого <b>'+hrCash10(total)+'</b>'
}
function peopleView10(){
 const rows=db.people||[],month=hrMonthValue10(),one=rows.find(p=>p.id===f.personId);
 if(one||f.hrNew)return header('Карточка сотрудника')+'<section class="bodyScroll">'+hrForm10(one,month)+'</section>';
 if(f.orgEditor20)return deptEditor20();
 if(!f.hrSchedule18&&!f.hrKpi&&!f.hrPay20)return orgPage20();
 const add=btn('hr10New','',ico('plus',15)+'Сотрудник','primaryAction');
 const title=header(f.hrSchedule18?'График смен':'Показатели сотрудников',null,null,add);
 const tabs=hrTabs15(month);
 if(f.hrSchedule18)return title+tabs+hrScheduleView18(rows,month);
 if(f.hrKpi)return title+tabs+hrPerformance15(rows,month);
 return pyPage21(month)
}
function peopleGuard10(a,k,el){
 if(view!=='people')return false;
 const form=$('#hrForm10')||$('#deptForm20');
 if(!form||a==='dept20Remove'||form.dataset.discard==='1')return false;
 const dirty=form.dataset.photoDirty==='1'||form.dataset.photoBusy==='1'||$$('input,textarea,select',form).some(x=>{
  if(['checkbox','radio'].includes(x.type))return x.checked!==x.defaultChecked;
  if(x.type==='file')return false;
  if(x.tagName==='SELECT')return x.selectedIndex!==Math.max(0,[...x.options].findIndex(o=>o.defaultSelected));
  return x.value!==x.defaultValue
 });
 if(!dirty)return false;
 askInline('Отменить несохранённые изменения?','Не сохранять',()=>{form.dataset.discard='1';try{act(a,k,el)}finally{delete form.dataset.discard}});
 return true
}
function peopleAct10(a,k,el){
 if(a==='hr10Risk')return hrAdvise10();
 if(a==='hr10New'&&view==='planning')return go('people',{hrNew:true,newOperator20:true});
 if(a==='hr10Schedule'&&['people','planning'].includes(view)){
  const picked=lifeDate8(k)?k:view==='people'&&lifeDate8(f.hrDate)?f.hrDate:day();
  return go('people',{hrSchedule18:true,hrDate:picked,hrMonth:picked.slice(0,7)})
 }
 if(view!=='people')return;
 const state={kpi31:f.kpi31,hrOpen15:f.hrOpen15,pyPerson:f.pyPerson||'',pyTab:f.pyTab||'sheet',pyDept:f.pyDept||'',pyStatus:f.pyStatus||'',pySearch:f.pySearch||'',pySort:f.pySort||'',pyDesc:!!f.pyDesc,hrMonth:hrMonthValue10(),hrPay20:!!f.hrPay20,hrDirectory20:!!f.hrDirectory20,orgQuery20:f.orgQuery20||'',orgRole20:f.orgRole20||'',orgDept20:f.orgDept20||'',orgExpanded20:f.orgExpanded20||[],hrKpi:!!f.hrKpi,hrSort:f.hrSort||'',hrReverse:!!f.hrReverse,hrDate:f.hrDate||'',hrSchedule18:!!f.hrSchedule18};
 if(a.startsWith('hr10Metric'))return kpiAction31(a,k);
 if(a==='hr10OpenRun'){
  const r=capacityRuns16().find(x=>x.id===k);
  if(!r)return toast('План изменился. Обновите страницу.');
  return go('planning',{orderId:r.orderId,opDate:r.date,opShift18:shiftNo18(r),opTab:'gantt'})
 }
 if(a==='hr10Period'){
  const today=day();
  f.hrDate=k==='day'?(today.startsWith(state.hrMonth)?today:state.hrMonth+'-01'):'';
  render(true);return
 }
 if(a==='hr10Kpi'||a==='hr10Team')return go('people',{hrMonth:state.hrMonth,hrKpi:a==='hr10Kpi'});
 if(a==='hr10Sort')return hrSort15(k);
 if(a==='hr10New')return go('people',{...state,hrNew:true,newDept20:state.orgDept20,newOperator20:k==='operator'||f.orgRole20==='op'});
 if(a==='hr10Edit')return go('people',{...state,personId:k});
 if(a==='hr10Close')return go('people',{...state,hrKpi:!!(f.personId||f.hrNew)&&state.hrKpi,hrSchedule18:!!(f.personId||f.hrNew)&&state.hrSchedule18})
}
function hrFields10(form){
 const d=new FormData(form),p=db.people.find(x=>x.id===form.dataset.person),month=hrMonthValue10();
 const row={collected:0,accepted:0,rate:null,bonus:null,...p?.pay?.[month]};
 if(d.has('operator')||!d.has('position')){
  for(const key of ['collected','accepted'])if(d.has(key))row[key]=Number(d.get(key));
  for(const key of ['rate','bonus'])row[key]=d.get(key)===''?null:Number(d.get(key))
 }
 if(d.has('salary')){
  const salary=readRate(d.get('salary'));
  if(salary!==null||salaryAt20(p,month)!==null||Object.hasOwn(row,'salary'))row.salary=salary
 }
 return row
}
function hrSave10(form){
 const data=new FormData(form),existing=db.people.find(x=>x.id===form.dataset.person);
 const fail=(msg,field)=>personError20(form,msg,field);
 if(form.dataset.photoBusy==='1')return fail('Дождитесь обработки фото.');
 if(form.dataset.person&&!existing)return fail('Карточка сотрудника больше не существует.');
 const result=readPerson20(data,form,existing);
 if(result.error)return fail(result.error,result.field);
 const p=result.person,month=hrMonthValue10(),row=hrFields10(form);
 p.paused=p.operator&&data.has('paused');
 p.week=p.operator?data.getAll('week').map(Number):[0,1,2,3,4];
 p.pay={...existing?.pay};
 // Carry forward earlier amounts unless a new salary was explicitly set.
 if(!Object.hasOwn(p.pay[month]||{},'salary')&&row.salary===salaryAt20(existing,month))delete row.salary;
 if(p.operator||p.pay[month]||Object.hasOwn(row,'salary'))p.pay[month]=row;
 // Editing an older month cannot replace a later salary.
 p.salary=salaryAt20(p,'9999-12');
 for(const key of ['tasks','onTime','capacity','external','night'])p[key]=p.operator?Number(data.get(key)):0;
 if(p.operator){
  if(!p.week.length)return fail('Выберите хотя бы один рабочий день.');
  const shift=hrReadDispatch15(data);
  if(shift.error)return fail(shift.error,shift.key);
  p.dispatch=shift.value;
  if(p.external>p.capacity)return fail('Сторонняя нагрузка превышает выработку.','external');
  if(p.onTime>p.tasks)return fail('Число выполненных в срок задач превышает общее число задач.','onTime');
  if(row.accepted>row.collected)return fail('Число принятых часов превышает сбор.','accepted')
 }else p.dispatch=undefined;
 if(!validPeople10({people:[p]}))return fail('Проверьте ставки и объёмы. Ставка не может превышать 99 999 $/ч.');
 if(db.people.some(x=>x.id!==p.id&&fold(x.name)===fold(p.name)))return fail('Это имя уже есть. Укажите фамилию или другой отличительный признак.','hrName');
 const error=savePerson20(p,existing);
 if(error)fail(error)
}
document.addEventListener('submit',e=>{if(e.target.id==='hrForm10'){e.preventDefault();hrSave10(e.target)}});
document.addEventListener('change',e=>{
 const x=e.target;if(x.id==='hrMonth10'){
  if(!hrMonth10(x.value)){x.value=hrMonthValue10();return}
  f.hrMonth=x.value;f.hrDate='';render(true)
 }else if(x.id==='hrDate15'){
  if(!lifeDate8(x.value)){x.value=f.hrDate;return}
  f.hrDate=x.value;f.hrMonth=f.hrDate.slice(0,7);render(true)
 }
});
/* Piecewise weekly calendar. Activity consumes capacity in proportion to the
   remaining workdays within its original window. Overbooked hours carry over.
   No next-day loops even for very long contracts. */
const hrDay10=s=>Date.parse(s+'T00:00:00Z')/86400000;
function hrPeriod10(week,a,b){
 if(b<=a)return 0;
 let sum=Math.floor((b-a)/7)*week.reduce((s,x)=>s+x,0);
 for(let d=0;d<(b-a)%7;d++)sum+=week[((a+d+3)%7+7)%7];
 return sum
}
function hrForecast10(o,p,start,end,team,orders,today=day(),commitments=[]){
 const rows=team.filter(x=>operator20(x)&&!x.paused);
 const unknownPeople=rows.filter(x=>!x.tasks).length;
 const total=rows.reduce((s,x)=>s+x.tasks,0);
 const actions=rows.reduce((s,x)=>s+x.onTime,0);
 const remaining=o.plan?lifeTotals8(o).remaining:p.hours;
 const m={target:p.hours,ready:p.readyHours,reserve:p.reserveHours,gap:p.gap,remaining,
  people:rows.length,unknownPeople,successPct:total?hrRound10(actions/total*100):null,
  start:lifeDate8(start)?start:null,end:lifeDate8(end)?end:null,days:null,capacity:null,free:null,shortfall:null,
  nightCapacity:null,otherHours:null,otherGap:null,morePeople:null,atCapacity:rows.filter(x=>!hrFree10(x)).length,
  backlog:0,conflictPlans:null,estimatedCompletion:null};
 if(!m.start||!m.end||start>end||end<today||(o.due&&end>o.due))return m;
 if(m.start<today)m.start=today;
 const now=hrDay10(today),a=Math.max(now,hrDay10(start)),b=hrDay10(end)+1,max=hrDay10('9999-12-31')+1;
 m.days=b-a;
 const wk=Array(7).fill(0),night=Array(7).fill(0),newTeam=Array(7).fill(0);
 for(const x of rows)for(const w of x.week){
  wk[w]+=hrFree10(x);
  night[w]+=x.night*hrPerf10(x);
  newTeam[w]+=x.capacity*hrPerf10(x)/rows.length
 }
 const events=new Map([[now,0],[a,0],[b,0],[max,0]]);
 const add=(d,n)=>events.set(d,(events.get(d)||0)+n);
 const debts=new Map;
 const debt=(d,n)=>debts.set(d,(debts.get(d)||0)+n);
 // Confirmed shifts can exist before a project's first launch. Book data
 // hours once per assignment site, never once per crew member. Subtract
 // these from the outstanding order before spreading its unassigned work.
 const committed=new Map(),overlap=new Set(),seen=new Set();
 for(const run of commitments){
  if(run.orderId===o.id||run.date<today||run.id&&seen.has(run.id))continue;
  if(run.id)seen.add(run.id);
  const units=run.jobs.reduce((sum,j)=>sum+(['cancelled','issue','done'].includes(j.state)?0:lifeUnits8(j.hours)),0);
  if(!units)continue;
  const d=hrDay10(run.date);
  committed.set(run.orderId,(committed.get(run.orderId)||0)+units);
  if(d>=a&&d<b)overlap.add(run.orderId);
  debt(d,units/100);add(d,0);add(d+1,0)
 }
 for(const x of orders){
  if(x.id===o.id||x.stage!=='active'||!x.plan)continue;
  const rem=Math.max(0,lifeUnits8(lifeTotals8(x).remaining)-(committed.get(x.id)||0))/100;if(!rem)continue;
  const from=Math.max(now,hrDay10(x.plan.start)),to=hrDay10(x.plan.end)+1;
  if(to<=now){m.backlog+=rem;debt(now,rem);continue}
  if(from<b&&to>a)overlap.add(x.id);
  const full=hrPeriod10(wk,from,to);
  if(!full){debt(from,rem);add(from,0)}else{add(from,rem/full);add(to,-rem/full)}
 }
 m.conflictPlans=overlap.size;
 m.backlog=hrRound10(m.backlog);
 if(!rows.length)return m;
 const points=[...events.keys()].sort((x,y)=>x-y);
 let pressure=0,deficit=0,available=0,other=0,used=0,raw=0;
 for(let i=0;i<points.length-1;i++){
  const d=points[i],e=points[i+1];
  pressure+=events.get(d);
  deficit+=debts.get(d)||0;
  const totalHours=hrPeriod10(wk,d,e);
  const claimed=deficit+totalHours*Math.max(0,pressure);
  const left=Math.max(0,totalHours-claimed);
  if(d>=a){
   if(d<b){raw+=totalHours;available+=left;other+=Math.min(totalHours,claimed)}
   if(remaining>0&&!m.estimatedCompletion&&used+left+1e-8>=remaining&&left>0){
    let lo=d+1,hi=e;
    while(lo<hi){
     const mid=Math.floor((lo+hi)/2);
     if(used+hrPeriod10(wk,d,mid)*(1-pressure)-deficit+1e-8>=remaining)hi=mid;else lo=mid+1
    }
    m.estimatedCompletion=new Date((lo-1)*86400000).toISOString().slice(0,10)
   }
   used+=left
  }
  deficit=Math.max(0,claimed-totalHours);
  if(e===b)m.otherGap=hrRound10(deficit)
 }
 m.capacity=hrRound10(raw);m.free=hrRound10(available);m.otherHours=hrRound10(other);
 m.shortfall=hrRound10(Math.max(0,remaining-available));
 m.nightCapacity=hrRound10(hrPeriod10(night,a,b));
 const extra=hrPeriod10(newTeam,a,b),need=m.shortfall+m.otherGap;
 m.morePeople=need?(extra>0?Math.ceil(need/extra-1e-9):null):0;
 return m
}
// The weekly roster only gives an upper bound. It does not show the
// exact bookings within a shift. A productivity coefficient is not a person.
function crewMetrics13(o,p,m,team){
 const c=planCrew13(o,p);
 if(!c.rows.length)return {};
 let upper=null;
 if(m.days&&m.people){
  const week=Array(7).fill(0),a=hrDay10(m.start);
  for(const x of team)if(operator20(x)&&!x.paused&&x.capacity>x.external)for(const w of x.week)week[w]++;
  upper=0;
  for(let i=0;i<Math.min(7,m.days);i++)upper=Math.max(upper,week[((a+i+3)%7+7)%7])
 }
 const gap=n=>upper==null||n==null?null:Math.max(0,n-upper);
 const shift=c.shiftUnknown&&!c.shift?null:c.shift;
 return {crewSites:c.rows.length,crewLaunch:c.launch,crewShift:shift,crewLargest:c.largest,
  crewSizeUnknown:c.sizeUnknown,crewModeUnknown:c.modeUnknown,crewShiftUnknown:c.shiftUnknown,
  crewDayUpper:upper,crewLaunchGap:gap(c.launch),crewShiftGap:gap(shift)}
}
function hrRiskData10(o,p,start,end){
 const runs=typeof capacityRuns16==='function'?capacityRuns16():[];
 const team=db.people||[],m=hrForecast10(o,p,start,end,team,db.orders||[],day(),runs);
 if(o.plan?.lines||p.lines)Object.assign(m,crewMetrics13(o,p,m,team));
 return m
}
function crewRisks13(m){
 const risk=[];
 if(!m.crewSites)return risk;
 const where=n=>'на '+count(n,'площадке','площадках','площадках');
 if(m.crewSizeUnknown||m.crewModeUnknown){
  const fields=[m.crewSizeUnknown?'размер помещения '+where(m.crewSizeUnknown):'',
   m.crewModeUnknown?'класс партнёра '+where(m.crewModeUnknown):''].filter(Boolean);
  risk.push('Для расчёта состава уточните '+fields.join(' и ')+'.')
 }
 if(m.crewLaunchGap){
  const cap='По дневному графику до '+m.crewDayUpper+' чел. без учёта ролей и других заказов. ';
  const launch='Для одновременного выезда не хватает минимум '+count(m.crewLaunchGap,'оператора','операторов','операторов')+'. ';
  const action=m.crewLargest>m.crewDayUpper?'Для самой крупной бригады нужно '+m.crewLargest+' чел. Усильте смену.':
   m.crewShiftGap?'Разнесите съёмки по сменам.':'Разнесите выезды по времени.';
  risk.push(cap+launch+(m.crewShiftGap?'Из них на всю смену — минимум '+number(m.crewShiftGap)+'. ':'')+action)
 }
 return risk
}
function riskView10(o,p,start=day(),end=o.due){
 const m=hrRiskData10(o,p,o.plan?.start||start,o.plan?.end||end);
 return '<section class="hrRisk10" id="hrRisk10" data-order="'+esc(o.id)+'">'+hrRiskBody10(m,o)+'</section>'
}
function hrBreakdown10(m){
 const rows=operators20().filter(p=>!p.paused);
 if(!m.days||!rows.length)return '';
 const a=hrDay10(m.start<day()?day():m.start),b=hrDay10(m.end)+1;
 return '<div class="hrBreakdown10"><div><span>Команда</span><span>Вне заказов</span><span>В срок</span><span>За период</span></div>'+
  rows.map(p=>{
   const days=hrPeriod10(hrDays10.map((_,i)=>p.week.includes(i)?1:0),a,b);
   return '<div><span translate="no">'+esc(p.name)+'</span><span>'+hrPct10(p.external,p.capacity)+'</span><span>'+hrPct10(p.onTime,p.tasks)+'</span><span>'+hr7(hrRound10(days*hrFree10(p)))+'</span></div>'
  }).join('')+'</div>'
}
function hrRiskBody10(m,o){
 const risk=[],h=hr7,metric=(name,val)=>'<span>'+name+'<b>'+val+'</b></span>';
 const need=hrRound10((m.shortfall||0)+(m.otherGap||0)),late=m.end&&m.end<day();
 const valid=m.days&&m.people;
 const done=m.remaining===0;
 const status=done?'Сбор завершён':late?'Срок истёк':!m.days?'Проверьте даты':!m.people?'Нет данных о команде':
  m.crewLaunchGap?'Не хватает операторов для общего старта':need?'Нужно усиление':m.crewSizeUnknown||m.crewModeUnknown?'Уточнить состав':
  m.gap||m.reserve?'Проверить площадки':m.unknownPeople?'Предварительно успеваем':'Успеваем по нагрузке';
 const forecast=m.estimatedCompletion?dt(m.estimatedCompletion):'—';
 if(!done){
  if(!m.days)risk.push(!m.end?'Укажите дату окончания сбора.':late?'Срок сбора прошёл. Осталось собрать '+h(m.remaining)+'.':
   o.due&&m.end>o.due?'Дата завершения позже срока сдачи.':'Проверьте начало и конец сбора.');
  if(!m.people)risk.push('Добавьте график и выработку команды в HR & Payroll. Без них срок оценить нельзя.');
  risk.push(...crewRisks13(m));
  const contracts=typeof ctItemsFor10==='function'&&o.id?ctItemsFor10(o):[];
  if(contracts.length&&!contracts.some(c=>ctStatus10(c)==='signed'&&(!c.until||!m.end||c.until>=m.end))){
   risk.push(contracts.some(c=>ctStatus10(c)==='signed')?'Срок подписанного договора заканчивается до конца сбора. Проверьте продление.':'В заказе нет действующего договора с отметкой «Подписан». Проверьте статус перед съёмкой.');
  }
  if(valid){
   if(m.backlog)risk.push('Просрочено по другим заказам '+h(m.backlog)+'. Эти часы учтены первыми.');
   if(m.otherGap)risk.push('По действующим заказам к этой дате останутся ещё '+h(m.otherGap)+'.');
   if(need){
    if(m.nightCapacity)risk.push('Ночной резерв покроет '+h(Math.min(m.nightCapacity,need))+' из '+h(need)+' общей нехватки. Согласуйте доступ к площадкам.');
    if(m.morePeople)risk.push('Для дневного графика потребуется ещё '+count(m.morePeople,'сотрудник','сотрудника','сотрудников')+' со средней выработкой с первого дня.');
    else if(!m.nightCapacity)risk.push('В выбранные даты нет выработки. Проверьте график и возможность дополнительной смены.');
   }
   if(m.unknownPeople)risk.push('Нет истории задач у '+m.unknownPeople+' из '+m.people+'. Их выработка учтена полностью.');
  }
  if(m.gap||m.reserve)risk.push((o.plan?'Оценка на полный объём заказа. ':'')+[m.gap?'Найти площадки на '+h(m.gap):'',m.reserve?'Подтвердить резерв на '+h(m.reserve):''].filter(Boolean).join('. ')+'.');
 }
 return '<div class="hrTop10"><h3>Сводка и риски</h3><span class="'+(done?'main7':need||late||m.crewLaunchGap?'late7':!valid||risk.length?'reserve7':'main7')+'">'+status+'</span></div>'+
 (valid&&!done?'<div class="hrNumbers10">'+metric('Доступно команде',h(m.capacity))+metric('Другие заказы',h(m.otherHours))+metric('Для заказа',h(m.free))+
 metric('Не хватает',h(m.shortfall))+metric('Прогноз сбора',forecast)+'</div>':'')+
 (risk.length?'<ul>'+risk.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')+
 (!done&&m.people?'<details><summary>'+count(m.people,'сотрудник','сотрудника','сотрудников')+
 ' · В срок '+(m.successPct===null?'—':number(m.successPct)+'%')+(valid?' · Пересечений с заказами '+m.conflictPlans:'')+
 '</summary>'+hrBreakdown10(m)+'<p>Доступный сбор по графику уменьшается на стороннюю нагрузку и умножается на долю задач в срок у каждого сотрудника. Подтверждённые выезды по другим заказам учитываются в даты смен. Оставшийся объём действующих заказов распределяется по рабочим дням пропорционально выработке. Перегруз переносится на следующие дни. Ночной резерв считается отдельно.</p>'+
 '<p>Расчёт с '+(m.days?dt(m.start<day()?day():m.start):'указанной даты')+' по общей выработке команды. Две смены одного сотрудника используют общий дневной объём. Прогноз предполагает, что площадки и оборудование будут доступны.</p></details>':'')+
 (!done&&valid?'<div id="hrAdvice10" aria-live="polite"></div>':'')
}
const hrAnswers10=new Map;
function hrRefresh10(){
 const area=$('#hrRisk10');
 if(!area)return;
 const o=orderById7(area.dataset.order);if(!o)return;
 const m=hrRiskData10(o,orderPlan7(o),$('#lifeStart8')?.value,$('#lifeEnd8')?.value);
 area.innerHTML=hrRiskBody10(m,o);
 riskMounted10()
}
let hrTimer10;
function riskMounted10(){
 clearTimeout(hrTimer10);
 if(view!=='planning'||!$('#hrAdvice10')||!integr8.llm)return;
 hrAdvise10(false)
}
function hrAdvise10(click=true){
 const area=$('#hrAdvice10');
 if(view!=='planning'||!area||!integr8.llm)return;
 const o=orderById7($('#hrRisk10').dataset.order);if(!o)return;
 const m=hrRiskData10(o,orderPlan7(o),o.plan?.start||$('#lifeStart8')?.value,o.plan?.end||$('#lifeEnd8')?.value);
 const key=JSON.stringify([integr8.models?.risks||integr8.model,m]);
 const done=data=>{
  if(!area.isConnected)return;
  const bullets=[...(data.risks||[]),...(data.actions||[])];
  area.innerHTML='<b>'+ico('sparkles',14)+' Вывод модели</b><p>'+esc(data.summary)+'</p>'+
   (bullets.length?'<ul>'+bullets.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')
 };
 if(!click&&hrAnswers10.has(key)){
  const v=hrAnswers10.get(key);
  if(v?.summary)return done(v);
  if(area.dataset.wait==='1')return;
 }
 const button=btn('hr10Risk','',ico('sparkles',14)+'Рекомендации модели','txt link');
 if(!click&&!integr8.auto10){
  area.innerHTML=button+'<small>Только сводные показатели, без имён и ставок</small>';return
 }
 if(!click&&area.dataset.error==='1')return;
 const invoke=async()=>{
  if(!area.isConnected||!integr8.llm||(!click&&!integr8.auto10))return;
  const cached=hrAnswers10.get(key);if(cached?.summary)return done(cached);
  area.dataset.wait='1';area.textContent='Модель оценивает сроки и загрузку…';
  try{
   const pending=hrAnswers10.get(key)||api8('assist',{kind:'risks',metrics:m});
   hrAnswers10.set(key,pending);
   const data=(await pending).result;
   if(!data?.summary)throw Error('Нет ответа модели');
   if(hrAnswers10.size>40)hrAnswers10.delete(hrAnswers10.keys().next().value);
   hrAnswers10.set(key,data);done(data)
  }catch(e){
   hrAnswers10.delete(key);
   if(area.isConnected){area.dataset.error='1';area.innerHTML=button+'<small>'+esc(e.message||'Модель недоступна')+'</small>'}
  }finally{delete area.dataset.wait}
 };
 if(click)invoke();else hrTimer10=setTimeout(invoke,650)
}
document.addEventListener('input',e=>{
 const x=e.target;
 if(view==='planning'&&['lifeStart8','lifeEnd8'].includes(x.id))hrRefresh10();
 if(x.form?.id==='hrForm10'){
  $('.hrError10',x.form).textContent='';
  $('#hrPreview10').innerHTML=hrPreview10(hrFields10(x.form))
 }
});

