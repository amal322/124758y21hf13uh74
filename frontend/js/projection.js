/* Separate sources for the local register and the optional worked example.
   Never combine the operational register with the private Money API. */
function projection28(d,example=false){
 const {today,from,to,prevFrom,prevTo}=d.range;
 const base={today,from,to,prevFrom,prevTo,example,balance:null,budgetLeft:null,receivable:null,
  payable:null,overdue:null,gap:null,rate:null,refs:{balance:[],budgetLeft:[],receivable:[],payable:[],overdue:[],gap:[]}};
 if(example)return projectionExample28(base);
 // financeLedger25 already includes staff payments, and excludes all reversals.
 const ledger=financeLedger25().filter(m=>m.date>=prevFrom&&m.date<=to).map(m=>({
  id:m.id,date:m.date,amount:m.amount,group:m.source==='income'?'income':m.source==='payroll'?'staff':
   m.category==='Оборудование'?'bom':'other',
  category:m.category,order:m.orderName,orderId:m.orderId,
  title:[m.title,m.source==='payroll'?'':m.party].filter(Boolean).join(' · '),refs:[m.id,m.record]
 }));
 const movements=ledger.filter(m=>m.date>=from);
 const current=projectionCash28(movements),previous=projectionCash28(ledger.filter(m=>m.date<=prevTo));
 // Plan lines are cumulative, payroll acceptance is per employee and may overlap.
 // Neither is evidence of an accepted episode in this period. Receipts are cash only.
 const orders=d.rows.map(({id,name})=>{
  const rows=movements.filter(m=>m.orderId===id&&m.group==='other');
  return {id,name,accepted:null,revenue:null,direct:rows.length?finSum25(rows,m=>-m.amount):null,
   shared:null,cost:null,unit:null,profit:null,margin:null,refs:rows.map(m=>m.id)}
 });
 // The legacy register has no opening bank balance or approved allocation rules.
 const bills=finList25().filter(r=>!r.voided);
 const pending=(key,items)=>{
  if(!items.length)return;
  base[key]=finSum25(items,finOpen25);
  base.refs[key]=items.filter(r=>finOpen25(r)>0).map(r=>r.id)
 };
 pending('receivable',bills.filter(r=>r.kind==='income'));
 pending('payable',bills.filter(r=>r.kind==='expense'));
 pending('overdue',bills.filter(r=>r.kind==='income'&&finOverdue25(r,today)));
 if(base.receivable!==null&&base.overdue===null)base.overdue=0;
 return {...base,movements,current,previous,orders}
}
function projectionCash28(rows){
 const values={income:null,expense:null,staff:null,other:null,bom:null,personal:null,
  net:null,accepted:null,rejected:null,revenue:null,cost:null,profit:null,margin:null,unit:null,refs:rows.map(m=>m.id)};
 if(!rows.length)return values;
 const totals={income:0,staff:0,other:0,bom:0,personal:0};
 for(const m of rows)totals[m.group]+=Math.abs(Math.round(m.amount*100));
 const expense=totals.staff+totals.other+totals.bom+totals.personal;
 for(const key of Object.keys(totals))values[key]=totals[key]/100;
 values.expense=expense/100;
 values.net=(totals.income-expense)/100;
 values.cost=(totals.staff+totals.other)/100;
 return values
}
function projectionExample28(base){
 // All names, rates, hours, bank positions and calendar items here are fictional.
 // The only input from the application is the chosen calendar range.
 const specs=[['Atlas',865,295],['Nova',725,310],['Orbit',625,325],['Vector',475,390]];
 const serial=date=>Math.floor(Date.parse(date)/86400000);
 const sample=n=>{
  const index=((n%4)+4)%4;
  const [name,price,fee]=specs[index];
  const hours=132+Math.round(29*Math.sin(n/12)+18*Math.sin(n*1.9)+20*Math.cos(n/47));
  return {index,name,hours,earned:hours*price,fees:hours*fee,rejected:8+Math.abs(n*11%17)}
 };
 const results=(revenue,cost,hours)=>({
  revenue:revenue/100,cost:cost/100,unit:Math.round(cost/hours)/100,
  profit:(revenue-cost)/100,margin:Math.round((revenue-cost)*10000/revenue)/100
 });
 const events=(n,add)=>{
  const batch=sample(n),settled=sample(n-9);
  // Settlements follow acceptance by nine days.
  add('other',-batch.fees,'Локации',batch.index);
  add('income',settled.earned,'Оплата заказа',settled.index);
  if(n%3===0)add('staff',-(49200+Math.abs(n*71%8400)),'Зарплата');
  if(n%7===0)add('other',-54100,'Транспорт');
  if((n+2)%7===0)add('other',-24300,'Аренда');
  if((n+4)%7===0)add('bom',-31400,'Оборудование');
  return batch
 };
 const period=(from,to)=>{
  const movements=[],orders=specs.map(([name],i)=>({name,id:'demo-'+i,accepted:0,earned:0,fees:0,refs:[]}));
  let accepted=0,rejected=0,revenue=0,common=0;
  for(let date=from;date<=to;date=opPlus15(date,1)){
   const batch=events(serial(date),(group,cents,category,index)=>{
    const subject=orders[index],id='demo-'+date+'-'+group+'-'+(index??'shared');
    movements.push({id,date,amount:cents/100,group,category,order:subject?.name||'',
     title:[category,subject?.name].filter(Boolean).join(' · '),refs:[id]});
    if(subject)subject.refs.push(id);
    if(!subject&&(group==='other'||group==='staff'))common-=cents
   });
   const order=orders[batch.index];
   accepted+=batch.hours;rejected+=batch.rejected;revenue+=batch.earned;
   order.accepted+=batch.hours;order.earned+=batch.earned;order.fees+=batch.fees;
   order.refs.push('demo-qa-'+date)
  }
  movements.reverse();
  const cash=projectionCash28(movements);
  const economics={...cash,accepted,rejected,...results(revenue,Math.round(cash.cost*100),accepted)};
  // Allocate common expenses proportionally. Cumulative rounding conserves every cent.
  let hours=0,allocated=0;
  const breakdown=orders.map(({name,id,accepted:h,earned,fees,refs})=>{
   hours+=h;
   const share=Math.round(common*hours/accepted)-allocated;
   allocated+=share;
   return {id,name,accepted:h,direct:fees/100,shared:share/100,refs,...results(earned,fees+share,h)}
  });
  return {movements,orders:breakdown,economics}
 };
 const {movements,orders,economics:current}=period(base.from,base.to);
 const previous=period(base.prevFrom,base.prevTo).economics;
 // Positions have fixed reference dates, whatever range is selected.
 // Reconstruct earlier bank balances from a fictional closing statement.
 const today=serial(base.today),last=serial(base.to);
 let balance=7950000,budgetLeft=365*82600,receivable=0;
 for(let n=today;n>Math.min(last,today-365);n--){
  if(n>today-9)receivable+=sample(n).earned;
  events(n,(group,cents)=>{
   if(n>last)balance-=cents;
   if(n>today-365&&(group==='staff'||group==='other'))budgetLeft+=cents
  })
 }
 return {...base,current,previous,movements,orders,balance:balance/100,receivable:receivable/100,
  payable:3940,overdue:260,budgetLeft:budgetLeft/100,
  refs:{...base.refs,balance:['demo-bank'],budgetLeft:['demo-budget'],receivable:['demo-receivables'],
   payable:['demo-payables'],overdue:['demo-receivables']}}
}
