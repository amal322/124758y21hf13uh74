// Change only the grid when opening the sidebar. Replacing the document
// here would also discard uploads, selections and the signed-in Money iframe.
function compactShell29(){
 return view==='finance'||view==='search'?!f.sideOpen29:compact
}
function navOpen29(){return isNarrow()?mobileNav:!compactShell29()}
function layoutNav29(){
 root.classList.toggle('compact',compactShell29());
 root.classList.toggle('mobileNav',mobileNav);
 $('.top .toggle')?.setAttribute('aria-expanded',String(navOpen29()))
}
function toggleNav29(){
 if(isNarrow())mobileNav=!mobileNav;
 else if(view==='finance'||view==='search')f.sideOpen29=!f.sideOpen29;
 else compact=!compact;
 layoutNav29()
}
window.matchMedia?.('(max-width:1069px)')?.addEventListener?.('change',()=>{
 mobileNav=false;layoutNav29()
});
function topbar(){
return '<header class="top"><div class="topnav">'+ib('toggleNav','','panel-left','Боковая панель','toggle',16,'aria-expanded="'+navOpen29()+'"')+'<div class="spacer"></div>'+(view==='home'?'':ib('go','history','history','История изменений','history',15))+ib('back','','chevron-left','Назад','',16,back.length?'':'disabled')+ib('forward','','chevron-right','Вперёд','',16,forward.length?'':'disabled')+'</div><div class="tabs">'+tabs.map(t=>'<div class="tab '+(activeTab===t.id?'current':'')+'">'+btn('tab',t.id,ico(t.state.view==='planning'&&t.state.f.opReviews?'git-pull-request':screens[t.state.view][1])+'<span>'+esc(tabLabel9(t.state))+'</span>','tabname',tabLabel9(t.state))+(tabs.length>1?ib('closeTab',t.id,'x','Закрыть вкладку','',13):'')+'</div>').join('')+ib('newTab','','plus','Новая вкладка','addtab',16)+'</div><span id="toast" role="status" aria-live="polite"></span></header>'}
function homeView(){return aiHome24()}
function header(title,total,action,more=''){
return '<div class="head"><h1>'+title+'</h1>'+(total==null?'':'<span class="tally">'+total+'</span>')+(action==='newLoc'&&['map','list'].includes(view)?btn('goKeep',view==='map'?'list':'map',view==='map'?ico('list',14)+'Все локации':ico('map',14)+'Карта','switch5'):'')+'<div class="spacer"></div>'+more+(action?btn(action,'',ico('plus',15)+(action==='newAgent'?'Новый агент':'Новая локация'),'primaryAction'):'')+'</div>'}
function toolbar(){
 const scope=filtered({...f,status:''}), pills=[['','Все'],['green','Уже снимали'],['yellow','Готовы к съёмке'],['red','Недоступны']];
 return '<div class="bar"><div class="pills">'+pills.map(([val,label])=>btn('pill',val,(val?dotStatus(val):'')+label+'<span class="ncount">'+(val?scope.filter(l=>l.status===val).length:scope.length)+'</span>','pill '+(f.status===val?'on':''),'','aria-pressed="'+(f.status===val)+'" '+(val?'title="'+statusHint[val]+'"':''))).join('')+'</div>'+quickAccess()+'<div class="barButtons">'+ib('filters','','list-filter','Фильтры','circle '+(hasFilters()?'lit':''))+(['list','map'].includes(view)?ib('display','','sliders-horizontal','Настроить вид','circle'):'')+ib('more','','ellipsis','Действия с данными','circle')+'</div></div>'+chips()
}
function empty(title,description,action='',sym='map-pin'){return '<div class="empty"><div class="lilArt"><svg width="110" height="72" viewBox="0 0 110 72" fill="none"><g stroke="#66666a" stroke-width="1.4"><path d="M7 41 30 30l25 10 25-10 23 11-22 12-26-10-26 10z"/><path d="M7 49l22 12 26-10 26 10 22-12" opacity=".6"/><path d="M7 56l22 12 26-10 26 10 22-12" opacity=".3"/></g></svg>'+ico(sym,30)+'</div><b>'+title+'</b><p>'+description+'</p>'+action+'</div>'}
function noLoc(){let poland=(f.country==='PL'||f.agent==='kon')&&!db.locs.some(l=>l.country==='PL');return empty('Локаций нет',poland?'Добавьте первую площадку в Польше.':f.status==='green'?'На этих площадках ещё не снимали.':'Измените фильтры или добавьте локацию.',(hasFilters()||f.status?btn('clear','','Сбросить фильтры','btn'):'')+btn('newLoc','','Новая локация','btn violet'))}
function foot(rows){
 const green=rows.filter(l=>l.status==='green');
 return '<footer class="summary"><span>'+sites(rows.length)+'</span><i></i><span>'+L1(viewedCats(rows)).length+' L1 · '+viewedCats(rows).length+' L2</span><i></i><span>Уже снимали · '+sites(green.length)+'</span><div class="spacer"></div>'+btn('gpsFilter','',ico('map-pin-check',14)+'Точный GPS · '+rows.filter(l=>l.exact).length+' из '+rows.length,'txt')+'</footer>'
}
function renderMap(rows){
return '<div class="mapArea '+(!prefs.mapList?'fullAtlas':'')+'"><div id="atlas"></div><div class="maplist"></div></div>'+foot(rows)}
let mapCity=null;
function maplist(rows){
 const box=$('.maplist');
 if(!box)return;
 const html=panel14(rows,field14);
 $('.mapArea').classList.toggle('group5',!!groupRows);
 if(box.rendered14===html)return;
 const prior=box.querySelector('.mapscroll')?.scrollTop||0;
 const active=box.contains(document.activeElement)?document.activeElement:null;
 const mode=groupRows?'group':prefs.visibleOnly14?'visible':'all';
 const keepScroll=box.mode14===mode;
 box.innerHTML=html;
 if(keepScroll)box.querySelector('.mapscroll').scrollTop=prior;
 if(active?.dataset?.act){
  const anchor=$$('[data-act]',box).find(b=>b.dataset.act===active.dataset.act&&b.dataset.key===active.dataset.key);
  anchor?.focus({preventScroll:true})
 }
 box.rendered14=html;box.mode14=mode;
}
function activateMap(rows,camera){
 const target=$('#atlas');if(!target)return;
 field14=null;mapCity=null;groupRows=null;
 const fallback=!rows.length&&(ag(f.agent)?.country||'');
 function refresh(frame){
  const prev=field14;field14=frame;
  const container=$('.maplist');
  if(!container)return;
  const same=prev&&prev.ids.length===frame.ids.length&&prev.ids.every((id,i)=>id===frame.ids[i]);
  if(same)return;
  if(!prefs.visibleOnly14&&!groupRows&&prev){
   const badge=container.querySelector('[data-act="mapScope14"][data-key="visible"] span');
   if(badge){badge.textContent=number(frame.ids.length);container.rendered14=null;return}
  }
  maplist(rows)
 }
 function endGroup(){
  if(groupRows){groupRows=null;maplist(rows)}
 }
 mapobj=mountAtlas(target,rows,{summary:worldCounts6(rows),camera,globe:globePosition,
  onGlobe:pos=>{globePosition=pos},onViewport:refresh,onManualMove:endGroup,locationFilter:{...f},
  fitAll:hasFilters()||!!f.status,labels:prefs.labels,country:f.country||fallback||'',city:f.city,agent:f.agent,focus:mapFocus,
  onSelect:k=>act('showpin',k),pick:k=>act('editGPS',k),
  onCity:site=>{mapCity={country:site.country,city:site.city};endGroup()},
  onReset:()=>{mapCity=null;mapFocus='';endGroup()},
  // Only narrow the list for pins that cannot be separated by zooming.
  onGroup:(ids,stacked=true)=>openGroup5(stacked?ids:null)});
 if(!field14)maplist(rows)
}
function agentsView(){
 let rows=db.agents.filter(a=>!f.q||fold([a.name,countryName(a.country),a.phone].join(' ')).includes(fold(f.q)));
 return header('Агенты',rows.length,'newAgent',ctxHeader())+'<div class="bar"><div class="pills">'+btn('agentMode','','Все агенты','pill on')+btn('agentMode','unassigned','Без агента · '+db.locs.filter(l=>!l.agent).length,'pill')+'</div><div class="spacer"></div>'+'</div>'+chips()+'<section class="bodyScroll"><div class="simpleTable"><div class="aggrid hd"><span>Агент</span><span>Основной регион</span><span>Локации</span><span>L1 / L2</span><span>Вместимость</span><span></span></div>'+rows.map(a=>{let loc=portfolio(a.id);return btn('agent',a.id,'<span class="agcell">'+aginline(a.id)+'</span><span class="agcell">'+flag(a.country)+esc(countryName(a.country))+'</span><span>'+loc.length+'</span><span>'+L1(cats(loc)).length+' / '+cats(loc).length+'</span><span>'+places(cap(loc))+'</span>'+ico('chevron-right',14),'aggrid tr')}).join('')+'</div>'+(!rows.length?empty('Агентов не найдено','Измените запрос или добавьте нового агента.',btn('clear','','Сбросить','btn'),'users-round'):'')+'</section>'
}
function coverage(rows){
let targets=viewedCats(rows);
const list=L1(targets).sort((a,b)=>targets.filter(i=>TAX[i][0]===b).length-targets.filter(i=>TAX[i][0]===a).length);
return '<div class="bodyScroll">'+(list.length?'<div class="simpleTable"><div class="catgrid hd"><span>Категория</span><span>Города</span><span>Агенты</span><span>Локации</span><span></span></div>'+list.map(l1=>{let g=targets.filter(i=>TAX[i][0]===l1),k='cov'+l1;
return '<div class="group">'+btn('collapse',k,ico(collapsed.has(k)?'chevron-right':'chevron-down',13)+ico('layers',15)+esc(l1)+'<span class="qty">'+g.length+' L2</span>','toggleGroup')+'<div class="spacer"></div>'+btn('byL1',l1,'Локации '+ico('chevron-right',13),'txt')+'</div>'+(!collapsed.has(k)?g.map(i=>{let ls=rows.filter(l=>l.cats.includes(i)&&matchesCat(l,i,f));return btn('byL2',i,'<span class="clip">'+esc(TAX[i][1])+'</span><span class="clip">'+esc(uniq(ls.map(l=>l.city)).join(', '))+'</span><span class="clip">'+esc(uniq(ls.map(l=>aname(l.agent))).join(', '))+'</span><span>'+ls.length+'</span>'+ico('chevron-right',14),'catgrid tr',TAX[i][1])}).join(''):'')}).join('')+'</div>':empty('Нет привязанных категорий','Укажите L1 и L2 в карточке локации.',btn('goKeep','list','К локациям','btn'),'layers'))+'</div><footer class="summary">'+sites(rows.length)+' · '+list.length+' L1 · '+targets.length+' L2<span class="spacer"></span>По карточкам локаций</footer>'}
function historyRows(list){return list.map(e=>'<div class="eventrow">'+ico(e.type==='loc'?'map-pin':e.type==='order'?'package':'user-round',16)+'<div>'+(['contract','person','hr'].includes(e.type)?btn('go',e.type==='contract'?'contracts':'people',esc(e.title),'evname'):e.type==='order'&&!db.orders.some(o=>o.id===e.id)?esc(e.title):btn(e.type==='order'?'ordOpen':e.type==='customer'?'custOpen':e.type,e.id,esc(e.title),'evname'))+'<span> · '+esc(e.action)+'</span>'+(e.details?'<p>'+esc(e.details)+'</p>':'')+'</div><time>'+esc(pretty(e.at))+'</time></div>').join('')}
function historyView(){const logs=historyEntries13();return header('Журнал событий',logs.length)+'<div class="bodyScroll"><div class="historyList">'+historyRows(logs)+'</div>'+(logs.length?'':empty('Пока нет изменений','Здесь появятся изменения статусов, контактов, документов и назначений агентов.','','history'))+'</div>'}
function searchHits(){
 const q=fold(f.q),locs=db.locs.filter(l=>searchLoc(l,q)),agents=db.agents.filter(a=>fold([a.name,countryName(a.country),a.phone].join(' ')).includes(q)),pair=cats(db.locs).filter(i=>fold(TAX[i].join(' ')).includes(q));
 if(!q)return empty('Поиск','Найдите заказ по клиенту или локацию по процессу, городу, агенту и категории.','','search');
 function section(k,t,arr,html){if((searchType!=='all'&&searchType!==k)||!arr.length)return '';return '<div class="sectitle">'+t+'<span>'+arr.length+'</span></div>'+arr.map(html).join('')}
 let results=section('customers','Клиенты',(db.customers||[]).filter(c=>fold([c.name,c.contact,c.email,c.phone,c.website].join(' ')).includes(q)),c=>btn('custOpen',c.id,ico('building-2')+'<b class="clip" translate="no">'+esc(c.name)+'</b><span class="clip">'+esc(c.contact||c.website)+'</span>','hit'))+section('orders','Заказы',db.orders.filter(o=>fold([o.name,o.client,o.owner,o.note,...o.requirements.flatMap(reqSearch7)].join(' ')).includes(q)),o=>btn('ordOpen',o.id,ico('package')+'<b class="clip" translate="no">'+esc(o.name)+'</b><span class="clip">'+esc(o.client||ordRegion(o))+' · '+ordHours(o)+'</span>','hit'))+section('list','Локации',locs,l=>btn('loc',l.id,ico(iconFor(l))+'<div class="ctxHit"><b class="clip" translate="no">'+esc(l.name)+'</b>'+ctxNote(ctxRecord(l,q))+'</div><span class="clip">'+esc(l.city)+' · '+esc(aname(l.agent))+'</span>','hit ctxFound'))+section('agents','Агенты',agents,a=>btn('agent',a.id,avatar(a.id)+'<b translate="no">'+esc(a.name)+'</b><span>'+esc(countryName(a.country))+'</span>','hit'))+section('cats','Категории',pair,i=>btn('byL2',i,ico('layers')+'<b class="clip">'+esc(TAX[i][1])+'</b><span class="clip">'+esc(TAX[i][0])+'</span>','hit'));
 return results?'<div class="hits">'+results+'</div>':empty('Ничего не найдено','Попробуйте указать часть названия.','','search-x')
}
function searchView(){return '<div class="head searchhead">'+ico('search',17)+inp('q',f.q,'Заказ, клиент, локация, агент или категория…','id="globq" autocomplete="off" type="search"')+'</div><div class="bar"><div class="pills">'+[['all','Все'],['list','Локации'],['orders','Заказы'],['customers','Клиенты'],['agents','Агенты'],['cats','Категории']].map(([k,title])=>btn('stype',k,title,'pill '+(searchType===k?'on':''))).join('')+'</div></div><div class="bodyScroll" id="results">'+searchHits()+'</div>'}
let lastMapFilter5='',lastNonEnv14='';
function nonEnv14(f){
 const {l1,l2,environments,...rest}=f;
 return JSON.stringify(rest)
}
function render(reset=false){
 if(menu.isConnected&&root.contains(menu))closeFloat();
 const signature=view==='map'?JSON.stringify(f):'';
 // Preserve the working neighbourhood when applying an Environments filter.
 const base14=signature&&nonEnv14(f);
 const categoryOnly=base14&&base14===lastNonEnv14&&lastMapFilter5!==signature;
 const camera=signature&&(categoryOnly||!reset&&lastMapFilter5===signature)?mapobj?.getCamera?.():null;
 lastMapFilter5=signature;lastNonEnv14=base14;

 let el=$('.bodyScroll'), y=reset?0:el?.scrollTop||0,x=reset?0:el?.scrollLeft||0,sideY=reset?0:$('.sideScroll')?.scrollTop||0;
 mapobj?.destroy();mapobj=null;field14=null;tabSave();aiRoute24();let rows=filtered();
 let body=view==='orderfin'?finView24():view==='home'?homeView():view==='finance'?moneyFrame32():view==='orders'?ordersView():view==='contracts'?contractsView10():view==='people'?peopleView10():view==='connections'?settingsView8():view==='planning'?planner11():view==='agents'?agentsView():view==='history'?historyView():view==='search'?searchView():header(view==='list'?'Список локаций':screens[view][0],view==='cats'?null:rows.length,'newLoc',ctxHeader())+toolbar()+(view==='list'?renderList(rows):view==='cats'?coverage(rows):renderMap(rows));
 root.className=[compactShell29()?'compact':'',mobileNav?'mobileNav':'',picked?'detail':'' ].join(' ');
 root.innerHTML=topbar()+rail()+side()+'<main class="window"><div class="pane">'+body+'</div>'+(picked?detailPanel():'')+'<div id="aiDock24">'+aiDock24()+'</div></main>';
 aiMounted24();
 if($('.bodyScroll')){$('.bodyScroll').scrollTop=y;$('.bodyScroll').scrollLeft=x}if($('.sideScroll'))$('.sideScroll').scrollTop=sideY;
 if($('#allcheck'))$('#allcheck').indeterminate=!!checked.size&&checked.size<rows.length;
 if(view==='map')activateMap(rows,camera);
 if(view==='planning'&&!fly)riskMounted10();
 if(typeof autoRisk16==='function')autoRisk16();
 const monitor31=onServer23&&!integr8.available&&(view==='people'||view==='home'&&f.aiPage24==='tasks'||
  db.tasks25?.rows.some(t=>t.bot31)||db.runs15?.some(r=>r.live&&r.date===day()));
 if((monitor31||['orders','connections','planning','contracts'].includes(view))&&typeof window!=='undefined')refreshIntegrations8();
 $('.tab.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
}

const snip=(label,v)=>'<div class="prop"><span>'+label+'</span><div>'+v+'</div></div>';
const addressFields=['region','district','street','house','unit','entrance','floor','postcode','landmark','addressFree'];
const extraLocFields=[...addressFields,'role','email','telegram','extraPhone'];
function clearLocationAddress(form){
 for(const k of addressFields){const x=form.elements[k];if(x)x.value=''}
 const suggestions=form.querySelector?.('#siteDistricts');if(suggestions)suggestions.innerHTML='';
}
