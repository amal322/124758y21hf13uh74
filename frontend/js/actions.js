function newLocGroup(k){let dir=view==='map'&&mapCity?{...mapCity}:{};if(k){if(prefs.group==='agent')dir.agent=k;else if(prefs.group==='city')[dir.country,dir.city]=JSON.parse(k)}
if((dir.country||f.country)&&!f.agent&&!dir.agent){let fit=db.agents.filter(a=>a.country===(dir.country||f.country));if(fit.length===1)dir.agent=fit[0].id}
storeLoc('',dir)}
function confirmClose(){leave5()}
function toCSV(){
 let v=[['ID','Локация','Статус','Страна','Город','Адрес','Агент','Вместимость','Базовая ставка USD/ч','Категории L1 / L2 и ставки USD/ч','Среда','Часы работы','Широта','Долгота','GPS','Ответственный на локации','Телефон на локации','Должность','Дополнительный телефон','Почта','Telegram','Область','Район','Улица','Дом','Корпус или офис','Подъезд','Этаж','Индекс','Ориентир','Юридическое соглашение','Меморандум','Номер меморандума','Дата подписания','Начало действия','Действует до','Право на сбор','Проверил','Дата проверки','Оригинал документа','Процессы','Юрлицо','Заметки','Контекст','Гипотезы для проверки','Рыночный уровень','Класс партнёра','Часов на устройство за смену','Процессы и работники по L2','Часов работников за смену','Размер помещения','Наших операторов на выезд','Класс партнёра по L2'],...filtered().map(l=>{
 const shown=modeSite19(l),leaf=displayMode19(shown);
 return [l.id,l.name,statusNames[l.status],countryName(l.country),l.city,l.address,aname(l.agent),l.cap,l.rate,l.cats.map(i=>TAX[i].join(' / ')+' · '+priceFor(l,i)).join(' | '),l.io,l.hours,l.lat,l.lng,gpsLabel(l),l.contact,l.phone,l.role,l.extraPhone,l.email,l.telegram,l.region,l.district,l.street,l.house,l.unit,l.entrance,l.floor,l.postcode,l.landmark,agreement5(l),memoNames[memoState(l)],l.memo?.num,l.memo?.signed,l.memo?.start,l.memo?.until,permitNames[permitState(l)],l.memo?.reviewer,l.memo?.checked,l.memo?.ref,l.task,l.org,l.note,l.context,contextIdeas(l).join(" | "),levelLabel9(l),modeLabel11(shown),leaf==='mixed'?null:collection19(shown,leaf)?.hours,processCSV12(l),processCapacity12(l),siteSize13(l),siteCrew13(l),l.cats.map(i=>TAX[i][1]+' · '+modeText11(l,i)).join(' | ')]
 })];
 let csvCell=x=>'"'+(typeof x==='string'&&/^\s*[+\-=@]/.test(x)?"'":'')+String(x??'').replaceAll('"','""')+'"';
 download('EGOX-locations-'+day()+'.csv','text/csv;charset=utf-8','\ufeff'+v.map(a=>a.map(csvCell).join(';')).join('\r\n'));closeFloat();toast('Выгружено · '+sites(v.length-1))
}
function openMapFor(key){
 track();if(!['list','cats','map'].includes(view)||!filtered().some(l=>l.id===key))f=blankFilters();
 view='map';globePosition=null;mapFocus=key;picked=null;closeFloat();groupRows=null;checked.clear();render()
}
function act(a,k='',el){
 if(a==='toggleNav'&&(!fly||fly==='popover')){
  if(fly==='popover')closeFloat();
  return toggleNav29()
 }
 if(a==='appearance27'){if(fly==='popover')closeFloat();return window.EgoxUI.open(el)}
 if(a.startsWith('ai24'))return aiAct24(a,k,el);
 if(a.startsWith('home25'))return homeAct25(a,k,el);
 if(a.startsWith('an25'))return analyticsAct25(a,k,el);
 if(a.startsWith('task25'))return tasksAct25(a,k,el);
 if(a.startsWith('fin25'))return financeAct25(a,k,el);
 if(onServer23&&a.startsWith('ws23'))return storageAction23(a,k,el);
 if(a.startsWith('fin24'))return finAct24(a,k,el);
 if(a.startsWith('access24'))return accessAct24(a,k,el);
 if(a==='sync24Run'){closeFloat();return wsSync24()}
 if(a.startsWith('bot29'))return botAct29(a,k,el);
 if(a.startsWith('fact30'))return factAct30(a,k,el);
 if(a==='shell13Fold')return foldNav13(k==='open');
 if(a==='collapse')return toggleGroup13(k,el);
 if(a==='side12Fold')return foldSidebar12(k,el);
 if(a==='resumeDraft12'&&activeDraft12()===k)return;
 if(fly==='order'&&a==='deleteDraft12')return removeDraft12(k);
 if(fly==='order'&&a==='ordLivePark12')return leaveEditor12(null,true);
 if(fly==='order'&&a==='ordLiveWork12')return chooseWork12(k,el);
 if(!fly&&intakeShown9()&&$('#launch9')&&recentTimer12){clearTimeout(recentTimer12);recentTimer12=null;writeIntake12()}
 if(fly==='order'&&a==='ordLiveAllCountries')return setOrderCountry11('');
 if(fly==='order'&&a.startsWith('ordLive'))return orderAct(a,k,el);
 if(!fly&&connGuard13(a,k,el))return;
 if(!fly&&contractsGuard10(a,k,el))return;
 if(!fly&&opGuard15(a,k,el))return;
 if(!fly&&lifeGuard8(a,k,el))return;
 if(!fly&&peopleGuard10(a,k,el))return;
 if(!fly&&pageGuard9(a,k,el))return;
 if(!fly&&custGuard9(a,k,el))return;
 if(!fly&&rateGuard5(()=>act(a,k,el)))return;
 if(fly&&fly!=='popover'&&a!=='dismiss'&&(!el||!menu.contains(el))){
  if(fly==='filter'&&a==='filters')return closeFloat();
  return leave5(()=>act(a,k,el))
 }
 if(fly==='popover'&&(!el||!menu.contains(el))){
  const toggle=inlineAnchor5===el;
  closeFloat();if(toggle)return
 }
 if(fly==='popover'&&['rate','assign','changeStatus'].includes(a)){el=inlineAnchor5||el;closeFloat()}
 if(!fly&&a!=='rate')closeInlineRate(false);
 if(!fly)clearCheck5();
 if(a==='resumeDraft12')return restoreDraft12(k);
 if(a==='deleteDraft12')return removeDraft12(k);
 if(a.startsWith('conn13'))return connectorAct13(a,k,el);
 if(a==='events13')return go('history',{eventType:k});
 if(a==='focus13')return $('#plSearch11')?.focus();
 if(nav4Action(a,k,el))return;
 if(a.startsWith('night17'))return nightAction17(a,k,el);
 if(a.startsWith('incident17'))return incidentAction17(a,k,el);
 if(a.startsWith('rv22'))return rvAction22(a,k,el);
 if(a.startsWith('rv17'))return reviewsAction17(a,k,el);
 if(a.startsWith('shift18'))return shiftAction18(a,k,el);
 if(a.startsWith('flow16'))return flowAction16(a,k,el);
 if(a.startsWith('edit16'))return editAction16(a,k,el);
 if(trainingMode16()&&a==='ctxRun')return toast('В учебной базе запросы к модели отключены.');
 if(a.startsWith('logic15'))return logicAction15(a,k,el);
 if(a.startsWith('daily15'))return dailyAction15(a,k,el);
 if(a.startsWith('advice15'))return adviceAction15(a,k,el);
 if(a.startsWith('feas15')||a==='ordLifeReview'||a==='ordRegReview')return feasAction15(a,k,el);
 if(a.startsWith('op15'))return opAction15(a,k,el);
 if(a.startsWith('pl11'))return plannerAct11(a,k);
 if(a.startsWith('ct10'))return contractsAct10(a,k,el);
 if(a.startsWith('py21'))return pyAct21(a,k);
 if(a.startsWith('org20'))return orgAction20(a,k,el);
 if(a.startsWith('dept20'))return deptAction20(a,k,el);
 if(a.startsWith('hr10'))return peopleAct10(a,k,el);
 if(a==='custNew'&&(view!=='orders'||f.ordersPage!=='customers')){go('orders',{ordersPage:'customers',custNew:true});$('#customerForm9 input')?.focus();return}
 if(a==='ordLocalReset10')return localOrderFilter10(true);
 if(a==='pageSuggest10')return suggestBrief10();
 if(a.startsWith('ctx'))return ctxAction(a,k,el);
 if(a.startsWith('tier'))return tierAct9(a,k,el);
 if(a==='custList')return go('orders',{ordersPage:'customers'});
 if(a.startsWith('cust'))return custAct9(a,k,el);
 if(a.startsWith('page'))return pageAct9(a,k,el);
 if(a.startsWith('ord'))return orderAct(a,k,el);
 if(a.startsWith('memo'))return memoAction(a,k,el);
 if(a.startsWith('flt'))return filterAction(a,k,el);
 if(/^ap[A-Z]/.test(a))return apAct(a,k,el);
 switch(a){
 case 'gpsFilter':go(view,{gps:f.gps==='exact'?'':'exact'},true);break;
 case 'rate':rateForm(k==='all'?[...checked]:[k],el);break;
 case 'togglePicker':togglePicker();break;
 case 'editGPS':storeLoc(k,{},true);break;
 case 'changeStatus':chooseStatus(k,el);break;
 case 'applyStatus':applyStatus(k);break;
 case 'tab':if(+k===activeTab)return;tabSave();activeTab=+k;restore(tabs.find(t=>t.id===+k).state);break;
 case 'closeTab':if(tabs.length===1)return;let i=tabs.findIndex(t=>t.id===+k);tabs.splice(i,1);if(activeTab===+k){let t=tabs[Math.max(i-1,0)];activeTab=t.id;restore(t.state)}else render();break;
 case 'newTab':tabSave();let tab={id:tabID++,state:{...snapshot(),view:'search',f:blankFilters(),picked:null,searchType:'all',mapFocus:''}};tabs.push(tab);activeTab=tab.id;restore(tab.state);$('#globq')?.focus();break;
 case 'back':if(back.length){forward.push(snapshot());restore(back.pop())}break;
 case 'forward':if(forward.length){back.push(snapshot());restore(forward.pop())}break;
 case 'toggleNav':return toggleNav29();
 
 case 'tools':menuTools(el);break;
 case 'create':pop(el,choice('newLoc','','Новая локация','map-pin-plus')+choice('newAgent','','Новый агент','user-round-plus'));break;
 case 'more':pop(el,choice('csv','','Выгрузить список в CSV','file-spreadsheet')+choice('data','','Управление данными','database'));break;
 case 'go':go(k,k==='home'&&el?.dataset?.home24?aiPatch24(el.dataset.home24):{},(['map','cats'].includes(k)||k==='list'&&view!=='list')&&['list','map','cats'].includes(view));break;
 case 'goKeep':go(k,{},true);break;
 case 'region':{const keep=['map','cats','list'].includes(view);go(keep?view:'list',{country:k,city:'',district:'',agent:''},keep);break}
 case 'city':let [country,city]=JSON.parse(k);go(['map','cats'].includes(view)?view:'list',{country,city,district:'',agent:f.agent&&portfolio(f.agent).some(l=>l.country===country&&l.city===city)?f.agent:''},['map','cats','list'].includes(view));break;
 case 'byAgent':{
 const samePlace=(f.country||f.city)&&portfolio(k).some(l=>(!f.country||l.country===f.country)&&(!f.city||l.city===f.city));
 go(['map','cats'].includes(view)?view:'list',{agent:k,...(samePlace?{country:f.country,city:f.city}:{country:'',city:'',district:''})},['map','cats','list'].includes(view));break}
 case 'agentMode':go(k?'list':'agents',{agent:k});break;
 case 'agentMap':go('map',{agent:k});break;
 case 'agentCats':go('cats',{agent:k});break;
 case 'byL1':go('list',envPatch14(envAll14(k)),true);break;
 case 'byL2':go('list',{...envPatch14([+k]),q:''},view==='cats');break;
 case 'ownCat':go('list',envPatch14([+k]));break;

 case 'loc':case 'agent':closeFloat();setPick(a,k);break;
 case 'closePick':closeDetail();break;
 case 'pill':go(view,{status:k},true);break;
 case 'clear':go(view);break;
 case 'display':{let anchor=$('.barButtons [data-act="display"]');if(anchor)showAppearance(anchor);break}break;
 case 'filters':quickFilter(el);break;
 case 'query':return ctxSearch(k);
 case 'stype':searchType=k;render();$('#globq').focus();break;
 case 'sort':prefs.sort=prefs.sort===k?'default':k;savePrefs();render(true);break;
 case 'uncheck':checked.clear();render();break;
 case 'rowmenu':pop(el,choice('loc',k,'Карточка','panel-right')+choice('editLoc',k,'Изменить','pencil')+choice('ctxOpen',k,'Контекст локации','scan-text')+choice('assign',k,'Сменить агента','user-round')+choice('changeStatus',k,'Статус','circle-check')+choice('rate',k,'Стоимость часа','dollar-sign')+choice('editGPS',k,'Указать точку','map-pin')+(findLoc(k).lat!=null?choice('openMap',k,'Показать на карте','map'):'') +'<hr>'+choice('memoOpen',k,'Меморандум','file-text')+choice('editContact',k,'Контакты на локации','phone'));break;
 case 'newLoc':newLocGroup(k);break;
 case 'newForAgent':storeLoc('',{agent:k,country:ag(k).country,city:''});break;
 case 'editContact':storeLoc(k,{},'contacts');break;
 case 'editAddress':storeLoc(k,{},'address');break;
 case 'modeEdit11':return modeEdit11(k,el);
 case 'editRoom13':return roomEditor13(k,el);
 case 'editProcesses12':return storeLoc(k,{},'process');
 case 'addProcess12':case 'removeProcess12':return processChange12(a,el);
 case 'editLoc':storeLoc(k);break;
 case 'editAgent':storeAgent(k);break;
 case 'newAgent':storeAgent();break;
 case 'assign':selectAgent5(el,[k]);break;
 case 'applyAgent5':applyAgent5(k);break;
 case 'assignMany':selectAgent5(el,[...checked]);break;
 case 'selectForAgent':assignTo([],k);break;
 case 'dropCat':if(processInUse12(+k))return;edit.cats=edit.cats.filter(i=>i!==+k);inForm=true;catFields();ctxUpdateInputs({name:'catChild'});ctxPromptSync();break;
 case 'openMap':openMapFor(k);break;
 case 'showpin':openPin5(k);break;
 case 'mapScope14':return changeScope14(k);
 case 'endGroup14':groupRows=null;maplist(filtered());break;
 case 'resetGroup':case 'fit':mapCity=null;mapFocus='';groupRows=null;mapobj?.fit();maplist(filtered());break;
 case 'dismiss':confirmClose();break;
 case 'data':dataDialog();break;
 case 'csv':toCSV();break;
 case 'export':download('EGOX-Operations-'+day()+'.json','application/json',JSON.stringify(db,null,2));closeFloat();break;
 case 'import':$('#backup').dataset.scope=k;$('#backup').click();break
 }
}
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-act]');
 if(e.target.closest('.check5'))return;
 if(!fly&&e.target.matches('[name=check],#allcheck')&&rateGuard5(()=>e.target.click())){e.preventDefault();return}
 if(fly&&fly!=='popover'&&e.target.matches('[name=check],#allcheck')){e.preventDefault();const target=e.target;return leave5(()=>setTimeout(()=>target.click(),0))}
 if(fly==='popover'&&!menu.contains(e.target)&&!el){closeFloat();return}
 if(!el||e.target.matches('input,textarea,select')||e.target.closest('a'))return;
 act(el.dataset.act,el.dataset.key||'',el)
});
document.addEventListener('input',e=>{
 let x=e.target;if(x.id==='aiText24')return aiInput24(x);if(menu.contains(x)&&fly!=='popover'){clearCheck5();inForm=['loc','agent','rate','order','assign','memo','context','owner9'].includes(fly);if($('.err'))$('.err').hidden=true}
 if(['loc','context'].includes(fly)){ctxUpdateInputs(x);if(['name','task','context'].includes(x.name))ctxPromptSync()}
 intakeInput8(x);orderInput7(x);custInput9(x);pageInput9(x);workspaceInput9(x);if(fly==='order'||x.form?.id==='launch9')scheduleDraft12();filterInput(x);if(fly==='memo')memoInput(x);
 if(fly==='loc'&&/^pr(Staff|Hours)12_/.test(x.name))processRecalc12();
 if(fly==='loc'&&x.name?.startsWith('r_'))edit.rates[x.name.slice(2)]=x.value;
 if(fly==='loc'&&['gps','city',...addressFields].includes(x.name))$('[name=exact]',menu).checked=false;
 if(['loc','rate'].includes(fly)&&x.name==='rate')$$('.priceEdit input',menu).forEach(y=>y.placeholder=x.value||'3');
 if(x.id==='globq'){f.q=x.value;$('#results').innerHTML=searchHits();tabSave()}
 if(x.id==='pickSearch'&&fly==='order')return orderSiteSearch11();
 if(x.id==='pickSearch')$$('.transfer').forEach(el=>el.hidden=!fold(el.textContent).includes(fold(x.value)))
});
document.addEventListener('change',async e=>{
 let x=e.target,field=x.name;
 if(fly==='popover'&&x.name?.startsWith('ap_'))return apChange(x);
 filterChange(x);
 if(fly==='order'){orderChange(x);scheduleDraft12()}
 if(x.id==='launchFile9')return acceptLaunchFile9(x.files?.[0]);
 if(x.id==='file8'||x.id==='slackFile8')await readIntakeFile8(x);
 if(field==='check'){if(x.checked)checked.add(x.value);else checked.delete(x.value);render()}
 if(x.id==='allcheck'){checked=x.checked?new Set(filtered().map(l=>l.id)):new Set;render()}
 if(fly==='loc'){
  if(field==='status')$('.statusHelp5',menu).innerHTML=statusHelp5(x.value);
  if(field==='catParent')catFields();
  if(field==='catChild'&&x.value!==''){edit.cats.push(+x.value);catFields();ctxUpdateInputs(x);ctxPromptSync()}
  if(field==='country'){
    if(picker)togglePicker();let form=$('#modal'),current=ag(form.elements.agent.value);if(current&&current.country!==x.value)form.elements.agent.value='';
    if(!form.elements.agent.value){let fit=db.agents.filter(a=>a.country===x.value);if(fit.length===1)form.elements.agent.value=fit[0].id}form.elements.city.value='';form.elements.gps.value='';form.elements.exact.checked=false;clearLocationAddress(form);
    $('#towns').innerHTML=opts(uniq(db.locs.filter(l=>l.country===x.value).map(l=>l.city)));
  }
  if(field==='gps'&&picker){let xy=gpsInput(x.value.trim());if(xy)picker.show(...xy)}
  if(field==='city'&&picker&&!$('[name=gps]').value){togglePicker();togglePicker()}
 }
 if(x.id==='backup'&&x.files.length){
  let imported,notes23={entries:{}};
  try{
   const value=JSON.parse(await x.files[0].text());
   if(value?.format==='egox-17'){
    if(!onServer23)throw Error();
    const unpacked=validated23(value,value.scope);imported=unpacked.db;notes23=unpacked.reviews
   }else imported=normalize(value);
   if(!valid(imported))throw Error()
  }catch{toast('Файл не соответствует формату EGOX');x.value='';return}
  x.value='';
  if(!!imported.training16!==trainingMode16())return toast('Копии с учебными данными нельзя загружать в EGOX. Выберите другую копию.');
  if(x.dataset?.scope==='registry'){
   const next=syncRegistry7(db,imported);
   if(!valid(next))return toast('Проверьте связи между локациями и агентами в копии.');
   const overlaps=imported.locs.filter(l=>findLoc(l.id)).length;
   askInline('В копии '+sites(imported.locs.length)+' и '+count(imported.agents.length,'агент','агента','агентов')+'. Записи с тем же ID будут заменены. Совпадений по локациям — '+overlaps+'. Текущие заказы сохранятся, подбор обновится.','Обновить',()=>{
    db=next;readError=false;globePosition=null;mapFocus='';picked=null;groupRows=null;commit('Локации и агенты обновлены',true)
   },'replace');return
  }
  if(onServer23)return askInline('Заменить текущие записи и решения Reviews? В копии '+sites(imported.locs.length)+' и '+count(imported.orders.length,'заказ','заказа','заказов')+'. Если в копии нет решений Reviews, история решений очистится. Текущую версию можно вернуть через историю.','Заменить базу',()=>replace23({db:imported,reviews:notes23}),'restore');
  askInline('Все текущие записи будут заменены. В копии '+sites(imported.locs.length)+', '+count(imported.orders.length,'заказ','заказа','заказов')+' и '+count(imported.agents.length,'агент','агента','агентов')+'. Восстановить прежние данные можно только из отдельной копии.','Заменить базу',()=>{
  if(recentTimer12)clearTimeout(recentTimer12);blankIntake9();liveScopes15.clear();opSyncErrors15.clear();db=imported;globePosition=null;readError=false;closeFloat();f=blankFilters();picked=null;mapFocus='';groupRows=null;view='orders';activeTab=0;checked.clear();tabs=[{id:0,state:snapshot()}];back=[];forward=[];commit('Копия загружена',true)},'restore')
 }
});
document.addEventListener('submit',e=>{
 if(e.target.id==='slackSetup8'||e.target.id==='modelSetup8'){e.preventDefault();return connectSubmit8(e.target)}
 if(e.target.id==='customerForm9'){e.preventDefault();return custSubmit9(e.target)}
 if(e.target.id==='launch9'){e.preventDefault();return act('ordParse9')}
 if(e.target.id!=='modal')return;e.preventDefault();let data=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]));
 switch(fly){
 case 'agent':return saveAgent(data);
 case 'loc':return saveLocation(data);
 case 'assign':return assignSubmit(data);
 case 'order':return orderSubmit(data);
 case 'owner9':return changeOwner9(data);
 case 'rate':return rateSubmit(data);
 case 'filter':return filterSubmit(data);
 case 'memo':return memoSubmit(data);
 case 'context':return ctxSubmit(data);
 case 'wsImport24':return wsApply24();
 case 'sync24':closeFloat();return wsSync24({confirm:true});
 case 'access24':return accessSubmit24(data);
 }
});
document.addEventListener('keydown',e=>{
 if(e.target.closest('dialog[open]'))return;
 if(aiKeys24(e))return;
 if(e.key==='Escape'&&e.target.closest('.s5search'))return;
 if(e.key==='Escape'){e.preventDefault();if(e.repeat||clearCheck5()||(!fly&&dismissRate12()))return;if(fly)confirmClose();else if(mobileNav){mobileNav=false;layoutNav29()}else if(picked)closeDetail();else if(checked.size){checked.clear();render()}else if(view==='search')back.length?act('back'):go('map');return}
 if(fly&&fly!=='popover')return;
 if((e.metaKey||e.ctrlKey)&&e.key==='k'&&$('#siteQuery')){e.preventDefault();act('query');return}
 if(e.target.matches('input,textarea,select')||e.target.closest('#atlas,#pickmap'))return;
 if(e.target.matches('.locrow')&&['Enter',' '].includes(e.key)){e.preventDefault();act('loc',e.target.dataset.key,e.target);return}
 if(((e.metaKey||e.ctrlKey)&&e.key==='k')||e.key==='/'){e.preventDefault();if($('#siteQuery'))act('query');else act('go','search')}
 else if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&e.code==='KeyC'){e.preventDefault();if(['list','map','agents','cats'].includes(view))act(view==='agents'?'newAgent':'newLoc');else if(view==='orders'&&f.ordersPage==='customers')act('custNew');else if(view==='orders'&&!f.orderId)act('ordNew')}
});
