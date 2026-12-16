/* A full rejection changes future site eligibility. A head-count shortfall
   applies only to the affected visit. Never rewrite the baseline or HR. */
function incidentOpen17(l){return !!l?.incident17&&!l.incident17.closedAt}
function flagIncident17(o,r,j,e){
 const l=findLoc(j.siteId);
 if(!l)return;
 const moves=r.jobs.filter(b=>e.replacements.includes(b.id));
 const v={at:e.at,date:r.date,minute:e.minute,jobId:j.id,scope:r.id,orderId:o.id,order:o.name,prior:l.status,
  full:!j.devices,before:j.devices+e.free,remaining:j.devices,free:e.free,placed:e.moved,
  note:String(e.note||'').trim().slice(0,300),destinations:moves.map(t=>t.name+' · '+t.devices+' устр.').join(' / ')};
 l.incident17=v;
 if(v.full)l.status='red';
 log('loc',l.id,l.name,v.full?'Сбой · локация недоступна':'Сбой · часть команды отсутствует',
  [dt(v.date)+' · '+opClock15(v.minute),o.name,v.note,v.remaining+' из '+v.before+' устр. на месте',v.destinations?'Замена → '+v.destinations:'Нет доступной замены',v.free>v.placed?'Без назначения '+(v.free-v.placed):''].filter(Boolean).join(' · '))
}
function incidentTag17(l){
 if(!incidentOpen17(l))return '';
 const e=l.incident17;
 return '<small class="incidentTag17">'+ico('triangle-alert',12)+(e.full?'Сбой · недоступна':'Сбой · '+esc(e.remaining)+' из '+esc(e.before)+' устр.')+'</small>'
}
function incidentPanel17(l,small=false){
 if(!incidentOpen17(l))return '';
 const e=l.incident17;
 return '<div class="incidentBox17"><b>'+ico('triangle-alert',14)+(e.full?'Сбой · недоступна':'Частичный сбой')+'</b><p>'+esc(lifeDate8(e.date)?dt(e.date):'')+' · '+opClock15(e.minute)+' · '+esc(e.order)+'</p>'+
 (e.note?'<p translate="no">'+esc(e.note)+'</p>':'')+'<p>Осталось '+esc(e.remaining)+' из '+esc(e.before)+' устр.'+(e.full?' Новые выезды приостановлены.':' Изменение действует на этот выезд.')+'</p>'+
 (e.destinations?'<p>Замена → '+esc(e.destinations)+'</p>':'')+(e.free>e.placed?'<p>Без назначения '+number(e.free-e.placed)+' устр.</p>':'')+
 (small?(f.opDemo?'':btn('incident17Site',l.id,'Карточка локации'+ico('arrow-right',12),'txt link')):
 btn('incident17Restore',l.id,e.full?'Подтвердить доступность':'Снять отметку о сбое','btn')+
 btn('incident17Visit',l.id,'К выезду'+ico('arrow-right',12),'txt link'))+'</div>'
}
function incidentChain17(r,root){
 const all=[root];
 for(let i=0;i<all.length;i++)for(const j of r.jobs)if(j.fromJob===all[i].id&&!all.includes(j))all.push(j);
 return all
}
function incidentStrip17(r,bakery){
 const chain=incidentChain17(r,bakery),sub=chain.slice(1),active=sub.find(j=>j.state==='planned'),last=active||chain.at(-1);
 const names=chain.map(j=>'<span class="'+(j.state==='issue'?'lost17':'')+'">'+esc(j.name)+(j.state==='issue'?' · сбой':' · '+j.devices+' устр.')+'</span>').join(' → ');
 return '<div class="opDemo15 branch17">'+ico('route',15)+'<span>'+names+(last.state==='issue'?' · Резерв исчерпан':'')+'</span><div class="spacer"></div>'+
 (active?btn('incident17Fail',active.id,'Сбой резерва','btn opWarn15','Разыграть отказ запасной площадки'):'')+
 btn('op15Job',last.id,(sub.length?'Открыть замену':'Открыть выезд')+ico('arrow-right',13),'txt link')+'</div>'
}
function incidentRehearse17(o,r,key){
 if(!isTraining16()&&db!==opDemoDb15)throw Error('Доступно только в учебном режиме.');
 const j=r.jobs.find(x=>x.id===key&&x.fromJob&&x.state==='planned');
 if(!j)return;
 const apply=(p,type,minute)=>opApply15(o,r,{scope:r.id,id:id(),source:'demo',jobId:j.id,personId:p.personId,type,minute,
  at:Date.parse(r.date+'T00:00:00+05:00')+minute*60000,free:j.devices,note:type==='issue'?'Резервная площадка не смогла принять устройства.':''});
 for(const p of j.crew){
  const phase=()=>opPhase15(r,r.jobs.find(x=>x.id===key),p.personId);
  if(phase()==='planned')apply(p,'depart',p.depart);
  if(phase()==='enroute')apply(p,'arrive',p.arrive)
 }
 apply(j.crew[0],'issue',Math.max(...j.crew.map(p=>p.arrive)));
 log('order',o.id,o.name,'Сбой резерва',dt(r.date)+' · '+j.name)
}
function incidentAction17(a,key){
 if(a==='incident17Fail'&&view==='planning'){
  if(f.opDemo){
   try{withDemo15((o,r)=>incidentRehearse17(o,r,key))}catch(e){return toast(e.message)}
  }else{
   const {o,r}=currentShift16();
   if(!isTraining16()||!r||opSaved15(o,r.date,shiftNo18(r))!==r||!flowPersist16(()=>incidentRehearse17(o,r,key)))return;
   reviewsPulse17()
  }
  f.opTab='gantt';return opRefreshUi15()
 }
 const l=findLoc(key);if(!l)return;
 if(a==='incident17Site'){go('list');return setPick('loc',key)}
 if(!incidentOpen17(l))return;
 const e=l.incident17;
 if(a==='incident17Visit')return go('planning',{orderId:e.orderId,opDate:e.date,opShift18:shiftNo18(opRuns15().find(x=>x.id===e.scope)),opTab:'gantt',opJob:e.jobId});
 if(a==='incident17Restore'){
  if(e.full&&l.status==='red')l.status=e.prior==='green'?'green':'yellow';
  e.closedAt=Date.now();log('loc',l.id,l.name,'Сбой снят',statusNames[l.status]);commit('Карточка обновлена. История смены сохранена.')
 }
}

