/* Finance | All records are USD. Never copy Payroll into a second register.
   Materialise settled movements on read and calculate balances in cents. */
const finCategories25={
 income:['Оплата заказа','Предоплата','Доплата','Другое поступление'],
 expense:['Оборудование','Локации','Транспорт','Аренда','Подрядчики','Сервисы','Налоги и сборы','Прочие расходы']
};
const finPages25={cashflow:'Cashflow',income:'Оплаты клиентов',expense:'Расходы'};
const finStatus25={pending:'Ожидается',partial:'Частично',paid:'Оплачено',void:'Отменено',late:'Просрочено'};
const finMoney25=n=>(n<0?'−':'')+pyMoney21(Math.abs(n));
const finDelta25=n=>(n>0?'+':'')+finMoney25(n);
const finNumber25=v=>{
 const raw=String(v??'').trim().replace(',','.');
 return /^\d{1,10}(\.\d{1,2})?$/.test(raw)?Number(raw):NaN
};
const finSum25=(rows,fn)=>rows.reduce((n,row)=>n+Math.round(fn(row)*100),0)/100;
const finList25=(data=db)=>data.finance25||[];
const finFind25=(key,data=db)=>finList25(data).find(r=>r.id===key);
const finPaid25=r=>r.voided?0:pyPaid21(r.payments);
const finOpen25=r=>r.voided?0:(pyC21(r.amount)-pyC21(finPaid25(r)))/100;
const finOverdue25=(r,at=day())=>r.due<at&&finOpen25(r)>0;
const finState25=r=>r.voided?'void':!finOpen25(r)?'paid':finPaid25(r)>0?'partial':'pending';
const finPositive25=x=>typeof x==='number'&&x>0&&x<1e10&&Math.round(x*100)/100===x;
const finStamp25=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
const finText25=(s,len,blank=true)=>typeof s==='string'&&s.length<=len&&(blank||s.trim().length>0);
const finId25=v=>typeof v==='string'&&/^[a-z0-9_-]{1,120}$/i.test(v);
const finMethods25={bank:'Перевод',cash:'Наличные',card:'Карта',other:'Другое'};
function financeValid25(data){
 if(data.finance25===undefined)return true;
 if(!Array.isArray(data.finance25))return false;
 // Names are snapshots so archiving a customer/order does not break previous payments.
 const today=day(),used=new Set(),unique=k=>finId25(k)&&!used.has(k)&&!!used.add(k);
 const state=r=>typeof r.voided==='boolean'&&(!r.voided||finStamp25(r.voidAt)&&finText25(r.voidReason,400,false));
 let total=0;
 return data.finance25.every(r=>{
  if(!r||!unique(r.id)||!['income','expense'].includes(r.kind)||!finCategories25[r.kind].includes(r.category)||
   !finText25(r.title,180,false)||!finText25(r.party,180,false)||!finText25(r.note,800)||!finPositive25(r.amount)||!lifeDate8(r.due)||
   !finText25(r.orderName,500)||r.orderId!==''&&!finId25(r.orderId)||r.clientId!==''&&!finId25(r.clientId)||
   !finStamp25(r.createdAt)||!finStamp25(r.updatedAt)||!state(r)||!Array.isArray(r.payments)||!Array.isArray(r.history)||
   !r.history.every(e=>e&&finStamp25(e.at)&&finText25(e.text,1800,false)))return false;
  total+=pyC21(r.amount);
  if(!Number.isSafeInteger(total))return false;
  let paid=0;
  for(const p of r.payments){
   if(!p||!unique(p.id)||!finPositive25(p.amount)||!lifeDate8(p.date)||p.date>today||!finStamp25(p.createdAt)||!state(p)||
    !finText25(p.note,400)||typeof p.method!=='string'||!Object.hasOwn(finMethods25,p.method))return false;
   if(!p.voided)paid+=pyC21(p.amount);
   if(paid>pyC21(r.amount))return false
  }
  return !r.voided||paid===0
 })
}
function financeLedger25(data=db){
 const ledger=[];
 for(const r of finList25(data)){
  if(r.voided)continue;
  for(const p of r.payments)if(!p.voided)ledger.push({
   id:p.id,record:r.id,source:r.kind,category:r.category,date:p.date,amount:(r.kind==='income'?1:-1)*p.amount,
   title:r.title,party:r.party,orderId:r.orderId,orderName:r.orderName,clientId:r.clientId,method:finMethods25[p.method],note:p.note
  })
 }
 for(const line of data.payroll21||[])for(const p of line.payments){
  if(!p.voided)ledger.push({id:p.id,record:line.month,source:'payroll',category:'Payroll',date:p.date,amount:-p.amount,
   title:pyKind21[p.kind]+' · '+pyLabel21(line.month),party:'Payroll',orderId:'',orderName:'',clientId:'',method:pyMethods21[p.method],note:''})
 }
 return ledger.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))
}
function finCashSums25(ledger,from,to){
 let received=0,expenses=0,payroll=0,balance=0;
 for(const m of ledger){
  if(m.date>to)continue;
  const n=pyC21(m.amount);balance+=n;
  if(m.date<from)continue;
  if(n>0)received+=n;else expenses-=n;
  if(m.source==='payroll')payroll-=n
 }
 return {receivedUsd:received/100,expensesUsd:expenses/100,payrollUsd:payroll/100,netUsd:(received-expenses)/100,balanceUsd:balance/100}
}
function financeTotals25(from='0001-01-01',to=day(),data=db,at=day()){
 const rows=finList25(data),late=rows.filter(r=>finOverdue25(r,at));
 const open=(entries,kind)=>finSum25(entries,r=>r.kind===kind?finOpen25(r):0);
 return {...finCashSums25(financeLedger25(data),from,to),receivableUsd:open(rows,'income'),payableUsd:open(rows,'expense'),
  overdueInUsd:open(late,'income'),overdueOutUsd:open(late,'expense'),overdueCount:late.length}
}
function financeFacts25(at=Date.now()){
 const date=opDay15(at),m=date.slice(0,7);
 const metrics={year:+m.slice(0,4),month:+m.slice(5),...financeTotals25(m+'-01',date,db,date)};
 const t=metrics,signals=[];
 if(t.overdueInUsd)signals.push({id:'cash-in',severity:'bad',title:'Просрочены оплаты клиентов · '+finMoney25(t.overdueInUsd),detail:'Проверьте сроки, частичные поступления и остаток по каждому клиенту.'});
 if(t.overdueOutUsd)signals.push({id:'cash-out',severity:'bad',title:'Просрочены расходы · '+finMoney25(t.overdueOutUsd),detail:'Сверьте обязательства перед поставщиками и даты фактической оплаты.'});
 if(t.balanceUsd<0)signals.push({id:'cash-balance',severity:'warn',title:'Расходы превысили поступления',detail:'Проверьте полноту записей. Сальдо рассчитано с нуля по учтённым операциям.'});
 return {metrics,signals,summary:pyLabel21(m)+'. Получено '+finMoney25(t.receivedUsd)+', расходы '+finMoney25(t.expensesUsd)+' (включая Payroll '+finMoney25(t.payrollUsd)+'). Чистый поток '+finDelta25(t.netUsd)+'. Сальдо за всё время '+finMoney25(t.balanceUsd)+'. К получению '+finMoney25(t.receivableUsd)+', к оплате без Payroll '+finMoney25(t.payableUsd)+'.',
  tip:'Сверьте платежи с выпиской. Сальдо показывает только учтённые движения.'}
}
// Pure transition over an explicit database. Every posted amount may be reversed
// separately. Voiding an obligation never silently removes real cash movements.
function finApply25(data,action,key,args={},expected=null,at=new Date().toISOString()){
 const rows=finList25(data),old=finFind25(key,data);
 if(action!=='new'&&(!old||old.voided||expected&&JSON.stringify(expected)!==JSON.stringify(old)))return {error:'Операция изменилась. Откройте её заново.'};
 const r=action==='new'?{id:id(),kind:args.kind,createdAt:at,payments:[],history:[],voided:false}:clone(old);
 const note=text=>r.history.unshift({text:text.slice(0,1800),at});
 const post=p=>{
  if(!p||!finPositive25(p.amount)||p.amount>finOpen25(r))return 'Сумма должна быть больше нуля и не превышать остаток.';
  if(!lifeDate8(p.date)||p.date>day())return 'Укажите фактическую дату оплаты не позднее сегодняшней.';
  if(!Object.hasOwn(finMethods25,p.method)||!finText25(p.note,400))return 'Проверьте способ оплаты и комментарий.';
  r.payments.unshift({id:id(),amount:p.amount,method:p.method,date:p.date,note:p.note,createdAt:at,voided:false});
  note((r.kind==='income'?'Получено ':'Оплачено ')+finMoney25(p.amount)+' · '+dt(p.date)+' · '+finMethods25[p.method])
 };
 if(action==='new'||action==='edit'){
  if(!['income','expense'].includes(r.kind)||!finCategories25[r.kind].includes(args.category))return {error:'Проверьте категорию операции.'};
  if(!finPositive25(args.amount))return {error:'Укажите положительную сумму в USD, до двух знаков после запятой.'};
  if(pyC21(args.amount)<pyC21(finPaid25(r)))return {error:'Сумма меньше уже учтённых платежей. Сначала отмените ошибочный платёж.'};
  if(!lifeDate8(args.due))return {error:'Укажите срок оплаты.'};
  if(!finText25(args.title,180,false)||!finText25(args.note,800)||!finText25(args.party,180,false))return {error:'Укажите назначение, контрагента и проверьте длину комментария.'};
  const order=data.orders.find(o=>o.id===args.orderId),party=args.party.trim();
  if(args.orderId&&!order&&args.orderId!==old?.orderId)return {error:'Заказ не найден.'};
  if(r.kind==='income'&&order?.client&&customerKey9(order.client)!==customerKey9(party)&&!(old?.party===party&&old?.orderId===args.orderId))return {error:'Клиент не совпадает с заказом.'};
  const client=r.kind==='income'?(data.customers||[]).find(c=>customerKey9(c.name)===customerKey9(party)):null;
  const clientId=old?.party===party&&old?.orderId===args.orderId?old.clientId:client?.id||'';
  const change=old&&finPaid25(old)&&(party!==old.party||args.orderId!==old.orderId);
  if(change)return {error:'После оплаты контрагент и заказ зафиксированы. Сначала отмените ошибочный платёж.'};
  Object.assign(r,{title:args.title.trim(),party,clientId,category:args.category,note:args.note.trim(),amount:args.amount,
   orderId:args.orderId,orderName:order?.name||(args.orderId?old?.orderName:'')||'',due:args.due});
  const desc=v=>v.title+' · '+v.party+' · '+v.category+' · '+finMoney25(v.amount)+' · '+dt(v.due)+(v.orderName?' · '+v.orderName:'');
  note((old?'Изменено · '+desc(old)+' → ':'Создано · ')+desc(r));
  if(!old&&args.payment){const error=post(args.payment);if(error)return {error}}
 }else if(action==='pay'){
  const error=post(args);if(error)return {error}
 }else if(action==='void'||action==='reverse'){
  const target=action==='void'?r:r.payments.find(p=>p.id===args.paymentId&&!p.voided);
  if(!target||!finText25(args.reason,400,false))return {error:'Укажите причину отмены.'};
  if(action==='void'&&finPaid25(r)>0)return {error:'Сначала отмените все действующие платежи.'};
  Object.assign(target,{voided:true,voidReason:args.reason.trim(),voidAt:at});
  note((action==='void'?'Запись отменена':'Отменён платёж '+finMoney25(target.amount)+' от '+dt(target.date))+' · '+target.voidReason)
 }else return {error:'Неизвестное действие.'};
 r.updatedAt=at;
 const next=[r,...rows.filter(x=>x.id!==r.id)];
 if(!financeValid25({finance25:next}))return {error:'Проверьте реквизиты финансовой операции.'};
 data.finance25=next;
 return {record:r}
}
function finPersist25(action,key,args,expected){
 if(readError||tgStale15||store23.conflict||store23.dirty)return {error:'Данные изменились или не сохранены. Проверьте базу перед записью.'};
 const before=db.finance25;
 try{
  const saved=onServer23?store23.dbRaw:localStorage.getItem(KEY);
  if(saved&&JSON.stringify(JSON.parse(saved).finance25||[])!==JSON.stringify(before||[]))return {error:'Реестр изменился в другой вкладке. Обновите страницу.'}
 }catch{return {error:'Хранилище недоступно. Проверьте доступ к базе.'}}
 const result=finApply25(db,action,key,args,expected);
 if(result.error)return result;
 persist(true);
 if(storable)return result;
 if(before===undefined)delete db.finance25;else db.finance25=before;
 return {error:'Изменения не записаны. Проверьте доступ к базе и повторите.'}
}
function financeSeed25(data){
 if(!data.training16||data.finance25!==undefined)return data;
 data.finance25=[];
 const today=day(),ago=n=>opPlus15(today,-n),first=data.orders[0],other=data.orders[1]||first;
 function example(kind,title,party,category,order,due,amount,paid,date){
  const args={kind,title,party,category,orderId:order?.id||'',due,amount,note:'Учебная операция'};
  if(paid)args.payment={amount:paid,method:'bank',date,note:'Учебный платёж'};
  finApply25(data,'new','',args,null,(date||today)+'T05:00:00Z')
 }
 const client=first?.client||'Учебный клиент';
 example('income','Съёмка · первый этап',client,'Оплата заказа',first,ago(30),4800,4800,ago(31));
 example('expense','Аренда студии','Studio Central','Аренда',null,ago(28),870,870,ago(28));
 example('income','Аванс за сбор данных',client,'Предоплата',first,ago(12),6200,6200,ago(13));
 example('expense','Комплекты для записи','TechBox','Оборудование',first,ago(11),1260,1260,ago(11));
 example('expense','Сбор на площадках','Samarkand Partners','Локации',first,ago(8),1460,1460,ago(8));
 example('income','Второй этап · Самарканд',client,'Оплата заказа',first,ago(2),5200,3200,ago(7));
 example('expense','Маршруты операторов','City Taxi','Транспорт',first,ago(4),318,318,ago(4));
 example('expense','Хранение данных','Cloud Service','Сервисы',null,ago(-4),455,0,today);
 example('income','Предоплата · Ташкент',other?.client||client,'Предоплата',other,ago(-5),1800,0,today);
 example('expense','Доставка устройств','Logistics Hub','Транспорт',other,today,540,240,today);
 return data
}
const finPage25=()=>Object.hasOwn(finPages25,f.finPage25)?f.finPage25:'cashflow';
const finScope25=(key)=>finList25().filter(r=>r.kind===key&&!r.voided);
function financeSide25(){
 const page=finPage25(),late=finList25().filter(r=>finOverdue25(r));
 const link=(key,icon)=>navItem13('fin25Page',key,icon,finPages25[key],key==='cashflow'?null:finScope25(key).length,page===key&&f.finStatus25!=='late');
 return link('cashflow','chart-spline')+link('income','banknote')+link('expense','receipt-text')+
 navsection('finLate25','Просрочено',['income','expense'].map((key,i)=>navItem13('fin25Late',key,'clock-alert',i?'К оплате':'К получению',late.filter(r=>r.kind===key).length,page===key&&f.finStatus25==='late')).join(''))
}
function finRange25(mode){
 const today=day(),def=finPage25()==='cashflow'?'30':'all';
 if(!mode&&lifeDate8(f.finFrom25)&&lifeDate8(f.finTo25)&&f.finFrom25<=f.finTo25)return [f.finFrom25,f.finTo25];
 mode=mode||f.finRange25||def;
 if(mode==='month')return [today.slice(0,7)+'-01',finPage25()==='cashflow'?today:opPlus15(pyAddMonth21(today.slice(0,7),1)+'-01',-1)];
 if(mode==='year')return [today.slice(0,4)+'-01-01',finPage25()==='cashflow'?today:today.slice(0,4)+'-12-31'];
 if(mode==='all')return ['0001-01-01','9999-12-31'];
 return [opPlus15(today,-29),today]
}
function finModel25(){
 const [from,to]=finRange25(),page=finPage25(),cash=page==='cashflow',wanted=f.finOrder25;
 const ledger=financeLedger25().filter(m=>!wanted||m.orderId===wanted);
 const period=(m,date)=>date>=from&&date<=to&&(!wanted||m.orderId===wanted);
 const rows=cash?ledger.filter(r=>period(r,r.date)):finList25().filter(r=>r.kind===page&&period(r,r.due)).sort((a,b)=>a.due.localeCompare(b.due));
 const live=rows.filter(r=>!r.voided),late=cash?[]:live.filter(r=>finOverdue25(r));
 return {page,cash,income:page==='income',from,to,rows,live,late,totals:finCashSums25(ledger,from,to)}
}
function finOrderItems25(){
 const refs=new Map(db.orders.map(o=>[o.id,o.name]));
 for(const r of finList25())if(r.orderId&&!refs.has(r.orderId))refs.set(r.orderId,r.orderName+' · архив');
 return [...refs]
}
function finTop25(m){
 const custom=!!f.finFrom25,range=custom?'custom':f.finRange25||(m.cash?'30':'all');
 const input=(name,value,title)=>inp(name,value,'','type="date" aria-label="'+title+'" data-fin-range="'+name+'"');
 const button=(key,label,main)=>btn('fin25New',key,ico('plus',14)+label,'btn'+(main?' violet':''));
 return '<div class="head"><h1>'+finPages25[m.page]+'</h1><span class="spacer"></span>'+
  ib('fin25Csv','','download','Экспорт CSV','',15)+
  (m.income||m.cash?button('income','Оплата клиента',true):'')+(!m.income?button('expense','Добавить расход',!m.cash):'')+'</div>'+
  '<div class="fnBar">'+sel('finRange25',[['month','Этот месяц'],['30','Последние 30 дней'],['year','Этот год'],['all','Всё время'],['custom','Свой период']],range,undefined,'data-fin-select="range" aria-label="Период"')+
  (custom?'<div class="fnDates">'+input('from',m.from,'Начало периода')+' — '+input('to',m.to,'Конец периода')+'</div>':'')+
  sel('finOrder25',finOrderItems25(),f.finOrder25,'Все заказы','data-fin-select="order" aria-label="Заказ"')+
  '<span class="spacer"></span><span class="fnDim"><span>'+(m.cash?'По дате платежа':'По сроку оплаты')+'</span> · USD</span></div>'
}
function finStats25(m){
 const stat=(label,v,hint,color='',signed=false)=>'<div><span>'+label+'</span><strong class="'+color+'">'+(signed?finDelta25(v):finMoney25(v))+'</strong><small>'+hint+'</small></div>';
 const t=m.totals,open=m.cash?0:finSum25(m.live,finOpen25),paid=m.cash?0:finSum25(m.live,finPaid25);
 const ratio=paid||open?Math.round(100*paid/(paid+open)):0;
 return '<div class="fnStats">'+(m.cash?
  stat('Сальдо на конец',t.balanceUsd,'На начало '+finMoney25((pyC21(t.balanceUsd)-pyC21(t.netUsd))/100),t.balanceUsd<0?'fnNeg':'')+
  stat('Поступления',t.receivedUsd,'От клиентов','fnPos')+
  stat('Расходы',t.expensesUsd,f.finOrder25?'По выбранному заказу':'Из них Payroll '+finMoney25(t.payrollUsd),'fnOut')+
  stat('Чистый поток',t.netUsd,'За период',t.netUsd<0?'fnNeg':t.netUsd?'fnPos':'',true):
  stat('Сумма операций',finSum25(m.live,r=>r.amount),count(m.live.length,'запись','записи','записей'))+
  stat(m.income?'Получено':'Оплачено',paid,ratio+'% от суммы','fnPos')+
  stat(m.income?'К получению':'К оплате',open,'Включая просрочку','fnOut')+
  stat('Просрочено',finSum25(m.late,finOpen25),count(m.late.length,'запись','записи','записей'),m.late.length?'fnNeg':''))+'</div>'
}
function finChart25(m){
 const moves=m.rows,tot=m.totals;
 if(!moves.length)return '';
 const start=m.from==='0001-01-01'?moves.at(-1).date:m.from,end=m.to==='9999-12-31'?day():m.to;
 const span=Math.max(1,Math.round((Date.parse(end)-Date.parse(start))/86400000)+1),size=Math.min(span,42);
 const slots=Array.from({length:size},()=>0),cats=new Map();
 moves.forEach(r=>{
  const idx=Math.floor((Date.parse(r.date)-Date.parse(start))/86400000*size/span);
  slots[Math.min(idx,size-1)]+=pyC21(r.amount);
  if(r.amount<0)cats.set(r.category,(cats.get(r.category)||0)-pyC21(r.amount))
 });
 const values=[pyC21(tot.balanceUsd)-pyC21(tot.netUsd)];
 slots.forEach(n=>values.push(values.at(-1)+n));
 const hi=Math.max(...values,0),lo=Math.min(...values,0),x=i=>Math.round(600*i/size),y=v=>Math.round(12+110*(hi-v)/(hi-lo||1));
 const d=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
 const paths='<svg viewBox="0 0 600 136" preserveAspectRatio="none" role="img" aria-label="Сальдо за период">'+
  '<defs><linearGradient id="fnFill25" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9096fb" stop-opacity=".19"/><stop offset="1" stop-color="#9096fb" stop-opacity=".01"/></linearGradient></defs>'+
  [12,67,122].map(h=>'<path d="M0 '+h+'H600" stroke="#303035"/>').join('')+
  (lo<0&&hi>0?'<path d="M0 '+y(0)+'H600" stroke="#6d6268" stroke-dasharray="3 3"/>':'')+
  '<path d="'+d+'L600 132H0Z" fill="url(#fnFill25)"/><path d="'+d+'" fill="none" stroke="#a1a8ff" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+
  values.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="#bbbfff" opacity="'+(i===size?1:0)+'"><title>'+(i?dt(opPlus15(start,Math.ceil(span*i/size)-1)):'На начало')+' · '+finMoney25(v/100)+'</title></circle>').join('')+'</svg>';
 const ranked=[...cats].sort((a,b)=>b[1]-a[1]);
 if(ranked.length>5)ranked.splice(4,ranked.length,['Остальные',ranked.slice(4).reduce((n,c)=>n+c[1],0)]);
 return '<section class="fnGraphs"><div><div class="fnRow"><h2>Динамика сальдо</h2><span class="spacer"></span><small>Макс. '+finMoney25(Math.max(...values)/100)+'</small></div>'+paths+
 '<div class="fnRow"><small>'+dt(start)+'</small><span class="spacer"></span><small>'+dt(end)+'</small></div></div>'+
 '<div><h2>Структура расходов</h2>'+(ranked.length?ranked.map(([k,n],i)=>'<div class="fnBreak"><div class="fnRow"><span>'+esc(k)+'</span><span class="spacer"></span><b>'+finMoney25(n/100)+'</b></div><div><i style="width:'+100*n/pyC21(tot.expensesUsd)+'%;background:'+['#a1a8ff','#74c4ad','#dfb679','#c095d6','#778291'][i]+'"></i></div></div>').join(''):'<p class="fnDim">Нет списаний за период.</p>')+'</div></section>'
}
function finRows25(m){
 const search=fold(f.finSearch25),status=f.finStatus25;
 return m.rows.filter(r=>{
  if(m.cash){if(status&&status!==r.source)return false}
  else if(!status?r.voided:status==='late'?!finOverdue25(r):status!==finState25(r))return false;
  return !search||fold([r.title,r.party,r.category,r.orderName,r.note].join(' ')).includes(search)
 })
}
function finTable25(m){
 const visible=finRows25(m);
 if(!visible.length)return '<div class="fnEmpty">'+ico('receipt-text',25)+'<b>'+(m.rows.length?'Ничего не найдено':'Нет операций за период')+'</b>'+
  '<span>'+(m.cash?'Здесь отражаются фактические платежи.':'Новые записи появятся в этом реестре.')+'</span>'+
  ((f.finOrder25||f.finSearch25||f.finStatus25||f.finFrom25||f.finRange25)?btn('fin25Page',m.page,'Сбросить фильтры','btn'):'')+'</div>';
 const heading=m.cash?['Дата','Операция','Категория','Способ','Сумма']:['Срок','Операция','Статус','Сумма','Остаток'];
 return '<div class="fnTable"><div class="fnLine fnHeading">'+heading.map(k=>'<span>'+k+'</span>').join('')+'<span></span></div>'+
 visible.map(r=>{
  const salary=r.source==='payroll',date=m.cash?r.date:r.due,late=!m.cash&&finOverdue25(r),state=!m.cash&&finState25(r);
  const secondary=[salary?'Из Payroll':r.party,r.orderName,!m.cash&&r.category].filter(Boolean).join(' · ');
  const tag=m.cash?esc(r.category):'<i class="fnTag '+(late?'late':state)+'">'+(late?(state==='partial'?'Частично · просрочено':'Просрочено'):finStatus25[state])+'</i>';
  return btn(salary?'fin25Payroll':'fin25Show',m.cash?r.record:r.id,
   '<span class="'+(late?'fnNeg':'')+'">'+dt(date)+'</span><span class="fnEntry"><b class="clip">'+esc(r.title)+'</b><small class="clip">'+esc(secondary)+'</small></span>'+
   '<span>'+tag+'</span><span>'+(m.cash?esc(r.method):finMoney25(r.amount))+'</span><strong class="'+(m.cash?r.amount>0?'fnPos':'fnOut':late?'fnNeg':'')+'">'+
   (m.cash?finDelta25(r.amount):r.voided?'—':finMoney25(finOpen25(r)))+'</strong>'+ico('chevron-right',14),'fnLine'+(state==='void'?' fnMuted':''),r.title+' · '+secondary+(m.cash&&r.note?' · '+r.note:''))
 }).join('')+'</div>'
}
function financeView25(){
 const m=finModel25(),filter=m.cash?[['income','Поступления'],['expense','Расходы без Payroll'],['payroll','Payroll']]:Object.entries(finStatus25);
 const payroll=btn('fin25Salary','','Payroll '+ico('arrow-up-right',13),'fnLink');
 return '<section class="fn25">'+finTop25(m)+'<div class="bodyScroll fnScroll">'+finStats25(m)+(m.cash?finChart25(m):'')+
  '<div class="fnAbout">'+ico('info',14)+(m.cash?
   '<span>Сальдо считается с нуля по учтённым платежам. '+(f.finOrder25?'Общие расходы и выплаты Payroll без привязки к заказу исключены.':'Выплаты из Payroll включены автоматически.')+'</span>':
   m.income?'<span>Суммы рассчитаны по сроку оплаты. Частичные поступления уменьшают остаток.</span>':
   '<span>Здесь только ручные расходы. Зарплаты учитываются в Cashflow автоматически из '+payroll+'.</span>')+'</div>'+
  '<div class="fnFilters"><h2>'+(m.cash?'Движение денег':'Реестр')+'</h2><span class="spacer"></span><label>'+ico('search',14)+
  inp('finSearch25',f.finSearch25||'','Поиск по операциям','type="search" aria-label="Поиск по операциям" id="finSearch25"')+'</label>'+
  sel('finStatus25',filter,f.finStatus25,m.cash?'Все движения':'Все действующие','data-fin-select="status" aria-label="Фильтр реестра"')+'</div>'+
  '<div id="fnResults25">'+finTable25(m)+'</div></div></section>'
}
const finBtn25=(action,label,css='',key='')=>'<button type="button" class="btn '+css+'" data-fnact="'+action+'" data-id="'+esc(key)+'">'+label+'</button>';
const finAmount25=(label,name,value='')=>field(label,inp(name,value,'0,00','inputmode="decimal" maxlength="13" required'));
function finPayFields25(){
 return '<div class="fnPair">'+field('Дата платежа',inp('paymentDate',day(),'','type="date" required max="'+day()+'"'))+
 field('Способ оплаты',sel('method',Object.entries(finMethods25),'bank'))+'</div>'+
 field('Основание платежа',inp('paymentNote','','Например, номер платёжного поручения','maxlength="400"'))+
 '<small>Укажите только фактически проведённый платёж. Приложение не отправляет деньги.</small>'
}
function finFields25(kind,r){
 const income=kind==='income',lock=!!(r&&finPaid25(r)),linked=db.orders.find(o=>o.id===(r?.orderId||f.finOrder25));
 const choices=db.orders.map(o=>[o.id,o.name]);
 if(r?.orderId&&!choices.some(([k])=>k===r.orderId))choices.push([r.orderId,r.orderName+' · архив']);
 const clients=income?'<datalist id="fnClients25">'+(db.customers||[]).map(c=>'<option value="'+esc(c.name)+'"></option>').join('')+'</datalist>':'';
 return field('Назначение',inp('title',r?.title,income?'Например, оплата второго этапа':'Например, аренда оборудования','required maxlength="180" autofocus'))+
 '<div class="fnPair">'+field('Заказ',sel('orderId',choices,r?.orderId||linked?.id,'Без заказа',lock?'disabled':''))+
 field(income?'Клиент':'Получатель',inp('party',r?.party||(income?linked?.client:'')||'','Название или имя',
 'required maxlength="180" '+(income?'list="fnClients25" ':'')+(lock?'readonly':''))+clients)+'</div>'+
 (lock?'<small>Для учтённых платежей контрагент и заказ зафиксированы.</small>':'')+
 field('Категория',sel('category',finCategories25[kind],r?.category))+
 '<div class="fnPair">'+finAmount25('Общая сумма, USD','amount',r?.amount)+field('Срок оплаты',inp('due',r?.due||day(),'','required type="date"'))+'</div>'+
 field('Комментарий','<textarea name="note" rows="2" maxlength="800" placeholder="Необязательно">'+esc(r?.note)+'</textarea>')+
 (r?'<small>Уже учтено платежей на '+finMoney25(finPaid25(r))+'.</small>':
  field('Оплата',sel('mode',[['none','Ожидается'],['full',income?'Получено полностью':'Оплачено полностью'],['partial',income?'Получено частично':'Оплачено частично']],'none'))+
  '<div class="fnPost" hidden><div class="fnPartial">'+finAmount25('Сумма платежа, USD','partial')+'</div>'+finPayFields25()+'</div>')
}
function finDetails25(r){
 const paid=finPaid25(r),open=finOpen25(r);
 const line=(k,v)=>'<div class="fnRow"><span>'+k+'</span><span class="spacer"></span><b>'+esc(v)+'</b></div>';
 return '<div class="fnInfo">'+line(r.kind==='income'?'Клиент':'Получатель',r.party)+line('Категория',r.category)+line('Заказ',r.orderName||'Без заказа')+
 line('Срок оплаты',dt(r.due))+line('Статус',finStatus25[finState25(r)]+(finOverdue25(r)?' · просрочено':''))+
 line('Сумма',finMoney25(r.amount))+line(r.kind==='income'?'Получено':'Оплачено',finMoney25(paid))+line('Остаток',r.voided?'—':finMoney25(open))+'</div>'+
 (r.note?'<p translate="no">'+esc(r.note)+'</p>':'')+(r.voided?'<p class="fnNeg">Отменено · '+esc(r.voidReason)+'</p>':'')+
 '<h3>Платежи</h3>'+(r.payments.length?r.payments.map(p=>'<div class="fnTx"><div class="fnRow"><b class="'+(p.voided?'fnMuted':'')+'">'+finMoney25(p.amount)+'</b>'+
 '<span>'+dt(p.date)+' · '+finMethods25[p.method]+'</span><span class="spacer"></span>'+
 (p.voided?'<span class="fnNeg">Отменён</span>':finBtn25('reverse','Отменить платёж','fnRedLink',p.id))+'</div>'+
 (p.note?'<small translate="no">'+esc(p.note)+'</small>':'')+(p.voided?'<small>'+esc(p.voidReason)+'</small>':'')+'</div>').join(''):'<small>Нет платежей</small>')+
 '<details><summary>История · '+r.history.length+'</summary>'+r.history.map(e=>'<p><small>'+pretty(e.at)+'</small>'+esc(e.text)+'</p>').join('')+'</details>'
}
function finDialog25(action,kind,r=null,tx=null){
 const show=action==='show',pay=action==='pay',danger=['void','reverse'].includes(action),income=kind==='income';
 const [title,ok]={show:[r?.title],new:[income?'Оплата клиента':'Добавить расход','Сохранить'],edit:['Изменить запись','Сохранить'],
  pay:['Учесть оплату','Учесть оплату'],void:['Отменить запись?','Отменить запись'],reverse:['Отменить платёж?','Отменить платёж']}[action];
 const content=show?finDetails25(r):pay?'<p>Остаток '+finMoney25(finOpen25(r))+'</p>'+finAmount25('Сумма платежа, USD','paymentAmount',finOpen25(r))+finPayFields25():
  danger?'<p>'+(tx?'Платёж '+finMoney25(tx.amount)+' от '+dt(tx.date)+' будет исключён из Cashflow. Остаток увеличится на эту сумму.':'Запись на '+finMoney25(r.amount)+' будет исключена из расчётов.')+
  ' Отмена сохранится в истории. Вернуть запись в расчёт нельзя.</p>'+field('Причина отмены','<textarea name="reason" rows="3" maxlength="400" required autofocus></textarea>'):finFields25(kind,r);
 const footer=show?(r.voided?finBtn25('close','Закрыть'):
  (!finPaid25(r)?finBtn25('void','Отменить запись','fnRedLink'):'')+'<span class="spacer"></span>'+finBtn25('edit','Изменить')+
  (finOpen25(r)?finBtn25('pay','Учесть оплату','violet'):'')):
  finBtn25('close','Отмена')+'<span class="spacer"></span><button type="submit" class="btn '+(danger?'fnDanger':'violet')+'">'+ok+'</button>';
 const dialog=document.createElement('dialog');
 dialog.id='fnModal25';dialog.setAttribute('aria-labelledby','fnTitle25');
 dialog.innerHTML='<form><header><div><small>'+finPages25[kind]+' · USD</small><h2 id="fnTitle25">'+esc(title)+'</h2>'+
  (r&&!show?'<small>'+esc(r.title)+' · '+esc(r.party)+'</small>':'')+'</div><span class="spacer"></span><button type="button" data-fnact="close" class="ib" aria-label="Закрыть">'+ico('x')+'</button></header>'+
  '<div class="fnBody">'+content+'</div><footer><span id="fnError25" role="alert"></span>'+footer+'</footer></form>';
 document.body.append(dialog);
 const form=$('form',dialog),elem=k=>form.elements.namedItem(k),error=text=>$('#fnError25',form).textContent=text;
 let dirty=false,done=false;
 const close=()=>{if(dialog.open)dialog.close();dialog.remove()};
 const cancel=()=>{
  const back=()=>{close();if(!show&&r)finDialog25('show',kind,r)};
  if(dirty)warningDialog12('Несохранённые значения будут потеряны.','Не сохранять',back,'discard');else back()
 };
 const refresh=()=>{
  if(action!=='new')return;
  const mode=elem('mode').value,post=$('.fnPost',dialog);
  post.hidden=mode==='none';$('.fnPartial',dialog).hidden=mode!=='partial';
  for(const x of $$('input,select',post))x.disabled=post.hidden||x.name==='partial'&&mode!=='partial'
 };
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!e.repeat)cancel()}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()});
 dialog.addEventListener('click',e=>{
  e.stopPropagation();
  const control=e.target.closest('[data-fnact]');if(!control)return;
  const a=control.dataset.fnact;
  if(a==='close')return cancel();
  if(!show)return;
  close();finDialog25(a,kind,r,r.payments.find(p=>p.id===control.dataset.id))
 });
 dialog.addEventListener('input',e=>{e.stopPropagation();dirty=true;error('')});
 dialog.addEventListener('change',e=>{
  e.stopPropagation();dirty=true;
  if(income&&e.target.name==='orderId'){
   const order=db.orders.find(o=>o.id===e.target.value);
   if(order?.client)elem('party').value=order.client
  }
  refresh()
 });
 form.addEventListener('submit',e=>{
  e.stopPropagation();e.preventDefault();if(done||show)return;
  const a=Object.fromEntries(new FormData(form));
  const payment={amount:finNumber25(a.mode==='full'?a.amount:pay?a.paymentAmount:a.partial),date:a.paymentDate,method:a.method,note:(a.paymentNote||'').trim()};
  if(a.mode==='partial'&&payment.amount>=finNumber25(a.amount))return error('Частичный платёж должен быть меньше общей суммы.');
  const args=pay?payment:danger?{paymentId:tx?.id,reason:a.reason}:
   {...a,kind,orderId:a.orderId??r?.orderId??'',amount:finNumber25(a.amount),payment:a.mode&&a.mode!=='none'?payment:null};
  const result=finPersist25(action,r?.id,args,r);
  if(result.error)return error(result.error);
  done=true;close();render();
  const waiting=action==='new'&&!finPaid25(result.record);
  toast(danger?'Отмена записана':pay?'Оплата учтена':waiting?'Запись в реестре «'+finPages25[kind]+'». В Cashflow появится после оплаты.':'Запись сохранена');
  if(r&&!result.record.voided)finDialog25('show',kind,result.record)
 });
 refresh();dialog.showModal()
}
function finCsv25(m){
 const rows=finRows25(m);
 if(!rows.length)return toast('Нет операций для экспорта');
 const table=m.cash?[['Дата','Назначение','Контрагент','Заказ','Категория','Способ','Сумма USD','Комментарий'],
  ...rows.map(r=>[r.date,r.title,r.party,r.orderName,r.category,r.method,r.amount,r.note])]:
  [['Срок','Назначение','Контрагент','Заказ','Категория','Статус','Просрочено','Сумма USD','Оплачено USD','Остаток USD','Комментарий'],
   ...rows.map(r=>[r.due,r.title,r.party,r.orderName,r.category,finStatus25[finState25(r)],finOverdue25(r)?'Да':'Нет',r.amount,finPaid25(r),finOpen25(r),r.note])];
 const cell=v=>typeof v==='number'?v.toFixed(2).replace('.',','):'"'+(/^\s*[=+@\-\t\r\n]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"';
 download('EGOX-'+m.page+'-'+day()+'.csv','text/csv;charset=utf-8','\ufeff'+table.map(row=>row.map(cell).join(';')).join('\r\n'))
}
function financeAct25(a,k,el){
 if(view!=='finance'||$('#fnModal25'))return;
 if(a==='fin25Page')return go('finance',{finPage25:k});
 if(a==='fin25Late')return go('finance',{finPage25:k,finStatus25:'late'});
 if(a==='fin25Salary')return go('finance',{finPage25:'cashflow',finStatus25:'payroll',finRange25:'all'});
 if(a==='fin25Payroll')return go('people',{hrPay20:true,hrMonth:k,pyTab:'payments'});
 if(a==='fin25Csv')return finCsv25(finModel25());
 if(a==='fin25New'&&['income','expense'].includes(k))return finDialog25('new',k);
 const r=finFind25(k);
 if(a==='fin25Show'&&r)finDialog25('show',r.kind,r)
}
document.addEventListener('input',e=>{
 if(view!=='finance'||e.target.id!=='finSearch25'||fly)return;
 f.finSearch25=e.target.value;const node=$('#fnResults25');
 if(node){node.innerHTML=finTable25(finModel25());tabSave()}
});
document.addEventListener('change',e=>{
 if(view!=='finance'||fly)return;
 const v=e.target.value,x=e.target.dataset?.finSelect,range=e.target.dataset?.finRange;
 if(x==='range'){
  f.finRange25=v;delete f.finFrom25;delete f.finTo25;
  if(v==='custom')[f.finFrom25,f.finTo25]=finRange25('30')
 }else if(range&&lifeDate8(v)){
  if(range==='from'){f.finFrom25=v;if(v>f.finTo25)f.finTo25=v}
  else{f.finTo25=v;if(v<f.finFrom25)f.finFrom25=v}
 }else if(x==='order')f.finOrder25=v;
 else if(x==='status')f.finStatus25=v;
 else if(!range)return;
 render(x==='range'||x==='order'||!!range)
});

// Finance v25 is retained as a read model for existing exports and historic analytics.
// The new ledger lives outside the operations snapshot and never enters agent context.
function moneyFrame32(){
 const shell='<iframe data-money27 title="Деньги" style="display:block;flex:1;min-height:0;width:100%;height:100%;border:0;background:var(--main)" ';
 // The closed money module needs its local server. In the cloud owners get the order finance
 // read from the WorldSense ledger; nobody else sees money.
 if(onCloud23)return typeof finOwner24==='function'&&finOwner24()?finView24():'<section class="fail23"><h2>Деньги</h2><p>Раздел доступен владельцам.</p></section>';
 if(onServer23)return shell+'src="/money'+(['income','expense'].includes(f.finQuick32)?'#'+f.finQuick32:'')+'"></iframe>';
 const html=new TextDecoder().decode(Uint8Array.from(atob('MONEY_EMPTY_PORTAL_32'),c=>c.charCodeAt(0)));
 const {lang,theme}=window.EgoxUI||{lang:'ru',theme:'dark'};
 const initialized=html.replace('<html lang="ru"','<html lang="ru" data-initlang="'+lang+'" data-inittheme="'+theme+'"');
 return shell+'sandbox="allow-scripts allow-modals" srcdoc="'+esc(initialized)+'"></iframe>'
}
