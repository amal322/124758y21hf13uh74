(()=>{
 let n=0;
 const ok=(x,m)=>{assert.ok(x,m);n++},eq=(a,b)=>{assert.deepStrictEqual(a,b);n++};
 render=()=>{};toast=()=>{};view='planning';KEY=trainingKey16;db=trainingDb16();
 f={...blankFilters(),orderId:'train16_main'};storable=true;opDraft15=null;
 const plan=planner11(),tabs=plan.split('class="opBar15">')[1].split('</div>')[0];
 for(const item of ['Гант','Маршруты','Канбан','План / факт','Резерв','Заказ'])ok(tabs.includes(item),item);
 for(const item of ['Правки','Локации и команда','Reviews','data-key="edit"'])ok(!tabs.includes(item),item);
 ok(opSide15().includes('Reviews'));
 opAction15('op15Tab','settings');ok(planner11().includes('Назначить на локации'));
 opAction15('op15Tab','edit');ok(planner11().includes('id="edit16Pane"'));
 opAction15('op15Tab','board');opAction15('op15Tab','scenario');
 function simPage(){
  const html=planner11();
  for(const item of ['Обзор','По дням','По часам','Сценарии','Калькулятор','Формат сбора','из «Локаций»'])ok(html.includes(item),item);
  for(const item of ['class="opBar15"','class="opTab15"','data-act="op15Tab"','data-act="rv17Open"','name="mix17"','name="duty17"','name="collectionMode"','80/20'])ok(!html.includes(item),item);
  return html
 }
 const direct=simPage();ok(direct.includes('op15BackSim'));
 ok(direct.includes(esc(findLoc('samsa').name)+' · до 5 ч/устр.'));
 ok(!planSide11().includes('class="navline sel" data-act="ordToPlan"'));
 opAction15('op15BackSim');eq(f.opTab,'board');
 f.opTab='scenario';f.simOrigin19='picker';ok(simPage().includes('data-act="op15Sim"'));
 f={...blankFilters(),opDemo:true,opTab:'scenario'};opDraft15=null;simPage();
 f={...blankFilters(),orderId:'train16_main'};opDraft15=null;
 const ctx=currentShift16(),original=simBuild15(ctx.o,ctx.r);
 const profile=simProject17(original,original.base);
 eq(profile.daily.auto,34);eq(profile.daily.supervised,16);
 eq(simProject17(original,{...original.base,mix17:100,duty17:1}).daily,profile.daily);
 const l=findLoc('samsa'),cat=l.cats[0],second=ctx.o.requirements[1].l2;
 l.cats.push(second);l.memo.site=memoSite(l);
 const form={collectionMode:'high',collectionHours:'5',['collectionMode_'+second]:'assisted',['collectionHours_'+second]:'3'};
 applyModes19(l,readModes19(form,l.cats,l));
 eq(modeKey11(l,cat),'high');eq(modeKey11(l,second),'assisted');
 eq(collection19(l,second).hours,3);ok(validMode11(l));
 eq(simProject17(simBuild15(ctx.o,ctx.r),original.base).daily,profile.daily);
 form['collectionMode_'+cat]='assisted';form['collectionHours_'+cat]='5';
 applyModes19(l,readModes19(form,l.cats,l));
 const options=dispatchCandidates15(ctx.o,0,ctx.r.date,null,ctx.r.cfg);
 ok(options.filter(x=>x.l.id===l.id).some(x=>x.mode==='assisted'));
 const model=simBuild15(ctx.o,ctx.r),newPlan=simProject17(model,model.base);
 ok(newPlan.daily.supervised>profile.daily.supervised);
 eq(newPlan.formats.items.find(x=>x.id===l.id).mode,'assisted');
 eq(ctx.r.jobs.find(x=>x.siteId===l.id).mode,'high');
 form['collectionMode_'+cat]='inherit';applyModes19(l,readModes19(form,l.cats,l));
 eq(modeKey11(l,cat),'high');eq(modeKey11(l,second),'assisted');
 ok(!logicPage15().includes('name="mix17"'));ok(!logicPage15().includes('name="duty17"'));
 console.log('PASS',n,'checks · simulator navigation, category modes, inherited defaults, archived scenarios and dispatch');
})();
