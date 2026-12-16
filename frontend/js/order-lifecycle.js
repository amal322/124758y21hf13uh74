/* A launch freezes the requirement-to-site split for audit. Current matching can change;
   no location reservation or actual production is inferred from the launch. */
function migrateLife8(data){
 if(Array.isArray(data?.orders))for(const o of data.orders){
  if(o&&o.plan==null&&['active','done','archived'].includes(o.stage))o.stage='review'
 }
 return data
}
const lifeUnits8=h=>Math.round(h*100);
const lifeNumber8=v=>Number.isFinite(v)&&v>=0&&v<=1000000&&lifeUnits8(v)/100===v;
const lifeDate8=v=>memoDateOK(v)&&v>='0001-01-01';
function validLife8(o){
 if(!o)return false;
 if(o.stage!=='active')return (o.stage===undefined||o.stage==='draft'||o.stage==='review')&&o.plan==null;
 const p=o.plan;
 if(!p||!lifeDate8(p.start)||!lifeDate8(p.end)||p.start>p.end||(o.due&&p.end>o.due))return false;
 if(typeof p.launchedAt!=='string'||!Number.isFinite(Date.parse(p.launchedAt))||new Date(p.launchedAt).toISOString()!==p.launchedAt)return false;
 if(!Array.isArray(p.lines)||!p.lines.length||!Array.isArray(o.requirements)||p.lines.length!==o.requirements.length)return false;
 const used=new Map();
 return p.lines.every((line,i)=>{
  const r=o.requirements[i];
  if(!line||!r||line.key!==ordKey(r)||line.target!==r.hours||!lifeNumber8(line.target)||line.target<.01)return false;
  if(!lifeNumber8(line.collected)||!lifeNumber8(line.accepted)||line.accepted>line.collected||!lifeNumber8(line.gap)||!Array.isArray(line.sites))return false;
  const seen=new Set;
  let units=lifeUnits8(line.gap);
  for(const site of line.sites){
   if(!site||typeof site.id!=='string'||!/^[a-z0-9_-]+$/i.test(site.id)||seen.has(site.id)||typeof site.name!=='string'||!site.name.trim())return false;
   if(!['main','reserve'].includes(site.bucket)||!lifeNumber8(site.hours)||site.hours<.01)return false;
   if((r.siteId&&site.id!==r.siteId)||r.excludedIds?.includes(site.id)||(o.locationIds?.length&&!o.locationIds.includes(site.id)))return false;
   const n=lifeUnits8(site.hours);
   used.set(site.id,(used.get(site.id)||0)+n);
   if(o.siteLimit!=null&&used.get(site.id)>lifeUnits8(o.siteLimit))return false;
   seen.add(site.id);units+=n;
   if(units>lifeUnits8(line.target))return false;
  }
  return units===lifeUnits8(line.target)
 })
}
function lifeTotals8(o){
 const out={target:0,collected:0,accepted:0,remaining:0};
 for(const row of o.plan?.lines||[]){
  for(const key of ['target','collected','accepted'])out[key]+=lifeUnits8(row[key]);
  // Overproduction on one environment never clears the deficit on another.
  out.remaining+=Math.max(0,lifeUnits8(row.target)-lifeUnits8(row.collected))
 }
 for(const key in out)out[key]/=100;
 return out
}
function allocationSnapshot8(line){
 return line.matches.filter(m=>m.hours>0&&['main','reserve'].includes(m.bucket))
   .map(m=>({id:m.loc.id,name:m.loc.name,hours:m.hours,bucket:m.bucket}))
}
function makeLife8(o,plan,start,end,ack){
 if(o.stage!=='review'||o.plan!=null)return {error:'Заказ уже запущен или не взят в работу.'};
 if(!o.owner?.trim())return {error:'Назначьте владельца в карточке заказа перед запуском.'};
 if(!lifeDate8(start)||!lifeDate8(end))return {error:'Укажите даты начала и окончания сбора.',field:!lifeDate8(start)?'lifeStart8':'lifeEnd8'};
 if(end<start)return {error:'Конец сбора не может быть раньше начала.',field:'lifeEnd8'};
 if(o.due&&end>o.due)return {error:'Завершите сбор не позднее срока сдачи заказа.',field:'lifeEnd8'};
 if((plan.reserveHours||plan.gap)&&!ack)return {error:'Подтвердите запуск с задачами на проверку или поиск локаций.',field:'lifeAck8'};
 const lines=plan.lines.map(line=>({key:ordKey(line.r),target:line.hours,gap:line.gap,
  sites:allocationSnapshot8(line),collected:0,accepted:0}));
 const next={...o,stage:'active',plan:{start,end,launchedAt:new Date().toISOString(),lines}};
 return validLife8(next)?{next}:{error:'Проверьте требования и распределение часов в заказе.'}
}
function stageControl8(o,planning=false){
 const stage=o.stage||'draft',icon=stage==='active'?'play':stage==='review'?'clock-3':'circle-dashed';
 const status='<span class="lifeStage8 '+stage+'">'+ico(icon,14)+esc(orderStages7[stage])+'</span>';
 if(planning||o.plan)return status;
 if(stage==='review')return status+btn('ordLifeDraft',o.id,ico('undo-2',13)+'Вернуть в очередь','btn');
 return stage==='draft'?status+btn('ordLifeReview',o.id,'Взять в работу'+ico('arrow-right',13),'btn violet'):status
}
function planningView9(o){
 if(!o||!['review','active'].includes(o.stage)){
  return header('Планирование')+empty('План недоступен','Выберите другой заказ в списке планов.',
   btn('pl11Home','','Все планы','btn'),'calendar-days')
 }
 const p=orderPlan7(o);
 const head='<div class="head planTop9 planTop11">'+btn('pl11Home','',ico('chevron-left',15)+'Планирование','txt backPlan11','Все планы')+
  '<div class="spacer"></div>'+regOwner9(o)+(o.plan?ib('ordExport',o.id,'download','Выгрузить план и факт в CSV'):'')+'</div>';
 return head+'<section class="bodyScroll board7 planning9"><div class="planningInner9">'+
  '<h2 translate="no">'+esc(o.name)+'</h2>'+orderMeta9(o,true)+orderLifecycle8(o,p)+
  (o.plan?'':planningRows9(p))+'</div></section>'
}
function planningRows9(p){
 const part=(name,h,cls='')=>'<span class="'+(h?cls:'')+'">'+name+' <b>'+hr7(h)+'</b></span>';
 const header='<div class="planCap9">'+ico('layers',15)+'Распределение по локациям<span>'+p.lines.length+'</span></div>';
 const rows=p.lines.map(line=>{
  const allocation=allocationSnapshot8(line);
  const items=allocation.map(m=>'<li><span>'+esc(m.name)+planSiteMode11(m.id,line.r)+'</span><span class="'+(m.bucket==='main'?'main7':'reserve7')+'">'+(m.bucket==='main'?'Основа':'Резерв')+'</span><span>'+hr7(m.hours)+'</span></li>');
  if(line.gap)items.push('<li><span>Найти локации</span><span class="late7">Не хватает</span><span>'+hr7(line.gap)+'</span></li>');
  return '<details class="planLine9"><summary><span class="planLabel9">'+ico('chevron-right',13)+
   '<b>'+esc(reqName7(line.r))+'</b><strong>'+hr7(line.hours)+'</strong></span>'+
   '<span class="planSubtitle9">'+[line.readyHours?part('Основа',line.readyHours,'main7'):'',line.reserveHours?part('Резерв',line.reserveHours,'reserve7'):'',line.gap?part('Найти',line.gap,'late7'):''].filter(Boolean).join('')+'</span></summary>'+
   '<ul>'+items.join('')+'</ul></details>'
 }).join('');
 return '<div class="planLines9">'+header+rows+'</div>'
}
function planRate9(start,end,target){
 if(!lifeDate8(start)||!lifeDate8(end)||end<start)return '';
 const n=1+(Date.parse(end)-Date.parse(start))/86400000;
 return count(n,'день','дня','дней')+' · '+number(Math.ceil(lifeUnits8(target)/n)/100)+' ч/день'
}
document.addEventListener('input',e=>{
 const x=e.target;if(view!=='planning'||!['lifeStart8','lifeEnd8','lifeAck8'].includes(x.id))return;
 const rate=$('#planRate9'),box=$('.lifeError8');
 if(rate)rate.textContent=planRate9($('#lifeStart8').value,$('#lifeEnd8').value,+rate.dataset.target);
 if(box)box.hidden=true
});
function planStarter8(o,p){
 return '<div class="lifeMetrics8"><span>План <b>'+hr7(p.hours)+'</b></span><span>Основа <b>'+hr7(p.readyHours)+'</b></span>'+
  '<span>Резерв <b class="reserve7">'+hr7(p.reserveHours)+'</b></span><span>Найти <b class="late7">'+hr7(p.gap)+'</b></span></div>'+planUsage11(o,p)+planWork12(o,p)+btn('ordToPlan',o.id,ico('chart-gantt',14)+'Открыть расчёт','btn violet')
}
function lifeTempo8(p,remaining,today=day()){
 if(!remaining)return 'План сбора выполнен';
 if(p.end<today)return 'Срок сбора истёк';
 const from=today>p.start?today:p.start;
 const days=1+(Date.parse(p.end)-Date.parse(from))/86400000;
 return (today<p.start?'С начала сбора нужно ':'Нужно ')+number(Math.ceil(lifeUnits8(remaining)/days)/100)+' ч/день'
}
function lifeRow8(o,row,i,live){
 const label=reqName7(o.requirements[i]);
 const input=(key,title)=>field(title+', ч',inp(key,row[key],'','type="number" min="0" step="0.01" max="1000000" aria-label="'+esc(title+' · '+label)+'" '+(o.plan.start>day()?'disabled':'')));
 const changed=JSON.stringify(row.sites)!==JSON.stringify(allocationSnapshot8(live));
 const reserve=row.sites.reduce((s,m)=>s+(m.bucket==='reserve'?lifeUnits8(m.hours):0),0)/100;
 const pending=[reserve?'Проверить '+hr7(reserve):'',row.gap?'Найти '+hr7(row.gap):''].filter(Boolean).join(' · ');
 const items=row.sites.map(site=>'<li class="'+site.bucket+'">'+(site.bucket==='reserve'?'Проверить':'Основа')+' · '+esc(site.name)+' · '+hr7(site.hours)+'</li>');
 if(row.gap)items.push('<li class="gap">Найти локации · '+hr7(row.gap)+'</li>');
 return '<div class="lifeRow8" data-line="'+i+'"><div class="lifeLabel8"><b>'+esc(label)+'</b>'+
 '<span>План '+hr7(row.target)+' · Осталось '+hr7(Math.max(0,lifeUnits8(row.target)-lifeUnits8(row.collected))/100)+'</span>'+
 '<details class="lifeSnapshot8"><summary>На старте'+(pending?' · '+pending:' · Распределение часов')+'</summary><ul>'+items.join('')+'</ul></details>'+
 (changed?'<small>Подбор изменился. Актуальные площадки указаны в заказе.</small>':'')+'</div>'+
 input('collected','Собрано')+input('accepted','Принято')+'</div>'
}
function lifeMetrics9(o){
 const p=o.plan,totals=lifeTotals8(o);
 return '<div class="lifeMetrics8"><span>План <b>'+hr7(totals.target)+'</b></span><span>Собрано <b>'+hr7(totals.collected)+'</b></span><span>Принято <b>'+hr7(totals.accepted)+'</b></span>'+
 '<span>Осталось собрать <b>'+hr7(totals.remaining)+'</b></span><span>'+lifeTempo8(p,totals.remaining)+'</span></div>'
}
function orderLifecycle8(o,plan){
 if(o.stage==='review')return planStarter8(o,plan);
 if(o.stage!=='active'||!o.plan)return '';
 const p=o.plan,future=p.start>day();
 return riskView10(o,plan)+planUsage11(o,plan)+planWork12(o,plan)+'<details class="life8" open><summary>'+ico('chart-no-axes-column',15)+'План и факт <span>'+dt(p.start)+' – '+dt(p.end)+'</span></summary>'+
 '<div class="lifeBody8">'+lifeMetrics9(o)+
 p.lines.map((line,i)=>lifeRow8(o,line,i,plan.lines[i])).join('')+
 '<p class="lifeError8" role="alert" hidden></p><div class="lifeFoot8">'+
 (future?'<span>Ввод факта откроется '+dt(p.start)+'.</span>':'<span>Укажите итог с начала сбора по каждому требованию. Принятые часы подтверждает клиент.</span>'+
 btn('ordLifeSave',o.id,'Сохранить факт','btn'))+'</div></div></details>'
}
function lifeGuard8(a,k,el){
 if(view!=='planning'||a==='ordExport'||a==='hr10Risk'||a==='ordLifeSave'||a==='ordLifeLaunch')return false;
 const facts=!!$('.lifeRow8');
 const fields=$$(facts?'.lifeRow8 input':'.planDraft9 input');
 if(!fields.some(x=>x.type==='checkbox'?x.checked!==x.defaultChecked:x.value!==x.defaultValue))return false;
 askInline(facts?'Выйти без сохранения фактических часов?':'Выйти без сохранения дат и условий плана?','Не сохранять',()=>{
  for(const x of fields)if(x.type==='checkbox')x.checked=x.defaultChecked;else x.value=x.defaultValue;
  const rate=$('#planRate9');
  if(rate)rate.textContent=planRate9($('#lifeStart8').value,$('#lifeEnd8').value,+rate.dataset.target);
  act(a,k,el)
 });
 return true
}
function lifeUpdate8(o,values){
 if(o.stage!=='active'||!o.plan||o.plan.start>day())return {error:'Учёт часов доступен с начала сбора.'};
 if(!Array.isArray(values)||values.length!==o.plan.lines.length)return {error:'Проверьте строки плана.'};
 const next=clone(o),deltas=[];
 for(const [i,row] of next.plan.lines.entries()){
  const v=values[i];
  for(const field of ['collected','accepted']){
   if(!lifeNumber8(v?.[field]))return {error:'Укажите число от 0 до 1 000 000 с точностью до сотых часа.',i,field}
  }
  const recorded=(db.runs15||[]).filter(r=>r.orderId===o.id).flatMap(r=>r.jobs).filter(j=>j.line===i).reduce((n,j)=>n+lifeUnits8(j.actual||0),0)/100;
  if(v.collected<recorded)return {error:'В сменах уже зафиксировано '+hr7(recorded)+'. Итог не может быть меньше.',i,field:'collected'};
  if(v.accepted>v.collected)return {error:'Принятых часов больше, чем собранных. Проверьте строку '+(i+1)+'.',i,field:'accepted'};
  if(row.collected===v.collected&&row.accepted===v.accepted)continue;
  deltas.push(reqName7(o.requirements[i])+' · собрано '+hr7(row.collected)+' → '+hr7(v.collected)+', принято '+hr7(row.accepted)+' → '+hr7(v.accepted));
  row.collected=v.collected;row.accepted=v.accepted
 }
 return {next,deltas}
}
function lifecycleAct8(a,k,el,confirmed=false){
 const o=orderById7(k);
 const planning=['ordLifeLaunch','ordLifeSave'].includes(a);
 if(view!==(planning?'planning':'orders')||f.orderId!==k||!o)return;
 const show=(message,field)=>{
  const display=$('.lifeError8');
  if(display){display.textContent=message;display.hidden=false;display.scrollIntoView({block:'nearest'})}else toast(message);
  field?.focus?.()
 };
 const save=(action,description)=>{
  orderCommit7(o,action,description);render(a==='ordLifeLaunch');
  toast(storable?(a==='ordLifeReview'?action+'. Дальше — «Планирование» → «К планированию».':action):'Изменения только в этой вкладке. Скачайте копию данных.')
 };
 if(a==='ordLifeReview'&&(o.stage||'draft')==='draft'&&!o.plan){
  if(!o.owner?.trim())return show('Сначала назначьте владельца заказа.');
  o.stage='review';return save('Заказ взят в работу',orderStages7.review)
 }
 if(a==='ordLifeDraft'&&o.stage==='review'&&!o.plan){
  if(typeof approvalFor16==='function'&&approvalFor16(o))return show('Перед возвратом в очередь откройте план и нажмите «Изменить план».');
  o.stage='draft';return save('Заказ возвращён в очередь',orderStages7.draft)
 }
 if(a==='ordLifeLaunch')return;
 if(a==='ordLifeSave'&&o.stage==='active'){
  const fields=$$('.lifeRow8');
  if(fields.some((row,i)=>{const initial=$('[name=collected]',row).defaultValue;return initial!=null&&+initial!==o.plan.lines[i]?.collected}))return show('Пришли новые отметки операторов. Обновите данные смены перед сохранением.');
  const values=fields.map(row=>({collected:$('[name=collected]',row).valueAsNumber,accepted:$('[name=accepted]',row).valueAsNumber}));
  const result=lifeUpdate8(o,values);
  if(result.error)return show(result.error,result.field?$('[name='+result.field+']',fields[result.i]):null);
  if(!result.deltas.length){render();return toast('Данные не изменились')}
  o.plan=result.next.plan;return save('Факт обновлён',result.deltas.join(' • '))
 }
}

function shortReq8(r){
 return [r.siteId?findLoc(r.siteId)?.name:'',TAX[r.l2]?.[1]||r.l1,r.topic].filter(Boolean).join(' · ')
}
function builderMobile8(active){
 edit.mobile=active;
 $('.window')?.classList.toggle('pickMobile8',active)
}
