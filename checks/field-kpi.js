(async()=>{
 let count=0;
 const eq=(a,b)=>{assert.deepStrictEqual(a,b);count++},ok=a=>{assert.ok(a);count++};
 const period='2026-12',date='2026-12-15',people=[{id:'a',name:'Илья <x>'},{id:'b',name:'Амина'},{id:'c',name:'Зоя',operator:false}];
 const fixture=(key='A',shift18=1,mode='high',members=['a','b'],delta=0)=>{
  const crew=members.map((personId,i)=>({personId,name:personId,depart:480+delta,arrive:490+delta,from:'База'}));
  const j={id:'j',siteId:'x',name:'Пекарня',state:'done',crew,mode,hours:20,actual:19.99,devices:4,setup:10,start:500+delta,end:800+delta,process:'Хлеб'};
  const r={id:key,date,orderId:'order'+key,setup25:true,baseline:[clone(j)],cfg:{shift18,late16:15},jobs:[j],events:[]};
  const push=(personId,type,min,fields={})=>r.events.push({scope:key,personId,jobId:'j',type,minute:min+delta,source:'telegram',...fields});
  for(const [i,p] of members.entries()){
   push(p,'depart',480+i);push(p,'arrive',490+i);push(p,'setupStart',492+i);push(p,'setupEnd',500-i)
  }
  push(members[0],'photo',500);push(members[0],'start',501);push(members[0],'done',800,{hours:19.99});
  return r
 };
 const one=fixture(),by=(runs,filter={})=>fieldKpi31(people,runs,period,date,filter,date,555);
 const original=JSON.stringify(one);
 const k=by([one]),[a,b]=k.rows;
 eq(k.rows.length,2);eq(k.count,1);eq(k.team,2);eq(k.timely,1);eq(k.arrivals,2);eq(k.expected,2);eq(k.complete,2);
 eq(a.setup,8);eq(b.setup,6);eq(a.active,21);eq(b.active,20);eq(a.road,10);eq(a.delta,-2);
 eq(a.visits[0].wait,2);eq(b.visits[0].after,2);eq(a.output,10);eq(b.output,9.99);eq(k.actual,19.99);eq(k.quota,20);
 eq(a.visits[0].record,299);eq(b.visits[0].sources,['Telegram']);eq(kPace31(a.visits).length,0);
 eq(JSON.stringify(one),original);
 const other=fixture('B',2,'assisted',['a'],350);
 const mixed=by([one,other]);eq(mixed.rows[0].active,341);eq(mixed.rows[1].active,20);
 eq(kPace31(mixed.rows[0].visits)[0].pace,2);eq(by([one,other],{shift:'2'}).count,1);
 eq(by([one,other],{order:one.orderId}).actual,19.99);eq(by([one],{process:'Ремонт'}).count,0);
 eq(by([{...one,approved16:true}]).count,0);eq(by([{...one,date:'2026-12-16'}]).count,0);
 const overlap=by([one,fixture('C',1,'high',['a'],10)]).rows[0];
 eq(overlap.active,31);ok(overlap.visits.every(v=>v.flags.includes('Пересечение выездов')));eq(kPace31(overlap.visits).length,0);
 const missing=clone(one);missing.events=missing.events.filter(e=>e.personId!=='b'||e.type!=='setupEnd');
 missing.events.push({...one.events.find(e=>e.personId==='b'&&e.type==='setupEnd'),scope:'foreign'});
 const gap=by([missing]);eq(gap.rows[1].setup,null);eq(gap.complete,1);eq(gap.rows[0].setup,8);
 ok(gap.rows[1].visits[0].flags.includes('Нет конца настройки'));
 const old=clone(one);delete old.setup25;old.events=old.events.filter(e=>!e.type.startsWith('setup'));
 const legacy=by([old]);eq(legacy.expected,0);eq(legacy.measured,0);eq(legacy.rows[0].active,21);
 eq(by([old,one]).rows[1].setup,6);
 const duplicate=clone(one);duplicate.events.push(duplicate.events[2]);eq(by([duplicate]).rows[0].setup,null);
 const reversed=clone(one);reversed.events[2].minute=502;eq(by([reversed]).rows[0].setup,null);
 const halted=clone(one);halted.jobs[0].state='issue';halted.events=halted.events.slice(0,3);
 halted.events.push({...halted.events[0],minute:498,type:'issue',note:'<script>bad</script>',free:4});
 const interrupt=by([halted]);eq(interrupt.actual,0);eq(interrupt.rows[0].active,18);eq(interrupt.rows[1].active,null);eq(interrupt.measured,0);
 const active=clone(halted);active.jobs[0].state='arrived';active.events.pop();
 const open=by([active]);eq(open.rows[0].active,null);eq(open.ongoing,1);ok(open.rows[0].visits[0].flags.includes('Затянулась настройка'));
 eq(open.rows[0].visits[0].elapsed,63);eq(open.rows[0].visits[0].step,'Настройка');
 const overdue=clone(one);overdue.jobs[0].crew[1].arrive=495;
 eq(by([overdue]).timely,1);eq(by([overdue]).rows[1].visits[0].arrival,1);
 eq(kMedian31([12,18,99,20,10]),18);eq(kMedian31([]),null);eq(kMedian31([2,5]),3.5);
 const sorted=hrOrdered15(k.rows,'setup',false);eq(sorted[0].person.id,'b');
 const inputs={people,runs15:[one,other,halted],orders:[{id:'orderA',name:'=SUM(1)'}]};
 view='people';db={...db,...inputs};f={...blankFilters(),hrKpi:true,hrMonth:period,hrOpen15:['a']};
 const html=peopleView10();ok(html.includes('Личная настройка'));ok(html.includes('Журнал отметок'));
 ok(!html.includes('<script>bad'));ok(html.includes('Илья &lt;x&gt;'));ok(html.includes('Темп на устройство'));
 const raw=kCsv31(kData31(people,period,date,{person:'a'}));
 ok(raw.includes("'=SUM(1)"));ok(raw.includes('Илья'));ok(!raw.includes('Амина'));
 eq(kData31(people,period,date,{state:'live'}).list.length,0);
 const demoDb=JSON.stringify(db);const demo=kData31(people,period,date,{demo:true});
 eq(demo.team,4);eq(demo.rows.find(r=>r.person.id==='sampleop0').visits[0].setup,46);eq(JSON.stringify(db),demoDb);
 ok(tgRows15().includes('Создать ссылку · Зоя'));eq(operators20().length,2);
 const originalHandler=taskBotEvent31,ops=telegramEvent15,queue=[],acks=[];
 taskBotEvent31=async e=>{queue.push(e.type);return e.type==='taskStart'};
 telegramEvent15=async e=>{queue.push(e.type);return true};
 tgStatus15=()=>{};tgWarn15=()=>{};telegramReady15=()=>true;
 api8=async(path,data)=>{
  if(path==='telegram/events')return {events:[{id:'one',scope:'work_a',type:'taskStart'},{id:'two',scope:'s',type:'depart'},{id:'three',scope:'work_a',type:'taskEnd'}]};
  eq(path,'telegram/ack');acks.push(...data.ids);return {pending:1}
 };
 await tgDrain15();eq(queue,['taskStart','depart','taskEnd']);eq(acks,['one','two']);
 taskBotEvent31=originalHandler;telegramEvent15=ops;
 console.log('PASS · '+count+' field KPI checks · per-person timing, attendance, two shifts, intersections, demo, filters, office and route inbox')
})()
