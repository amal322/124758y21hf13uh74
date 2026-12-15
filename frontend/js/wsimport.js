/* v17 cloud · Импорт из WorldSense (только владельцы).
   Reads ws3:field and ws3:payroll (app_private) and ws3:orders (app_shared) with the
   owner's own session. The location list with planned hours is passed at run time
   (it is not part of this public bundle). wsPlan24 builds a preview, wsApply24 merges
   it into the working base after confirmation. Salaries are never copied: the shared
   base is visible to every member, money stays in Финансы for owners. */
let wsPreview24=null;
const wsBase24={base:'Самарканд',lat:39.6547,lng:66.9521,start:480,end:1080,rate:4};
const wsColors24=['#7189f3','#d6a552','#b18bea','#52b899','#e58a7b','#5fb2d6','#c9d382','#e7a4c7'];
function wsSlug24(s){
 const map={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya',ў:'o',қ:'q',ғ:'g',ҳ:'h'};
 return String(s||'').toLowerCase().split('').map(c=>map[c]??c).join('').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'x'
}
async function wsFetch24(){
 const keys=encodeURIComponent('("ws3:field","ws3:payroll")'),sk=encodeURIComponent('("ws3:orders")');
 const [p,s]=await Promise.all([cloudRest23('app_private?select=key,value&key=in.'+keys),cloudRest23('app_shared?select=key,value&key=in.'+sk)]);
 const m=Object.fromEntries([...(p||[]),...(s||[])].map(r=>[r.key,typeof r.value==='string'?JSON.parse(r.value):r.value]));
 if(!m['ws3:field'])throw Error('Данные WorldSense не открылись под этой учётной записью.');
 return m
}
// spec: {order:{id,name,client,clientId,due,start,owner,city,rate}, agents:[{id,name}],
//  newLocs:[{id,name,org,cats,agent,cap,note,city}], lines:[{n,topic,hours,loc,cat,now}],
//  closed:{id,name,target,need,rate,client,clientId}, drafts:[{id,name,hours,cat,rate,client,clientId,note}]}
function wsPlan24(src,spec,base){
 const field=src['ws3:field']||{},days=Array.isArray(field.days)?field.days:[],wsLocs=Array.isArray(field.locs)?field.locs:[];
 const warn=[],next=clone(base),now=new Date().toISOString();
 next.agents??=[];next.locs??=[];next.customers??=[];next.orders??=[];next.people??=[];next.events??=[];
 // Agents
 const agentByName=new Map(next.agents.map(a=>[a.name.trim().toLowerCase(),a.id]));
 for(const a of spec.agents||[]){
  if(agentByName.has(a.name.toLowerCase()))continue;
  next.agents.push({id:a.id,country:'UZ',name:a.name,phone:'',note:a.note||''});agentByName.set(a.name.toLowerCase(),a.id)
 }
 const agentId=name=>name?agentByName.get(String(name).trim().toLowerCase())||'':'';
 // Facts per location and WorldSense order code (status only; hours come from wsFacts24)
 const rec={};
 for(const d of days){const h=Number(d.vol??d.rep)||0;if(!d.id||!h)continue;rec[d.id]??={};rec[d.id][d.order||'']=(rec[d.id][d.order||'']||0)+h}
 const recBy=(id,code)=>rec[id]?.[code]||0;
 // Locations: update known, add new
 const locById=new Map(next.locs.map(l=>[l.id,l]));
 const newIds=new Set;
 for(const n of spec.newLocs||[]){
  if(locById.has(n.id))continue;
  // The same fields as the bundled seed locations; everything else is optional in v17.
  const l={id:n.id,name:n.name,org:n.org||'',country:'UZ',city:n.city||'Самарканд',address:'',agent:agentId(n.agent),cap:n.cap||20,
   status:'yellow',rate:3,rates:{},hours:'',cats:[...n.cats],task:n.task||'',lat:n.lat??39.6547,lng:n.lng??66.9521,exact:false,io:'Indoor',
   note:n.note||'',contact:'',phone:'',fav:false,origin:'WorldSense · '+now.slice(0,10)};
  next.locs.push(l);locById.set(l.id,l);newIds.add(l.id)
 }
 for(const w of wsLocs){
  const l=locById.get(w.id);if(!l)continue;
  if(!l.agent&&w.agent)l.agent=agentId(w.agent);
  if(typeof w.cap==='number'&&w.cap>0)l.cap=w.cap
 }
 for(const line of spec.lines||[]){
  const l=locById.get(line.loc);
  if(!l){warn.push('Нет локации '+line.loc+' для «'+line.topic+'»');continue}
  if(!l.cats.includes(line.cat))l.cats=[...l.cats,line.cat];
  // Two different statuses: being in the order (the plan line) and the point's own status
  // (capacity, = WorldSense stage). The green list only sets the status of points new to v17.
  if(newIds.has(l.id)&&(line.now||recBy(l.id,'50k')||recBy(l.id,'1150')))l.status='green'
 }
 // Customer
 const cust=spec.order.clientId;
 if(!next.customers.some(c=>c.id===cust))next.customers.push({id:cust,name:spec.order.client,contact:'',role:'',email:'',notes:''});
 const wsOrders=Array.isArray(src['ws3:orders'])?src['ws3:orders']:[],wsOrder=id=>wsOrders.find(o=>o.id===id);
 const reqOf=(cat,hours,loc,topic)=>({l1:TAX[cat][0],l2:cat,topic,hours,preferredIds:loc?[loc]:[]});
 // Closed order (1150): requirements split by recorded share. Hours are filled by wsFacts24:
 // the first `need` recorded hours close it, the rest counts toward the main order.
 let closed=null;
 if(spec.closed){
  const c=spec.closed,locs=(c.locs||[]).filter(id=>recBy(id,c.code)>0&&locById.get(id)),sum=locs.reduce((a,id)=>a+recBy(id,c.code),0);
  if(sum){
   let left=c.target;
   const req=locs.map((id,i)=>{const t=i===locs.length-1?left:Math.round(c.target*recBy(id,c.code)/sum);left-=t;return {id,t}});
   const requirements=req.map(({id,t})=>reqOf(locById.get(id).cats[0],t,id,locById.get(id).name));
   closed={id:c.id,stage:'active',owner:spec.order.owner,country:'UZ',city:spec.order.city,clientId:cust,client:spec.order.client,name:wsOrder(c.id)?.name||c.name,
    requirements,locationIds:[],due:c.due||spec.order.start,maxRate:null,siteLimit:null,hoursPerDevice:null,
    note:'Импорт из WorldSense. Первые '+c.need+' ч записи закрывают заказ при браке 30%, остальное учитывается в «'+spec.order.name+'».',
    briefDoc:{overview:'',constraints:'',delivery:'',acceptance:''},
    plan:{start:c.start||'2026-11-26',end:c.due||spec.order.start,launchedAt:now,lines:requirements.map((r,i)=>({key:ordKey(r),target:r.hours,gap:0,
     sites:[{id:req[i].id,name:locById.get(req[i].id).name,hours:r.hours,bucket:'main'}],collected:0,accepted:0}))}}
  }
 }
 // Main order from the green list: hours = how much to record at each location.
 const requirements=[],lines=[];
 for(const x of spec.lines||[]){
  const l=locById.get(x.loc);if(!l)continue;
  const r=reqOf(x.cat,x.hours,l.id,x.topic);
  requirements.push(r);lines.push({key:ordKey(r),target:x.hours,gap:0,sites:[{id:l.id,name:l.name,hours:x.hours,bucket:'main'}],collected:0,accepted:0})
 }
 const main={id:spec.order.id,stage:'active',owner:spec.order.owner,country:'UZ',city:spec.order.city,clientId:cust,client:spec.order.client,name:spec.order.name,
  requirements,locationIds:[],due:spec.order.due,maxRate:null,siteLimit:null,hoursPerDevice:null,wsTarget24:spec.order.target||null,
  note:'Зелёный список локаций от '+now.slice(0,10)+': часы — сколько записать на точке (до брака). Факт — по объёму карт из WorldSense.',briefDoc:{overview:'',constraints:'',delivery:'',acceptance:''},
  plan:{start:spec.order.start,end:spec.order.due,launchedAt:now,lines}};
 const drafts=(spec.drafts||[]).map(d=>({id:d.id,stage:'review',owner:spec.order.owner,country:'UZ',city:d.city||spec.order.city,clientId:cust,client:spec.order.client,name:wsOrder(d.id)?.name||d.name,
  requirements:[reqOf(d.cat,d.hours,'',d.topic||'')],locationIds:[],due:d.due||wsOrder(d.id)?.due||'',maxRate:null,siteLimit:null,hoursPerDevice:null,note:d.note||'',briefDoc:{overview:'',constraints:'',delivery:'',acceptance:''}}));
 for(const o of [main,closed,...drafts].filter(Boolean)){
  const i=next.orders.findIndex(x=>x.id===o.id);
  if(i<0)next.orders.push(o);else next.orders[i]=o
 }
 const cfg={main:main.id,closed:spec.closed?{id:spec.closed.id,code:spec.closed.code,need:spec.closed.need}:null};
 warn.push(...wsFacts24(next,field,cfg));
 // People from WorldSense «Команда» without salaries; ids follow the sync mapping.
 const staff=Array.isArray(src['ws3:payroll']?.people)?src['ws3:payroll'].people:[];
 for(const p of staff){
  if(!p?.id||!String(p.name||'').trim())continue;
  const id=wsPid24.v(p.id),position=String(p.title||p.role||'').slice(0,80)||'Сотрудник',dept=wsDeptId24(next,String(p.dept||'').trim());
  const person={id,name:String(p.name).trim(),week:[0,1,2,3,4,5],capacity:48,external:0,night:0,paused:false,tasks:0,onTime:0,pay:{},dispatch:{...wsBase24},
   portrait20:0,departmentId:dept,operator:/оператор|operator|поле|field/i.test(position+' '+(p.dept||'')),position,salary:0};
  const i=next.people.findIndex(x=>x.id===id);
  if(i<0)next.people.push(person);else next.people[i]={...next.people[i],name:person.name,position,departmentId:dept||next.people[i].departmentId}
 }
 next.events.unshift({type:'order',id:main.id,title:main.name,action:'Импорт из WorldSense',details:requirements.length+' строк · '+next.locs.length+' локаций · '+next.people.length+' сотрудников',at:now});
 const ml=next.orders.find(o=>o.id===main.id).plan.lines,cl=closed?next.orders.find(o=>o.id===closed.id).plan.lines:[];
 const stats={agents:next.agents.length-base.agents.length,locsNew:next.locs.length-base.locs.length,green:next.locs.filter(l=>l.status==='green').length,
  lines:ml.length,target:spec.lines.reduce((a,l)=>a+l.hours,0),collected:ml.reduce((a,l)=>a+l.collected,0),people:next.people.length-(base.people||[]).length,
  depts:next.org20?.departments?.length||0,closed:cl.reduce((a,l)=>a+l.collected,0),drafts:drafts.length};
 return {next,warn,stats,main:next.orders.find(o=>o.id===main.id),closed:closed&&next.orders.find(o=>o.id===closed.id),cfg}
}
function wsValid24(plan){
 const errors=[];
 if(!valid(plan.next))errors.push('База не прошла общую проверку v17.');
 for(const o of [plan.main,plan.closed].filter(Boolean))if(typeof validLife8==='function'&&!validLife8(o))errors.push('Заказ «'+o.name+'» не прошёл проверку плана.');
 return errors
}
async function wsImport24(spec){
 if(!onCloud23||cloudUser23?.role!=='owner')throw Error('Импорт доступен владельцам в облачной версии.');
 if(trainingMode16())throw Error('Откройте рабочую базу.');
 const src=await wsFetch24(),plan=wsPlan24(src,spec,db),errors=wsValid24(plan);
 wsPreview24={plan,errors,spec};
 const s=plan.stats;
 modal('wsImport24','Импорт из WorldSense','<p class="bodytext">Проверьте перед сохранением. Учёт и данные WorldSense не меняются.</p>'+
  '<div class="finKpis24 wsKpis24">'+
  finKpi24('Строк в заказе',number(s.lines),'«'+esc(plan.main.name)+'»')+finKpi24('План',h24(s.target),'по зелёному списку')+
  finKpi24('Записано',h24(s.collected),'факт по картам')+finKpi24('Новые локации',number(s.locsNew),s.green+' зелёных всего')+
  finKpi24('Сотрудники',number(s.people),s.depts+' отделов, без окладов')+finKpi24('Заказ 1150',h24(s.closed),'записано в зачёт')+'</div>'+
  '<div class="wsLines24">'+plan.main.plan.lines.map(l=>'<div class="finRow24"><span>'+esc(plan.main.requirements.find(r=>ordKey(r)===l.key)?.topic||'')+'</span><span>'+esc(l.sites[0].name)+'</span><span>'+h24(l.target)+'</span><span>'+h24(l.collected)+'</span></div>').join('')+'</div>'+
  (plan.warn.length?'<div class="wsWarn24">'+plan.warn.map(w=>'<p>'+ico('circle-alert',13)+esc(w)+'</p>').join('')+'</div>':'')+
  (errors.length?'<p class="err">'+errors.map(esc).join(' ')+'</p>':''),errors.length?'':'Сохранить в рабочую базу',true);
 return {stats:s,warn:plan.warn,errors}
}
function wsApply24(){
 if(!wsPreview24||wsPreview24.errors.length)return toast('Импорт не готов.');
 const before=db;
 try{
  db=normalize(clone(wsPreview24.plan.next));
  if(!valid(db))throw Error('Проверка не пройдена.');
  serviceSave23(JSON.stringify(db),store23.reviewsRaw);
  const {cfg,spec}={cfg:wsPreview24.plan.cfg,spec:wsPreview24.spec};
  storable=true;wsPreview24=null;closeFloat();go('orders');toast('Данные WorldSense перенесены. Дальше — первая синхронизация.');
  Promise.all([cloudRpc23('egox_ops_fin_set',{p_key:'sync.facts',p_value:cfg}),spec.rates?cloudRpc23('egox_ops_fin_set',{p_key:'rates',p_value:spec.rates}):null])
   .then(()=>{fin24.state='idle';return wsSync24()}).catch(e=>toast(e.message))
 }catch(e){db=before;notice23(e)}
}
