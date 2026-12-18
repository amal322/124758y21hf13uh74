/* Home stays inside the normal pane. The module index shares labels and
   icons with the rail, with a short, live summary for each destination. */
const isStart25=()=>view==='home'&&aiPage24()==='start';
function homeRows29(){
 const orders=n=>count(n,'заказ','заказа','заказов');
 const pending=planRows11().filter(row=>row.stage!=='done').length;
 const open=rvFeed17().items.filter(row=>row.status!=='resolved').length;
 const records=finList25().filter(row=>!row.voided).length;
 const online=integr8.available&&!apiErr8;
 const services=online?'Подключено '+providers13.filter(p=>active13(p.id)).length+' из '+providers13.length:
  providers13.map(p=>p.name).join(' · ');
 const module=(key,detail,short='')=>{
  const [id,icon,title]=areas13.find(row=>row[0]===key);
  return {action:'go',key:id,icon:id==='map'?'map':icon,title,detail,short}
 };
 return [
  ...(onCloud23&&cloudUser23?.role==='owner'?[{action:'fact30Open',key:'',icon:'hard-drive',title:'Факт дня',detail:'Карты → часы → заказ 50k'}]:[]),
  module('map',sites(db.locs.length)),
  module('orders',orders(db.orders.length)),
  module('planning',orders(pending)),
  {action:'rv17Open',key:'',icon:'git-pull-request',title:'Reviews',detail:open?count(open,'отклонение','отклонения','отклонений'):'Нет отклонений'},
  module('people',count(db.people.length,'сотрудник','сотрудника','сотрудников')),
  module('finance','Платежи и бюджет'),
  module('connections',services,online?'':count(providers13.length,'сервис','сервиса','сервисов')),
  {action:'ai24Pick',key:'lead',icon:'sparkles',title:'AI-агенты',detail:count(keys24.length+1,'агент','агента','агентов')}
 ]
}
function homeModules28(){
 return homeRows29().map(({action,key,icon,title,detail,short})=>btn(action,key,
  ico(icon,17)+'<b>'+esc(title)+'</b>'+
  '<span class="hubMetric29">'+esc(detail)+'</span><span class="hubShort29">'+esc(short)+'</span>'+
  ico('chevron-right',14),'hubLink25','','aria-label="'+esc(title+', '+detail)+'"')).join('')
}
function homeCreate28(){
 const items=[['order','package','Заказ'],['task','list-checks','Задача'],['site','map-pin','Локация'],
  ['person','user-round-plus','Сотрудник'],['income','banknote','Оплата клиента'],['expense','receipt-text','Расход']];
 return '<details class="hubAdd28"><summary>'+ico('plus',14)+'Создать</summary><div>'+
  items.map(([v,i,t])=>btn('home25Create',v,ico(i,15)+t)).join('')+'</div></details>'
}
function hub25(){
 const hasSignals=aiState24.signals.some(x=>!x.seen);
 const alerts=btn('ai24Page','signals',ico('bell',16)+'<i data-home-alert25 '+(hasSignals?'':'hidden')+'></i>','ib hubBell25','Сигналы');
 const search=ib('go','search','search','Поиск','',16,'aria-keyshortcuts="Control+K Meta+K /"');
 return '<section class="hubPage25" aria-label="Главная">'+header('<time data-today27></time>',null,null,alerts+search)+
  '<div class="hubScroll25 bodyScroll"><div class="hubContent25">'+
  '<div class="homeBrand25" role="img" aria-label="EGOX">'+LOGO.mark+'</div>'+
  '<div class="hubIndex29"><h2 id="hubTitle29">Модули</h2>'+homeCreate28()+'</div>'+
  '<nav class="hubList29" aria-labelledby="hubTitle29">'+homeModules28()+'</nav>'+
  '</div></div></section>'
}
// Update labels in place so background status checks keep focus and scroll.
function updateHub28(){
 if(!isStart25())return;
 const list=$('.hubList29');if(!list)return;
 const rows=homeRows29();
 $$('.hubLink25',list).forEach((el,i)=>{
  const {title,detail,short}=rows[i],metric=$('.hubMetric29',el),compact=$('.hubShort29',el);
  if(metric.textContent!==detail){
   metric.textContent=detail;el.setAttribute('aria-label',title+', '+detail)
  }
  if(compact.textContent!==(short||''))compact.textContent=short||''
 })
}
document.addEventListener('click',e=>{
 const menu=$('.hubAdd28[open]');
 if(menu&&!menu.contains(e.target))menu.open=false
});
document.addEventListener('focusin',e=>{
 const menu=$('.hubAdd28[open]');
 if(menu&&!menu.contains(e.target))menu.open=false
});
document.addEventListener('keydown',e=>{
 if(!isStart25()||fly||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const menu=$('.hubAdd28[open]');
 if(menu&&e.key==='Escape'){
  e.preventDefault();menu.open=false;$('summary',menu).focus();return
 }
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
 const group=e.target.closest('.hubList29,.hubAdd28[open]');if(!group)return;
 const items=$$('button',group),i=items.indexOf(e.target);
 const next={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:items.length-1}[e.key];
 e.preventDefault();items[Math.min(items.length-1,Math.max(0,next))]?.focus()
});
function homeAct25(a,k){
 if(a!=='home25Create'||!isStart25()||fly)return;
 const menu=$('.hubAdd28');
 if(menu){menu.open=false;$('summary',menu).focus({preventScroll:true})}
 if(k==='order')return act('ordLaunch9');
 if(k==='task')return act('task25New');
 if(k==='site'){go('map');return act('newLoc')}
 if(k==='person')return go('people',{hrNew:true});
 if(['income','expense'].includes(k)){return go('finance',{finQuick32:k})}
}
// Emboss the original EGOX paths in layers. The circular lens catches a dim
// radial reflection, the frame is outlined with a narrow bevel.
function egoxRelief25(){
 const frame='<path d="M22.1602 315.5C50.1975 475.118 170.974 568.5 311.16 568.5C451.347 568.5 572.123 475.118 600.16 315.5" stroke-width="45" stroke="currentColor" fill="none"/>';
 const bar='<path d="M556.16 181H66.1602V219H556.16V181Z"/>';
 return '<svg class="aiMark25" viewBox="-44 147 716 513" fill="none" aria-hidden="true"><defs>'+
 '<linearGradient id="lip25" x1="0" x2=".8" y1=".1" y2=".86"><stop stop-color="#4c4d53"/><stop offset=".22" stop-color="#313136"/><stop offset=".56" stop-color="#1c1c1f"/><stop offset=".9" stop-color="#29292d"/><stop offset="1" stop-color="#161619"/></linearGradient>'+
 '<linearGradient id="face25" x2=".25" y2="1"><stop stop-color="#222226"/><stop offset=".25" stop-color="#1e1e22"/><stop offset=".87" stop-color="#141416"/><stop offset="1" stop-color="#19191c"/></linearGradient>'+
 '<radialGradient id="glass25" cx=".29" cy=".12" r=".93"><stop stop-color="#29292e"/><stop offset=".44" stop-color="#1f1f23"/><stop offset=".9" stop-color="#141416"/><stop offset="1" stop-color="#121214"/></radialGradient>'+
 '<g id="shape25">'+bar+'<ellipse cx="315" cy="312" rx="135" ry="130"/>'+frame+'</g></defs>'+
 '<use href="#shape25" fill="#080809" color="#080809" transform="translate(1 13)"/><use href="#shape25" fill="#101012" color="#101012" transform="translate(0 7)"/>'+
 frame.replace('currentColor','url(#lip25)').replace('width="45"','width="49"')+
 frame.replace('currentColor','url(#face25)')+
 '<ellipse cx="315" cy="312" rx="135" ry="130" fill="url(#glass25)" stroke="url(#lip25)" stroke-width="2.5"/>'+
 // Keep the top bar continuous across the lens, with a narrow shadow below its edge.
 '<g fill="#060607" opacity=".56" transform="translate(0 7)">'+bar+'</g>'+
 '<g stroke="url(#lip25)" stroke-width="2.5" fill="url(#face25)">'+bar+'</g>'+
 '<path d="M66 182H556" stroke="#48484d" stroke-width="2"/></svg>'
}
