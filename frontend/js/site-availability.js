/* The venue reports worker-hours for ONE shift. These are not collected
   hours or an order-wide cap. Count shared tasks only within each row. */
function workRows12(loc,r){
 let rows=processRows12(loc,r.l2).filter(p=>!r.l1||TAX[p.l2][0]===r.l1);
 const q=fold(r.topic);
 if(!q)return rows;
 const exact=rows.filter(p=>fold(p.name)===q);
 if(exact.length)return exact;
 return rows.filter(p=>ctxMatch({name:'',org:'',cats:[],task:p.name,ideas:[]},q)?.kind==='known')
}
function workText12(p){
 return number(p.workers)+' чел. × '+hr7(p.hours)+' = '+hr7(processHours12(p))+'/смену'
}
function workDetails12(rows){
 if(!rows?.length)return '';
 return '<span class="workNames12">'+rows.map(p=>'<span'+(processHours12(p)?'':' class="late7"')+'>'+esc(p.name)+' · '+workText12(p)+'</span>').join('')+'</span>'
}
function workCatalog12(row,selected){
 const {k,ls,parent,loc}=row;
 const list=ls.flatMap(l=>processRows12(l,k).map(p=>({l,p})));
 if(!list.length)return '';
 return '<div class="workCatalog12">'+list.map(({p,l})=>{
  const r={l1:parent,l2:k,topic:p.name,siteId:l.id};
  const on=selected.has(ordKey(r));
  return btn('ordLiveWork12',JSON.stringify([l.id,p.id]),'<span>'+ico(on?'check':'plus',13)+esc(p.name)+(loc?'':'<small translate="no">'+esc(l.name)+'</small>')+'</span><span>'+workText12(p)+'</span>','workChoice12 '+(on?'on':''),(on?'Выбрано':'Добавить процесс')+' · '+p.name+' · '+l.name,'aria-pressed="'+on+'"')
 }).join('')+'</div>'
}
function workGroups12(o,r){
 const groups=new Map;
 if(!r.l1&&!r.topic)return [];
 for(const l of db.locs){
  if(!matchScope(l,o)||r.siteId&&l.id!==r.siteId||r.excludedIds?.includes(l.id))continue;
  for(const p of workRows12(l,r)){
   if(o.maxRate!=null&&priceFor(l,p.l2)>o.maxRate)continue;
   const k=p.l2+'|'+fold(p.name);
   if(!groups.has(k))groups.set(k,{name:p.name,l2:p.l2,units:0,rows:[]});
   const group=groups.get(k);
   group.units+=processUnits12(p);group.rows.push({p,l})
  }
 }
 return [...groups.values()]
}
function workFields12(row,r,o){
 const host=$('.workFields12',row);if(!host)return;
 const groups=workGroups12(o,r),active=groups.filter(g=>g.units>0);
 const label=active.length>1?'Разбить по процессам':'Уточнить процесс';
 const html=groups.length?'<span class="workCaption12">Работники площадки · за смену</span>'+
   groups.map(g=>'<div class="workGroup12"><b translate="no">'+esc(g.name)+'</b>'+
    g.rows.map(({p,l})=>'<div><span class="clip" title="'+esc(l.name)+'">'+esc(l.name)+'</span><span>'+workText12(p)+'</span></div>').join('')+'</div>').join('')+
   (!r.topic&&active.length?btn('ordLiveWork12','split',ico('layers',13)+label+(active.length>1?' · '+active.length:''),'txt link splitWork12','Разделить часы строки пропорционально доступным часам работников'):''):
   r.l1||r.topic?'<small>Нет данных о работниках. Укажите процессы в карточке локации.</small>':'';
 if(host._work12!==html){host.innerHTML=html;host._work12=html}
 host.hidden=!html
}
function workSplit12(r,groups){
 const active=groups.filter(g=>g.units>0);
 if(!active.length)return {error:'Нет доступных работников для разбивки.'};
 if(!Number.isFinite(+r.hours)||r.hours<0||r.hours>1000000)return {error:'Проверьте часы требования.'};
 const weights=active.map(g=>g.units);
 const sum=weights.reduce((a,b)=>a+b,0),target=Math.round(r.hours*100);
 // Proportional allocation in hundredths. Reserve a minimum hundredth only
 // when a share would otherwise be too small to form a legal requirement.
 const exact=weights.map(w=>target*(w/sum));
 let split;
 if(exact.some(x=>x<1))split=splitHours8(active.map(()=>({lock:false})),r.hours,weights);
 else{
  const cents=exact.map(Math.floor),missing=target-cents.reduce((a,b)=>a+b,0);
  const order=exact.map((x,i)=>({i,rem:x-cents[i]})).sort((a,b)=>b.rem-a.rem||a.i-b.i);
  for(let i=0;i<missing;i++)cents[order[i].i]++;
  split={values:cents.map(c=>c/100)}
 }
 if(split.error)return split;
 return {parts:active.map((g,i)=>({...r,l1:TAX[g.l2][0],l2:g.l2,topic:g.name,hours:split.values?.[i]??''}))}
}
function chooseWork12(k,el){
 const o=orderFields8(),req=o.requirements,rows=$$('.ordReq',menu);
 let idx,parts;
 if(k==='split'){
  idx=rows.indexOf(el.closest('.ordReq'));
  const r=req[idx];if(!r||r.topic)return;
  const result=workSplit12(r,workGroups12(o,r));
  if(result.error)return toast(result.error);
  parts=result.parts
 }else{
  const [sid,pid]=JSON.parse(k),l=findLoc(sid),p=processRows12(l).find(t=>t.id===pid);
  if(!p||!matchScope(l,o))return;
  const r={siteId:sid,l2:p.l2,l1:TAX[p.l2][0],topic:p.name,hours:''};
  const old=req.findIndex(x=>ordKey(x)===ordKey(r));
  if(old>=0){
   rows[old].scrollIntoView({block:'nearest'});builderMobile8(false);
   $('[name=ohours]',rows[old]).focus();return
  }
  // Only refine a visible empty or untouched row. Manually specified amounts
  // on general lines stay with the user unless they use the split control.
  idx=req.findIndex((x,i)=>!x.topic&&((!x.l1&&!x.hours&&!x.siteId)||
   (x.l1===r.l1&&(!x.siteId||x.siteId===sid)&&(x.l2===r.l2||x.l2==null)&&(!x.hours||untouched11(x,rows[i])))));
  if(idx>=0)r.hours=req[idx].hours||'';
  parts=[r]
 }
 if(!parts?.length)return;
 if(req.length+parts.length-(idx>=0?1:0)>TAX.length)return toast('Превышен лимит требований в заказе.');
 const others=new Set(req.flatMap((x,i)=>i===idx?[]:[ordKey(x)]));
 if(parts.some(p=>others.has(ordKey(p))))return toast('Такой процесс уже выбран. Проверьте часы в его строке.');
 const html=parts.map(r=>ordRow(r,-1,!!r.hours&&k==='split')).join('');
 if(idx>=0)rows[idx].outerHTML=html;else $('#ordReqs').insertAdjacentHTML('beforeend',html);
 inForm=true;ordRefresh();
 const row=$$('.ordReq',menu)[idx>=0?idx:req.length];
 row?.scrollIntoView({block:'nearest'});
 if(k==='split')toast('Часы распределены по доступности работников. Их можно изменить в строках.')
}
function planWork12(o,p){
 const lines=o.plan?o.plan.lines.map((line,i)=>({r:o.requirements[i],hours:line.target,sites:line.sites})):
  p.lines.map(line=>({r:line.r,hours:line.hours,sites:allocationSnapshot8(line)}));
 const used=lines.filter(line=>line.sites.length);
 if(!used.length)return '';
 const events=new Map;let hasData=false;
 const body=used.map(line=>line.sites.map(s=>{
  const loc=findLoc(s.id),rows=loc?.status==='red'?[]:workRows12(loc,line.r);
  const key=loc?.id||s.id;
  const supply=rows.reduce((n,p)=>n+processUnits12(p),0);
  if(rows.length)hasData=true;
  const reason=loc?.status==='red'?'Площадка недоступна':!rows.length?'Нет данных о работниках':'';
  const data=rows.map(proc=>{
   const k=key+':'+proc.id,n=events.get(k)||0;events.set(k,n+1);
   return '<div class="pwItem12"><span translate="no">'+esc(proc.name)+'</span><span>'+number(proc.workers)+' чел.</span><span>'+hr7(proc.hours)+'/чел.</span><b>'+hr7(processHours12(proc))+'/смену</b></div>'
  }).join('');
  const countShifts=rows.length?(supply?Math.ceil(Math.round(s.hours*100)/supply):0):null;
  const need=countShifts===null?'':countShifts?count(countShifts,'смена','смены','смен'):'Нет доступных часов';
  return '<div class="pwBlock12"><div class="pwHead12"><span>'+esc(s.name)+' · '+esc(line.r.topic||TAX[line.r.l2]?.[1]||line.r.l1)+'</span><b>'+hr7(s.hours)+'</b></div>'+
   (reason?'<small>'+reason+'</small>':data+'<small class="'+(countShifts?'':'late7')+'">По доступности работников · '+need+'</small>')+'</div>'
 }).join('')).join('');
 const overlap=[...events.values()].some(n=>n>1);
 return '<details class="pw12"'+(hasData?' open':'')+'><summary>'+ico('users-round',14)+'Процессы и работники площадок'+(hasData?'':'<small>Нет данных</small>')+'</summary>'+
  (overlap?'<p class="reserve7">Один процесс указан в нескольких строках. Распределите его часы между требованиями.</p>':'')+
  (hasData?body+'<p>Минимум смен для каждой строки по текущей доступности работников. Проверьте совпадения смен и наличие устройств отдельно.</p>':'<p>Укажите процессы, число работников и часы за смену в карточках локаций.</p>')+'</details>'
}

