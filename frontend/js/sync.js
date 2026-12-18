/* v17 cloud · Синхронизация с WorldSense в обе стороны (только владельцы).
   Locations ↔ ws3:field.locs, people ↔ ws3:payroll.people (no money fields), orders ↔ ws3:orders.
   Shooting facts flow one way: ws3:field.days → order lines (the field bot and cards write there).
   Three-way merge against the last common snapshot (egox_ops_fin_settings 'sync.base').
   A field changed on one side wins; changed on both sides → v17 wins and the clash is listed.
   Deletions are never propagated, only listed. WorldSense keys are written with a hash check. */
let sync24={state:'idle',at:0,error:'',report:null,timer:null,pending:null};
const wsStage24={a:'green',t:'green',p:'yellow',o:'red',d:'red'};
const wsLocFields24=['name','city','agent','cap','status','lat','lng','cat'];
const wsPersonFields24=['name','position','dept'];
const wsOrderFields24=['name','client','due'];
const wsNum24=v=>{const n=parseFloat(v);return Number.isFinite(n)?Math.round(n*1e5)/1e5:null};
const wsPid24={v:wsId=>String(wsId).startsWith('v17-')?String(wsId).slice(4):'ws-'+wsSlug24(wsId),w:vId=>String(vId).startsWith('ws-')?null:'v17-'+vId};
function wsCanonW24(src){
 const field=src['ws3:field']||{},out={locs:{},people:{},orders:{}};
 for(const l of Array.isArray(field.locs)?field.locs:[])out.locs[l.id]={name:String(l.name||''),city:String(l.city||''),agent:String(l.agent||''),cap:Number(l.cap)||0,
  status:wsStage24[l.stage]||'yellow',lat:wsNum24(l.m?.lat),lng:wsNum24(l.m?.lng),cat:String(l.m?.l2||'')};
 for(const p of Array.isArray(src['ws3:payroll']?.people)?src['ws3:payroll'].people:[])if(p?.id)out.people[wsPid24.v(p.id)]={name:String(p.name||''),position:String(p.title||p.role||''),dept:String(p.dept||''),ws:p.id};
 for(const o of Array.isArray(src['ws3:orders'])?src['ws3:orders']:[])if(o?.id)out.orders[o.id]={name:String(o.name||''),client:String(o.client||''),due:String(o.due||'')};
 return out
}
function wsCanonV24(x){
 const out={locs:{},people:{},orders:{}},agentName=id=>x.agents.find(a=>a.id===id)?.name||'',dept=id=>x.org20?.departments?.find(d=>d.id===id)?.name||'';
 for(const l of x.locs)out.locs[l.id]={name:l.name,city:l.city||'',agent:agentName(l.agent),cap:Number(l.cap)||0,status:l.status,lat:wsNum24(l.lat),lng:wsNum24(l.lng),cat:TAX[l.cats?.[0]]?.[1]||''};
 for(const p of x.people||[])out.people[p.id]={name:p.name,position:p.position||'',dept:dept(p.departmentId)};
 for(const o of x.orders)if(['review','active'].includes(o.stage))out.orders[o.id]={name:o.name,client:o.client||'',due:o.due||''};
 return out
}
function wsMerge24(B,V,W){
 const r={toV:[],toW:[],createV:[],createW:[],conflicts:[],deleted:[],base:{locs:{},people:{},orders:{}}};
 const fields={locs:wsLocFields24,people:wsPersonFields24,orders:wsOrderFields24};
 for(const e of ['locs','people','orders']){
  const ids=new Set([...Object.keys(V[e]),...Object.keys(W[e]),...Object.keys(B?.[e]||{})]);
  for(const id of ids){
   const v=V[e][id],w=W[e][id],b=B?.[e]?.[id];
   if(v&&!w){if(b)r.deleted.push({e,id,side:'WorldSense',name:v.name});else{r.createW.push({e,id,rec:v});r.base[e][id]={...v}}continue}
   if(w&&!v){if(b)r.deleted.push({e,id,side:'v17',name:w.name});else if(e!=='orders'){r.createV.push({e,id,rec:w});r.base[e][id]={...w}}continue}
   if(!v&&!w)continue;
   const merged={};
   for(const f of fields[e]){
    const vv=v[f]??null,ww=w[f]??null,bb=b?b[f]??null:ww;
    if(vv===ww){merged[f]=vv;continue}
    if(vv===bb){merged[f]=ww;r.toV.push({e,id,f,value:ww,from:vv});continue}
    if(ww!==bb&&b)r.conflicts.push({e,id,f,v:vv,w:ww,name:v.name});
    merged[f]=vv;r.toW.push({e,id,f,value:vv,from:ww})
   }
   r.base[e][id]=merged
  }
 }
 return r
}
function wsAgentId24(x,name){
 if(!name)return '';
 const found=x.agents.find(a=>a.name.trim().toLowerCase()===name.trim().toLowerCase());
 if(found)return found.id;
 let id=wsSlug24(name)||'agent',n=1;while(x.agents.some(a=>a.id===id))id=wsSlug24(name)+'-'+(++n);
 x.agents.push({id,country:'UZ',name,phone:'',note:'Из WorldSense'});return id
}
function wsDeptId24(x,name){
 if(!name)return '';
 x.org20??={name:'EGOX',city:'Ташкент',head:'',departments:[]};
 const found=x.org20.departments.find(d=>d.name.trim().toLowerCase()===name.trim().toLowerCase());
 if(found)return found.id;
 const id='ws-'+wsSlug24(name);
 if(!x.org20.departments.some(d=>d.id===id))x.org20.departments.push({id,name,description:'Из WorldSense · Команда',color:wsColors24[x.org20.departments.length%wsColors24.length],lead:''});
 return id
}
function wsCatIndex24(name){const i=TAX.findIndex(t=>t[1]===name);return i<0?null:i}
function wsApplyV24(x,m,warn){
 for(const c of m.createV){
  const w=c.rec;
  if(c.e==='locs'){
   const cat=wsCatIndex24(w.cat);
   if(cat==null){warn.push('Локация «'+w.name+'» из WorldSense без категории v17 ('+(w.cat||'пусто')+') — не перенесена.');delete m.base.locs[c.id];continue}
   x.locs.push({id:c.id,name:w.name,org:'',country:'UZ',city:w.city||'Самарканд',address:'',agent:wsAgentId24(x,w.agent),cap:w.cap||20,status:w.status,rate:3,rates:{},hours:'',
    cats:[cat],task:'',lat:w.lat??39.6547,lng:w.lng??66.9521,exact:w.lat!=null&&w.lng!=null,io:'Indoor',note:'',contact:'',phone:'',fav:false,origin:'WorldSense'})
  }
  if(c.e==='people')x.people.push({id:c.id,name:w.name,week:[0,1,2,3,4,5],capacity:48,external:0,night:0,paused:false,tasks:0,onTime:0,pay:{},dispatch:{...wsBase24},
   portrait20:0,departmentId:wsDeptId24(x,w.dept),operator:/оператор|operator|поле|field/i.test(w.position+' '+w.dept),position:(w.position||'Сотрудник').slice(0,80),salary:0})
 }
 for(const ch of m.toV){
  if(ch.e==='locs'){
   const l=x.locs.find(y=>y.id===ch.id);if(!l)continue;
   if(ch.f==='agent')l.agent=wsAgentId24(x,ch.value);
   else if(ch.f==='cat'){const i=wsCatIndex24(ch.value);if(i!=null)l.cats=[i,...l.cats.filter(c=>c!==i)];else warn.push('Категория «'+ch.value+'» для «'+l.name+'» не найдена в v17.')}
   else if(ch.f==='lat'||ch.f==='lng'){if(ch.value!=null){l[ch.f]=ch.value;l.exact=true}}
   else if(ch.f==='cap')l.cap=Math.max(1,ch.value||1);
   else l[ch.f]=ch.value
  }
  if(ch.e==='people'){
   const p=x.people.find(y=>y.id===ch.id);if(!p)continue;
   if(ch.f==='dept')p.departmentId=wsDeptId24(x,ch.value);else if(ch.f==='position')p.position=(ch.value||'Сотрудник').slice(0,80);else p.name=ch.value
  }
  if(ch.e==='orders'){const o=x.orders.find(y=>y.id===ch.id);if(o)o[ch.f]=ch.value}
 }
}
function wsApplyW24(src,m,x,rates){
 const field=clone(src['ws3:field']||{}),payroll=clone(src['ws3:payroll']||{people:[]}),orders=clone(Array.isArray(src['ws3:orders'])?src['ws3:orders']:[]);
 field.locs??=[];payroll.people??=[];
 const changed=new Set;
 const blank=v=>Array.isArray(v)?[]:v&&typeof v==='object'?{}:typeof v==='number'?0:typeof v==='boolean'?false:'';
 const shape=t=>Object.fromEntries(Object.entries(t||{}).map(([k,v])=>[k,k==='m'?Object.fromEntries(Object.keys(v||{}).map(n=>[n,''])):blank(v)]));
 const stageFor=(status,old)=>wsStage24[old]===status?old:status==='green'?'a':status==='yellow'?'p':old==='d'?'d':'o';
 const main=x.orders.find(o=>o.id==='ord-50k');
 for(const c of m.createW){
  const v=c.rec;
  if(c.e==='locs'){
   const l={...shape(field.locs[0]),id:c.id,name:v.name,city:v.city,agent:v.agent,cap:v.cap,stage:stageFor(v.status,''),
    order:main?.plan?.lines?.some(n=>n.sites?.some(s=>s.id===c.id))?'50k':'',people:[],contract:'none'};
   const t=TAX[wsCatIndex24(v.cat)]||['',''];
   l.m={...(l.m||{}),io:'Indoor',l1:t[0],l2:v.cat,lat:v.lat==null?'':String(v.lat),lng:v.lng==null?'':String(v.lng),org:x.locs.find(y=>y.id===c.id)?.org||''};
   field.locs.push(l);changed.add('ws3:field')
  }
  if(c.e==='people'){
   const id=wsPid24.w(c.id);if(!id)continue;
   payroll.people.push({...shape(payroll.people[0]),id,name:v.name,title:v.position,role:'',dept:v.dept,currency:'USD',extraCur:'USD',entityId:'ent-egox',salary:0});
   m.base.people[c.id]={...v};changed.add('ws3:payroll')
  }
  if(c.e==='orders'){
   const o=x.orders.find(y=>y.id===c.id);if(!o)continue;
   orders.push({id:o.id,due:o.due||'',log:[],name:o.name,rate:Number(rates?.[o.id])||25,unit:'часов видео',notes:'Создан в EGOX Operations',client:o.client||'',
    status:'active',target:Number(o.wsTarget24)||Math.round(o.requirements.reduce((a,r)=>a+(Number(r.hours)||0),0)),entityId:'ent-egox'});
   changed.add('ws3:orders')
  }
 }
 for(const ch of m.toW){
  if(ch.e==='locs'){
   const l=field.locs.find(y=>y.id===ch.id);if(!l)continue;
   if(ch.f==='status')l.stage=stageFor(ch.value,l.stage);
   else if(ch.f==='lat'||ch.f==='lng'){l.m??={};l.m[ch.f]=ch.value==null?'':String(ch.value)}
   else if(ch.f==='cat'){const t=TAX[wsCatIndex24(ch.value)];l.m??={};l.m.l2=ch.value;if(t)l.m.l1=t[0]}
   else l[ch.f]=ch.value;
   changed.add('ws3:field')
  }
  if(ch.e==='people'){
   const p=payroll.people.find(y=>wsPid24.v(y.id)===ch.id);if(!p)continue;
   if(ch.f==='position')p.title=ch.value;else p[ch.f==='dept'?'dept':'name']=ch.value;
   changed.add('ws3:payroll')
  }
  if(ch.e==='orders'){const o=orders.find(y=>y.id===ch.id);if(o){o[ch.f]=ch.value;changed.add('ws3:orders')}}
 }
 return {values:{'ws3:field':field,'ws3:payroll':payroll,'ws3:orders':orders},changed}
}
// Facts: recorded hours from ws3:field.days into the main order and the closed order.
function wsFacts24(x,field,cfg){
 const days=Array.isArray(field?.days)?field.days:[],rec={};
 // A measured entry replaces estimates of the same point and day, so a day is never counted twice.
 const measured=new Set(days.filter(d=>d.meas).map(d=>d.d+'|'+d.id));
 for(const d of days){const h=Number(d.vol??d.rep)||0;if(!d.id||!h||!d.meas&&measured.has(d.d+'|'+d.id))continue;rec[d.id]??={};rec[d.id][d.order||'']=(rec[d.id][d.order||'']||0)+h}
 const recBy=(id,code)=>rec[id]?.[code]||0,overflow={},warn=[];
 const closed=cfg?.closed&&x.orders.find(o=>o.id===cfg.closed.id);
 if(closed?.plan){
  const locs=closed.plan.lines.map(l=>l.sites[0]?.id).filter(Boolean),sum=locs.reduce((a,id)=>a+recBy(id,cfg.closed.code),0);
  const ratio=sum?Math.min(1,cfg.closed.need/sum):0;
  for(const l of closed.plan.lines){const id=l.sites[0]?.id;l.collected=Math.round(recBy(id,cfg.closed.code)*ratio*100)/100;overflow[id]=recBy(id,cfg.closed.code)*(1-ratio)}
 }
 const main=x.orders.find(o=>o.id===(cfg?.main||'ord-50k'));
 if(!main?.plan)return warn;
 // One point can serve several types of the order (SAG, Фреско, Телефоны) and one type several points:
 // a point's hours are spread over its lines in proportion to the hours planned for it on each line.
 const seen=new Set,weight={},pairs=[];
 for(const l of main.plan.lines){
  l.collected=0;
  for(const s of l.sites||[]){if(!s?.id)continue;pairs.push([l,s]);weight[s.id]=(weight[s.id]||0)+(Number(s.hours)||0)}
 }
 const count={};for(const [,s] of pairs)count[s.id]=(count[s.id]||0)+1;
 for(const [l,s] of pairs){
  const got=recBy(s.id,'50k')+(overflow[s.id]||0),w=weight[s.id];
  l.collected+=w>0?got*(Number(s.hours)||0)/w:got/count[s.id];seen.add(s.id)
 }
 for(const l of main.plan.lines){
  l.collected=Math.round(l.collected*100)/100;
  const outside=/вне зелёного списка$/.test(main.requirements.find(r=>ordKey(r)===l.key)?.topic||'');
  if(outside&&l.collected>l.target){
   const r=main.requirements.find(q=>ordKey(q)===l.key);if(r){r.hours=l.collected;l.target=l.collected;if(l.sites[0])l.sites[0].hours=l.collected}
  }
 }
 // A point with facts but on no line goes onto the line of its own type while that line has room,
 // else onto its own line while the order has fewer lines than types (the v17 limit).
 for(const [id,by] of Object.entries(rec)){
  const h=Math.round(((by['50k']||0)+(overflow[id]||0))*100)/100;if(seen.has(id)||!h)continue;
  const l=x.locs.find(y=>y.id===id);
  if(!l){warn.push('Факт '+Math.round(h)+' ч на «'+id+'» без локации в v17.');continue}
  const k=l.cats[0],r=main.requirements.find(q=>q.l2===k&&!q.topic)||main.requirements.find(q=>q.l2===k),line=r&&main.plan.lines.find(n=>n.key===ordKey(r));
  const room=line?line.target-(line.sites||[]).reduce((a,s)=>a+(Number(s.hours)||0),0):0;
  if(line&&room>=h){
   line.sites.push({id:l.id,name:l.name,hours:h,bucket:'main'});r.preferredIds=[...new Set([...(r.preferredIds||[]),l.id])];
   line.collected=Math.round((line.collected+h)*100)/100;line.gap=Math.max(0,Math.round((line.gap-h)*100)/100);seen.add(id);continue
  }
  if(main.requirements.length>=TAX.length){warn.push('Факт '+Math.round(h)+' ч на «'+l.name+'»: '+(line?'строка «'+TAX[k][1]+'» уже заполнена.':'в заказе нет места для новой строки.'));continue}
  const q={l1:TAX[k][0],l2:k,topic:l.name+' · вне зелёного списка',hours:h,preferredIds:[l.id]};
  main.requirements.push(q);main.plan.lines.push({key:ordKey(q),target:h,gap:0,sites:[{id:l.id,name:l.name,hours:h,bucket:'main'}],collected:h,accepted:0});
  seen.add(id)
 }
 return warn
}
async function wsSync24({auto=false,confirm=false}={}){
 if(!onCloud23||cloudUser23?.role!=='owner'||trainingMode16())return null;
 if(sync24.state==='running')return null;
 if(store23.dirty||store23.conflict)return null;
 sync24.state='running';sync24.error='';
 try{
  for(let attempt=0;attempt<3;attempt++){
   const [ws,own]=await Promise.all([cloudRpc23('egox_ops_ws_get',{p_keys:['ws3:field','ws3:payroll','ws3:orders']}),cloudRpc23('egox_ops_fin_get',{})]);
   const src=Object.fromEntries(Object.entries(ws).map(([k,v])=>[k,v.value]));
   const base=own.settings?.['sync.base']||null,cfg=own.settings?.['sync.facts']||null;
   const x=clone(db),warn=[];
   const m=wsMerge24(base,wsCanonV24(x),wsCanonW24(src));
   const risky=!base||m.conflicts.length||m.createV.length>5||m.createW.length>5;
   if(risky&&!confirm){sync24.pending={m,base};sync24.state='review';wsSyncReview24(m,!base);return m}
   wsApplyV24(x,m,warn);
   warn.push(...wsFacts24(x,src['ws3:field'],cfg));
   const w=wsApplyW24(src,m,x,own.settings?.rates);
   // Check the v17 side first, so a base that fails the check never leaves WorldSense half-written.
   const next=normalize(clone(x)),changedV=JSON.stringify(db)!==JSON.stringify(next);
   if(changedV&&!valid(next))throw Error('После синхронизации база не прошла проверку v17. Ничего не записано ни в v17, ни в WorldSense.');
   for(const key of w.changed)await cloudRpc23('egox_ops_ws_put',{p_key:key,p_hash:ws[key]?.hash||'',p_value:w.values[key]}).catch(e=>{if(e.status===409)throw Object.assign(e,{retry:true});throw e});
   if(changedV){db=next;serviceSave23(JSON.stringify(db),store23.reviewsRaw)}
   await cloudRpc23('egox_ops_fin_set',{p_key:'sync.base',p_value:m.base});
   sync24={...sync24,state:'done',at:Date.now(),report:{toV:m.toV.length,toW:m.toW.length,createV:m.createV.length,createW:m.createW.length,conflicts:m.conflicts,deleted:m.deleted,warn},pending:null};
   if(!auto||m.toV.length||m.createV.length)render();
   if(!auto)toast('Синхронизировано с WorldSense');
   return sync24.report
  }
  throw Error('WorldSense менялся во время синхронизации. Повторите позже.')
 }catch(e){
  if(e.retry)return wsSync24({auto,confirm});
  sync24.state='error';sync24.error=e.message;if(!auto)toast(e.message);return null
 }finally{if(sync24.state==='running')sync24.state='idle'}
}
function wsSyncReview24(m,first){
 const label={locs:'Локация',people:'Сотрудник',orders:'Заказ'};
 const line=(t)=>'<div class="finRow24"><span>'+t.join('</span><span>')+'</span></div>';
 const fmt=v=>v==null||v===''?'—':String(v);
 modal('sync24','Синхронизация с WorldSense',
  '<p class="bodytext">'+(first?'Первая синхронизация: за основу взяты данные WorldSense, отличия из v17 будут записаны в WorldSense.':'Есть расхождения или много новых записей — проверьте перед записью.')+' Удаления не переносятся.</p>'+
  '<div class="finKpis24 wsKpis24">'+finKpi24('В WorldSense',number(m.toW.length+m.createW.length),'правок и новых')+finKpi24('В v17',number(m.toV.length+m.createV.length),'правок и новых')+
  finKpi24('Расхождения',number(m.conflicts.length),'побеждает v17',m.conflicts.length?'warn':'')+finKpi24('Удалены с одной стороны',number(m.deleted.length),'только список')+'</div>'+
  '<div class="wsLines24">'+
  m.createW.map(c=>line([label[c.e]+' → WorldSense','новая: '+esc(c.rec.name),'',''])).join('')+
  m.toW.map(c=>line([label[c.e]+' → WorldSense',esc(c.id)+' · '+c.f,esc(fmt(c.from)),esc(fmt(c.value))])).join('')+
  m.createV.map(c=>line([label[c.e]+' → v17','новая: '+esc(c.rec.name),'',''])).join('')+
  m.toV.map(c=>line([label[c.e]+' → v17',esc(c.id)+' · '+c.f,esc(fmt(c.from)),esc(fmt(c.value))])).join('')+
  m.deleted.map(d=>line([label[d.e],'удалена в '+d.side+': '+esc(d.name||d.id),'',''])).join('')+'</div>','Синхронизировать',true)
}
function wsSyncStart24(){
 if(!onCloud23||cloudUser23?.role!=='owner'||typeof window==='undefined'||sync24.timer)return;
 setTimeout(()=>wsSync24({auto:true}),4000);
 sync24.timer=setInterval(()=>{if(!document.hidden)wsSync24({auto:true})},5*60*1000)
}
