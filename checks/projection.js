(()=>{
 const range=anRange25(7,0,'2026-12-16'),d={range,rows:[{name:'Real client',id:'ord',accepted:3000,paid:18}]};
 const before=db;
 try{
  db={finance25:[],payroll21:[]};
  const empty=projection28(d);
  for(const field of ['balance','budgetLeft','gap','overdue','receivable','payable'])assert.equal(empty[field],null);
  for(const field of ['cost','income','staff','net','accepted','profit','revenue','unit'])assert.equal(empty.current[field],null);
  const payment=(id,amount,date=range.from,voided=false)=>({id,amount,date,voided,method:'cash',kind:'salary'});
  db.finance25=[
   {kind:'income',id:'bill',orderName:'Real client',orderId:'ord',title:'Advance',amount:15,due:range.from,
    payments:[payment('a',10),payment('b',.10,range.prevTo),payment('c',.20,range.prevFrom)]},
   {kind:'expense',id:'expense',orderId:'ord',amount:4,due:range.from,category:'Аренда',
    payments:[payment('d',1.27,range.to),payment('e',1.17,range.from,true)]},
   {kind:'expense',id:'ignored',amount:999,due:range.to,voided:true,payments:[payment('f',999)]},
   {kind:'expense',id:'parts',amount:2,due:range.to,category:'Оборудование',payments:[payment('g',2)]}
  ];
  db.payroll21=[{month:'2026-12',payments:[payment('salary',3.65),payment('storno',1,range.to,true)]}];
  const initial=JSON.stringify([db,d]);
  const actual=projection28(d);
  assert.equal(actual.current.income,10);
  assert.equal(actual.previous.income,.30);
  assert.equal(actual.current.staff,3.65);
  assert.equal(actual.current.other,1.27);
  assert.equal(actual.current.bom,2);
  assert.equal(actual.current.expense,6.92);
  assert.equal(actual.current.cost,4.92);
  assert.equal(actual.current.net,3.08);
  assert.equal(actual.receivable,4.7);
  assert.equal(actual.payable,2.73);
  assert.equal(actual.overdue,4.7);
  assert.equal(actual.orders[0].direct,1.27);
  for(const field of ['accepted','unit','revenue','profit']) {
   assert.equal(actual.current[field],null);
   assert.equal(actual.orders[0][field],null)
  }
  assert.equal(actual.balance,null);
  assert.equal(actual.movements.length,4);
  const cents=v=>Math.round(100*v);
  for(const days of [7,30,90,365]){
   const range=anRange25(days,0,d.range.today);
   const demo=projection28({...d,range},true);
   assert.ok(demo.example);
   assert.doesNotMatch(JSON.stringify(demo),/Real client/);
   assert.deepEqual(demo,projection28({range},true));
   const prior=projection28({range:anRange25(days,1,range.today)},true);
   assert.deepEqual(demo.previous,prior.current);
   for(const field of ['balance','budgetLeft','receivable','payable','overdue']){
    assert.equal(demo[field],projection28(d,true)[field])
   }
   assert.equal(prior.budgetLeft,demo.budgetLeft);
   assert.equal(Math.round((demo.balance-prior.balance)*100),Math.round(demo.current.net*100));
   assert.ok(demo.movements.every(m=>m.date>=range.from&&m.date<=range.to));
   const {current:c,orders,movements}=demo;
   assert.equal(cents(c.net),movements.reduce((s,m)=>s+cents(m.amount),0));
   assert.equal(cents(c.expense),cents(c.staff+c.other+c.bom+c.personal));
   assert.equal(cents(c.cost),cents(c.staff+c.other));
   assert.equal(cents(c.unit),Math.round(cents(c.cost)/c.accepted));
   for(const key of ['revenue','cost','profit','accepted'])assert.equal(cents(c[key]),orders.reduce((s,o)=>s+cents(o[key]),0));
   for(const o of orders){
    assert.equal(cents(o.cost),cents(o.shared)+cents(o.direct));
    assert.equal(cents(o.profit),cents(o.revenue)-cents(o.cost))
   }
  }
  assert.equal(JSON.stringify([db,d]),initial);
  assert.deepEqual(projection28(d),actual)
 }finally{db=before}
 console.log('Executive analytics · dates, reversals, payroll, cash, cost, allocation and example isolation passed')
})();
