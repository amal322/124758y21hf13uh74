/* The financial report runs either against a local snapshot or inside the
   authenticated Money frame. The parent frame never receives its model. */
;const executive28=(()=>{
 const ok=Number.isFinite, safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const n=(x,p=2)=>ok(x)?x.toLocaleString('ru-RU',{maximumFractionDigits:p}):'—';
 const usd=x=>ok(x)?(x<0?'−':'')+'$'+n(Math.abs(x)):'—', percent=x=>ok(x)?n(x,1)+'%':'—';
 const hour=x=>ok(x)?n(x,3)+' ч':'—';
 const ratio=(x,y)=>ok(x)&&y>0?x/y:null;
 const positive=x=>!ok(x)||x===0?'':x<0?'ex28-bad':'ex28-good';
 const date=s=>s?s.split('-').reverse().join('.'):'—';
 const stamp=s=>date(s).slice(0,5);
 const dayMs=86400000;
 const move=(s,i)=>new Date(Date.parse(s)+i*dayMs).toISOString().slice(0,10);
 const groups={income:'Поступления',staff:'Расходы на персонал',other:'Прочие расходы',bom:'Оборудование (BOM)',personal:'Личные расходы'};
 const labels={...groups,revenue:'Выручка',cost:'Затраты на заказы',profit:'Прибыль',margin:'Маржа',unit:'Себестоимость часа',rejected:'Брак',accepted:'Принято',price:'Выручка за час',gain:'Прибыль за час',expense:'Расходы',net:'Чистый поток',balance:'Остаток на конец',budgetLeft:'Остаток бюджета',receivable:'Нам должны',payable:'Мы должны',overdue:'Просрочено к получению',gap:'Кассовый разрыв'};
 const paint={income:'mint',staff:'blue',other:'gold',bom:'slate',personal:'rose'};
 const moneyKey=k=>!['margin','accepted','rejected','gap'].includes(k);
 const fmt=(k,x)=>k==='margin'?percent(x):k==='accepted'||k==='rejected'?hour(x):k==='gap'?date(x):usd(x);
 const metric=(p,k)=>k==='price'?ratio(p.revenue,p.accepted):k==='gain'?ratio(p.profit,p.accepted):p[k];
 const span=s=>'<span>'+safe(s)+'</span>';
 const arrow='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l8-8m-7 0h7v7"/></svg>';
 const dot=k=>'<i class="ex28-dot" style="background:var(--ex-'+paint[k]+')"></i>';
 const numLabel=(k,x,rate)=>'<b>'+fmt(k,x)+'</b>'+(moneyKey(k)&&ok(x)&&rate>0?'<small>'+n(x*rate,0)+' UZS</small>':'');
 const action=(key,inner,cls='',title='')=>'<button type="button" class="'+cls+'" data-ex28="'+safe(key)+'"'+(title?' title="'+safe(title)+'" aria-label="'+safe(title)+'"':'')+'>'+inner+'</button>';
 const sub=(text)=>'<div class="ex28-note">'+text+'</div>';
 const head=(label,info='')=>'<div class="ex28-heading"><h3>'+label+'</h3>'+info+'</div>';
 const compare=(x,y,k)=>{
  if(!ok(x)||!ok(y))return '<small>Нет сравнения</small>';
  const change=Math.round((x-y)*1000)/1000,sign=change>0?'+':'';
  const cls=positive(change*(['unit','expense','staff','other','rejected','cost'].includes(k)?-1:1));
  return '<small class="'+cls+'">'+(change===0?'Без изменений':sign+(k==='margin'?n(change,2)+' п. п.':fmt(k,change)))+'</small>'
 };
 function tiles(m,keys,cls=''){
  return '<div class="ex28-tiles '+cls+'">'+keys.map(k=>{
   const now=metric(m.current,k),before=metric(m.previous,k);
   const text=span(labels[k])+'<strong class="'+(['profit','margin','net'].includes(k)?positive(now):'')+'">'+fmt(k,now)+'</strong>'+compare(now,before,k);
   return ok(now)||m.current.refs?.length?action(k,text,'ex28-kpi'):'<div class="ex28-kpi">'+text+'</div>'
  }).join('')+'</div>'
 }
 function bins(m){
  const count=Math.round((Date.parse(m.to)-Date.parse(m.from))/dayMs)+1;
  const width=count<=7?1:count<=31?3:count<=91?7:30;
  const series=Array.from({length:Math.ceil(count/width)},(_,i)=>({
   first:move(m.from,i*width),last:move(m.from,Math.min(count-1,(i+1)*width-1)),rows:[],plus:0,minus:0
  }));
  for(const row of m.movements){
   const bucket=series[Math.floor((Date.parse(row.date)-Date.parse(m.from))/dayMs/width)];
   if(!bucket)continue;
   bucket.rows.push(row);
   if(ok(row.amount))bucket[row.amount>0?'plus':'minus']+=Math.abs(Math.round(row.amount*100))
  }
  return series
 }
 function flow(m){
  const p=m.current,b=bins(m);
  const max=Math.max(1,...b.flatMap(x=>[x.plus,x.minus])),step=10**Math.floor(Math.log10(max/100));
  const peak=Math.ceil(max/100/step*2)/2*step;
  const summary=head('Движение денег',action('net','Все операции'+arrow,'ex28-more'))+
   '<div class="ex28-flow">'+['income','expense','net'].map(k=>action(k,span(labels[k])+numLabel(k,p[k]),positive(k==='net'?p.net:null))).join('')+'</div>';
  if(!m.movements.length)return summary+sub('За этот период платежей нет.');
  if(m.movements.some(r=>!ok(r.amount)))return summary+sub('Для расчёта нужен курс по всем операциям.');
  const tag=(x,i)=>{
   const text=stamp(x.first)+(x.last!==x.first?' – '+stamp(x.last):'');
   const title=text+' · +'+usd(x.plus/100)+' / −'+usd(x.minus/100);
   const bar=(a,c)=>'<i style="height:'+(a/peak).toFixed(3)+'%;background:var(--ex-'+c+');min-height:'+(a?2:0)+'px"></i>';
   const html=bar(x.plus,'mint')+bar(x.minus,'blue')+'<small translate="no">'+stamp(x.first)+'</small>';
   return x.rows.length?action('bin.'+i,html,'ex28-bar',title):'<div class="ex28-bar">'+html+'</div>'
  };
  return summary+'<div class="ex28-plot"><div class="ex28-axis">'+[1,.5,0].map(t=>span(usd(peak*t))).join('')+'</div>'+
   '<div class="ex28-bars">'+b.map(tag).join('')+'</div></div>'+
   '<div class="ex28-keys">'+dot('income')+span('Поступления')+dot('staff')+span('Расходы')+'</div>'
 }
 function split(m){
  const p=m.current,keys=['staff','other','bom','personal'];
  let last=0;
  const parts=keys.filter(k=>p[k]>0).map(k=>{
   const start=last;last+=100*p[k]/p.expense;
   return 'var(--ex-'+paint[k]+') '+start+'% '+last+'%'
  });
  const ring=p.expense>0?'<div class="ex28-ring" style="background:conic-gradient('+parts.join(',')+')"><span><b>'+percent(100*p.staff/p.expense)+'</b><small>Зарплаты</small></span></div>':'';
  return head('Структура расходов')+'<div class="ex28-shares">'+ring+'<div>'+
   keys.map(k=>action(k,dot(k)+span(labels[k])+'<b>'+usd(p[k])+'</b><small>'+(p.expense>0&&ok(p[k])?percent(p[k]*100/p.expense):'—')+'</small>','ex28-split')).join('')+
   '</div></div>'+sub('Закупки оборудования и личные расходы влияют только на денежный поток.')
 }
 function units(m){
  const p=m.current,price=metric(p,'price'),gain=metric(p,'gain');
  const ceiling=Math.max(0,p.unit||0,price||0);
  const values=['price','unit','gain'];
  return head('Юнит-экономика',span('На принятый час'))+
   values.map((k,i)=>{
    const v=metric(p,k),w=ceiling>0&&ok(v)?Math.min(100,Math.abs(v)*100/ceiling):0;
    const tone=v<0?'rose':['mint','blue','mint'][i];
    return action(k,span(labels[k])+'<b class="'+(i===2?positive(gain):'')+'">'+usd(v)+'</b><i><em style="width:'+w+'%;background:var(--ex-'+tone+')"></em></i>','ex28-unit')
   }).join('')+
   '<div class="ex28-foot">'+action('accepted',span('Принято')+'<b>'+hour(p.accepted)+'</b>')+
   action('rejected',span('Брак')+'<b>'+hour(p.rejected)+'</b>')+'</div>'+
   sub('Себестоимость часа равна сумме прямых и распределённых общих затрат, делённой на принятые часы.')
 }
 function cash(m){
  return head('Ликвидность',span(date(m.today)))+
   ['balance','budgetLeft','receivable','payable','overdue','gap'].map(k=>{
    const v=m[k],tone=k==='overdue'&&v>0||k==='gap'&&v||v<0?'ex28-bad':'';
    return action(k,span(labels[k])+'<b class="'+tone+'">'+fmt(k,v)+'</b>','ex28-liquidity')
   }).join('')+sub('Остаток на счетах показан на конец выбранного периода. Долги и бюджет актуальны на сегодня.')
 }
 function jobs(m){
  const loss=m.orders.filter(o=>o.profit<0).length;
  const columns=['Заказ','Принято','Выручка','Прямые','Общие','Себест. часа','Прибыль','Маржа'];
  return head('Экономика заказов',loss?'<span class="ex28-bad">'+span('Убыточные заказы')+' · '+loss+'</span>':'')+
   (!m.orders.length?sub('В этом периоде нет заказов для расчёта.'):'<div class="ex28-orders"><div class="ex28-order ex28-th">'+columns.map(span).join('')+'</div>'+
   m.orders.map((o,i)=>action('order.'+i,'<b translate="no">'+safe(o.name)+'</b>'+
    ['accepted','revenue','direct','shared','unit','profit','margin'].map((k,j)=>'<span><small>'+columns[j+1]+'</small><b class="'+(j>=5?positive(o[k]):'')+'">'+fmt(k,o[k])+'</b></span>').join(''),'ex28-order')).join('')+'</div>')+
   sub('Выручка рассчитывается по принятым часам и договорным ставкам. Общие затраты распределяются между заказами.')
 }
 function render(m){
  const p=m.current;
  const empty=!m.movements.length&&!ok(p.accepted)&&!ok(p.cost)&&!ok(p.revenue);
  const local=m.example===false;
  const intro=local?'Локальный учёт':'Финансовый результат';
  const caption='<div class="ex28-caption">'+span(intro)+'<small>'+span('Изменение к предыдущему периоду')+' · '+date(m.prevFrom)+' – '+date(m.prevTo)+' · USD</small></div>';
  const start=caption+tiles(m,['revenue','profit','margin','unit']);
  const emptyText=local?'Для расчёта нужны результаты приёмки по датам, ставки из договоров и распределённые расходы. Они доступны в закрытом разделе владельцев.':'Для расчёта проверьте приёмку, ставки по заказам и распределение расходов.';
  const notice='<div class="ex28-help">'+(empty?span('За этот период платежей нет.')+' ':'')+span(emptyText)+'</div>';
  const panel=content=>'<section class="ex28-card">'+content+'</section>';
  const compact=empty&&local&&!ok(m.receivable)&&!ok(m.payable);
  if(compact)return '<div class="ex28"><div class="ex28-card ex28-preview">'+head('Денежный поток и юнит-экономика')+sub('За этот период платежей нет.')+
    '<div class="ex28-empty">'+['Выручка','Маржа','Себестоимость часа','Чистый поток','Расходы на персонал','Прочие расходы'].map(k=>'<div>'+span(k)+'<b>—</b></div>').join('')+'</div>'+
    sub('Данные об оплатах и приёмке появятся после подключения учёта.')+'</div></div>';
  return '<div class="ex28">'+start+
   (!ok(p.unit)||!ok(p.margin)?notice:'')+
   '<div class="ex28-pair ex28-first">'+panel(flow(m))+panel(split(m))+'</div>'+
   '<div class="ex28-pair">'+panel(units(m))+panel(cash(m))+'</div>'+
   (local&&!m.orders.some(o=>ok(o.direct))?'':panel(jobs(m)))+
   '<dialog class="ex28-dialog"></dialog></div>'
 }
 function describe(m,key){
  const [k,id]=key.split('.'),p=m.current,snapshot=Object.hasOwn(m.refs,k);
  const order=k==='order'?m.orders[+id]:null;
  const bucket=k==='bin'?bins(m)[+id]:null;
  const amount=snapshot?m[k]:metric(p,k);
  const label=order?.name||(bucket?date(bucket.first)+' – '+date(bucket.last):labels[k]);
  let rows=[];
  if(bucket)rows=bucket.rows;
  else if(order)rows=m.movements.filter(r=>(order.id&&r.orderId?r.orderId===order.id:r.order===order.name)&&['other','staff'].includes(r.group));
  else if(groups[k])rows=m.movements.filter(r=>r.group===k);
  else if(k==='expense'||k==='net')rows=m.movements.filter(r=>k==='net'||r.group!=='income');
  const refs=snapshot?m.refs[k]:order?order.refs:bucket||groups[k]||['expense','net'].includes(k)?rows.flatMap(r=>r.refs):p.refs;
  return {rows:rows.slice().sort((a,b)=>b.date.localeCompare(a.date)),refs:[...new Set((refs||[]).filter(Boolean))],label,k,order,bucket,amount,snapshot}
 }
 const explain={
  price:'Выручка ÷ принятые часы',gain:'Прибыль ÷ принятые часы',unit:'Затраты на заказы ÷ принятые часы',
  revenue:'Принятые часы × договорная ставка по каждому заказу',profit:'Выручка − затраты на заказы',margin:'Прибыль ÷ выручка × 100%',
  accepted:'Часы, принятые заказчиком за период',rejected:'Часы, отклонённые заказчиком за период',net:'Поступления − расходы',
  gap:'Первая дата отрицательного прогнозного остатка',staff:'Выплаченные зарплаты и авансы',other:'Траты без выплат персоналу, оборудования и личных расходов',
  expense:'Персонал + прочие расходы + оборудование + личные расходы',budgetLeft:'Бюджеты заказов − затраты на заказы',
  balance:'Остаток на счетах на конец периода',order:'Прямые затраты и доля общих расходов'
 };
 function details(m,key,page,proof){
  const d=describe(m,key),{k,order,rows,refs,bucket,snapshot,amount,label}=d;
  const count=25,from=page*count,show=rows.slice(from,from+count);
  const pieces=order?['accepted','revenue','direct','shared','cost','unit','profit','margin']:bucket?[]:
   ['revenue','cost','profit','accepted','margin','unit','price','gain'].includes(k)?['accepted','revenue','cost','profit','margin','unit']:
   k==='net'?['income','expense','net']:k==='expense'?Object.keys(groups).slice(1):[];
  const source=proof&&refs.length?action('proof','Показать источники'+arrow,'ex28-more'):'';
  const alt=k==='gap'?'Дата разрыва не определена.':'Нет подтверждённых данных.';
  const total=bucket&&rows.every(r=>ok(r.amount))?rows.reduce((a,r)=>a+Math.round(r.amount*100),0)/100:amount;
  const lines=pieces.map(key=>{
   const v=metric(order||m.current,key);
   return '<div class="ex28-item">'+span(labels[key]||({direct:'Прямые',shared:'Общие'})[key])+numLabel(key,v,m.rate)+'</div>'
  }).join('');
  const byCategory=new Map();
  if(['expense','other','staff'].includes(k))for(const r of rows){
   const group=r.category||groups[r.group];
   if(ok(r.amount))byCategory.set(group,(byCategory.get(group)||0)-Math.round(r.amount*100))
  }
  const splitCosts=byCategory.size>1&&rows.every(r=>ok(r.amount))?'<div class="ex28-subtotals">'+
   [...byCategory].sort((a,b)=>b[1]-a[1]).map(([title,cents])=>'<div class="ex28-item">'+span(title)+'<small>'+percent(amount?cents/amount:null)+'</small><b>'+usd(cents/100)+'</b></div>').join('')+'</div>':'';
  const records=show.map((r,i)=>{
   const text='<div><b'+(m.example?'':' translate="no"')+'>'+safe(r.title||r.category||groups[r.group])+'</b><small>'+date(r.date)+(r.category&&r.title!==r.category?' · '+span(r.category):'')+(r.order&&!r.title?.includes(r.order)?' · '+safe(r.order):'')+'</small></div><div class="ex28-sum">'+numLabel('net',r.amount,m.rate)+'</div>';
   return proof&&r.refs?.length?action('source.'+(from+i),text,'ex28-record'):'<div class="ex28-record">'+text+'</div>'
  }).join('');
  return '<header><h3'+(order?' translate="no"':'')+'>'+safe(label)+'</h3>'+action('dismiss','×','ex28-close','Закрыть')+'</header><div class="ex28-inside">'+
   (m.example?sub('Условный пример'):'')+(bucket?'':sub(snapshot&&k!=='balance'?date(m.today):date(m.from)+' – '+date(m.to)))+
   (order?'':'<div class="ex28-big">'+numLabel(k,total,m.rate)+'</div>')+
   (explain[k]?sub(explain[k]):'')+
   (!order&&!ok(total)&&!(k==='gap'&&total)?sub(alt):'')+lines+
   (ok(m.rate)&&m.rate>0?sub('1 USD = '+n(m.rate)+' UZS'):'')+
   (source?'<div class="ex28-source">'+source+'</div>':'')+
   (k==='order'&&records?head('Прямые платежи'):'')+splitCosts+records+
   (rows.length>count?'<div class="ex28-pager">'+(page>0?action('page.'+(page-1),'←','ex28-more','Назад'):'')+span((from+1)+'–'+(from+show.length)+' / '+rows.length)+(rows.length>from+count?action('page.'+(page+1),'→','ex28-more','Далее'):'')+'</div>':'')+
   (!proof&&!m.example&&refs.length&&!rows.length?sub(refs.map(safe).join(' · ')):'')+'</div>'
 }
 const events=new WeakMap();
 function bind(container,proof,model){
  if(events.has(container))container.removeEventListener('click',events.get(container));
  const listener=e=>{
   const button=e.target.closest?.('[data-ex28]'),root=button?.closest('.ex28');
   if(!root)return;
   const dlg=root.querySelector('.ex28-dialog'),id=button.dataset.ex28;
   if(id==='dismiss'){dlg.close();return}
   const m=typeof model==='function'?model():model;
   if(!m)return;
   const [type,index]=id.split('.');
   if((type==='proof'||type==='source')&&proof){
    const d=describe(m,dlg.dataset.key),row=type==='source'?d.rows[+index]:null;
    dlg.close();proof(row?.title||d.label,row?.refs||d.refs);return
   }
   if(type!=='page')dlg.dataset.key=id;
   dlg.innerHTML=details(m,dlg.dataset.key,type==='page'?+index:0,proof);
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
   dlg.querySelector('button')?.focus({preventScroll:true})
  };
  container.addEventListener('click',listener);events.set(container,listener)
 }
 return Object.freeze({render,bind,describe,bins})
})();

