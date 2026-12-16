(()=>{
 db={orders:[],locs:[]};view='home';f={...blankFilters(),aiPage24:'analytics'};
 const blank=analyticsView25();
 assert.ok(!blank.includes('$0'));
 assert.match(blank,/Финансы владельцев/);
 const original=JSON.stringify(db);
 f.anMode28='owner';assert.match(analyticsView25(),/Закрытый финансовый отчёт/);
 f.anMode28='example';
 for(const days of [7,30,90,365]){
  f.anSpan25=days;
  const m=projection28(anData25(anRange25(days,0)),true),html=analyticsView25();
  assert.match(html,/Условный пример/);assert.match(html,/Юнит-экономика/);
  assert.match(html,/ex28-ring/);assert.match(html,/ex28-bars/);
  assert.doesNotMatch(html,/NaN|undefined|Infinity/);
  assert.equal(executive28.bins(m).flatMap(b=>b.rows).length,m.movements.length);
  for(const key of ['income','expense','staff','other','bom','net']){
   const {rows}=executive28.describe(m,key);
   const amount=rows.reduce((sum,r)=>sum+Math.round(r.amount*100),0);
   assert.equal(Math.round(m.current[key]*100),(['net','income'].includes(key)?1:-1)*amount)
  }
  m.orders[0].name='<img src=x>';
  assert.doesNotMatch(executive28.render(m),/<img src=x>/);
  const binding={};let triggered=null,focus=0;
  const dlg={dataset:{},showModal(){this.open=true},close(){this.open=false},querySelector(){return {focus(){focus++}}}};
  const el={querySelector(){return dlg}};
  executive28.bind({addEventListener(e,cb){binding[e]=cb}},(label,refs)=>{triggered=refs},m);
  const click=id=>binding.click({target:{closest(){return {closest(){return el},dataset:{ex28:id}}}}});
  click('order.0');assert.ok(dlg.open);assert.doesNotMatch(dlg.innerHTML,/<img src=x>/);
  click('dismiss');assert.ok(!dlg.open);
  click('bin.0');assert.match(dlg.innerHTML,/data-ex28="source.0"/);click('source.0');
  assert.deepEqual(triggered,executive28.describe(m,'bin.0').rows[0].refs);
  click('net');if(days>=30){click('page.1');assert.match(dlg.innerHTML,/source.25/)}
  click('proof');assert.ok(triggered.length>=m.movements.length);
  click('profit');assert.match(dlg.innerHTML,/Затраты на заказы/);
  assert.ok(focus>=4)
 }
 assert.equal(JSON.stringify(db),original);
 console.log('Executive reporting · summary, filtering, receipts, proofs, security and pagination passed')
})();
