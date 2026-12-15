/* A module owns its own tree. Only the rail and Home switch workspaces. */
const areas13=[
 ['home','house','Главная'],['map','map-pin','Locations'],['orders','package','Customers and Orders'],
 ['planning','calendar-range','Планирование'],['people','users-round','HR & Payroll'],
 ['connections','plug','Подключения'],['history','history','История изменений'],['search','search','Поиск']
];
function currentArea13(){return view==='contracts'?'orders':['list','agents','cats'].includes(view)?'map':view}
function workspaceMode16(){
 if(typeof trainingMode16!=='function')return '';
 const train=trainingMode16(),state=train?'Учебная':'Рабочая';
 const target=train?'рабочую':'учебную';
 const title=train?'Учебные данные хранятся отдельно. Внешние сервисы отключены.':'Рабочие данные сохраняются отдельно от учебных.';
 const action='Перейти в '+target+' базу';
 const current='<span class="modeState16"><i></i>'+state+'<span> база</span></span>';
 const destination='<span class="modeTarget16">'+(train?'В рабочую':'В учебную')+'</span>'+ico('arrow-right-left',13);
 return '<div class="mode16'+(train?' training':'')+'" title="'+title+'">'+
  btn('training16Toggle','',current+destination,'modeSwitch16',title+' '+action)+
  (train?ib('training16Reset','','rotate-ccw','Сбросить учебную базу','',13):'')+'</div>'
}
function rail(){
 const current=currentArea13();
 return workspaceMode16()+'<nav class="rail" aria-label="Модули">'+btn('go','home',LOGO.mark,'brandSign','Главная EGOX')+
 areas13.map(([v,icon,t])=>{
  const reviews=current==='planning'&&!!f.opReviews,selected=current===v&&!reviews;
  return ib('go',v,icon,t,selected?'on':'',15,selected?'aria-current="page"':'')+(v==='planning'?
   btn('rv17Open','','<span class="rvRail22">'+ico('git-pull-request',15)+'<i data-rv22-dot '+(reviewsCount17()?'':'hidden')+'></i></span>','ib'+(reviews?' on':''),'Reviews',reviews?'aria-current="page"':''):'')
 }).join('')+(finOwner24()?ib('go','finance','wallet','Финансы',current==='finance'?'on':'',15,current==='finance'?'aria-current="page"':''):'')+
 '<div class="spacer"></div>'+ib('data','','database','Данные и резервные копии',storable?'':'warn',15)+'</nav>'
}
function navsection(key,label,contents,extra=''){
 const open=!collapsed.has(key);
 return '<section class="navsec"><div class="sectiontop">'+btn('collapse',key,esc(label)+ico(open?'chevron-down':'chevron-right',12),'secbutton','','aria-expanded="'+open+'"')+extra+'</div>'+
 '<div class="sideGroup13"'+(open?'':' hidden')+'>'+contents+'</div></section>'
}
function navItem13(act,key,icon,label,n=null,selected=false){
 return btn(act,key,(typeof icon==='string'?ico(icon,14):icon.svg)+'<span class="clip">'+esc(label)+'</span>'+
 (n==null?'':'<span class="nc">'+number(n)+'</span>'),'navline'+(selected?' sel':''),label,selected?'aria-current="page"':'')
}
const historyKeys13=[['loc','map-pin','Локации'],['agent','contact-round','Агенты'],['order','package','Заказы'],['customer','users-round','Клиенты'],['contract','file-pen-line','Контракты'],['person','user-round','Сотрудники'],['hr','coins','Начисления']];
function historyEntries13(){return db.events.filter(e=>!f.eventType||e.type===f.eventType)}
function workspaceNav13(area){
 switch(area){
 case 'orders':return orderSidebar12();
 case 'planning':return planSide11();
 case 'people':return orgSide20();
 case 'connections':return connSide13();
 case 'history':return navItem13('events13','','history','Все изменения',db.events.length,!f.eventType)+navsection('events13','По объектам',historyKeys13.map(([key,icon,label])=>navItem13('events13',key,icon,label,db.events.filter(e=>e.type===key).length,f.eventType===key)).join(''));
 case 'map':return navItem13('go','map','map','Карта',db.locs.length,['map','list'].includes(view))+'<div class="nav4">'+nav4Facets()+'</div>';
 case 'search':return navItem13('go','search','search','Поиск',null,true);
 case 'finance':return finSide24();
 default:return navItem13('go','home','house','Главная',null,true)+navItem13('go','history','history','История изменений')+
 navsection('work','Рабочая область',areas13.slice(1,6).map(([v,i,t])=>navItem13('go',v,i,t)).join(''))
 }
}
function side(){
 const area=currentArea13(),name=areas13.find(([k])=>k===area)?.[2]||(area==='finance'?'Финансы':'Главная');
 const primary={
  map:['newLoc','square-pen','Добавить локацию'],orders:['ordLaunch9','square-pen','Создать заказ'],
  people:['hr10New','square-pen','Создать сотрудника'],connections:['conn13Reload','refresh-cw','Обновить статусы'],
  planning:(area==='planning'&&!f.orderId&&!f.opDemo&&!f.opSim&&!f.opHistory&&!f.opLogic&&!f.opReviews&&!f.opNight17&&db.orders.some(o=>['active','review'].includes(o.stage)))?['focus13','search','Найти план']:null,
  home:['go','search','Поиск','search']
 }[area];
 const title=btn('go',area,'<span class="clip">'+esc(name)+'</span>','sectionName',name);
 return '<aside class="side" aria-label="'+esc(name)+'"><div class="sidehead">'+title+
 '<div class="spacer"></div>'+ib('tools','','ellipsis','Меню раздела','',15)+
 (primary?ib(primary[0],primary[3]||'',primary[1],primary[2],'circle',14):'')+'</div><div class="sideScroll">'+workspaceNav13(area)+'</div>'+
 (storable?'':'<div class="sideBottom">'+navItem13('data','','circle-alert','Сохранить копию')+'</div>')+'</aside>'
}
function menuTools(el){
 const items=$('.sideScroll [aria-expanded]')!==null;
 const contents=(items?choice('shell13Fold','open','Развернуть группы','chevrons-up-down')+choice('shell13Fold','close','Свернуть группы','chevrons-down-up'):'')+
 (currentArea13()==='map'?choice('newAgent','','Добавить агента','user-round-plus'):'')+
 (currentArea13()==='orders'?choice('custNew','','Добавить клиента','user-round-plus'):'')+
 choice('toggleNav','','Скрыть меню','panel-left-close');
 pop(el,contents,'shellMenu13')
}
function toggleGroup13(k,el){
 const group=el?.closest?.('.navsec')?.querySelector('.sideGroup13');if(!group)return;
 if(collapsed.has(k))collapsed.delete(k);else collapsed.add(k);
 group.hidden=collapsed.has(k);el.setAttribute('aria-expanded',String(!group.hidden));
 const i=el.querySelector('.ico');if(i)i.outerHTML=ico(group.hidden?'chevron-right':'chevron-down',12)
}
function foldNav13(open){
 closeFloat();
 if(currentArea13()==='orders')Object.assign(sidebarState12,{tree:open,links:open,recent:open});
 if(currentArea13()==='map'){for(const k of ['categories','people','regions'])nav4Expanded.set(k,open);for(const c of UZregions())nav4Expanded.set('co:'+c,open)}
 for(const el of $$('.sideScroll [data-act="collapse"]')){if(open)collapsed.delete(el.dataset.key);else collapsed.add(el.dataset.key)}
 const wrap=$('.sideScroll');if(wrap)wrap.innerHTML=workspaceNav13(currentArea13())
}

