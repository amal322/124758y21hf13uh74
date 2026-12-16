/* Analytics uses dated cash movements and launched shifts. The customer acceptance
   register contains cumulative quantities only, so it always represents the current
   portfolio. Never add a shift's hours a second time to its order's totals. */
const anPeriods25=[7,30,90,365];
function anRange25(days,offset,today=day()){
 days=anPeriods25.includes(+days)?+days:30;
 offset=Number.isInteger(+offset)&&+offset>0?Math.min(99,+offset):0;
 const to=opPlus15(today,-offset*days),from=opPlus15(to,1-days);
 return {days,offset,today,to,from,prevTo:opPlus15(from,-1),prevFrom:opPlus15(from,-days)}
}
const anMoney25=v=>finMoney25(v);
function anShort25(v){
 if(Math.abs(v)<10000)return anMoney25(v);
 const scale=Math.abs(v)>=1e9?[1e9,' млрд']:Math.abs(v)>=1e6?[1e6,' млн']:[1000,' тыс.'];
 return '$'+number(Math.round(v/scale[0]*10)/10)+scale[1]
}
function anLabel25(d,year=false){
 return new Date(d+'T00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).replace(' г.','')
}
const anSpan25=r=>anLabel25(r.from,r.from.slice(0,4)!==r.to.slice(0,4))+' – '+anLabel25(r.to,true);
function anSeries25(range,ledger){
 const daily=Array.from({length:range.days},(_,i)=>({date:opPlus15(range.from,i),plus:0,minus:0}));
 const rows=new Map(daily.map(x=>[x.date,x])),expense=new Map(),paid=new Map();
 for(const row of ledger){
  const d=rows.get(row.date);if(!d)continue;
  const cents=Math.round(row.amount*100);
  if(cents<0){
   d.minus-=cents;
   expense.set(row.category,(expense.get(row.category)||0)-cents)
  }else{
   d.plus+=cents;
   if(row.orderId)paid.set(row.orderId,(paid.get(row.orderId)||0)+cents)
  }
 }
 let incoming=0,outgoing=0;
 for(const d of daily){
  incoming+=d.plus;outgoing+=d.minus;
  d.income=incoming/100;d.spent=outgoing/100
 }
 const rank=[...expense].filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
 if(rank.length>5)rank.splice(4,rank.length-4,['Остальные категории',rank.slice(4).reduce((sum,[,v])=>sum+v,0)]);
 return {daily,paid,rank,incoming:incoming/100,outgoing:outgoing/100}
}
function anOrder25(o,paid,today){
 const totals=lifeTotals8(o),target=o.requirements.reduce((s,l)=>s+lifeUnits8(l.hours),0);
 // Prevent a surplus from hiding an uncovered process.
 const credited=(o.plan?.lines||[]).reduce((s,l)=>s+Math.min(lifeUnits8(l.target),lifeUnits8(l.accepted)),0);
 const due=o.due||o.plan?.end||'',complete=target>0&&credited===target;
 const state=complete?'Принят':!o.plan?orderStages7[o.stage||'draft']:!totals.remaining?'Собран':'В сборе';
 return {id:o.id,name:o.name,client:o.client,city:o.city,stage:o.stage||'draft',due,state,complete,
  late:!!due&&due<today&&!complete,soon:!!due&&due>=today&&due<=opPlus15(today,3)&&!complete,
  hours:target/100,collected:totals.collected,accepted:totals.accepted,credited:credited/100,
  progress:target?Math.floor(100*credited/target):0,paid:(paid.get(o.id)||0)/100}
}
function anData25(range){
 const {from,to,prevFrom,prevTo,today}=range;
 const ledger=financeLedger25(),series=anSeries25(range,ledger);
 const current=finCashSums25(ledger,from,to),previous=finCashSums25(ledger,prevFrom,prevTo);
 const rows=db.orders.map(o=>anOrder25(o,series.paid,today)).sort((a,b)=>
  Number(a.complete)-Number(b.complete)||(a.due||'z').localeCompare(b.due||'z')||a.name.localeCompare(b.name,'ru'));
 const runs=opRuns15().filter(r=>!r.approved16&&r.date>=from&&r.date<=to);
 const shifts=dailyTotals15(runs);
 const tasks=tasksRows25().filter(t=>!t.closed);
 return {range,series,current,previous,rows,shifts,shiftCount:runs.length,
  open:tasks.length,overdue:tasks.filter(t=>t.due&&t.due<today).length,
  staffed:tasks.filter(t=>t.kind==='human').length,assignedAI:tasks.filter(t=>t.kind==='ai').length,
  sites:db.locs.length,available:db.locs.filter(l=>l.status==='green'||l.status==='yellow').length}
}
function anToolbar25(r){
 return '<header class="anHead25"><h1>'+ico('chart-no-axes-combined',16)+'Analytics</h1><div class="anDates25">'+
  ib('an25Step','prev','chevron-left','Предыдущий период','',14,r.offset===99?'disabled':'')+
  btn('an25Step','today',anSpan25(r),'anDate25','Текущий период')+
  ib('an25Step','next','chevron-right','Следующий период','',14,r.offset?'':'disabled')+'</div>'+
  '<div class="anSwitch25">'+anPeriods25.map(n=>btn('an25Span',n,n+' дн.',r.days===n?'on':'','Период · '+n+' дней','aria-pressed="'+(n===r.days)+'"')).join('')+'</div></header>'
}
function anPortfolio25(d){
 const filters=[['all','Все',()=>true],['near','Срок до 3 дней',o=>o.soon],['late','Просрочены',o=>o.late]];
 const active=filters.find(([k])=>k===f.anFilter25)||filters[0];
 const rows=d.rows.filter(active[2]);
 const sum=key=>rows.reduce((v,o)=>v+lifeUnits8(o[key]),0)/100;
 const t=sum('hours'),accepted=sum('accepted'),collected=sum('collected');
 const head='<div class="anTitle25">'+btn('an25Jump','orders','Заказы'+ico('arrow-up-right',13))+
  '<div class="anSwitch25">'+filters.map(([k,label,test])=>btn('an25Filter',k,label+' <span>'+d.rows.filter(test).length+'</span>',active[0]===k?'on':'','','aria-pressed="'+(active[0]===k)+'"')).join('')+'</div></div>';
 if(!rows.length)return head+'<div class="anBlank25">'+(d.rows.length?'Заказов по этому фильтру нет.':'Здесь появятся созданные заказы.')+'</div>';
 const note='<div class="anOrderNote25">За весь срок заказов <b>'+hr7(t)+'</b> заказано <b>'+hr7(collected)+'</b> собрано <b>'+hr7(accepted)+'</b> принято</div>';
 return head+note+'<div class="anTable25"><div class="anOrder25 anLabels25"><span>Заказ</span><span>Срок</span><span>Объём</span><span>Собрано</span><span>Принято</span><span>'+(onServer23?'Осталось принять':'Поступления за период')+'</span></div>'+
 rows.map(o=>{
  const due=o.due?dt(o.due):'Без срока',detail=[o.state,o.city,o.client&&!o.name.includes(o.client)?o.client:''].filter(Boolean).join(' · ');
  const creditTitle=hr7(o.credited)+' зачтено в объём, с ограничением по каждому процессу';
  return '<div class="anOrder25">'+btn('an25Order',o.id,'<span translate="no">'+esc(o.name)+'</span><small>'+esc(detail)+'</small>','anName25','Открыть заказ «'+o.name+'»')+
   '<span class="'+(o.late?'late':o.soon?'soon':'')+'">'+due+'</span><span>'+hr7(o.hours)+'</span><span>'+hr7(o.collected)+'</span>'+
   '<span class="anBar25" title="'+creditTitle+'">'+hr7(o.accepted)+'<i><em style="width:'+o.progress+'%"></em></i></span>'+
   (onServer23?'<span>'+hr7(Math.max(0,o.hours-o.credited))+'</span>':o.paid?btn('an25Paid',o.id,anMoney25(o.paid)+ico('chevron-right',13),'anPaid25','Платежи по заказу «'+o.name+'»'):'<span>—</span>')+'</div>'
 }).join('')+'</div>'
}
function executiveMode28(){
 const mode=f.anMode28||'home';
 const link=(k,name,icon)=>btn('an25Mode',k,ico(icon,14)+name,mode===k?'on':'','','aria-pressed="'+(mode===k)+'"');
 return '<div class="anSwitch25 anMenu28">'+link('home','Обзор бизнеса','chart-no-axes-combined')+link('owner','Финансы владельцев','lock')+
  link('example','Пример расчёта','calculator')+'</div>'
}
function operationsPulse28(d){
 const t=k=>d.rows.reduce((a,o)=>a+lifeUnits8(o[k]),0)/100;
 const target=t('hours'),credit=t('credited'),left=Math.max(0,target-credit);
 const value=(v,total)=>total>0?Math.min(100,Math.round(v*1000/total)/10):null;
 const meter=(k,title,v,total,amount,part,icon)=>{
  const progress=value(v,total);
  return btn('an25Jump',k,'<span>'+ico(icon,15)+title+'</span><b>'+amount+'</b>'+
   '<i><em style="width:'+(progress||0)+'%"></em></i><small>'+part+'</small>','anPulseItem28')
 };
 const load=d.shifts;
 const tasks=tasksRows25(),done=tasks.length-d.open;
 const count=key=>db.locs.filter(l=>l.status===key).length;
 const status=['green','yellow','red'].map((k,i)=>[k,['Уже снимали','Готовы к съёмке','Недоступны'][i],count(k),['mint','gold','rose'][i]]);
 const cities=new Map();
 for(const loc of db.locs)cities.set(loc.city,(cities.get(loc.city)||0)+1);
 const cityRows=[...cities].sort((a,b)=>b[1]-a[1]).slice(0,5);
 const row=(k,name,v,color,action)=>btn(action,k,'<span>'+esc(name)+'</span><i><em style="width:'+value(v,d.sites)+'%;background:var(--ex-'+color+')"></em></i><b>'+v+'</b>'+ico('chevron-right',12),'anMetric28');
 const panel=(title,html)=>'<section class="anBox25"><div class="anTitle25">'+title+'</div>'+html+'</section>';
 const regions=d.sites?'<div class="anRegions28">'+
  panel('Локации по городам',cityRows.map(([k,v])=>row(k||'',k||'Без города',v,'blue','an25City')).join(''))+
  panel('Готовность площадок',status.map(a=>row(...a,'an25Status')).join(''))+'</div>':'';
 const order=target?meter('orders','Выполнение заказов',credit,target,number(value(credit,target))+'%',span('Осталось принять')+' · '+hr7(left),'package'):
  meter('orders','Заказы',0,0,d.rows.length,span('Принято')+' · '+hr7(t('accepted')),'package');
 function span(label){return '<span>'+label+'</span>'}
 return '<div class="anPulse28">'+order+
  meter('history','Смены за период',load.fact,load.baseline,d.shiftCount,span('План')+' '+hr7(load.baseline)+' · '+span('Факт')+' '+hr7(load.fact),'calendar-range')+
  meter('sites','Доступные локации',d.available,d.sites,d.available+' / '+d.sites,span('Недоступны')+' · '+count('red'),'map-pin')+
  meter('tasks','Открытые задачи',done,tasks.length,d.open,'Люди '+d.staffed+' · AI '+d.assignedAI+' · просрочено '+d.overdue,'list-checks')+
  '</div>'+regions
}
function analyticsView25(){
 const mode=f.anMode28||'home',owner=mode==='owner',demo=mode==='example';
 const r=anRange25(f.anSpan25,f.anOffset25);
 const header=owner?'<header class="anHead25"><h1>'+ico('chart-no-axes-combined',16)+'Аналитика</h1>'+executiveMode28()+'</header>':anToolbar25(r);
 const start='<section class="an25">'+header;
 if(owner&&onServer23)return start+'<iframe data-money27 title="Финансы владельцев" style="flex:1;min-height:0;width:100%;border:0;background:var(--main)" src="/money#executive"></iframe></section>';
 const box='<div class="bodyScroll anMain25"><div class="anGrid25">';
 if(owner)return start+box+'<div class="anBox25 anPrivate28">'+ico('lock',22)+'<h2>Закрытый финансовый отчёт</h2>'+
  '<p>Распакуйте ZIP, запустите сервер и войдите с ключом владельца. В отдельном HTML нет доступа к закрытому журналу.</p>'+
  btn('an25Mode','example','Посмотреть пример '+ico('arrow-right',14))+'</div></div></div></section>';
 const d=anData25(r);
 const projection=demo?projection28(d,true):!onServer23?projection28(d):null;
 const report=projection?executive28.render(projection):
  '<section class="anBox25"><div class="anTitle25"><span>Денежный поток и юнит-экономика</span>'+btn('an25Mode','owner','Финансы владельцев '+ico('arrow-up-right',14))+'</div><p class="anCaption25">Сравнить выручку, затраты и прибыль по заказам можно в отчёте владельцев.</p></section>';
 const controls=executiveMode28();
 const operations=operationsPulse28(d)+'<section class="anBox25 anPortfolio25">'+anPortfolio25(d)+'</section>'+
  '<div class="anCaption25">Период применяется к платежам и сменам. Заказы, задачи и доступность локаций показаны на сегодня.</div>';
 const body=demo?'<div class="anDemo28">'+ico('info',15)+'<span>Условный пример. Все заказы и суммы вымышлены и не влияют на учёт.</span>'+btn('an25Mode','home','Вернуться к данным')+'</div>'+report:
  (projection?.movements.length?report+operations:operations+report);
 return start+box+controls+body+'</div></div></section>'
}
executive28.bind(document,null,()=>{
 if(view!=='home'||f.aiPage24!=='analytics'||(onServer23&&f.anMode28!=='example'))return;
 return projection28(anData25(anRange25(f.anSpan25,f.anOffset25)),f.anMode28==='example')
});

function analyticsAct25(a,k,el){
 if(view!=='home'||f.aiPage24!=='analytics')return;
 const r=anRange25(f.anSpan25,f.anOffset25);
 switch(a){
 case 'an25Mode':if(!['home','example','owner'].includes(k))return;f.anMode28=k;render(true);return;
 case 'an25Step':f.anOffset25=k==='prev'?Math.min(99,r.offset+1):k==='next'?Math.max(0,r.offset-1):0;break;
 case 'an25Span':if(!anPeriods25.includes(+k))return;f.anSpan25=+k;f.anOffset25=0;break;
 case 'an25Filter':f.anFilter25=k;break;
 case 'an25Status':if(Object.hasOwn(statusNames,k))return go('list',{status:k});return;
 case 'an25City':if(db.locs.some(l=>l.city===k))return go('list',{city:k});return;
 case 'an25Cash':
 case 'an25Paid':
  return go('finance',{finPage25:'cashflow',finRange25:'custom',finFrom25:r.from,finTo25:r.to,finStatus25:a==='an25Paid'||k==='income'?'income':'',finOrder25:a==='an25Paid'?k:''});
 case 'an25Order':if(orderById7(k))return go('orders',{orderId:k});return;
 case 'an25Jump':
  if(k==='orders')return go('orders');
  if(k==='history')return go('planning',{opHistory:true});
  if(k==='sites')return go('map');
  if(k==='tasks')return go('home',{aiPage24:'tasks'});
  return;
 default:return
 }
 render()
}
