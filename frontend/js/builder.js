function deskMode8(mode){
 edit.mode=mode;
 const tabs=[['cat','Категории','layers'],['loc','Локации','map-pin'],['brief','Текст и файл','paperclip'],['calc','Расчёт','calculator']];
 $('.deskTabs8').innerHTML=tabs.map(([id,name,icon])=>btn('ordLiveMode',id,ico(icon,14)+name,'pill '+(mode===id?'on':''),'','aria-pressed="'+(mode===id)+'"')).join('');
 $('#deskTools8').innerHTML=mode==='calc'||mode==='brief'?'':'<div class="deskSearch8"><label>'+ico('search',15)+inp('desksearch',edit.query,mode==='cat'?'Категория, процесс или материал':'Локация, город или агент','type="search" id="deskSearch8" aria-label="Поиск в конструкторе" autocomplete="off"')+'</label>'+
 builderCountry11(orderFields8())+
 (mode==='loc'?sel('facet8',uniq(TAX.map(t=>t[0])).sort(),edit.l1,'Все L1','id="facet8" aria-label="Фильтр L1"'):
  '<label class="checkAll8"><input type="checkbox" id="allCats8" '+(edit.all?'checked':'')+'>С локациями</label>')+'</div>';
 const box=$('#live7');box.innerHTML=mode==='brief'?briefEditor8():'';box.scrollTop=0;
 refreshBrief12();
 if(mode==='brief')showParsed8()
}
function freeze8(row,on){
 row.dataset.frozen=String(on);
 const button=$('.freeze8',row);
 button.innerHTML=ico(on?'lock-keyhole':'lock-keyhole-open',13);button.setAttribute('aria-pressed',String(on));
 button.title=on?'Разрешить перераспределение':'Зафиксировать часы';button.setAttribute('aria-label',button.title)
}
// Largest remainder, integer hundredths. Never erase explicit hours.
function splitHours8(rows,total,weights){
 const target=Math.round(total*100),fixed=rows.reduce((s,r)=>s+(r.lock?Math.round(r.hours*100):0),0);
 const free=rows.map((r,i)=>({i,w:weights?.[i]??1})).filter(x=>!rows[x.i].lock);
 if(!rows.length||!target)return {values:null};
 if(fixed>target)return {error:'Зафиксировано больше часов, чем в заказе.'};
 if(!free.length)return fixed===target?{values:null}:{error:'Снимите фиксацию хотя бы с одной строки.'};
 const rest=target-fixed;
 if(rest<free.length)return {error:'Не хватает часов для всех строк. Увеличьте объём или снимите фиксацию.'};
 const sum=free.reduce((s,r)=>s+r.w,0);
 if(!sum||free.some(x=>x.w<=0))return {error:'Для части строк нет вместимости. Задайте их часы вручную или выберите «Поровну».'};
 let given=0;
 const values=rows.map(r=>r.hours);
 for(const x of free){
  const exact=(rest-free.length)*x.w/sum;
  const cents=1+Math.floor(exact);given+=cents;x.rem=exact-Math.floor(exact);values[x.i]=cents
 }
 free.sort((a,b)=>b.rem-a.rem||a.i-b.i);
 for(let i=0;i<rest-given;i++)values[free[i].i]++;
 for(const x of free){values[x.i]/=100;if(values[x.i]>1000000)return {error:'На одну строку можно указать до 1 000 000 ч.'}}
 return {values}
}
function orderFields8(){
 return readOrder7(Object.fromEntries([...new FormData($('#modal'))].map(([k,v])=>[k,v.trim()])))
}
function rebalance8(o){
 const rows=$$('.ordReq',menu),target=+$('[name=ototal]',menu).value,method=$('[name=omethod]',menu).value;
 const locks=rows.map(row=>row.dataset.frozen==='true');
 const data=o.requirements.map((r,i)=>({hours:r.hours,lock:locks[i]}));
 edit.problem='';
 if(method!=='manual'&&target>0&&rows.length){
  let weights;
  if(method==='capacity'){
   const participants=orderPlan7({...o,requirements:o.requirements.map(r=>({...r,hours:0}))}).lines.map(line=>line.matches.filter(m=>['main','reserve'].includes(m.bucket)));
   const uses=new Map;
   participants.forEach((ls,i)=>{if(!locks[i])for(const {loc} of ls)uses.set(loc.id,1+(uses.get(loc.id)||0))});
   weights=participants.map(ls=>ls.reduce((s,m)=>s+m.loc.cap/(uses.get(m.loc.id)||1),0))
  }
  const res=splitHours8(data,target,weights);edit.problem=res.error||'';
  if(res.values)rows.forEach((row,i)=>{
    if(locks[i])return;
    const field=$('[name=ohours]',row);o.requirements[i].hours=res.values[i];
    if(field.value!==String(res.values[i]))field.value=res.values[i]
    if(row.dataset.add11)row.dataset.hours11=String(res.values[i])
  })
 }
 const sum=o.requirements.reduce((s,r)=>s+Math.round(r.hours*100),0)/100;
 if(target&&Math.round(target*100)!==Math.round(sum*100)&&rows.length&&!edit.problem)edit.problem='Разница с объёмом заказа — '+hr7(Math.abs(sum-target))+'.';
 $('#nreq8').textContent=rows.length?rows.length+' · '+hr7(sum):'';
 const note=$('#splitNote8');
 note.textContent=edit.problem||(!rows.length?'Выбирайте категории и локации в конструкторе.':!target?'Задайте общий объём или заполните часы в строках.':locks.some(Boolean)?'Часы с замком не меняются при распределении.':method==='capacity'?'Доли зависят от вместимости подходящих площадок.':'');
 note.classList.toggle('late7',!!edit.problem);
 $('[data-act=ordLiveClearLocks]',menu).hidden=!locks.some(Boolean);
 $('[data-act=ordLiveMean]',menu).hidden=!data.some(x=>x.hours>0)||!data.some(x=>!x.hours);
 rows.forEach((row,i)=>{
  const r=o.requirements[i],label=$('.entryLabel8',row);
  if(!$('.entryFields8',row)?.hidden)workFields12(row,r,o);
  $('span',label).textContent=shortReq8(r)||'Новое требование';
  label.title=reqName7(r)||'Параметры требования';label.setAttribute('aria-label',label.title)
 })
}
function catalog8(o){
 const q=fold(edit.query),byLoc=edit.mode==='loc', rows=[], selected=new Map(o.requirements.map((r,i)=>[ordKey(r),i])), listings=new Map();
 for(const l of db.locs.filter(l=>matchScope(l,o))){
   for(const k of l.cats){
    if(o.maxRate!=null&&priceFor(l,k)>o.maxRate)continue;
    if(!listings.has(k))listings.set(k,[]);
    listings.get(k).push(l)
   }
 }
 const query=edit.query.trim();
 const quick=q&&query.length<=140?exactReq7({topic:query,l1:'',l2:null}):null;
 for(const [k,[parent,title]] of TAX.entries()){
  if(byLoc&&edit.l1&&parent!==edit.l1)continue;
  const ls=listings.get(k)||[];
  const found=!q||fold([title,parent,families9[parent]?.[0],...(categoryAliases7[title]||[])].join(' ')).includes(q);
  if(!byLoc){
    if(!ls.length&&edit.all)continue;
    const hits=found?[]:ls.map(l=>ctxRecord(l,q)).filter(Boolean);
    const hit=hits.find(m=>m.kind==='known')||hits.find(m=>m.kind==='idea');
    const example=!found&&exampleHit9(title,q);
    if(!found&&!hits.length&&!example)continue;
    // A contextual hit is a lead, never proof. Keep the searched process in
    // the requirement so a broad category match cannot claim its volume.
    const topic=(hit||example)&&quick?.topic?query:'';
    rows.push({k,parent,title,ls,hit,topic,icon:ls[0]?iconFor(ls[0]):'layers'})
  }else for(const l of ls){
    const hit=found?null:ctxRecord(l,q);
    if(!found&&!hit)continue;
    const topic=hit&&hit.kind!=='field'&&quick?.topic?query:'';
    rows.push({k,parent,title,ls:[l],loc:l,hit,topic,icon:iconFor(l)})
  }
 }
 rows.sort((a,b)=>byLoc?a.loc.name.localeCompare(b.loc.name,'ru'):b.ls.length-a.ls.length||a.title.localeCompare(b.title,'en'));
 let actions='';
 if(!byLoc&&quick?.topic&&!selected.has(ordKey(quick)))actions=btn('ordLiveTopic','',ico('plus',14)+'<span class="clip">Добавить процесс «'+esc(quick.topic)+'»</span>','txt link topic8');
 const renderRow=row=>{
  const {k,parent,title,ls,loc,icon,topic}=row;
  const r={l1:parent,l2:k,topic,siteId:loc?.id};
  const on=selected.has(ordKey(r)),price=ls.length?Math.min(...ls.map(l=>priceFor(l,k))):null;
  const level=loc&&typeof levelLabel9==='function'?levelLabel9(loc):'';
  const name=loc?.name||title,sub=loc?[title,loc.city,aname(loc.agent),level].filter(Boolean).join(' · '):parent;
  const additional=topic?'<span class="process9">+ '+esc(topic)+'</span>':'';
  const id=topic?[k,loc?.id||'',topic]:[k,loc?.id||''];
  const description=loc?'':' aria-description="'+esc((categoryWork9[title]||[]).join('. '))+'"';
  return btn('ordLivePick',JSON.stringify(id),
    '<span class="catIcon8">'+ico(icon,16)+'</span><span class="choiceName7"><b>'+(loc?dotStatus(loc.status):'')+esc(name)+'</b>'+additional+(loc?'<small>'+esc(sub)+'</small>'+(typeof modeBadge11==='function'?modeBadge11(loc,k):''):'')+'</span>'+
    '<span class="where8">'+(loc?loc.cap+' устр.':ls.length?sites(ls.length):'Нужно найти')+'</span>'+
    '<span class="unit8">'+(price==null?'—':(ls.some(l=>priceFor(l,k)>price)?'от ':'')+ordUSD(price)+'/ч')+'</span><span class="tick8">'+ico(on?'check':'plus',15)+'</span>'+
    (!loc?categoryHint9(row):''),
    'catRow8 '+(on?'chosen':''),(on?'Убрать · ':'Добавить · ')+name+' · '+sub+(topic?' · '+topic:''),'aria-pressed="'+on+'"'+description)+workCatalog12(row,selected)
 };
 if(!byLoc)return groupCatalog9(o,rows,renderRow,actions);
 return '<div class="catTop8"><span>Локации · '+uniq(rows.map(r=>r.loc.id)).length+'</span><span class="spacer"></span>Стоимость сбора</div>'+rows.map(renderRow).join('')+
 (!rows.length?'<div class="ordMiss">По этим условиям ничего не найдено. Измените поиск или ограничения заказа.</div>':'')
}
function updateLive7(){
 clearTimeout(previewTimer7);
 const preview=$('#live7'),badge=$('#mobilePlan7');if(fly!=='order'||!preview||!badge)return;
 const o=orderFields8();
 rebalance8(o);
 updateTitle9(o);
 edit.batch11=batchRows11(o.requirements,$$('.ordReq',menu));
 const all=o.requirements.length;
 o.requirements=o.requirements.filter(r=>r.l1||fold(r.topic));
 const duplicate=new Set(o.requirements.map(ordKey)).size!==o.requirements.length;
 const invalid=$$('input[type=number]',menu).some(x=>x.validity.badInput||x.value!==''&&!x.validity.valid);
 const missing=all!==o.requirements.length||o.requirements.some(r=>!r.hours);
 const err=duplicate?'Объедините одинаковые требования.':invalid?'Проверьте часы, лимиты и ставку.':'';
 const plan=orderPlan7(o),cost=plan.hours>plan.gap?'≈ '+ordUSD(plan.readyCost+plan.reserveCost):'—';
 const summary=err||(!all?'':('Основа '+hr7(plan.readyHours)+' · Резерв '+hr7(plan.reserveHours)+' · Не хватает '+hr7(plan.gap)+(cost==='—'?'':' · '+cost)));
 $('#qty8').textContent=all?'Выбрано · '+all:'';
 const digest=$('#digest8');
 const stat=(text,value,cls='')=>'<div><small>'+text+'</small><b class="'+cls+'">'+value+'</b></div>';
 digest.innerHTML=edit.mode==='calc'||!all?'':err?'<p class="late7">'+err+'</p>':'<div class="miniPlan8">'+
  stat('Заказ',hr7(plan.hours))+stat('Основа',hr7(plan.readyHours),plan.readyHours?'main7':'')+
  stat('Резерв',hr7(plan.reserveHours),plan.reserveHours?'reserve7':'')+stat('Не хватает',hr7(plan.gap),plan.gap?'late7':'')+
  stat('Сбор с резервом',cost)+'</div>'+(missing?'<p>Есть строки без объёма. Расчёт по заполненным часам.</p>':'');
 badge.textContent=summary;
 if(inForm)scheduleDraft12();
 if(edit.mode==='brief')return;
 const html=edit.mode==='calc'?(err?'<div class="ordMiss">'+err+'</div>':
  (!o.requirements.length?'<div class="ordMiss">Выберите категории или локации для расчёта.</div>':'')+
  (missing?'<div class="ordMiss">Заполните часы по всем требованиям.</div>':'')+
  (plan.hours?planHead7(o,plan):'')+plan.lines.map(l=>lineView7(o,l,true)).join('')):catalog8(o);
 if(edit.previous!==html||!preview.firstChild){
  const scope=JSON.stringify([edit.mode,edit.query,edit.l1,edit.all,o.country]);
  const sy=scope===edit.scrollScope9?preview.scrollTop:0;preview.innerHTML=html;preview.scrollTop=sy;edit.previous=html;edit.scrollScope9=scope
 }
}
function builderAct8(a,k,el){
 if(fly!=='order')return;
 const row=el?.closest('.ordReq'),rs=$$('.ordReq',menu);
 if(a==='ordLiveMobile')return builderMobile8(!edit.mobile);
 if(a==='ordLiveBranch')return toggleFamily9(k);
 if(a==='ordLiveMode'){deskMode8(k);edit.previous=null;updateLive7();return}
 if(a.startsWith('ordLiveBrief'))return briefAct8(a,k);
 if(a==='ordLiveExpand'){
  const fields=$('.entryFields8',row);fields.hidden=!fields.hidden;el.setAttribute('aria-expanded',String(!fields.hidden));if(!fields.hidden){const o=orderFields8();workFields12(row,o.requirements[rs.indexOf(row)],o)}return
 }
 if(a==='ordLiveBulk11'||a==='ordLiveGroup11'){
   if(!applyBatch11(a,k,rs))return
 }else if(a==='ordLiveFreeze'){
   if(!$('[name=ohours]',row).value)return toast('Сначала укажите часы.');
   freeze8(row,row.dataset.frozen!=='true')
 }else if(a==='ordLiveClearLocks')rs.forEach(row=>freeze8(row,false));
 else if(a==='ordLiveDrop')row.remove();
 else if(a==='ordLiveUnsite'){row.dataset.site='';$('.fixedSite8',row).remove()}
 else if(a==='ordLiveMean'){
  const inputs=rs.map(r=>$('[name=ohours]',r)),known=inputs.filter(x=>+x.value>0);
  if(!known.length)return;
  const m=Math.round(known.reduce((s,x)=>s+Math.round(x.value*100),0)/known.length)/100;
  const blank=inputs.filter(x=>!+x.value);
  if($('[name=ototal]',menu).value){
   for(const field of known)freeze8(field.closest('.ordReq'),true);
   $('[name=omethod]',menu).value='equal'
  }else{blank.forEach(x=>x.value=m);$('[name=omethod]',menu).value='manual'}
 }else if(['ordLivePick','ordLiveManual','ordLiveTopic'].includes(a)){
  let r={l1:'',l2:null,topic:'',hours:''};
  if(a==='ordLivePick'){
    const [cat,site,topic='']=JSON.parse(k);r.l1=TAX[cat][0];r.l2=cat;r.topic=topic;if(site)r.siteId=site
  }else if(a==='ordLiveTopic')r.topic=edit.query.trim();
  const current=orderFields8().requirements;
  const index=current.findIndex(x=>ordKey(x)===ordKey(r));
  // A concrete L2 refines an untouched, newly selected L1. Existing or
  // edited general requirements remain the user's own separate choices.
  const broad=a==='ordLivePick'?current.findIndex((x,i)=>x.l1===r.l1&&x.l2==null&&(!x.topic||x.topic===r.topic)&&untouched11(x,rs[i])):-1;
  const blank=broad>=0?broad:current.findIndex(x=>!x.l1&&!x.topic&&!x.hours&&!x.siteId);
  if(index>=0&&a!=='ordLiveManual')rs[index].remove();
  else{
   if(rs.length>=TAX.length&&blank<0)return toast('В одном заказе до '+TAX.length+' требований.');
   if(blank>=0)rs[blank].outerHTML=ordRow(r);
   else $('#ordReqs').insertAdjacentHTML('beforeend',ordRow(r));
   const item=$$('.ordReq',menu)[blank>=0?blank:rs.length];item.scrollIntoView({block:'nearest'});
   if(a==='ordLiveManual')$('[name=otopic]',item).focus()
  }
 }else return;
 inForm=true;clearCheck5();$('.err',menu).hidden=true;ordRefresh();
 if(a==='ordLiveBulk11'||a==='ordLiveGroup11'){
  const next=$$('[data-act="'+a+'"]',$('#live7')).find(b=>b.dataset.key===k);
  next?.focus({preventScroll:true})
 }
 if(a==='ordLivePick'&&el){
  const next=$$('.catRow8',$('#live7')).find(b=>b.dataset.key===k);
  next?.focus({preventScroll:true})
 }
}

function sourceKey8(x){return /^[A-Z0-9_-]{1,40}:[A-Z0-9_-]{1,50}:\d{1,16}(?:\.\d{1,9})?$/i.test(x)}
function validSource8(o){return o.sourceSlack===undefined||typeof o.sourceSlack==='string'&&sourceKey8(o.sourceSlack)}
function slackHref8(id){
 if(!sourceKey8(id)||id.startsWith('FILE:'))return '';
 const url=messages8.find(x=>x.id===id)?.url;
 if(url&&/^https:\/\/[a-z0-9-]+\.slack\.com\/archives\/[A-Z0-9]+\/p\d+$/i.test(url))return url;
 const [team,c,t]=id.split(':');
 return 'https://app.slack.com/client/'+team+'/'+c+'/thread/'+c+'-'+t
}
function sourceTag8(o){
 if(!o.sourceSlack)return '';
 const url=slackHref8(o.sourceSlack);
 return url?'<a href="'+esc(url)+'" class="source8" target="_blank" rel="noreferrer">'+slackIcon8()+'Сообщение Slack'+ico('arrow-up-right',13)+'</a>':'<span>'+slackIcon8()+'Из выгрузки Slack</span>'
}
