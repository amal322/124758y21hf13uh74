(()=>{
 const week=anRange25(7,0,'2027-01-03');
 assert.equal(week.from,'2026-12-28');
 assert.equal(week.to,'2027-01-03');
 assert.equal(week.prevTo,'2026-12-27');
 assert.equal(week.prevFrom,'2026-12-21');
 assert.equal(anRange25(7,1,week.today).from,week.prevFrom);
 assert.equal(anRange25(7,0,'2024-03-01').from,'2024-02-24');
 const rows=anSeries25(week,[
  {date:week.prevTo,amount:100},{date:week.from,amount:.10,orderId:'demo'},
  {date:week.to,amount:.20,orderId:'demo'},{date:'2027-01-04',amount:200},
  ...[10,9,8,7,6,5,4].map(n=>({date:week.from,amount:-n,category:'c'+n}))
 ]);
 assert.equal(rows.daily.length,7);
 assert.equal(rows.daily[0].income,.10);
 assert.equal(rows.daily[6].income,.30);
 assert.equal(rows.paid.get('demo'),30);
 assert.equal(rows.rank.length,5);
 assert.equal(rows.rank.at(-1)[1],1500);
 assert.equal(rows.daily.at(-1).spent,49);
 assert.equal(rows.incoming,.30);
 assert.equal(rows.outgoing,49);
 const o={id:'demo',name:'Multi-process',due:'2026-12-31',
  requirements:[{hours:5},{hours:5}],plan:{lines:[
   {target:5,collected:8,accepted:8},{target:5,collected:5,accepted:2}
  ]}};
 const partial=anOrder25(o,rows.paid,week.today);
 assert.equal(partial.hours,10);
 assert.equal(partial.paid,.30);
 assert.equal(partial.collected,13);
 assert.equal(partial.accepted,10);
 assert.equal(partial.credited,7);
 assert.equal(partial.progress,70);
 assert.equal(partial.late,true);
 assert.equal(partial.complete,false);
 o.plan.lines[1].accepted=5;
 const completed=anOrder25(o,rows.paid,week.today);
 assert.equal(completed.progress,100);
 assert.equal(completed.complete,true);
 assert.equal(completed.late,false);
 o.plan=null;
 o.due=week.today;
 assert.equal(anOrder25(o,rows.paid,week.today).soon,true);

 db={orders:[],locs:[]};
 view='home';f={...blankFilters(),aiPage24:'analytics'};
 const empty=analyticsView25();
 assert.match(empty,/платежей нет/);
 assert.match(empty,/созданные заказы/);
 assert.doesNotMatch(empty,/NaN|undefined|Infinity/);
 assert.equal(Object.keys(db).length,2);
 db.runs15=[
  {date:week.from,baseline:[{hours:13}],jobs:[{state:'done',hours:10,actual:8}]},
  {date:week.to,baseline:[{hours:6}],jobs:[{state:'done',hours:6,actual:5.5}]},
  {date:week.to,approved16:true,baseline:[{hours:100}],jobs:[]},
  {date:week.prevTo,baseline:[{hours:100}],jobs:[]}
 ];
 const shiftReport=anData25(week);
 assert.equal(shiftReport.shiftCount,2);
 assert.equal(shiftReport.shifts.baseline,19);
 assert.equal(shiftReport.shifts.fact,13.5);
 assert.equal(shiftReport.shifts.plan,16);
 db=tasksSeed25(financeSeed25(trainingPayroll21(trainingTeam20(trainingDb16()))));
 const snapshot=JSON.stringify(db),range=anRange25(30,0),report=anData25(range);
 assert.ok(report.series.incoming>0&&report.series.outgoing>0);
 assert.equal(report.current.receivedUsd,report.series.incoming);
 assert.equal(report.current.expensesUsd,report.series.outgoing);
 assert.equal(report.current.netUsd,financeTotals25(range.from,range.to).netUsd);
 assert.equal(report.current.payrollUsd,financeTotals25(range.from,range.to).payrollUsd);
 assert.equal(report.staffed+report.assignedAI,report.open);
 assert.equal(report.open,tasksRows25().filter(t=>!t.closed).length);
 assert.ok(report.overdue>0);
 assert.equal(report.rows.length,db.orders.length);
 const html=analyticsView25();
 assert.match(html,/conic-gradient/);
 assert.ok(aiHome24().includes(html));
 assert.match(html,/ex28-bars/);
 assert.doesNotMatch(html,/NaN|undefined|Infinity/);
 assert.equal(JSON.stringify(db),snapshot);
 db.orders[0].name='<x-test>';
 assert.doesNotMatch(analyticsView25(),/<x-test>/);

 const originalRender=render,originalGo=go;
 try{
  render=()=>{};
  go=(v,opt)=>({v,opt});
  analyticsAct25('an25Step','prev');
  assert.equal(f.anOffset25,1);
  analyticsAct25('an25Span','7');
  assert.equal(f.anSpan25,7);
  assert.equal(f.anOffset25,0);
  analyticsAct25('an25Filter','late');
  assert.equal(f.anFilter25,'late');
  const k=db.orders[0].id;
  const link=analyticsAct25('an25Paid',k);
  assert.equal(link.v,'finance');
  assert.equal(link.opt.finOrder25,k);
  assert.equal(link.opt.finStatus25,'income');
  assert.equal(link.opt.finFrom25,opPlus15(day(),-6));
  assert.equal(link.opt.finTo25,day());
  assert.equal(analyticsAct25('an25Order',k).opt.orderId,k);
  assert.equal(analyticsAct25('an25Jump','tasks').opt.aiPage24,'tasks')
 }finally{go=originalGo;render=originalRender}
 console.log('Analytics · periods, cash, progress, drill-downs and empty states passed')
})();
