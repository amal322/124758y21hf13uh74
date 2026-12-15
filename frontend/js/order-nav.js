/* Local order navigation. Selection filters the requirement rows only. */
function ownerBtn10(o){
 return btn('ordOwner9',o.id,ico(o.owner?'user-round':'user-round-plus',14)+'<span class="clip">'+
  (o.owner?'Владелец · '+esc(o.owner):'Назначить владельца')+'</span>'+ico('chevron-down',12),
  'txt oOwner10'+(o.owner?'':' missingOwner9'),o.owner?'Владелец заказа · '+o.owner:'Назначить владельца')
}
function orderFrame10(o,section,actions=''){
 const n=(db.contracts||[]).filter(c=>c.orderId===o.id).length;
 const segments=[['details','ordOpen','Детали','list'],['brief','ordBrief9','Бриф','file-text'],['contracts','ordContracts10','Контракты','file-pen-line']];
 const tabs=segments.map(([key,a,label,ic])=>btn(a,o.id,ico(ic,14)+label+(key==='contracts'&&n?'<small>'+n+'</small>':''),
  'oSegment10'+(section===key?' on':''),label,'aria-pressed="'+(section===key)+'"')).join('');
 return '<div class="head oHead10">'+btn('ordAll9','',ico('chevron-left',15)+'<span>Заказы</span>','txt oBack10','Все заказы')+
 '<h1 class="clip" title="'+esc(o.name)+'">'+esc(o.name)+'</h1><div class="spacer"></div><div class="oActions10">'+actions+'</div></div>'+
 '<div class="oTools10"><div class="oSegments10" role="group" aria-label="Разделы заказа">'+tabs+'</div>'+ownerBtn10(o)+'</div>'
}
function requirementFilter10(p){
 if(p.lines.length<2)return '';
 const rows=[['','Все требования',p.lines.length],['main','С основой',p.lines.filter(l=>l.readyHours).length],['reserve','С резервом',p.lines.filter(l=>l.reserveHours).length],['gap','С дефицитом',p.lines.filter(l=>l.gap).length]];
 return '<div class="oLocal10">'+ico('list-filter',14)+
 '<select id="oFilter10" aria-label="Покрытие требований">'+opts(rows.map(([k,t,n])=>[k,t+' · '+n]),f.locState10||'')+'</select>'+
 '<label>'+ico('search',14)+inp('localReq10',f.locQuery10||'','Категория или локация','type="search" aria-label="Найти в заказе" maxlength="150" id="oSearch10"')+'</label>'+
 '<small>Итоги по всему заказу</small></div>'
}
function orderLines10(o,p){
 const q=fold(f.locQuery10||''),s=f.locState10;
 const rows=p.lines.filter(l=>(!s||s==='main'&&l.readyHours||s==='reserve'&&l.reserveHours||s==='gap'&&l.gap)&&
  (!q||fold([reqName7(l.r),...reqSearch7(l.r),...l.matches.flatMap(m=>[m.loc.name,m.loc.city,aname(m.loc.agent)]),...(l.r.excludedIds||[]).map(id=>findLoc(id)?.name)].join(' ')).includes(q)));
 return rows.length?rows.map(l=>lineView7(o,l,false)).join(''):'<div class="oNone10">Нет подходящих требований '+btn('ordLocalReset10','','Сбросить фильтры','txt link')+'</div>'
}
function localOrderFilter10(reset=false){
 const o=orderById7(f.orderId),el=$('#oLines10');
 if(!o||!el||view!=='orders')return;
 const q=$('#oSearch10'),s=$('#oFilter10');
 if(!s||!q)return;
 if(reset)s.value=q.value='';
 f.locState10=s.value;f.locQuery10=q.value;tabSave();
 el.innerHTML=orderLines10(o,orderPlan7(o))
}
document.addEventListener('input',e=>{if(e.target.id==='oSearch10')localOrderFilter10()});
document.addEventListener('change',e=>{if(e.target.id==='oFilter10')localOrderFilter10()});
const modelTasks10=[['order','Разбор заказа'],['brief','Бриф'],['contract','Контракты'],['company','Профиль клиента'],['risks','Риски и нагрузка']];
function preferredModels10(fields){
 return Object.fromEntries(modelTasks10.map(([k])=>[k,String(fields.get('m_'+k)||'').trim()]))
}
function assistBriefButton10(){
 return '<span id="askBrief10" '+(integr8.llm?'':'hidden')+'>'+btn('pageSuggest10','',ico('sparkles',14)+'<span>Заполнить бриф</span>','txt','Заполнить бриф через LLM')+'</span>'
}
async function suggestBrief10(){
 const o=orderById7(f.orderId),el=$('#askBrief10 button'),hint=$('#briefNotice10');
 if(!o||!el||!hint||!integr8.llm||el.disabled||pageDraft9)return;
 const text=['Заказ '+ordHours(o),o.due?'Сдать до '+o.due:'',...pageLimits9(o),...o.requirements.map(r=>reqName7(r)+' · '+hr7(r.hours)),o.note,o.briefText].filter(Boolean).join('\n');
 if(text.length>100000){hint.textContent='Сократите исходный запрос. Общий лимит с учётом требований — 100 000 символов.';return}
 const run=async()=>{
  if(!el.isConnected)return;
  el.disabled=true;hint.textContent='Модель готовит черновик…';
  try{
   const {result}=await api8('assist',{kind:'brief',text});
   if(!el.isConnected||pageDraft9||o!==orderById7(f.orderId))return;
   const before=pageValues9(o),values={...before};let n=0;
   for(const [key] of pageSections9){
    if(o.briefDoc?.[key]?.trim())continue;
    const s=result?.[key];if(typeof s==='string'&&s.trim()&&s.length<=pageLimit9){values[key]=s.trim();n++}
   }
   if(!n){hint.textContent='Модель не нашла новых сведений для пустых разделов. Сохранённый текст оставлен без изменений.';return}
   pageDraft9={id:o.id,key:'overview',before,values};
   render();$$('.docInput9').forEach(pageSize9);
   const box=$('#briefNotice10');
   if(box)box.textContent='Черновик LLM · Проверьте текст перед сохранением. '+(result.warnings||[]).join(' ');
  }catch(e){if(hint.isConnected)hint.textContent=e.message}
  finally{el.disabled=false}
 };
 return askInline('Передать исходное описание, требования и ограничения в OpenAI для заполнения брифа? Сохранённые разделы останутся без изменений.','Заполнить',run)
}

