/* Local disclosures only touch the order sidebar, including when the order
   editor is open. Normal navigation still passes through the leave guard. */
const sidebarState12={tree:false,links:true,recent:true,more:false};
const recentLimit12=6;
function shownRegistry12(){
 return view==='orders'&&!f.orderId&&!intakeShown9()&&(!f.ordersPage||f.ordersPage==='all')
}
function revealOrders12(el){
 // A second click in the active register folds its tree, preserving filters.
 if(shownRegistry12()&&el?.closest?.('#ordersSide12')){
  foldSidebar12('tree',el);
  return true
 }
 sidebarState12.tree=true;
 return false
}
function sidebarCount12(n){return '<span class="nc">'+number(n)+'</span>'}
function sidebarTitle12(key,label){
 const open=sidebarState12[key];
 return '<div class="sectiontop">'+btn('side12Fold',key,label+ico(open?'chevron-down':'chevron-right',12),'secbutton','',
 'aria-expanded="'+open+'" aria-controls="s12-'+key+'"')+'</div>'
}
function treeRows12(){
 if(!db.orders.length)return '<p class="s12Empty">Заказов пока нет</p>';
 const occurrences=new Map();
 for(const o of db.orders)occurrences.set(o.name,(occurrences.get(o.name)||0)+1);
 return db.orders.map(o=>{
  const [stage,label,,icon]=regStage7(o),active=view==='orders'&&o.id===f.orderId;
  const meta=[o.owner,o.due?'до '+dt(o.due):''].filter(Boolean).join(' · ');
  const description=[o.name,label,meta].filter(Boolean).join(' · ');
  const duplicate=occurrences.get(o.name)>1;
  return btn('ordOpen',o.id,ico(icon,14,'s12Stage '+stage)+
   '<span class="s12Text"><span class="clip" translate="no">'+esc(o.name)+'</span>'+
   (duplicate?'<small class="clip">'+esc(meta||label)+'</small>':'')+'</span>',
   'navline s12Order'+(active?' sel':''),description,active?'aria-current="page"':'')
 }).join('')
}
function treeGroup12(){
 const open=sidebarState12.tree,active=shownRegistry12();
 return '<div class="s12Heading'+(active?' sel':'')+'">'+
 btn('ordAll9','',ico('package')+'<span class="clip">Все заказы</span>'+sidebarCount12(db.orders.length),
 'navline','','aria-expanded="'+open+'" aria-controls="s12-tree"'+(active?' aria-current="page"':''))+
 ib('side12Fold','tree',open?'chevron-down':'chevron-right',open?'Свернуть список заказов':'Раскрыть список заказов','s12Arrow',14,'aria-expanded="'+open+'" aria-controls="s12-tree"')+
 '</div><div id="s12-tree" '+(open?'':'hidden')+'>'+(open?treeRows12():'')+'</div>'
}
function linkedGroup12(){
 const open=sidebarState12.links;
 return sidebarTitle12('links','Работа с клиентами')+'<div id="s12-links" '+(open?'':'hidden')+'>'+
 btn('custList','',ico('users-round',16)+'Клиенты'+sidebarCount12(db.customers.length),'navline '+(view==='orders'&&f.ordersPage==='customers'?'sel':''))+
 btn('go','contracts',ico(screens.contracts[1])+'Контракты'+sidebarCount12(db.contracts.length),'navline '+(view==='contracts'?'sel':''))+
 ordersNav8()+'</div>'
}
function recentGroup12(){
 const title=sidebarTitle12('recent','Недавние');
 if(!sidebarState12.recent)return title+'<div id="s12-recent" hidden></div>';
 const orders=new Map(db.orders.map(o=>[o.id,o]));
 const items=recentEntries12().filter(e=>e.kind==='draft'||e.kind==='order'&&['draft','review'].includes(orders.get(e.id)?.stage));
 const activeId=activeDraft12();
 const all=sidebarState12.more;
 const entries=(all?items:items.slice(0,recentLimit12)).map(e=>{
  const draft=e.kind==='draft',o=!draft&&orders.get(e.id);
  const [stage,label,,icon]=draft?['editing','Черновик','','square-pen']:regStage7(o);
  const selected=view==='orders'&&(draft?e.id===activeId:e.id===f.orderId&&!sidebarState12.tree);
  const caption=e.title||(draft?'Новый заказ':o.name);
  const sub=e.subtitle||label;
  const text=ico(icon,14,'s12Stage '+stage)+'<span class="s12Text"><span class="clip">'+esc(caption)+'</span>'+
   '</span>';
  return '<div class="s12Item'+(selected?' sel':'')+'">'+
   btn(draft?'resumeDraft12':'ordOpen',e.id,text,'navline s12Order',[caption,sub].join(' · '),selected?'aria-current="page"':'')+
   (draft?ib('deleteDraft12',e.id,'trash-2','Удалить черновик «'+caption+'»','s12Discard',14):'')+'</div>'
 }).join('');
 const more=items.length>recentLimit12?btn('side12Fold','more',ico(all?'chevron-up':'chevron-down',13)+
 (all?'Свернуть':'Показать все · '+number(items.length)),'s12More','','aria-expanded="'+all+'"'):'';
 return title+'<div id="s12-recent">'+(entries||'<p class="s12Empty">Пока пусто</p>')+more+'</div>'
}
function orderSidebar12(){
 const newActive=intakeShown9()&&!activeDraft12();
 return '<div id="ordersSide12">'+
 btn('ordLaunch9','',ico('square-pen',15)+'Новый заказ','navline '+(newActive?'sel':''))+
 '<section id="s12Group-tree">'+treeGroup12()+'</section>'+
 '<section class="navsec" id="s12Group-links">'+linkedGroup12()+'</section>'+
 '<section class="navsec" id="s12Group-recent">'+recentGroup12()+'</section></div>'
}
function refreshRecent12(){
 const node=$('#s12Group-recent');
 if(!node||!sidebarState12.recent)return;
 const button=$('#ordersSide12 [data-act="ordLaunch9"]');
 button?.classList.toggle('sel',intakeShown9()&&!activeDraft12());
 const markup=recentGroup12();
 if(node._last12===markup)return;
 const old=node.contains(document.activeElement)?document.activeElement?.dataset:null;
 node.innerHTML=markup;node._last12=markup;
 if(old)$$('button',node).find(el=>el.dataset.act===old.act&&el.dataset.key===old.key)?.focus({preventScroll:true})
}
function foldSidebar12(key,el){
 if(!Object.hasOwn(sidebarState12,key))return;
 sidebarState12[key]=!sidebarState12[key];
 if(key==='recent'&&!sidebarState12.recent)sidebarState12.more=false;
 const group=key==='more'?'recent':key;
 const node=$('#s12Group-'+group);
 if(!node)return;
 const same=el?.dataset?.act==='ordAll9'?'[data-act="ordAll9"]':'[data-key="'+key+'"]';
 const kbd=el?.matches?.(':focus-visible');
 node.innerHTML=group==='tree'?treeGroup12():group==='links'?linkedGroup12():recentGroup12();
 node._last12='';
 $(same,node)?.focus({preventScroll:true});
 if(kbd&&key==='more')$(same,node)?.scrollIntoView({block:'nearest'});
 if(group==='tree')refreshRecent12()
}

