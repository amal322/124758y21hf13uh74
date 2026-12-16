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
  for(const item of ['Обзор','По дням','По часам','Сценарии','Калькулятор','Класс партнёра','из «Локаций»'])ok(html.includes(item),item);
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
 // No phantom output, labor, travel or fixed cost for an impossible window.
 const short={...original.base,start18:480,shiftHours17:.01,shifts:2,next18:900,length18:6,
  crew:1,fixed:2,goal:0,km:3,kmRate:1,wage:1,paid:6};
 const limited=simProject17(original,short);
 eq(limited.periods[0].active,0);eq(limited.periods[0].first,0);ok(limited.periods[1].active>0);
 eq(limited.days,limited.shifts);eq(limited.fixed,limited.shifts*2);eq(limited.pay,limited.shifts*6);eq(limited.travel,limited.shifts*3);
 ok(simProject17(original,{...short,shifts:1}).error);
 ok(!simProject17(original,{...original.base,addCrew17:50000,addFleet17:50000}).error);
 // Evening venues can be unavailable even when the larger AM shift fits.
 const closed={...original,catalog19:[original.catalog19[0],original.catalog19[0].map(()=>[])]};
 const result=simProject17(closed,{...short,shiftHours17:6,crew:4,length18:3,devices:4});
 eq(result.periods[0].gap,0);ok(result.periods[1].gap>0);eq(result.gap,result.periods[1].gap);
 ok(simSupply17(closed,short,result).includes('Не хватает ≈'));
 const missingPrice=simProject17(original,{...original.base,site:null});
 eq(missingPrice.dayRate,profile.dayRate);eq(missingPrice.site,null);eq(missingPrice.total,null);eq(missingPrice.costPer,null);
 ok(simExpenses17(missingPrice).includes('Укажите ставку площадки'));
 ok(simIssue15({...original.base,site:NaN}));
 const l=findLoc('samsa'),cat=l.cats[0],second=ctx.o.requirements[1].l2;
 l.cats.push(second);l.memo.site=memoSite(l);
 // Exactly five hours was previously included in the operational high band.
 // Keep the old shift executable without labeling its partner A.
 const site=(collectionMode,collectionHours)=>readMode11({collectionMode,collectionHours});
 for(const [hours,key,letter] of [['5,01','high','A'],['4.99','short','B'],['5','boundary','Без класса']]){
  const loc={...site('unknown',hours),cats:[cat]};
  eq(partnerClass28(loc,cat),key);
  ok(modeLabel11(loc,cat).startsWith(letter+' · '));
  ok(matchesCat(loc,cat,{mode:key}));
  ok(!matchesCat(loc,cat,{mode:key==='high'?'short':'high'}));
  ok(mobileMode17(modeKey11(loc,cat)));
  ok(modeRow19(loc).includes('value="'+key+'" selected'));
  const supervised=site('assisted',hours);
  ok(modeLabel11(supervised).startsWith('C · '));
  ok(!mobileMode17(modeKey11(supervised)));
 }
 eq(site('unknown',''),{});
 ok(site('short','5.01').error);ok(site('high','4.99').error);
 ok(site('boundary','6').error);ok(site('unknown','24.01').error);
 eq(partnerClass28(site('high','')),'high');
 eq(partnerClass28(site('short','')),'short');
 ok(!modeRow19({}).includes('disabled'));
 ok(modeFields11(l).includes('Класс партнёра'));
 ok(!modeFields11(l).includes('Режим сбора'));
 ok(direct.includes('Без класса · ровно 5 ч'));
 const control=value=>({value,addEventListener(type,fn){this[type]=value=>{this.value=value;fn({target:this})}},setAttribute(){}});
 const input=control(''),pick=control('unknown'),hint={classList:{toggle(){}}};
 bindModeRow19({querySelector(){return hint}},pick,input,true);
 input.input('5');eq(pick.value,'boundary');
 input.input('5,01');eq(pick.value,'high');
 input.input('4,99');eq(pick.value,'short');
 pick.change('assisted');input.input('5');eq(pick.value,'assisted');
 pick.change('unknown');eq(input.value,'');ok(!input.disabled);
 pick.change('boundary');eq(input.value,'5');
 pick.change('high');eq(input.value,'');
 input.input('5');input.input('');eq(pick.value,'unknown');
 const form={collectionMode:'high',collectionHours:'5',['collectionMode_'+second]:'assisted',['collectionHours_'+second]:'3'};
 applyModes19(l,readModes19(form,l.cats,l));
 eq(modeKey11(l,cat),'high');eq(modeKey11(l,second),'assisted');
 eq(partnerClass28(l,cat),'boundary');eq(partnerClass28(l,second),'assisted');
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
 ok(partnerJob28(ctx.r.jobs.find(x=>x.siteId===l.id)).includes('ровно 5 ч'));
 form['collectionMode_'+cat]='inherit';applyModes19(l,readModes19(form,l.cats,l));
 eq(modeKey11(l,cat),'high');eq(modeKey11(l,second),'assisted');
 ok(!logicPage15().includes('name="mix17"'));ok(!logicPage15().includes('name="duty17"'));
 console.log('PASS',n,'checks · simulator navigation, category modes, inherited defaults, archived scenarios and dispatch');
})();
