(async()=>{
 KEY=trainingKey16;db=tasksSeed25(trainingPayroll21(trainingTeam20(trainingDb16())));
 view='home';f={...blankFilters(),aiPage24:'tasks'};
 const eq=assert.strictEqual;
 let modal,notice,closed;
 taskPopup25=(title,html,cta,save,create)=>{modal={html,save,create}};
 taskSave25=text=>{notice=text};
 taskSet25=patch=>{f.tasks25={...taskOpts25(),...patch}};
 const store=db.tasks25.rows,prev=store.length;
 taskOpen25('','work');
 assert.ok(modal.create);
 for(const k of ['assignee','title','notes','stage','priority','orderId','reviewer','tags28','module28','link28','start','due','type'])
  eq(modal.html.split('name="'+k+'"').length,2);
 assert.match(modal.html,/value="work" selected/);
 assert.match(modal.html,/data-next28="next"/);
 const data={title:'Встреча',assignee:'p:'+db.people[0].id,stage:'work',priority:'high',type:taskKinds25[1],notes:'',start:day(),
  due:opPlus15(day(),2),orderId:'',reviewer:'',tags28:'тестовая метка, <b>',module28:'ops',link28:''};
 const submit=(d,mode)=>{notice='';closed=false;modal.save(d,()=>{closed=true},msg=>{notice=msg},null,mode)};
 for(const link28 of ['javascript:alert(1)','https://name:pass@example.org','//example.org','https://']){
  submit({...data,link28});eq(closed,false);eq(store.length,prev)
 }
 submit({...data,due:opPlus15(day(),-1)});eq(closed,false);
 submit({...data,assignee:''});eq(closed,false);
 submit({...data,link28:'https://example.org/file.pdf'},'open');
 eq(store.length,prev+1);eq(closed,true);eq(modal.create,false);
 eq(store[0].module28,'ops');eq(store[0].tags28,data.tags28);
 assert.match(modal.html,/&lt;b&gt;/);assert.match(modal.html,/rel="noopener noreferrer"/);
 eq(taskFilter25(tasksRows25(),{q:'тестовая метка'}).length,1);
 assert.ok(tasksValid25(db));
 taskOpen25();submit({...data,assignee:'a:plan',stage:'new'},'next');eq(closed,true);eq(modal.create,true);
 eq(store[0].kind,'ai');eq(store[0].module28,'plan');eq(store[0].key,'plan');
 assert.ok(tasksValid25(db));
 console.log('Task composer, assignment, dates, labels, links and split submit OK')
})()
