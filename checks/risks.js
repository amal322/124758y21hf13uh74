(async()=>{
 view='orders';db=trainingDb16();f={...blankFilters(),orderId:'train16_draft',feasOpen15:'train16_draft'};fly='';
 const o=orderById7(f.orderId),ref=document.querySelector;
 let calls=0;let display={dataset:{},isConnected:true},panel={dataset:{}};
 const mount=()=>{
  display={dataset:{},isConnected:true};
  const html=orderDetail7(o);assert(html.includes('feasReport15'));panel.dataset={order:o.id,minute:JSON.parse(feasSeen15.get(o)).minute};
 };
 document.querySelector=s=>s==='#feasModel15'?display:s==='#feasReport15'?panel:ref(s);
 api8=async(path,body)=>{calls++;assert.equal(path,'assist');assert.equal(body.kind,'risks');assert(!JSON.stringify(body).includes(o.name));return {result:{summary:'ok',risks:['foo'],actions:['bar']}}};
 integr8.llm=true;integr8.auto10=true;KEY=trainingKey16;mount();await autoRisk16();assert.equal(calls,0);
 KEY='test16';mount();integr8.auto10=false;await autoRisk16();assert.equal(calls,0);
 integr8.auto10=true;await autoRisk16();assert.equal(calls,1);assert(display.innerHTML.includes('foo'));
 mount();await autoRisk16();assert.equal(calls,1);assert(display.innerHTML.includes('bar'));assert.equal(o.stage,'draft');assert(!o.plan);
 console.log('PASS · preflight, auto-consent, training lock, anonymous payload, response reused on re-render, no automatic launch');
})().catch(e=>{console.error(e);throw e})
