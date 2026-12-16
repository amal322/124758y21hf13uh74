/* The list and kanban use the same filtered projections. Moving a card never launches a plan. */
const regStages7=[
 ['draft','Не взят в работу','Не взят в работу','circle-dashed'],
 ['review','В процессе','В процессе','clock-3'],
 ['active','Начат','Начат','circle-check']
];
function regStage7(o){
 return regStages7.find(s=>s[0]===o.stage)||regStages7[0]
}
const registerPrefs9=(()=>{
 let value;
 try{value=JSON.parse(localStorage.getItem(pref+'-registry9')||localStorage.getItem('egox.network.01-7-view-registry9')||localStorage.getItem('egox.network.01-5-view-registry9')||'{}')}catch{}
 return {mode:value?.mode==='board'?'board':'list',sort:['due','gap','volume','name'].includes(value?.sort)?value.sort:''}
})();
function saveRegister9(){
 try{localStorage.setItem(pref+'-registry9',JSON.stringify(registerPrefs9))}catch{}
}
function regMatches7(o,words){
 if(!words.length)return true;
 const tokens=fold([o.name,o.client,o.owner,ordRegion(o),...o.requirements.flatMap(r=>[...reqSearch7(r),r.siteId&&findLoc(r.siteId)?.name])].join(' '));
 return words.every(w=>tokens.includes(w))
}
function regFacetKey9(o,kind){
 if(kind==='client')return o.clientId?'id:'+o.clientId:o.client?'name:'+o.client.trim().toLowerCase():'empty';
 return o.owner?.trim()?'name:'+o.owner.trim().toLowerCase():'empty'
}
function regFacet9(kind){
 const values=new Map;
 for(const o of db.orders){
  const key=regFacetKey9(o,kind);
  if(!values.has(key))values.set(key,o[kind]?.trim()||(kind==='owner'?'Без владельца':'Без клиента'))
 }
 return Array.from(values).sort((a,b)=>a[1].localeCompare(b[1],'ru'))
}
function regPreset9(){
 const mode=f.regMode9||registerPrefs9.mode,sort=f.regSort7??registerPrefs9.sort;
 const stage=mode==='board'?'':f.regStage7||'';
 const owners=regFacet9('owner'),clients=regFacet9('client');
 const owner=owners.some(x=>x[0]===f.regOwner9)?f.regOwner9:'';
 const client=clients.some(x=>x[0]===f.regClient9)?f.regClient9:'';
 const words=fold(f.q).split(' ').filter(Boolean);
 const matches=db.orders.filter(o=>(!owner||regFacetKey9(o,'owner')===owner)&&(!client||regFacetKey9(o,'client')===client)&&regMatches7(o,words));
 const qty=k=>k?matches.filter(o=>regStage7(o)[0]===k).length:matches.length;
 const orders=matches.filter(o=>!stage||regStage7(o)[0]===stage).map(o=>({o,p:orderPlan7(o)}));
 if(sort==='due')orders.sort((a,b)=>(a.o.due||'z').localeCompare(b.o.due||'z','en'));
 if(sort==='gap')orders.sort((a,b)=>b.p.gap-a.p.gap);
 if(sort==='volume')orders.sort((a,b)=>b.p.hours-a.p.hours);
 if(sort==='name')orders.sort((a,b)=>a.o.name.localeCompare(b.o.name,'ru',{numeric:true}));
 return {mode,sort,stage,owner,client,owners,clients,qty,orders}
}
function regOwner9(o){
 const name=o.owner?.trim()||'',initials=name.split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase();
 return '<span class="rOwner9'+(name?'':' missing')+'" title="'+esc(name?'Владелец · '+name:'Владелец не назначен')+'"><span class="rInitial9" aria-hidden="true">'+(name?esc(initials):ico('user-round',12))+'</span><span class="clip">'+esc(name||'Без владельца')+'</span></span>'
}
function regInfo9(o,p){
 const [stage,status,,icon]=regStage7(o);
 const late=o.due&&o.due<day()&&(!o.plan||lifeTotals8(o).remaining>0);
 const date=o.due?dt(o.due):'Без срока';
 const cover=Math.round((p.readyHours+p.reserveHours)*100)/100;
 const estimate=cover>0?ordUSD(p.readyCost+p.reserveCost):'—';
 const hint=cover?'Сбор с резервом за '+hr7(cover):'Стоимость пока не определена';
 const names=uniq(o.requirements.map(r=>shortReq8(r)).filter(Boolean));
 const req=names.slice(0,2).join(' · ')+(names.length>2?' +'+(names.length-2):'');
 const dateLine='<span class="rDate9'+(late?' late':'')+'" title="'+(late?'Срок прошёл · ':'')+date+'">'+ico(late?'calendar-clock':'calendar-days',13)+date+'</span>';
 const full=[o.name,status,o.owner||'Без владельца',date,'Объём '+hr7(p.hours),req,'Основа '+hr7(p.readyHours),'Резерв '+hr7(p.reserveHours),'Не хватает '+hr7(p.gap),'Сбор ≈ '+estimate].filter(Boolean).join(' · ');
 return {stage,status,icon,dateLine,req,estimate,hint,attr:'title="'+esc(full)+'" aria-label="'+esc('Открыть заказ «'+o.name+'» · '+full.slice(o.name.length+3))+'"'}
}
function regRow7(o,p){
 const d=regInfo9(o,p);
 const volume=(title,hours,kind)=>'<span class="rValue9 '+(hours?kind:'')+'"><small>'+title+'</small>'+hr7(hours)+'</span>';
 return btn('ordOpen',o.id,
  '<span class="rName9"><b class="clip" translate="no">'+esc(o.name)+'</b><small class="clip">'+esc(d.req||ordHours(o))+'</small></span>'+
  '<span class="rStage9 '+d.stage+'">'+ico(d.icon,14)+d.status+'</span>'+regOwner9(o)+d.dateLine+
  volume('Основа',p.readyHours,'base')+volume('Резерв',p.reserveHours,'reserve')+volume('Не хватает',p.gap,'gap')+
  '<span class="rValue9 estimate" title="'+esc(d.hint)+'"><small>Сбор ≈</small>'+d.estimate+'</span>'+ico('chevron-right',14),
  'tr rRow9','',d.attr)
}
function regBoardCard9(o,p){
 const d=regInfo9(o,p),hasOwner=!!o.owner?.trim(),canUndo=d.stage==='review'&&!o.plan,canTake=d.stage==='draft'&&!o.plan&&hasOwner;
 const segment=(value,kind)=>value&&p.hours?'<i class="'+kind+'" style="width:'+(value*100/p.hours)+'%"></i>':'';
 const cover=[p.readyHours?'Основа '+hr7(p.readyHours):'',p.reserveHours?'Резерв '+hr7(p.reserveHours):'',p.gap?'Не хватает '+hr7(p.gap):''].filter(Boolean).join(' · ');
 const meter='<span class="rMeter9" aria-hidden="true">'+segment(p.readyHours,'base')+segment(p.reserveHours,'reserve')+segment(p.gap,'gap')+'</span><span class="rCaption9">'+esc(cover)+'</span>';
 const open=btn('ordOpen',o.id,'<b translate="no">'+esc(o.name)+'</b><span class="clip">'+esc(d.req||ordHours(o))+'</span>'+meter+
  '<span class="rCardPeople9">'+regOwner9(o)+d.dateLine+'</span>','rOpen9','',d.attr);
 const action=canUndo?btn('ordRegDraft',o.id,ico('undo-2',13)+'Вернуть в очередь','txt'):
   !hasOwner?btn('ordOwner9',o.id,'Назначить владельца'+ico('user-round-plus',13),'txt'):
   canTake?btn('ordRegReview',o.id,'Взять в работу'+ico('arrow-right',13),'txt'):'';
 return '<article class="rCard9" data-card9="'+esc(o.id)+'"'+(canTake||canUndo?' draggable="true"':'')+'>'+open+
  '<div class="rCardFoot9"><span title="'+esc(d.hint)+'">'+(d.estimate==='—'?'':'≈ '+d.estimate)+'</span><div class="spacer"></div>'+
  action+'</div></article>'
}
function regBoard9(orders){
 return '<div class="rBoard9">'+regStages7.map(([stage,label,,icon])=>{
  const items=orders.filter(({o})=>regStage7(o)[0]===stage);
  return '<section class="rLane9" aria-label="'+label+'" data-lane9="'+stage+'"><h2><span class="rStage9 '+stage+'">'+ico(icon,15)+label+'</span><span class="qty">'+items.length+'</span>'+
    (stage==='draft'?ib('ordLaunch9','','plus','Новый заказ','',15):'')+'</h2>'+
    (items.length?items.map(({o,p})=>regBoardCard9(o,p)).join(''):'<div class="rBlank9">Нет заказов</div>')+'</section>'
 }).join('')+'</div>'
}
function orderRegister7(){
 const {mode,stage,sort,owners,owner,clients,client,qty,orders}=regPreset9();
 const search='<div class="s5search" role="search"'+attr('query')+'>'+ico('search',14)+
   inp('siteQuery',f.q,'Клиент, владелец, процесс…','id="siteQuery" data-act="query" type="search" autocomplete="off" maxlength="300" enterkeyhint="search" aria-label="Поиск по заказам"')+
   (f.q?ib('query','clear','x','Очистить поиск','s5clear',13):'')+'</div>';
 const toggle='<div class="rToggle9" role="group" aria-label="Вид заказов">'+[['list','Список','list'],['board','Канбан','columns-3']].map(([key,label,icon])=>
  btn('ordRegMode',key,ico(icon,14)+'<span>'+label+'</span>','',label,'aria-pressed="'+(mode===key)+'"')).join('')+'</div>';
 const title=header('Заказы',db.orders.length,null,toggle+search+btn('ordLaunch9','',ico('plus',15)+'Новый заказ','primaryAction'));
 const stages=mode==='board'?'':'<div class="pills" role="group" aria-label="Статус заказа">'+[['','','Все'],...regStages7].map(([key,,label])=>btn('ordRegStage',key,label+'<span class="ncount">'+qty(key)+'</span>',
   'pill '+(stage===key?'on':''),label,'aria-pressed="'+(stage===key)+'"')).join('')+'</div>';
 const select=(kind,label,icon,items,value,empty)=>'<label class="rChoice9 '+kind+(value?' on':'')+'" title="'+label+'">'+ico(icon,14)+
  sel('orderFilter9',items,value,empty,'aria-label="'+label+'" data-reg9="'+kind+'"')+ico('chevron-down',12)+'</label>';
 const filters=select('Client','Клиент','building-2',clients,client,'Клиент')+select('Owner','Владелец','user-round',owners,owner,'Владелец')+
  select('Sort','Сортировка','arrow-down-wide-narrow',[['due','По сроку'],['gap','По дефициту'],['volume','По объёму'],['name','По названию']],sort,'По умолчанию');
 const reset=(stage||f.q||owner||client)?ib('ordRegReset','','filter-x','Сбросить фильтры','',15):'';
 const bar='<div class="bar rToolbar9">'+stages+'<div class="rFilters9">'+filters+reset+'</div></div>';
 const rows=!db.orders.length?(mode==='board'?regBoard9([]):empty('Пока нет заказов','Создайте заказ из описания или файла.',btn('ordLaunch9','','Новый заказ','btn violet'),'package')):!orders.length?empty('Заказы не найдены','Измените запрос или сбросьте фильтры.',btn('ordRegReset','','Сбросить фильтры','btn'),'search-x'):
  mode==='board'?regBoard9(orders):'<div class="hd rRow9"><span>Заказ</span><span>Статус</span><span>Владелец</span><span>Срок</span><span>Основа</span><span>Резерв</span><span>Не хватает</span><span title="Стоимость с учётом резерва">Сбор, оценка</span><span></span></div>'+orders.map(({o,p})=>regRow7(o,p)).join('');
 return title+bar+'<section class="bodyScroll register9 '+mode+'">'+rows+'</section>'+
   (orders.length?'<footer class="summary rSummary9">'+count(orders.length,'заказ','заказа','заказов')+'<i></i>Оценка сбора включает резерв</footer>':'')
}
function orderRegisterAction7(a,k,el){
 if(a==='ordRegMode'&&['list','board'].includes(k)){
  registerPrefs9.mode=k;saveRegister9();
  return go('orders',{regMode9:k,regStage7:''},true)
 }
 if(a==='ordRegStage')return go('orders',{regStage7:k},true);
 if(a==='ordRegSort'){
  if(!['','due','gap','volume','name'].includes(k))return;
  registerPrefs9.sort=k;saveRegister9();return go('orders',{regSort7:k},true)
 }
 if(a==='ordRegOwner'||a==='ordRegClient')return go('orders',{[a==='ordRegOwner'?'regOwner9':'regClient9']:k},true);
 if(a==='ordRegReset')return go('orders',{q:'',regStage7:'',regOwner9:'',regClient9:''},true);
 if(a!=='ordRegReview'&&a!=='ordRegDraft')return;
 const o=orderById7(k),take=a==='ordRegReview';
 if(!shownRegistry12()||fly||!o||o.plan||(o.stage||'draft')!==(take?'draft':'review'))return;
 if(!take&&typeof approvalFor16==='function'&&approvalFor16(o))return toast('Сначала откройте план и нажмите «Изменить план».');
 if(take&&!o.owner?.trim())return toast('Сначала назначьте владельца заказа.');
 o.stage=take?'review':'draft';
 const status=take?'Заказ взят в работу':'Заказ возвращён в очередь';
 orderCommit7(o,status,orderStages7[o.stage]);
 render();toast(storable?status:'Изменения только в этой вкладке. Скачайте копию данных.')
}
document.addEventListener('change',e=>{
 const key=e.target.dataset?.reg9;
 if(key&&view==='orders'&&!fly&&['Owner','Client','Sort'].includes(key))act('ordReg'+key,e.target.value,e.target)
});
// Internal drags carry only an ID from this page. External text cannot move an order.
let regDrag9='';
function regDragEnd9(){
 regDrag9='';
 for(const el of $$('.rLane9.target9,.rCard9.dragging9'))el.classList.remove('target9','dragging9')
}
document.addEventListener('dragstart',e=>{
 const card=e.target.closest?.('.rCard9[draggable=true]');
 if(!card||!e.dataTransfer||fly)return;
 regDrag9=card.dataset.card9;
 e.dataTransfer.setData('application/x-egox-order',regDrag9);
 e.dataTransfer.effectAllowed='move';
 card.classList.add('dragging9')
});
function regDragAction9(source,target){
 if(source==='draft'&&target==='review')return 'ordRegReview';
 if(source==='review'&&target==='draft')return 'ordRegDraft';
 return ''
}
document.addEventListener('dragover',e=>{
 if(!regDrag9)return;
 const lane=e.target.closest?.('.rLane9'),o=orderById7(regDrag9);
 const allow=lane&&o&&!o.plan&&regDragAction9(o.stage||'draft',lane.dataset.lane9);
 for(const l of $$('.rLane9'))l.classList.toggle('target9',!!allow&&l===lane);
 if(!allow)return;
 e.preventDefault();e.dataTransfer.dropEffect='move'
});
document.addEventListener('drop',e=>{
 if(!regDrag9)return;
 e.preventDefault();
 const lane=e.target.closest?.('.rLane9'),k=regDrag9,o=orderById7(k);
 regDragEnd9();
 if(fly||!shownRegistry12()||!lane||!o||o.plan)return;
 const action=regDragAction9(o.stage||'draft',lane.dataset.lane9);
 if(action)act(action,k,lane)
});
document.addEventListener('dragend',()=>{if(regDrag9)regDragEnd9()});

function ordChildOpts(l1,cat=null){
 const options=TAX.map(([parent,title],i)=>[i,title,parent]).filter(x=>!l1||x[2]===l1).sort((a,b)=>a[1].localeCompare(b[1]));
 return opts(options,cat,'Любая L2');
}
function ordRow(r={l1:'',l2:null,hours:''},index=-1,locked=false){
 const label=shortReq8(r),full=reqName7(r),l=r.siteId&&findLoc(r.siteId);
 return '<div class="ordReq entryRow8" data-original="'+index+'" data-site="'+esc(r.siteId||'')+'" data-frozen="'+locked+'">'+
  '<div class="entryTop8">'+btn('ordLiveExpand','','<span class="clip">'+esc(label||'Новое требование')+'</span>'+ico('chevron-down',13),'entryLabel8',full||'Параметры требования','aria-expanded="'+(!full)+'"')+
  '<label>'+inp('ohours',r.hours??'','0','type="number" aria-label="Часы сбора" min="0.01" max="1000000" step="0.01" required')+'ч</label>'+
  ib('ordLiveFreeze','',locked?'lock-keyhole':'lock-keyhole-open',locked?'Разрешить перераспределение':'Зафиксировать часы','freeze8',13,'aria-pressed="'+locked+'"')+
  ib('ordDrop','','x','Убрать требование','',14)+'</div>'+
  '<div class="entryFields8" '+(full?'hidden':'')+'>'+
  (l?'<div class="fixedSite8">'+ico('map-pin',13)+esc(l.name)+' · '+esc(l.city)+btn('ordLiveUnsite','','Снять привязку','txt link')+'</div>':'')+
  field('Процесс или материал',inp('otopic',r.topic||'','Например, ковка металла','maxlength="140" autocomplete="off"'),'ordTopic')+
  field('Категория L1',sel('ol1',uniq(TAX.map(c=>c[0])).sort(),r.l1,'Любая L1'),'parent7')+
  field('Категория L2','<select name="ol2">'+ordChildOpts(r.l1,r.l2)+'</select>','child7')+'<div class="workFields12" hidden></div></div></div>'
}
