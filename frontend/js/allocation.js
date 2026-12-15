/* A projection for one order. Never changes a site, reserves a device or credits collected hours.
   Capacities and flows are integer hundredths of an hour. Each site has ONE shared capacity edge,
   even when several requirements or several prices match that location. */
function orderPlan7(o){
 const units=v=>Number.isFinite(+v)&&+v>0?Math.round(+v*100):0;
 const total=o.requirements.reduce((s,r)=>s+units(r.hours),0),today=day();
 const graph=[[],[]],source=0,sink=1,sites=new Map(),allocations=[];
 const vertex=()=>graph.push([])-1;
 function connect(a,b,room,unready=0,missing=0,other=0,price=0){
   const edge={from:a,to:b,room,unready,missing,other,price};
   const reverse={from:b,to:a,room:0,unready:-unready,missing:-missing,other:-other,price:-price};
   edge.reverse=reverse;reverse.reverse=edge;graph[a].push(edge);graph[b].push(reverse);
   return edge
 }
 function siteFor(l){
   if(sites.has(l.id))return sites.get(l.id);
   let room=Infinity;
   if(o.siteLimit!=null&&o.siteLimit!=='')room=units(o.siteLimit);
   if(o.hoursPerDevice!=null&&o.hoursPerDevice!=='')room=Math.min(room,units(o.hoursPerDevice)*l.cap);
   if(!l.cap)room=0;
   const site={node:vertex(),limit:room===Infinity?null:room/100,permit:permitState(l)};
   connect(site.node,sink,Math.min(total,room));
   sites.set(l.id,site);return site
 }
 const stats=hours=>({hours:hours/100,readyHours:0,reserveHours:0,gap:hours,readyCost:0,reserveCost:0});
 const plan={...stats(total),lines:[]};
 for(const [index,r] of o.requirements.entries()){
   const demand=units(r.hours),node=vertex(),line={...stats(demand),index,r,matches:[]};
   plan.lines.push(line);connect(source,node,demand);
   // A gap is an explicit alternative, so maximum ready volume always comes before reserve.
   connect(node,sink,demand,1,1);
   for(const hit of orderMatches(o,r)){
     const l=hit.loc;
     if(r.excludedIds?.includes(l.id)||l.status==='red')continue;
     const {permit,limit,node:target}=siteFor(l);
     const m={...hit,reasons:[...hit.reasons],preferred:!!r.preferredIds?.includes(l.id),limit,hours:0,cost:0};
     const note=s=>{if(!m.reasons.includes(s))m.reasons.push(s)};
     const declined=memoState(l)==='declined';
     if(declined)note('Отказ в подписании');
     const scopeMismatch=m.hit&&permit==='yes'&&!exactProcessScope(l,m.hit);
     if(scopeMismatch)note('Сверить процесс с разрешением');
     // A process alone cannot justify picking the cheapest of several unrelated rates.
     const ambiguous=m.hit&&r.l2==null&&new Set(l.cats.filter(k=>!r.l1||TAX[k]?.[0]===r.l1).map(k=>priceFor(l,k))).size>1;
     if(ambiguous)note('Уточнить ставку процесса');
     // An unchecked signed document may still have an explicit expiry or a future start.
     const signed=memoState(l)==='signed';
     const expired=signed&&l.memo.until&&l.memo.until<today;
     const future=signed&&l.memo.start&&l.memo.start>today;
     if(expired||future)note('Право на сбор · '+permitNames[expired?'expired':'future']);
     const denied=declined||expired||future||permit==='expired'||permit==='revoked'||permit==='future';
     if(denied||m.unavailable)m.bucket='blocked';
     else if(!m.direct||m.hit?.kind==='idea'||!l.cats.length)m.bucket='idea';
     else if(!isRate(m.rate)||!l.cap||scopeMismatch||ambiguous)m.bucket='blocked';
     else m.bucket=m.ready?'main':'reserve';
     m.ready=m.bucket==='main';line.matches.push(m);
     if(!demand||!['main','reserve'].includes(m.bucket))continue;
     const edge=connect(node,target,demand,m.ready?0:1,0,m.preferred?0:1,units(m.rate));
     allocations.push({edge,m,line});
   }
 }
 if(allocations.length)allocateFlow7(graph,source,sink,total);
 for(const {edge,m,line} of allocations){
   const amount=edge.reverse.room;
   if(!amount)continue;
   // Round once per requirement × location. Totals are sums of the displayed cents.
   const cents=Math.floor((amount*edge.price+50)/100);
   m.hours=amount/100;m.cost=cents/100;
   for(const row of [line,plan]){
     row.gap-=amount;
     row[m.ready?'readyHours':'reserveHours']+=amount;
     row[m.ready?'readyCost':'reserveCost']+=cents;
   }
 }
 const order={main:0,reserve:1,idea:2,blocked:3};
 for(const row of [plan,...plan.lines]){
   for(const k of ['readyHours','reserveHours','gap','readyCost','reserveCost'])row[k]/=100;
   row.matches?.sort((a,b)=>order[a.bucket]-order[b.bucket]||Number(b.hours>0)-Number(a.hours>0)||
     Number(b.preferred)-Number(a.preferred)||(a.rate??Infinity)-(b.rate??Infinity));
 }
 return plan
}

/* Successive shortest augmenting paths with reverse edges. A flexible line can release a scarce
   site to a strict one. Compare objectives lexicographically instead of using arbitrary weights:
   most ready hours, then fewest gaps, then most user-prioritized hours, then lowest total cost. */
function allocateFlow7(graph,source,sink,remaining){
 const n=graph.length,prev=new Array(n),queued=new Uint8Array(n);
 const u=new Float64Array(n),g=new Float64Array(n),p=new Float64Array(n),c=new Float64Array(n);
 while(remaining>0){
   u.fill(Infinity);u[source]=0;prev[sink]=null;
   const queue=[source];
   for(let i=0;i<queue.length;i++){
     const a=queue[i];queued[a]=0;
     for(const e of graph[a]){
       const b=e.to;
       if(!e.room||b===source)continue;
       const nu=u[a]+e.unready,ng=g[a]+e.missing,np=p[a]+e.other,nc=c[a]+e.price;
       if(nu>u[b]||nu===u[b]&&(ng>g[b]||ng===g[b]&&(np>p[b]||np===p[b]&&nc>=c[b])))continue;
       u[b]=nu;g[b]=ng;p[b]=np;c[b]=nc;prev[b]=e;
       if(!queued[b]&&b!==sink){queued[b]=1;queue.push(b)}
     }
   }
   if(!prev[sink])break;
   let amount=remaining;
   for(let b=sink;b!==source;b=prev[b].from)amount=Math.min(amount,prev[b].room);
   for(let b=sink;b!==source;b=prev[b].from){
     prev[b].room-=amount;prev[b].reverse.room+=amount;
   }
   remaining-=amount;
 }
}

/* Each requirement owns its target and gap once. Only allocations carry costs. */
function orderCSV7(o,includePlan=true){
 const plan=orderPlan7(o);
 const stages=orderStages7,launch=includePlan&&o.stage==='active'&&o.plan?o.plan:null;
 const buckets={main:'Основной',reserve:'Резерв',idea:'Уточнить процесс',blocked:'Ограничение'};
 const decimals=new Intl.NumberFormat('ru-RU',{useGrouping:false,maximumFractionDigits:15});
 function cell(value){
  if(value==null)return '';
  if(typeof value==='number')return Number.isFinite(value)?decimals.format(value):'';
  // Keep one physical line per row. Quoting alone does not disable formulas in Excel.
  let text=String(value).replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu,' ').trim();
  if(/^[=+@-]/.test(text.normalize('NFKC').trimStart()))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"'
 }
 const columns=['Заказ','Клиент','Статус заказа','Срок','№ требования','L1 запроса','L2 запроса','Процесс или материал',
  'Строка','Нужно, ч','Не покрыто с учётом резерва, ч','Группа','Локация','Распределено, ч','Ставка, USD/ч','Стоимость сбора, USD',
  'Условия и ограничения','Страна','Город','Адрес','Агент','Статус локации','GPS','Широта','Долгота','Право на сбор','Меморандум',
  'L1 локации','L2 локации','Совпадение','Приоритет','Лимит на локацию за заказ, ч','ID локации','ID заказа','Дата выгрузки'];
 // Keep the original 35 columns left-aligned for existing reports. Initial allocations
 // get independent rows, even when a site no longer appears in the current matching.
 const extra=launch?['Запуск плана (UTC)','Начало сбора','Конец сбора','Не покрыто при запуске, ч',
  'Собрано, ч','Принято, ч','Осталось собрать, ч','ID локации при запуске','Локация при запуске',
  'Группа при запуске','Распределено при запуске, ч']:[];
 const rows=[],stamp=day();
 const add=(values,extras=[])=>{
  const row=[...values,...extras];row.length=columns.length+extra.length;
  rows.push(row.map(cell).join(';'))
 };
 add(columns,extra);
 for(const [i,line] of plan.lines.entries()){
  const r=line.r;
  const common=[o.name,o.client,stages[o.stage||'draft'],o.due,i+1,r.l1,TAX[r.l2]?.[1],r.topic];
  const end=[o.id,stamp];
  const initial=launch?.lines[i];
  const summary=[...common,'Требование',line.hours,line.gap];
  summary.length=columns.length-end.length;
  if(r.siteId){
   summary[columns.indexOf('ID локации')]=r.siteId;
   summary[columns.indexOf('Локация')]=findLoc(r.siteId)?.name||initial?.sites.find(site=>site.id===r.siteId)?.name
  }
  const details=initial?[launch.launchedAt,launch.start,launch.end,initial.gap,initial.collected,initial.accepted,
   Math.max(0,Math.round(initial.target*100)-Math.round(initial.collected*100))/100]:[];
  add([...summary,...end],details);
  if(initial)for(const site of initial.sites){
   const snapshot=[...common,'План при запуске'];
   snapshot.length=columns.length-end.length;
   add([...snapshot,...end],[...Array(details.length),site.id,site.name,buckets[site.bucket],site.hours])
  }
  for(const m of line.matches){
   const l=m.loc,cat=TAX[m.cat];
   add([...common,m.hours>0?'Подбор':'Без распределения',null,null,buckets[m.bucket],l.name,m.hours,m.rate,m.cost,
    m.reasons.join(' · '),countryName(l.country),l.city,l.address,aname(l.agent),statusNames[l.status],
    gpsLabel(l),l.lat,l.lng,permitNames[permitState(l)],memoNames[memoState(l)],
    cat?.[0],cat?.[1],ctxLabel(m.hit),m.preferred?'Да':'',m.limit,l.id,...end])
  }
 }
 return '\ufeff'+rows.join('\r\n')+'\r\n'
}
function exportOrder7(o){
 const label=o.name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,60).replace(/^-+|-+$/g,'')||o.id;
 const withPlan=typeof view!=='undefined'&&view==='planning'&&!!o.plan;
 download((withPlan?'EGOX-Plan-':'EGOX-Order-')+label+'-'+day()+'.csv','text/csv;charset=utf-8',orderCSV7(o,withPlan));
 toast(withPlan?'План, факт и текущий подбор выгружены в CSV':'Подбор локаций выгружен в CSV')
}

