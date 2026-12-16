/* One statement per person and calendar month. Money is stored as USD and
   summed as integer cents. The register never executes transfers. */
const pyStatus21={check:'Проверить',draft:'Черновик',approved:'Утверждено',partial:'Частично',paid:'Выплачено'};
const pyMethods21={bank:'Перевод',cash:'Наличные',other:'Другое'};
const pyKind21={advance:'Аванс',salary:'Зарплата'};
const pyMonths21=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const pyLabel21=m=>pyMonths21[+m.slice(5)-1]+' '+m.slice(0,4);
const pyC21=x=>Math.round((x??0)*100);
const pySum21=(a,fn)=>a.reduce((n,x)=>n+pyC21(fn(x)),0)/100;
const pyTime21=n=>[n>=60?Math.floor(n/60)+' ч':'',n%60?n%60+' мин':''].filter(Boolean).join(' ')||'0 ч';
const pyMoney21=n=>n==null?'—':'$'+n.toLocaleString('ru-RU',{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
const pyAddMonth21=(m,n)=>{
 const k=(+m.slice(0,4))*12+Number(m.slice(5))-1+n;
 const result=String(Math.floor(k/12)).padStart(4,'0')+'-'+String(1+k%12).padStart(2,'0');
 return hrMonth10(result)?result:m
};
const pyRecord21=(pid,month,data=db)=>(data.payroll21||[]).find(r=>r.id===pid&&r.month===month);
const pyFresh21=(id,month)=>({id,month,input:null,snapshot:null,payments:[],history:[]});
const pyPaid21=payments=>pySum21(payments,t=>t.voided?0:t.amount);
const pyFee21=(h,r)=>Math.round(pyC21(h)*pyC21(r)/100)/100;
const pyManual21=(minutes,wage)=>Math.round(minutes*pyC21(wage)/60)/100;
const pyCashOK21=x=>Number.isFinite(x)&&x>=0&&x<=3e11&&pyC21(x)/100===x;
const pyLimit21=n=>Number.isInteger(n)&&n>=0&&n<=31*1440;
function pyInputOK21(a){
 return !!a&&['auto','manual'].includes(a.source)&&typeof a.includeWork==='boolean'&&[a.wage,a.bonusRate,a.rate,a.salary].every(x=>x===null||isRate(x))&&
 pyLimit21(a.minutes)&&[a.collected,a.accepted,a.extra,a.deduction].every(lifeNumber8)&&typeof a.comment==='string'&&a.comment.length<=500
}
function pyDefault21(p,month,facts){
 const r=p.pay[month],last=p.pay[Object.keys(p.pay).filter(k=>k<=month).sort().pop()];
 const source=r?.collected>0?'manual':'auto';
 return {source,salary:salaryAt20(p,month),minutes:facts?.minutes||0,wage:p.dispatch?.rate??null,
  includeWork:!!(operator20(p)||facts)&&source==='auto',collected:source==='manual'?r.collected:facts?.collected||0,
  accepted:r?.accepted||0,rate:last?.rate??null,bonusRate:last?.bonus??null,extra:0,deduction:0,comment:''}
}
function pyCalc21(input,facts,paid=0,fromProfile=false){
 const a={...input},auto=a.source==='auto',issues=[];
 if(auto){
  a.collected=facts?.collected||0;a.minutes=facts?.minutes||0;
  if(facts?.visits?.length){
   const rates=uniq(facts.visits.map(v=>v.rate));
   a.wage=rates.length===1?rates[0]:null
  }
  if(facts?.issues?.length)issues.push(...facts.issues);
  if(a.includeWork&&facts&&facts.work==null)issues.push('Не хватает ставки за время выезда')
 }else{
  if(a.includeWork&&a.minutes&&a.wage==null)issues.push('Заполните ставку за час работы');
  if(facts?.visits?.length&&!a.comment.trim())issues.push('В журнале есть выезды. Сверьте часы и выберите источник расчёта.')
 }
 if(a.accepted>a.collected)issues.push('Принятые часы превышают собранные');
 if(fromProfile&&a.source==='manual'&&a.collected&&a.rate==null)issues.push('Уточните ставку за сбор или укажите 0');
 if(fromProfile&&a.bonusRate&&a.collected&&!a.accepted)issues.push('Подтвердите принятые часы для расчёта бонуса');
 if(fromProfile&&a.accepted&&a.bonusRate==null)issues.push('Уточните бонус за приёмку или укажите 0');
 if((a.extra||a.deduction)&&!a.comment.trim())issues.push('Укажите основание для корректировки');
 const work=a.includeWork?(auto?facts?.work??0:pyManual21(a.minutes,a.wage)):0;
 const base=pyFee21(a.collected,a.rate),bonus=pyFee21(a.accepted,a.bonusRate);
 const gross=pySum21([a.salary,work,base,bonus,a.extra],x=>x);
 const net=(pyC21(gross)-pyC21(a.deduction))/100,remaining=(pyC21(net)-pyC21(paid))/100;
 if(net<0)issues.push('Удержания превышают начисления');
 else if(remaining<0)issues.push('Уже выплачено больше новой суммы. Проверьте выплаты.');
 if(!gross)issues.push(a.minutes||a.collected?'Укажите ставку, оклад или премию':'Нет начислений за этот месяц');
 return {...a,work,base,bonus,gross,net,remaining,paid,issues:uniq(issues),visits:facts?.visits||[]}
}
function pyRow21(p,month,data=db,facts=payFacts21(month,data).get(p.id),record=pyRecord21(p.id,month,data)){
 const payments=record?.payments||[],paid=pyPaid21(payments),locked=record?.snapshot;
 const profile=pyDefault21(p,month,facts);
 const input=record?.input||profile;
 const calc=pyCalc21(input,facts,paid,!record?.input);
 const current={id:p.id,name:p.name,position:position20(p),operator:operator20(p),dept:org20(data).departments.find(d=>d.id===deptId20(p,data))?.name||'Без отдела',...calc,approvedAt:''};
 const row=locked||current,remaining=(pyC21(row.net)-pyC21(paid))/100;
 const status=locked?remaining===0?'paid':paid?'partial':'approved':row.issues.length?'check':'draft';
 // Equal totals can hide a changed rate, recorded hours or salary component.
 const changed=!!locked&&(JSON.stringify(locked.visits)!==JSON.stringify(calc.visits)||!!current.issues.length||
  ['source','includeWork','minutes','wage','salary','rate','bonusRate','collected','accepted','extra','deduction','net']
   .some(k=>current[k]!==locked[k]));
 const changedVisits=!!(record?.input&&!locked&&record.basis!==pyBasis21(calc.visits));
 const manualChange=changedVisits&&input.source==='manual';
 const reviewBonus=changedVisits&&!manualChange&&!!input.bonusRate;
 const warnings=[];
 if(changed)warnings.push('После утверждения изменились смены или условия. Ведомость сохранила утверждённую сумму.');
 if(manualChange)warnings.push('После ручного расчёта изменились выезды. Сверьте часы и сохраните расчёт заново.');
 if(reviewBonus)warnings.push('Изменились данные выездов. Сверьте принятые часы для бонуса и сохраните расчёт заново.');
 return {...row,paid,remaining,status:manualChange||reviewBonus?'check':status,issues:manualChange||reviewBonus?[...row.issues,...warnings]:row.issues,
  payments,history:record?.history||[],warnings,edited:!!record?.input,month}
}
function payRows21(month,data=db){
 const facts=payFacts21(month,data),records=new Map((data.payroll21||[]).filter(e=>e.month===month).map(e=>[e.id,e]));
 return data.people.map(p=>pyRow21(p,month,data,facts.get(p.id)||null,records.get(p.id)||null))
}
function pyBasis21(visits){
 // Memo of the exact attendance used by a manual reconciliation.
 return JSON.stringify(visits.map(v=>[v.date,v.orderId,v.shift,v.jobId,v.from,v.to,v.minutes,v.collected,v.work,v.state,v.issues]))
}
function pySnapshot21(row,at){
 const {payments,history,warnings,edited,month,status,...stored}=row;
 return clone({...stored,approvedAt:at,paid:0,remaining:row.net})
}
function pyValidSnapshot21(s,id,month){
 if(!s||s.id!==id||!pyInputOK21(s)||typeof s.name!=='string'||typeof s.position!=='string'||typeof s.dept!=='string'||typeof s.operator!=='boolean'||
  typeof s.approvedAt!=='string'||!Number.isFinite(Date.parse(s.approvedAt))||!Array.isArray(s.issues)||s.issues.length||!Array.isArray(s.visits)||!s.visits.every(v=>
   v&&lifeDate8(v.date)&&v.date.startsWith(month+'-')&&[1,2].includes(v.shift)&&[v.orderName,v.site,v.source,v.state,v.jobId,v.orderId].every(x=>typeof x==='string')&&
   [v.from,v.to].every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=1440)&&pyLimit21(v.minutes)&&lifeNumber8(v.collected)&&
   (v.rate===null||isRate(v.rate))&&(v.work===null||pyCashOK21(v.work))&&Array.isArray(v.issues)&&v.issues.every(x=>typeof x==='string')
  ))return false;
 if(s.source==='auto'){
  let cents=0,prev=null;
  for(const v of s.visits){
   if(v.from===null||v.to===null||v.from>=v.to||v.minutes!==v.to-v.from||v.rate==null||prev&&prev.date===v.date&&prev.to>v.from)return false;
   const earlier=Math.round(cents/60);
   cents+=v.minutes*pyC21(v.rate);prev=v;
   if(v.work!==(Math.round(cents/60)-earlier)/100)return false
  }
 }
 const aggregate={visits:s.visits,minutes:s.visits.reduce((n,v)=>n+v.minutes,0),collected:pySum21(s.visits,v=>v.collected),work:pySum21(s.visits,v=>v.work),issues:s.visits.flatMap(v=>v.issues)};
 const expected=pyCalc21(s,aggregate);
 return !expected.issues.length&&s.net>=0&&['minutes','collected','work','base','bonus','gross','net'].every(k=>pyCashOK21(s[k])&&expected[k]===s[k])
}
function validPayroll21(data){
 if(data.payroll21===undefined)return true;
 if(!Array.isArray(data.payroll21)||!Array.isArray(data.people))return false;
 const people=new Set(data.people.map(p=>p.id)),slots=new Set(),ids=new Set();
 const timestamp=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
 return data.payroll21.every(r=>{
  if(!r||!hrMonth10(r.month)||!people.has(r.id)||slots.has(r.id+'|'+r.month))return false;
  slots.add(r.id+'|'+r.month);
  if(r.input!==null&&(!pyInputOK21(r.input)||typeof r.basis!=='string')||r.snapshot!==null&&!pyValidSnapshot21(r.snapshot,r.id,r.month))return false;
  if(!Array.isArray(r.history)||r.history.some(e=>!e||!timestamp(e.at)||typeof e.title!=='string'||typeof e.detail!=='string'))return false;
  if(!Array.isArray(r.payments)||!r.payments.every(t=>{
   if(!t||!hrKey10(t.id)||ids.has(t.id)||!pyCashOK21(t.amount)||!t.amount||!lifeDate8(t.date)||typeof t.method!=='string'||typeof t.kind!=='string'||!Object.hasOwn(pyMethods21,t.method)||!Object.hasOwn(pyKind21,t.kind)||
    typeof t.note!=='string'||t.note.length>300||typeof t.voided!=='boolean'||!timestamp(t.createdAt))return false;
   ids.add(t.id);return !t.voided||typeof t.voidReason==='string'&&!!t.voidReason.trim()&&t.voidReason.length<=500&&timestamp(t.voidAt)
  }))return false;
  return !r.snapshot||pyPaid21(r.payments)<=r.snapshot.net
 })
}
function pyStamp21(row){
 return JSON.stringify([row.id,row.month,row.status,row.net,row.paid,row.approvedAt,row.issues,row.name,row.position,row.dept,row.salary,row.wage,
  row.minutes,row.source,row.includeWork,row.rate,row.bonusRate,row.extra,row.deduction,row.accepted,row.collected,row.comment,row.payments,row.history.length,pyBasis21(row.visits)])
}
/* All mutations go through this gate. Reject stale dialogs and validate the
   entire selection before replacing even the first row. */
function pyApply21(data,month,expected,action,args={},at=new Date().toISOString()){
 if(!hrMonth10(month)||!expected.length||action!=='approve'&&expected.length!==1)return 'Выберите сотрудника и месяц.';
 const current=new Map(payRows21(month,data).map(r=>[r.id,r]));
 const ids=new Set(expected.map(r=>r.id));
 if(ids.size!==expected.length)return 'Сотрудник указан дважды.';
 const records=(data.payroll21||[]).filter(r=>r.month!==month||!ids.has(r.id));
 for(const old of expected){
  const row=current.get(old.id);
  if(!row||pyStamp21(row)!==pyStamp21(old))return 'Данные изменились. Откройте расчёт ещё раз.';
  const r=clone(pyRecord21(row.id,month,data)||pyFresh21(row.id,month));
  const reason=String(args.reason||'').trim();
  const note=(title,detail)=>r.history.unshift({at,title,detail});
  if(action==='edit'||action==='reset'){
   if(r.snapshot)return 'Сначала верните расчёт в черновики.';
   const p=data.people.find(x=>x.id===row.id),facts=payFacts21(month,data).get(row.id);
   const input=action==='reset'?pyDefault21(p,month,facts):args.input;
   if(!pyInputOK21(input))return 'Проверьте суммы, часы и ставки.';
   const next=pyCalc21(input,facts,row.paid,action==='reset');
   if(next.remaining<0||next.net<0||action==='edit'&&(input.accepted>next.collected||(input.extra||input.deduction||input.source==='manual'&&facts?.visits?.length)&&!input.comment.trim()||input.includeWork&&input.source==='manual'&&input.minutes&&input.wage==null))return next.issues[0]||'Проверьте основание и суммы.';
   r.input=action==='reset'?null:clone(input);r.basis=pyBasis21(next.visits);
   note(r.input?'Расчёт изменён':'Возвращены условия из HR',pyMoney21(row.net)+' → '+pyMoney21(next.net)+(input.comment?' · '+input.comment:''))
  }else if(action==='approve'){
   if(row.status!=='draft'||r.snapshot)return 'Сначала проверьте расчёт для сотрудника '+row.name+'.';
   r.snapshot=pySnapshot21(row,at);
   note('Утверждено',pyMoney21(row.net)+' · Остаток '+pyMoney21(row.remaining))
  }else if(action==='reopen'){
   if(!r.snapshot||!reason||reason.length>500)return 'Укажите причину пересмотра.';
   note('Возврат в черновики',pyMoney21(row.net)+' · '+reason);r.snapshot=null
  }else if(action==='record'){
   const {date,amount,method,kind}=args;
   if(typeof method!=='string'||typeof kind!=='string'||!Object.hasOwn(pyMethods21,method)||!Object.hasOwn(pyKind21,kind)||typeof args.note!=='string'||args.note.length>300)return 'Проверьте реквизиты записи.';
   if(row.status==='check'||(kind==='salary'&&!r.snapshot)||(kind==='advance'&&!!r.snapshot))return 'До утверждения можно указать аванс, после — выплату зарплаты.';
   if(!lifeDate8(date)||date>day())return 'Укажите дату не позднее сегодняшней.';
   if(!pyCashOK21(amount)||amount<=0||amount>row.remaining)return 'Сумма должна быть положительной и не превышать остаток.';
   r.payments.push({id:id(),kind,date,amount,method,note:args.note.trim(),createdAt:at,voided:false});
   note(kind==='advance'?'Учтён аванс':'Учтена выплата',pyMoney21(amount)+' · '+dt(date)+' · '+pyMethods21[method]+(args.note.trim()?' · '+args.note.trim():''))
  }else if(action==='void'){
   const t=r.payments.find(t=>t.id===args.id&&!t.voided);
   if(!t||!reason||reason.length>500)return 'Нужны действующая запись и причина отмены.';
   Object.assign(t,{voided:true,voidReason:reason,voidAt:at});note('Запись о выплате отменена',dt(t.date)+' · '+pyMoney21(t.amount)+' · '+reason)
  }else return 'Действие недоступно.';
  records.push(r)
 }
 if(!validPayroll21({...data,payroll21:records}))return 'Не удалось проверить ведомость. Изменения не сохранены.';
 data.payroll21=records;return ''
}
function pyPost21(month,rows,action,args){
 if(readError)return 'База открыта только для чтения.';
 if(typeof tgStale15!=='undefined'&&tgStale15)return 'Данные изменились в другой вкладке. Обновите страницу перед расчётом.';
 try{
  const saved=onServer23?store23.dbRaw:localStorage.getItem(KEY);
  if(saved&&JSON.stringify(JSON.parse(saved).payroll21||[])!==JSON.stringify(db.payroll21||[]))return 'Ведомость изменилась в другом окне. Обновите страницу.'
 }catch{return 'Хранилище браузера недоступно. Проверьте разрешения браузера и повторите попытку.'}
 const before=db.payroll21,events=db.events.slice();
 const error=pyApply21(db,month,rows,action,args);
 if(error)return error;
 for(const row of rows){
  const event=pyRecord21(row.id,month).history[0];
  log('hr',row.id,row.name,event.title,pyLabel21(month)+' · '+event.detail)
 }
 persist();
 if(!storable){
  if(before===undefined)delete db.payroll21;else db.payroll21=before;
  db.events=events;
  return onServer23?'Сервер не подтвердил начисление. Проверьте версию базы.':'Не удалось записать изменения в браузере. Освободите место и повторите.'
 }
 return ''
}
function trainingPayroll21(data){
 if(!data.training16||data.payroll21||!data.org20)return data;
 const month=day().slice(0,7);
 // Two explicit manual examples in the training ledger only. Never insert
 // sample visits or acceptance into the actual order and dispatch journals.
 for(const [i,p] of operators20(data.people).entries()){
  p.salary=[480,380,390,350,400,380,500,null][i];
  p.pay[month]={salary:p.salary,collected:0,accepted:0,rate:.5,bonus:.25}
 }
 const staff=data.people.filter(p=>!operator20(p)),get=p=>payRows21(month,data).find(v=>v.id===p.id);
 if(staff.length<7)return data;
 const enter=(p,kind,amount)=>pyApply21(data,month,[get(p)],'record',{amount,method:'bank',date:day(),note:'Учебная запись',kind});
 const vary=(p,extra,comment)=>pyApply21(data,month,[get(p)],'edit',{input:{...pyDefault21(p,month),extra,comment}});
 const field=operators20(data.people);
 for(const [index,minutes,collected,accepted] of [[2,1425,115,100],[6,1860,154,144]]){
  const p=field[index];
  if(!p)continue;
  const input={...pyDefault21(p,month),source:'manual',includeWork:true,minutes,collected,accepted,comment:'Учебный пример ручного расчёта по табелю'};
  pyApply21(data,month,[get(p)],'edit',{input});
 }
 vary(staff[1],120,'Премия за координацию смен');
 vary(staff[4],75,'Премия за проверку записей');
 enter(data.people[0],'advance',120);
 enter(staff[1],'advance',300);
 pyApply21(data,month,[staff[1],staff[3],staff[5],staff[6]].map(get),'approve');
 enter(staff[5],'salary',get(staff[5]).net);
 enter(staff[6],'salary',get(staff[6]).net);
 return data
}

