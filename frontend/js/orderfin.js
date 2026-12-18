/* v17 cloud · Финансы по заказам. Only owners see this section.
   Source of truth for money stays in WorldSense (app_private: ws3:tx, ws3:field,
   ws3:payroll, ws3:debts, ws3:finbot, ws3:budget; app_shared: ws3:orders, ws3:settings).
   v17 never writes there. It adds bindings (order, article, location, person) and
   settings in egox_ops_fin_links / egox_ops_fin_settings. Figures are computed here. */
let fin24={state:'idle',error:'',src:null,links:{},settings:{},loadedAt:0,saving:false};
const finKeys24=['ws3:tx','ws3:field','ws3:payroll','ws3:debts','ws3:finbot','ws3:budget','ws3:unit'];
const finSharedKeys24=['ws3:orders','ws3:settings','ws3:costs'];
// WorldSense field order codes and project ids → v17 orders created by the WorldSense import.
const finFieldOrders24={'50k':'ord-50k','1150':'ord-1hbjjf'};
const finExtraDest24=[['bom','BOM Orbbec','Закупка устройств: в себестоимость часа не входит'],['general','Общие расходы','Офис, бухгалтерия, сервисы, офисные зарплаты; делятся между заказами'],['personal','Личные','Не расходы компании']];
const finMoveCats24=['Конвертация','Депозит','Корректировка'];
const finEncord24='ord-encord',finFieldStart24='2026-11-26';
const finGeneralCats24=['Офис и аренда','Офис','Связь и интернет','Юристы и бухгалтерия','Налоги и сборы','Банк и комиссии','Софт и подписки','Подписка','ИТ и инфраструктура'];
const finFieldCats24=['Командировки','Логистика','Оплата носителям камер','Оборудование для сбора'];
function finOwner24(){return onCloud23&&cloudUser23?.role==='owner'}
function finSettings24(src,settings){
 const fx=Number(settings?.fx)||Number(src?.shared?.['ws3:settings']?.fx)||12000;
 return {fx,fxEur:Number(src?.shared?.['ws3:settings']?.fxEur)||fx*1.08,brak:settings?.brak??0.3,locRate:settings?.locRate??2,
  locAdvance:settings?.locAdvance??1,overhead:settings?.overhead||'hours',rates:settings?.rates||{},accepted:settings?.accepted||{}}
}
function finUsd24(amount,currency,s){
 const a=Math.abs(Number(amount)||0);
 return currency==='USD'?a:currency==='EUR'?a*s.fxEur/s.fx:a/s.fx
}
function finType24(t){
 if(t.kind==='xfer'||finMoveCats24.includes(t.category))return 'move';
 if(t.kind==='in')return 'in';
 if(t.kind==='out'||t.kind==='payout')return 'out';
 return t.dir==='in'?'in':'out'
}
// Destinations: v17 orders first, then BOM, general and personal.
function finDest24(orders){
 return [...(orders||[]).map(o=>({id:o.id,name:o.name,order:true,rate:Number(o.rate24)||null})),
  ...finExtraDest24.map(([id,name,hint])=>({id,name,hint,order:false}))]
}
function finSuggest24(t,bound,s){
 // 1) the same counterparty was bound before, 2) the same category in the same month,
 // 3) category rules. Suggestions are never saved without a click.
 const who=String(t.who||'').trim().toLowerCase(),votes=new Map;
 const vote=(order,why,w)=>{const v=votes.get(order)||{n:0,why};v.n+=w;votes.set(order,v)};
 for(const b of bound){
  if(b.dest===t.dest)continue;
  if(who&&String(b.who||'').trim().toLowerCase()===who)vote(b.dest,'как прошлые операции «'+b.who+'»',3);
  else if(b.category&&b.category===t.category&&b.month===t.month)vote(b.dest,'как «'+b.category+'» в этом месяце',1)
 }
 const best=[...votes.entries()].sort((a,b)=>b[1].n-a[1].n)[0];
 if(best)return {order:best[0],why:best[1].why};
 const text=(t.memo+' '+t.who).toLowerCase();
 if(t.category==='Оборудование'&&/bom|orbbec|tf|alipay|китай|china|ego-?2/.test(text))return {order:'bom',why:'закупка устройств'};
 if(finGeneralCats24.includes(t.category))return {order:'general',why:'статья общих расходов'};
 if(finFieldCats24.includes(t.category)&&t.date>='2026-11-26')return {order:'ord-50k',why:'полевой расход после старта 50k (26.11)'};
 return null
}
function finModel24(src,links,settings,orders){
 const s=finSettings24(src,settings),dest=finDest24(orders),destIds=new Set(dest.map(d=>d.id));
 const raw=Array.isArray(src?.private?.['ws3:tx'])?src.private['ws3:tx']:[];
 const tx=raw.filter(t=>t&&t.id&&t.date).map(t=>{
  const link=links?.[t.id]||null,project=destIds.has(t.projectId)?t.projectId:'';
  const type=finType24(t),usd=finUsd24(t.amount,t.currency,s);
  return {id:String(t.id),date:String(t.date).slice(0,10),month:String(t.date).slice(0,7),type,usd,amount:Math.abs(Number(t.amount)||0),
   currency:t.currency||'UZS',who:t.who||'',memo:t.memo||'',category:t.category||'',kind:t.kind||'',
   dest:link?.order&&destIds.has(link.order)?link.order:project,source:link?.order?'link':project?'ws':'',link}
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const bound=tx.filter(t=>t.type!=='move'&&t.dest);
 for(const t of tx)if(t.type!=='move'&&!t.dest)t.suggest=finSuggest24(t,bound,s);
 // Recorded hours per order and month from the WorldSense field facts.
 // The closed order takes the first `need` recorded hours of its code by date, the rest
 // counts toward the main order — the same rule as the order lines (sync.facts).
 const field=src?.private?.['ws3:field']||{},hours={},hoursLoc={},cfg=settings?.['sync.facts']||null;
 const codes={...finFieldOrders24,...(cfg?.main?{'50k':cfg.main}:{}),...(cfg?.closed?{[cfg.closed.code]:cfg.closed.id}:{})};
 let left=cfg?.closed?Number(cfg.closed.need)||0:Infinity;
 const facts=[];
 const fdays=Array.isArray(field.days)?field.days:[],measured=new Set(fdays.filter(d=>d.meas).map(d=>d.d+'|'+d.id));
 for(const d of [...fdays].sort((a,b)=>String(a.d).localeCompare(String(b.d)))){
  const h=Number(d.vol??d.rep)||0,order=codes[d.order]||'';
  if(!h||!order||!d.meas&&measured.has(d.d+'|'+d.id))continue;
  if(cfg?.closed&&d.order===cfg.closed.code){const take=Math.min(h,Math.max(0,left));left-=take;if(take)facts.push({...d,o:order,h:take});if(h-take>0&&cfg.main)facts.push({...d,o:cfg.main,h:h-take})}
  else facts.push({...d,o:order,h})
 }
 for(const d of facts){
  const order=d.o,h=d.h,month=String(d.d||'').slice(0,7);
  if(!month)continue;
  hours[order]??={};hours[order][month]=(hours[order][month]||0)+h;
  hoursLoc[d.id]??={total:0,byOrder:{},days:0,last:''};
  const x=hoursLoc[d.id];x.total+=h;x.byOrder[order]=(x.byOrder[order]||0)+h;x.days++;if(d.d>x.last)x.last=d.d
 }
 // General overhead per month is shared by recorded hours.
 const months=[...new Set(tx.map(t=>t.month))].sort();
 const per={};for(const d of dest)per[d.id]={id:d.id,name:d.name,order:d.order,in:0,out:0,overhead:0,ops:0,hours:0,months:{}};
 // WorldSense tags spending with the client project «Encord», not with an order. From the
 // start of the 50k and 1150 shoots (26.11) that spending is the field work of those two
 // orders: it is shared between them by the hours recorded in the month.
 const fieldIds=[...new Set(Object.values(codes))].filter(id=>per[id]&&id!==finEncord24);
 for(const t of tx){
  if(t.type==='move'||!t.dest||!per[t.dest])continue;
  if(t.dest===finEncord24&&t.type==='out'&&t.date>=finFieldStart24&&fieldIds.length){
   const share=fieldIds.map(id=>[id,hours[id]?.[t.month]||0]),sum=share.reduce((a,[,h])=>a+h,0);
   const parts=sum?share.filter(([,h])=>h):[[fieldIds.includes(cfg?.main)?cfg.main:fieldIds[0],1]];
   for(const [id,h] of parts){const p=per[id],v=t.usd*h/(sum||1);p.ops++;p.out+=v;p.fromEncord=(p.fromEncord||0)+v;p.months[t.month]??={in:0,out:0,overhead:0};p.months[t.month].out+=v}
   t.split=true;continue
  }
  const p=per[t.dest];p.ops++;p[t.type]+=t.usd;
  p.months[t.month]??={in:0,out:0,overhead:0};p.months[t.month][t.type]+=t.usd
 }
 let unshared=0;
 for(const m of months){
  const pool=per.general?.months[m]?.out||0;if(!pool)continue;
  const share=dest.filter(d=>d.order).map(d=>[d.id,hours[d.id]?.[m]||0]),sum=share.reduce((a,[,h])=>a+h,0);
  if(!sum){unshared+=pool;continue}
  for(const [id,h] of share){if(!h)continue;const v=pool*h/sum;per[id].overhead+=v;per[id].months[m]??={in:0,out:0,overhead:0};per[id].months[m].overhead+=v}
 }
 for(const d of dest){
  const p=per[d.id];if(!d.order)continue;
  p.hours=Object.values(hours[d.id]||{}).reduce((a,b)=>a+b,0);
  const o=(orders||[]).find(x=>x.id===d.id),line=o?.plan?.lines||[];
  p.accepted=Number(s.accepted[d.id])||line.reduce((a,l)=>a+(Number(l.accepted)||0),0)/100||0;
  p.rate=Number(s.rates[d.id])||d.rate||null;
  p.cost=p.out+p.overhead;p.perHour=p.hours?p.cost/p.hours:null;p.perAccepted=p.accepted?p.cost/p.accepted:null;
  p.expected=p.rate?(p.accepted||p.hours*(1-s.brak))*p.rate:null;
  p.margin=p.in-p.cost;p.marginExpected=p.expected==null?null:p.expected-p.cost
 }
 // Locations: recorded, accrued by the rule, paid, balance.
 const pay=field.pay&&typeof field.pay==='object'?field.pay:{},paidLoc={};
 for(const [key,v] of Object.entries(pay)){const id=key.split('|')[1];if(!id)continue;paidLoc[id]=(paidLoc[id]||0)+(Number(v?.amt)||0)}
 const fieldLocs=Array.isArray(field.locs)?field.locs:[];
 const locIds=[...new Set([...fieldLocs.map(l=>l.id),...Object.keys(hoursLoc),...Object.keys(paidLoc)])];
 const locs=locIds.map(id=>{
  const l=fieldLocs.find(x=>x.id===id)||{},h=hoursLoc[id]?.total||0,paid=paidLoc[id]||0;
  const accrued=h*(1-s.brak)*s.locAdvance,balance=paid-accrued;
  const flags=[];
  if(balance>100)flags.push(['red','Переплата '+money(balance)+' — аванс стоп до зачёта']);
  if(paid>0&&!h)flags.push(['red','Платили, а часов по картам нет']);
  if(balance<-1)flags.push(['yellow','Мы должны '+money(-balance)]);
  return {id,name:l.name||(typeof findLoc==='function'?findLoc(id)?.name:'')||id,agent:l.agent||'',order:codes[l.order]||'',hours:h,days:hoursLoc[id]?.days||0,
   last:hoursLoc[id]?.last||'',paid,accrued,balance,flags}
 }).sort((a,b)=>b.hours-a.hours);
 const debts=(Array.isArray(src?.private?.['ws3:debts'])?src.private['ws3:debts']:[]).filter(d=>d&&d.status!=='closed'&&d.status!=='paid');
 const requests=(Array.isArray(src?.private?.['ws3:finbot']?.requests)?src.private['ws3:finbot'].requests:[]);
 const people=Array.isArray(src?.private?.['ws3:payroll']?.people)?src.private['ws3:payroll'].people:[];
 const payrollUsd=people.reduce((a,p)=>a+finUsd24(p.salary,p.currency||'USD',s)+(p.extra?finUsd24(p.extra,p.extraCur||p.currency||'USD',s):0),0);
 const now=new Date().toISOString().slice(0,7);
 const unbound=tx.filter(t=>t.type!=='move'&&!t.dest);
 return {s,dest,tx,per,months,unshared,locs,debts,requests,people,payrollUsd,unbound,
  kpi:{monthOut:tx.filter(t=>t.month===now&&t.type==='out'&&t.dest!=='bom'&&t.dest!=='personal').reduce((a,t)=>a+t.usd,0),
   unbound:unbound.length,unboundUsd:unbound.reduce((a,t)=>a+t.usd,0),
   owe:locs.reduce((a,l)=>a+Math.max(0,-l.balance),0),over:locs.reduce((a,l)=>a+Math.max(0,l.balance),0),
   hour50k:per['ord-50k']?.perHour??null,payroll:payrollUsd}}
}
async function finLoad24(force=false){
 if(!finOwner24()||fin24.state==='loading'||(!force&&fin24.state==='ready'))return;
 fin24.state='loading';fin24.error='';
 try{
  const keys=encodeURIComponent('('+finKeys24.map(k=>'"'+k+'"').join(',')+')'),sk=encodeURIComponent('('+finSharedKeys24.map(k=>'"'+k+'"').join(',')+')');
  const [priv,shared,own]=await Promise.all([cloudRest23('app_private?select=key,value&key=in.'+keys),cloudRest23('app_shared?select=key,value&key=in.'+sk),cloudRpc23('egox_ops_fin_get',{})]);
  if(!Array.isArray(priv)||!priv.length)throw Error('Учёт WorldSense не открылся под этой учётной записью. Финансы видят владельцы WorldSense.');
  const pick=rows=>Object.fromEntries(rows.map(r=>[r.key,typeof r.value==='string'?JSON.parse(r.value):r.value]));
  fin24={...fin24,state:'ready',src:{private:pick(priv),shared:pick(shared||[])},links:own.links||{},settings:own.settings||{},loadedAt:Date.now()}
 }catch(e){fin24.state='error';fin24.error=e.message}
 if((view==='finance'||view==='orderfin'))render()
}
const usd24=n=>n==null||!isFinite(n)?'—':(n<0?'−':'')+'$'+Math.round(Math.abs(n)).toLocaleString('ru-RU');
const usdc24=n=>n==null||!isFinite(n)?'—':'$'+Math.abs(n).toFixed(2).replace('.',',');
const h24=n=>n==null?'—':Math.round(n).toLocaleString('ru-RU')+' ч';
const finTabs24=[['summary','Сводка','chart-pie'],['orders','Заказы','package'],['ops','Операции','receipt-text'],['locs','Точки','map-pin'],['debts','Долги и заявки','coins'],['settings','Настройки','settings']];
function finSide24(){
 const tab=f.finTab||'summary';
 return finTabs24.map(([k,label,icon])=>navItem13('fin24Tab',k,icon,label,k==='ops'&&fin24.state==='ready'?finModel24(fin24.src,fin24.links,fin24.settings,db.orders.map(finOrder24)).kpi.unbound||null:null,tab===k)).join('')
}
function finOrder24(o){return {...o,rate24:o.rate24??null}}
function finView24(){
 const tab=f.finTab||'summary',title=finTabs24.find(([k])=>k===tab)?.[1]||'Сводка';
 const head='<div class="head"><h1>Финансы</h1><span class="tally">'+esc(title)+'</span><span class="spacer"></span>'+
  (fin24.state==='ready'?'<span class="tally">Учёт WorldSense · '+new Date(fin24.loadedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+'</span>':'')+
  ib('fin24Reload','','refresh-cw','Обновить из учёта','',15)+'</div>';
 if(!onCloud23)return head+empty('Финансы в облачной версии','Раздел читает учёт WorldSense и доступен на сайте EGOX Operations.','','wallet');
 if(!finOwner24())return head+empty('Только для владельцев','Финансы видят Амаль и Ислам.','','lock-keyhole');
 if(fin24.state==='idle'){setTimeout(()=>finLoad24(),0);return head+empty('Загружаем учёт…','','','wallet')}
 if(fin24.state==='loading')return head+empty('Загружаем учёт…','','','wallet');
 if(fin24.state==='error')return head+empty('Не удалось загрузить учёт',esc(fin24.error),btn('fin24Reload','','Повторить','btn'),'circle-alert');
 const m=finModel24(fin24.src,fin24.links,fin24.settings,db.orders.map(finOrder24));
 const pills='<div class="bar finBar24"><div class="pills">'+finTabs24.map(([k,label])=>btn('fin24Tab',k,label,'pill'+(k===tab?' on':''))).join('')+'</div></div>';
 const body=tab==='orders'?finOrders24(m):tab==='ops'?finOps24(m):tab==='locs'?finLocs24(m):tab==='debts'?finDebts24(m):tab==='settings'?finSettingsView24(m):finSummary24(m);
 return head+pills+'<div class="bodyScroll finBody24">'+body+'</div>'
}
function finKpi24(label,value,sub='',kind=''){
 return '<div class="finKpi24 '+kind+'"><small>'+esc(label)+'</small><b>'+value+'</b>'+(sub?'<span>'+sub+'</span>':'')+'</div>'
}
function finSummary24(m){
 const k=m.kpi,orders=m.dest.filter(d=>d.order).map(d=>m.per[d.id]);
 return '<div class="finKpis24">'+
  finKpi24('Расходы в этом месяце',usd24(k.monthOut),'без BOM и личных')+
  finKpi24('Неразнесённые операции',number(k.unbound),usd24(k.unboundUsd),k.unbound?'warn':'')+
  finKpi24('Мы должны точкам',usd24(k.owe),'по правилу аванса',k.owe>0?'warn':'')+
  finKpi24('Переплачено точкам',usd24(k.over),'зачитывается в авансы',k.over>100?'bad':'')+
  finKpi24('Себестоимость часа 50k',k.hour50k==null?'—':usdc24(k.hour50k),'на записанный час')+
  finKpi24('Зарплаты в месяц',usd24(k.payroll),count(m.people.length,'человек','человека','человек'))+'</div>'+
  '<div class="finSection24"><h2>Заказы</h2>'+orders.map(p=>finOrderCard24(p,m)).join('')+'</div>'+
  (m.unshared?'<p class="finNote24">'+ico('circle-alert',14)+'Общие расходы '+usd24(m.unshared)+' пришлись на месяцы без часов съёмки и не разделены между заказами.</p>':'')+
  '<p class="finNote24">'+ico('info',14)+'Деньги — из учёта WorldSense (курс '+number(m.s.fx)+' сум/$). Общие расходы делятся по доле записанных часов месяца. Расходы проекта Encord с 26.11 — это съёмка 50k и 1150: они делятся между ними по записанным часам. Учёт отсюда не меняется: привязки хранятся отдельно.</p>'
}
function finOrderCard24(p,m){
 const bar=p.cost&&p.expected?Math.min(100,Math.round(p.cost/p.expected*100)):0;
 return '<div class="finOrder24">'+
  '<div class="finOrderHead24"><b>'+esc(p.name)+'</b><span>'+count(p.ops,'операция','операции','операций')+'</span></div>'+
  '<div class="finGrid24">'+
  finKpi24('Поступило',usd24(p.in))+finKpi24('Прямые расходы',usd24(p.out),p.fromEncord?'в т. ч. проект Encord с 26.11: '+usd24(p.fromEncord):'')+finKpi24('Доля общих',usd24(p.overhead))+
  finKpi24('Записано',h24(p.hours),p.accepted?'принято '+h24(p.accepted):'принятых нет в учёте')+
  finKpi24('Себестоимость часа',p.perAccepted?usdc24(p.perAccepted):usdc24(p.perHour),p.perAccepted?'на принятый':'на записанный')+
  finKpi24('Маржа',usd24(p.marginExpected??p.margin),p.expected!=null?'от ожидаемой выручки '+usd24(p.expected):'по деньгам',(p.marginExpected??p.margin)<0?'bad':'')+
  '</div>'+(p.expected?'<div class="finMeter24" title="Расходы от ожидаемой выручки"><i style="width:'+bar+'%"></i></div>':'')+'</div>'
}
function finOrders24(m){
 const months=m.months.slice(-6);
 return m.dest.map(d=>{
  const p=m.per[d.id];
  const rows=months.map(mm=>{const x=p.months[mm]||{in:0,out:0,overhead:0};return '<div class="finRow24"><span>'+mm+'</span><span>'+usd24(x.in)+'</span><span>'+usd24(x.out)+'</span><span>'+usd24(x.overhead)+'</span></div>'}).join('');
  return '<div class="finOrder24"><div class="finOrderHead24"><b>'+esc(d.name)+'</b><span>'+(d.hint?esc(d.hint):'Поступило '+usd24(p.in)+' · расходы '+usd24(p.out+p.overhead))+'</span>'+
   btn('fin24OpsFor',d.id,'Операции','txt')+'</div><div class="finRow24 hd"><span>Месяц</span><span>Пришло</span><span>Прямые</span><span>Общие</span></div>'+rows+'</div>'
 }).join('')
}
function finDestSelect24(t,m){
 return '<select data-fin24-tx="'+esc(t.id)+'" aria-label="Заказ для операции">'+'<option value="">— не разнесено —</option>'+
  m.dest.map(d=>'<option value="'+esc(d.id)+'"'+(t.dest===d.id?' selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>'
}
function finOps24(m){
 const flt=f.finOps||'unbound',order=f.finOrder||'';
 let rows=m.tx.filter(t=>t.type!=='move');
 if(order)rows=rows.filter(t=>t.dest===order);
 else if(flt==='unbound')rows=rows.filter(t=>!t.dest);
 const withHint=rows.filter(t=>!t.dest&&t.suggest).length;
 const tools='<div class="finTools24"><div class="pills">'+[['unbound','Неразнесённые'],['all','Все']].map(([k,l])=>btn('fin24Ops',k,l,'pill'+(!order&&flt===k?' on':''))).join('')+
  (order?'<span class="pill on">'+esc(m.dest.find(d=>d.id===order)?.name||order)+'</span>'+btn('fin24Ops','unbound','Сбросить','txt'):'')+'</div>'+
  (withHint&&!order&&flt==='unbound'?btn('fin24AcceptAll','',ico('check-check',14)+'Принять подсказки · '+withHint,'btn violet'):'')+'</div>';
 if(!rows.length)return tools+empty(flt==='unbound'?'Всё разнесено':'Операций нет','','','check');
 return tools+'<div class="finList24">'+rows.slice(0,400).map(t=>
  '<div class="finTx24 '+t.type+'"><div class="finTxMain24"><b>'+esc(t.who||t.category||'Операция')+'</b><small>'+esc(t.date)+' · '+esc(t.category||'без статьи')+(t.memo?' · '+esc(t.memo):'')+'</small></div>'+
  '<div class="finTxSum24"><b>'+(t.type==='in'?'+':'−')+usd24(t.usd)+'</b><small>'+number(Math.round(t.amount))+' '+esc(t.currency)+'</small></div>'+
  '<div class="finTxDest24">'+finDestSelect24(t,m)+(t.source==='ws'?'<small>из учёта WorldSense</small>':'')+
  (!t.dest&&t.suggest?btn('fin24Accept',t.id+'|'+t.suggest.order,ico('sparkles',13)+esc(m.dest.find(d=>d.id===t.suggest.order)?.name||t.suggest.order),'txt finHint24','Подсказка: '+t.suggest.why)+'<small>'+esc(t.suggest.why)+'</small>':'')+'</div></div>').join('')+
  (rows.length>400?'<p class="finNote24">Показаны первые 400 из '+number(rows.length)+'.</p>':'')+'</div>'
}
function finLocs24(m){
 if(!m.locs.length)return empty('Нет данных по точкам','','','map-pin');
 return '<p class="finNote24">'+ico('info',14)+'Начислено по правилу аванса: записанные часы × (1 − брак '+Math.round(m.s.brak*100)+'%) × '+usdc24(m.s.locAdvance)+'. Принятые Encord часы по точкам в учёт ещё не приходят.</p>'+
  '<div class="finList24">'+m.locs.map(l=>'<div class="finLoc24"><div class="finTxMain24"><b>'+esc(l.name)+'</b><small>'+esc([l.agent,l.days?count(l.days,'день','дня','дней')+' съёмки':'',l.last?'последний '+l.last:''].filter(Boolean).join(' · '))+'</small>'+
   l.flags.map(([k,t])=>'<span class="finFlag24 '+k+'">'+esc(t)+'</span>').join('')+'</div>'+
   '<div class="finLocNums24">'+finKpi24('Записано',h24(l.hours))+finKpi24('Начислено',usd24(l.accrued))+finKpi24('Выплачено',usd24(l.paid))+
   finKpi24('Баланс',usd24(l.balance),l.balance<0?'мы должны':l.balance>0?'переплата':'',l.balance>100?'bad':l.balance<-1?'warn':'')+'</div></div>').join('')+'</div>'
}
function finDebts24(m){
 const debts=m.debts.map(d=>'<div class="finTx24 '+(d.dir==='in'?'in':'out')+'"><div class="finTxMain24"><b>'+esc(d.who||'')+'</b><small>'+esc([d.memo,d.due?'срок '+d.due:''].filter(Boolean).join(' · '))+'</small></div>'+
  '<div class="finTxSum24"><b>'+(d.dir==='in'?'нам ':'мы ')+usd24(finUsd24(d.amount,d.currency,m.s))+'</b><small>'+number(Number(d.amount)||0)+' '+esc(d.currency||'')+'</small></div></div>').join('');
 const open=m.requests.filter(r=>!r.paid&&r.status!=='done'&&r.status!=='rejected').slice(0,60);
 const reqs=open.map(r=>'<div class="finTx24 out"><div class="finTxMain24"><b>'+esc(r.who||'')+' · '+esc(r.category||r.kind||'')+'</b><small>'+esc([r.date,r.memo,r.status].filter(Boolean).join(' · '))+'</small></div>'+
  '<div class="finTxSum24"><b>'+number(Number(r.amount)||0)+'</b><small>'+esc(r.method||'')+'</small></div></div>').join('');
 return '<div class="finSection24"><h2>Долги · '+m.debts.length+'</h2>'+(debts||'<p class="finNote24">Открытых долгов нет.</p>')+'</div>'+
  '<div class="finSection24"><h2>Заявки на деньги без оплаты · '+open.length+'</h2>'+(reqs||'<p class="finNote24">Заявок нет.</p>')+'</div>'
}
function finSettingsView24(m){
 const s=m.s;
 return '<form id="fin24Settings" class="finSettings24" autocomplete="off">'+
  field('Курс, сум за $',inp('fx',String(s.fx),'','type="number" min="1000" step="1"'))+
  field('Брак до проверки Encord, %',inp('brak',String(Math.round(s.brak*100)),'','type="number" min="0" max="90" step="1"'))+
  field('Ставка точке за принятый час, $',inp('locRate',String(s.locRate),'','type="number" min="0" step="0.1"'))+
  field('Аванс точке за записанный час, $',inp('locAdvance',String(s.locAdvance),'','type="number" min="0" step="0.1"'))+
  m.dest.filter(d=>d.order).map(d=>field('Ставка Encord · '+esc(d.name)+', $/ч',inp('rate:'+d.id,String(s.rates[d.id]??d.rate??''),'25','type="number" min="0" step="0.5"'))+
   field('Принято Encord · '+esc(d.name)+', ч',inp('acc:'+d.id,String(s.accepted[d.id]??''),'','type="number" min="0" step="0.01"'))).join('')+
  '<div class="finSettingsFoot24"><button class="btn violet" type="submit">Сохранить</button><small>Настройки общие для владельцев. Учёт WorldSense не меняется.</small></div></form>'
}
async function finAct24(a,k,el){
 if(a==='fin24Tab'){f.finTab=k;return render(true)}
 if(a==='fin24Reload'){fin24.state='idle';return finLoad24(true)}
 if(a==='fin24Ops'){f.finTab='ops';f.finOps=k;f.finOrder='';return render(true)}
 if(a==='fin24OpsFor'){f.finTab='ops';f.finOrder=k;return render(true)}
 if(a==='fin24Accept'){const [tx,order]=k.split('|');return finSave24([{tx,order}])}
 if(a==='fin24AcceptAll'){
  const m=finModel24(fin24.src,fin24.links,fin24.settings,db.orders.map(finOrder24));
  const rows=m.unbound.filter(t=>t.suggest).map(t=>({tx:t.id,order:t.suggest.order}));
  return askInline('Разнести '+count(rows.length,'операцию','операции','операций')+' по подсказкам? Учёт WorldSense не меняется, привязки можно поправить.','Разнести',()=>finSave24(rows),'replace')
 }
}
async function finSave24(rows){
 if(fin24.saving||!rows.length)return;
 fin24.saving=true;
 try{
  const keep=rows.map(r=>({...fin24.links[r.tx],...r,order:r.order||''})).map(r=>({tx:r.tx,order:r.order||'',article:r.article||'',loc:r.loc||'',person:r.person||'',note:r.note||''}));
  await cloudRpc23('egox_ops_fin_link',{p_links:keep});
  for(const r of keep){if(r.order||r.article||r.loc||r.person||r.note)fin24.links[r.tx]={...fin24.links[r.tx],order:r.order,article:r.article,loc:r.loc,person:r.person,note:r.note};else delete fin24.links[r.tx]}
  toast(rows.length>1?'Разнесено · '+rows.length:'Привязка сохранена');render()
 }catch(e){toast(e.message)}
 finally{fin24.saving=false}
}
if(typeof document!=='undefined'){
 document.addEventListener('change',e=>{
  const tx=e.target?.dataset?.fin24Tx;
  if(tx!==undefined&&(view==='finance'||view==='orderfin'))finSave24([{tx,order:e.target.value}])
 });
 document.addEventListener('submit',async e=>{
  if(e.target?.id!=='fin24Settings')return;
  e.preventDefault();
  const form=new FormData(e.target),s=finSettings24(fin24.src,fin24.settings),num=k=>{const v=String(form.get(k)??'').trim();return v===''?null:Number(v)};
  const value={fx:num('fx')||s.fx,brak:Math.min(0.9,Math.max(0,(num('brak')??30)/100)),locRate:num('locRate')??s.locRate,locAdvance:num('locAdvance')??s.locAdvance,rates:{},accepted:{}};
  for(const [k,v] of form.entries()){
   const val=String(v).trim();if(val==='')continue;
   if(k.startsWith('rate:'))value.rates[k.slice(5)]=Number(val);
   if(k.startsWith('acc:'))value.accepted[k.slice(4)]=Number(val)
  }
  try{
   for(const [key,v] of Object.entries(value))await cloudRpc23('egox_ops_fin_set',{p_key:key,p_value:v});
   fin24.settings={...fin24.settings,...value};toast('Настройки сохранены');render()
  }catch(err){toast(err.message)}
 })
}
