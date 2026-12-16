(()=>{
 let tests=0,msg='';
 const ok=v=>{assert.ok(v,msg);tests++},eq=(a,b)=>{assert.deepStrictEqual(a,b,msg);tests++};
 render=()=>{};toast=t=>{msg=t};view='people';KEY=trainingKey16;f=blankFilters();
 db=trainingTeam20(trainingDb16());ok(valid(db));eq(db.people.length,16);eq(operators20().length,8);
 eq(org20().departments.length,6);const html=peopleView10();
 ok(html.includes('Команда'));ok(html.includes('Без отдела'));ok(html.includes('Наргиза'));ok(html.includes('Ещё 4'));
 ok(workspaceNav13('people').includes('Новый оператор'));eq((html.match(/class="orgUnit20"/g)||[]).length,6);
 f.orgRole20='op';ok(!orgResults20().includes('Анвар'));ok(orgResults20().includes('Азиз'));
 f.orgRole20='office';ok(!orgResults20().includes('Азиз'));ok(orgResults20().includes('Анвар'));
 f.orgRole20='';f.orgQuery20='координация';ok(orgResults20().includes('Малика'));ok(!orgResults20().includes('Тимур'));
 f.orgQuery20='';orgAction20('org20Add','sam20');ok(f.newOperator20);eq(f.newDept20,'sam20');
 orgAction20('org20Add','fin20');eq(f.newOperator20,false);eq(f.newDept20,'fin20');
 orgAction20('org20List');for(const p of db.people)ok(peopleView10().includes(esc(p.name)));
 const raw=clone(db),head=org20().head;
 const syncBefore=syncOperator20;
 try{
  syncOperator20=()=>{};
  const form={id:'hrForm10',dataset:{},elements:{operator:{checked:false},position:{value:''}}};
  const title=value=>personInput20({target:{form,name:'position',value}});
  title('Оператор');ok(form.elements.operator.checked);
  title('Администратор');ok(!form.elements.operator.checked);
  title('Katta operator');ok(form.elements.operator.checked);
  form.dataset.manualRole20='1';title('Директор');ok(form.elements.operator.checked)
 }finally{syncOperator20=syncBefore}
 for(const patch of [{departmentId:'other'},{salary:-1},{photo:'javascript:alert(1)'},{photo:'data:image/svg+xml;base64,dGVzdA=='},{operator:'false'},{telegram:'<iframe>'},{portrait20:100}]){
  const unsafe=clone(raw);Object.assign(unsafe.people[0],patch);ok(!valid(unsafe))
 }
 const lead=db.people[0],profile={...lead,name:'<b>Test</b>',departmentId:'ops20'};
 eq(savePerson20(profile,lead),'');eq(org20().departments[0].lead,'');eq(org20().head,head);ok(valid(db));
 ok(!peopleView10().includes('<b>Test</b>'));ok(peopleView10().includes('&lt;b&gt;Test'));
 const newUser={...clone(db.people.at(-1)),id:'office_test',name:'HR',operator:false,departmentId:'hr20',salary:900,pay:{'2026-12':{salary:900,collected:0,accepted:0,rate:null,bonus:null}}};
 f.hrNew=true;eq(savePerson20(newUser),'');eq(operators20().length,8);
 eq(payroll20(newUser,'2026-12').total,900);eq(payroll20(newUser,'2027-01').total,900);eq(payroll20(newUser,'2026-11'),null);
 db=normalize(JSON.parse(localStorage.getItem(KEY)));ok(valid(db));eq(db.people.length,17);
 view='planning';f={...blankFilters(),orderId:'train16_main'};opDraft15=null;const t=currentShift16();eq(t.r.hours,218);
 for(const job of t.r.jobs)for(const leg of job.crew)ok(operators20().some(p=>p.id===leg.personId));
 ok(confirmShift16(t));view='people';f=blankFilters();const booked=db.people.find(p=>p.id===t.r.jobs[0].crew[0].personId);
 ok(savePerson20({...booked,operator:false},booked));ok(savePerson20({...booked,paused:true},booked));ok(operator20(db.people.find(p=>p.id===booked.id)));
 const dept=clone(org20());dept.departments=dept.departments.filter(d=>d.id!=='sam20');
 eq(saveOrg20(dept),'');eq(db.people.length,17);ok(valid(db));ok(!db.people.some(p=>p.departmentId==='sam20'));eq(capacityRuns16().length,1);
 db=trainingDb16();f=blankFilters();eq(operators20().length,8);eq(deptId20(db.people[0]),'field20');ok(!db.org20);
 const old=db.people[0];eq(savePerson20({...old,position:'Оператор',operator:true,departmentId:'field20'},old),'');
 ok(valid(db));eq(db.people.filter(p=>p.departmentId==='field20').length,8);ok(db.people.every(p=>p.dispatch));
 db=normalize(clone(SEED));eq(db.people.length,0);eq(org20().departments.length,0);ok(peopleView10().includes('Добавить руководителя'));
 console.log('PASS · '+tests+' HR checks · chart, departments, eligibility, assignments, pay, isolation, legacy import')
})();
