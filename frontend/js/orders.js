/* Orders store demand only. The suggested locations are rebuilt from the current registry. */
// A process can bring in a related site without reclassifying it or clearing the visit.
function contextRequirement(l,r){
 const direct=!r.l1||l.cats.some(k=>TAX[k][0]===r.l1&&(r.l2===null||k===r.l2));
 const explicit=r.topic?.trim();
 if(!explicit&&direct)return {direct:true,hit:null,topic:''};
 const topic=explicit||({'Metal Fabrication Workshop':'металл','Metal Hardware Building Materials Manufacturing':'металл','Woodworking Shop':'дерево','Sewing Factory':'шитьё','Packaging Factory':'упаковка','Plastic Factory':'пластик','Leather Workshop':'кожа'})[TAX[r.l2]?.[1]];
 if(!topic)return null;
 const hit=ctxMatch(l,topic);
 if(hit?.source==='Работники площадки'&&direct&&r.l1&&!workRows12(l,{...r,topic}).length)return null;
 return hit?{direct,hit,topic}:null
}
function exactProcessScope(l,hit){
 // Free-text matches to the same broad material cannot clear a different operation.
 if(hit?.kind!=='known'||!l.memo?.scope||hit.text.endsWith('…'))return false;
 const body=fold(l.memo.scope+' '+(l.memo.terms||''));
 if(/(?:^| )(?:без|не|нет|только|кроме|нельзя|запре\S*|исключ\S*|огранич\S*|no|not|forbid\S*|except\S*|without|exclud\S*|only|prohibit\S*)(?: |$)/u.test(body))return false;
 const actual=fold(hit.text);
 return !!actual&&l.memo.scope.split(/[\n;|]+/).some(x=>fold(x)===actual)
}
const ordKey=r=>JSON.stringify([r.l1,r.l2,fold(r.topic),r.siteId||'']);
function orderValid(o){
  const textOk=(x,n)=>typeof x==='string'&&x.length<=n;
  const keyOk=k=>textOk(k,120)&&/^[a-z0-9_-]+$/i.test(k);
  const moneyOk=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000&&Math.abs(x*100-Math.round(x*100))<1e-6;
  if(!o||!keyOk(o.id)||!textOk(o.name,160)||!o.name.trim()||!textOk(o.note,1600)||!textOk(o.city,90)||!(o.country===''||allCodes.includes(o.country))||!(o.maxRate===null||moneyOk(o.maxRate)))return false;
  if((o.stage!==undefined&&(typeof o.stage!=='string'||!Object.hasOwn(orderStages7,o.stage)))||(o.client!==undefined&&!textOk(o.client,120))||(o.due!==undefined&&o.due!==''&&(!memoDateOK(o.due)||o.due<'0001-01-01')))return false;
  if(![o.siteLimit,o.hoursPerDevice].every(x=>x==null||moneyOk(x)&&x>=0.01))return false;
  const idsOk=a=>a===undefined||(Array.isArray(a)&&a.every(keyOk)&&new Set(a).size===a.length);
  if(!Array.isArray(o.locationIds)||!o.locationIds.every(keyOk)||new Set(o.locationIds).size!==o.locationIds.length)return false;
  if(!Array.isArray(o.requirements)||!o.requirements.length||o.requirements.length>TAX.length)return false;
  if(!validLife8(o)||!validSource8(o)||!validBriefDoc9(o))return false;
  if(o.owner!==undefined&&!textOk(o.owner,120))return false;
  if(o.clientId!==undefined&&!keyOk(o.clientId))return false;
  return o.requirements.every((r,i,arr)=>r&&(!Object.hasOwn(r,'siteId')||keyOk(r.siteId))&&typeof r.l1==='string'&&(r.topic===undefined||textOk(r.topic,140))&&(TAX.some(c=>c[0]===r.l1)||r.l1===''&&!!fold(r.topic))&&
    (r.l2===null||(Number.isInteger(r.l2)&&TAX[r.l2]?.[0]===r.l1))&&
    typeof r.hours==='number'&&r.hours>=0.01&&r.hours<=1000000&&moneyOk(r.hours)&&
    idsOk(r.excludedIds)&&idsOk(r.preferredIds)&&!(r.preferredIds||[]).some(k=>r.excludedIds?.includes(k))&&
    !arr.slice(0,i).some(q=>ordKey(q)===ordKey(r)));
}
function orderMatches(o,r){
  const rank=[];
  for(const loc of db.locs){
    if(!matchScope(loc,o))continue;
    const related=contextRequirement(loc,r);if(!related)continue;
    const work=loc.processes?.length?workRows12(loc,r):[];
    const choices=[];
    for(const cat of loc.cats.length?loc.cats:[null]){
      if(!matchCategory(loc,cat,o,r,work,related))continue;
      const rate=priceFor(loc,cat);
      const priced=Number.isFinite(rate)&&rate>=0;
      choices.push({cat,rate:priced?rate:null});
    }
    if(!choices.length)continue;
    choices.sort((a,b)=>(a.rate??Infinity)-(b.rate??Infinity));
    const {cat,rate}=choices[0],reasons=[];
    if(related.hit?.kind==='idea')reasons.push('Подтвердить процесс');
    if(!related.direct||!loc.cats.length)reasons.push('Уточнить категорию и ставку');
    if(related.hit&&permitState(loc)==='yes'&&!exactProcessScope(loc,related.hit))reasons.push('Сверить процесс с разрешением');
    if(related.hit&&r.l2==null&&new Set(loc.cats.filter(k=>!r.l1||TAX[k]?.[0]===r.l1).map(k=>priceFor(loc,k))).size>1)reasons.push('Уточнить ставку процесса');
    if(loc.status!=='green')reasons.push('Съёмок ещё не было');
    if(!loc.exact||!Number.isFinite(loc.lat)||!Number.isFinite(loc.lng))reasons.push('Уточнить GPS');
    let permit=permitState(loc);
    if(permit!=='yes')reasons.push(permit==='none'?'Проверить право на сбор':'Право на сбор · '+permitNames[permit]);
    if(rate===null)reasons.push('Указать ставку');
    if(!loc.cap)reasons.push('Уточнить вместимость');
    const unavailable=work.length>0&&!work.some(p=>p.workers&&p.hours)&&
        (r.l2!=null||!!r.topic||loc.cats.filter(i=>!r.l1||TAX[i][0]===r.l1).every(i=>work.some(p=>p.l2===i)));
    if(unavailable)reasons.push('Нет доступных часов работников');
    rank.push({loc,cat,rate,...related,work,unavailable,reasons,ready:!reasons.length});
  }
  return rank.sort((a,b)=>Number(b.ready)-Number(a.ready)||
    Number(a.hit?.kind==='idea')-Number(b.hit?.kind==='idea')||Number(b.direct)-Number(a.direct)||
    Number(b.loc.status==='green')-Number(a.loc.status==='green')||
    a.reasons.length-b.reasons.length||
    (a.rate??Infinity)-(b.rate??Infinity)||b.loc.cap-a.loc.cap||
    a.loc.name.localeCompare(b.loc.name,'ru'));
}
function ordUSD(n){return '$'+n.toLocaleString('ru-RU',{maximumFractionDigits:2})}
function ordHours(o){return number(Math.round(o.requirements.reduce((sum,r)=>sum+Math.round(r.hours*100),0))/100)+' ч'}
function ordRegion(o){return [o.country?countryName(o.country):'',o.city].filter(Boolean).join(' · ')||'Все регионы'}
function ordCount(o){
  const all=new Set,ready=new Set;
  for(const r of o.requirements)for(const m of orderMatches(o,r)){all.add(m.loc.id);if(m.ready)ready.add(m.loc.id)}
  return {ready:ready.size,check:all.size-ready.size};
}
const orderStages7={draft:'Не взят в работу',review:'В процессе',active:'Начат'};
const orderById7=k=>db.orders.find(o=>o.id===k);
const hr7=h=>number(h)+' ч';
function ordersView(){
 if(f.ordersPage==='slack')return inboxView8();
 if(f.ordersPage==='customers')return customersView9();
 const o=orderById7(f.orderId);
 if(o&&f.ordersPage==='brief')return briefPage9(o);
 if(o&&f.ordersPage==='contracts')return orderFrame10(o,'contracts')+contractsView10(o);
 if(o)return orderDetail7(o);
 return intakeShown9()?orderLanding9():orderRegister7()
}
function orderArt7(){
 return '<svg class="orderArt7" viewBox="0 0 208 128" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+
 '<defs><linearGradient id="wire7" x1="0%" y1="0%" x2="80%" y2="100%"><stop stop-color="#76767e"/><stop offset=".55" stop-color="#eeeef2"/><stop offset="1" stop-color="#939398"/></linearGradient><linearGradient id="sheet7" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#272729"/><stop offset="1" stop-color="#18181a"/></linearGradient><path id="page7" d="M44 51 Q38 47 44 43 L93 16 Q99 13 105 16 L165 48 Q171 52 165 56 L115 83 Q109 86 103 83 Z"/></defs>'+
 '<g stroke="#303034"><path d="m12 42 144 78M45 27l145 78M45 115l151-82M17 99l147-80" stroke-dasharray="2 4"/>'+
 '<use href="#page7" y="30" fill="#161617"/><use href="#page7" y="26" fill="#161617" stroke="#4a4a50"/><use href="#page7" y="18" fill="#131313" stroke="#4a4a50"/><use href="#page7" y="13" fill="#151516" stroke="#737378"/>'+
 '<use href="#page7" y="4" fill="#131314" stroke="#909097"/><use href="#page7" stroke="url(#wire7)" stroke-width="1.55" fill="url(#sheet7)"/></g>'+
 '<g stroke="url(#wire7)" stroke-width="1.5"><path d="m65 45 12-6 13 6-12 7zM86 56l12-6 13 7-12 6zM107 67l12-6 13 7-12 6z" fill="#18181a"/><path d="m84 34 14-7m-9 10 11-6m5 14 19-10m-14 13 13-7m3 15 17-9m-12 12 9-5"/></g>'+
 '<path d="m71 44 6 3 4-8m11 16 6 3 4-8" stroke="#bac0ff" stroke-width="1.8"/></svg>'
}
// Only exact category names and their equivalents resolve automatically.
// More specific requests remain process queries, including hypotheses.
const categoryAliases7={
 'Auto Repair':['ремонт авто','ремонт автомобилей','авторемонт','автосервис','автосервисы'],
 'Bread Bakery':['выпечка хлеба','хлебопекарня','хлебопекарни'],
 'Furniture Reupholstery':['перетяжка мебели','обивка мебели'],
 'Phone Repair Shop':['ремонт телефонов','ремонт телефона','ремонт смартфонов','ремонт смартфона'],
 'Cake Shop':['кондитерская','кондитерские'],
 'Greenhouse':['теплица','теплицы'],
 'Butcher Shop':['мясная лавка','мясной магазин'],
 'Cleaning Service':['клининг','клининговая служба','уборка','уборки','уборку'],
 'Sewing Factory':['швейная фабрика'],
 'Metal Fabrication Workshop':['цех металлообработки','металлообработка'],
 'Textile Soft Goods Manufacturing':['текстильное производство'],
 'Craft Studio':['ремесленная мастерская']
};
const catLookup7=(k,query)=>fold(TAX[k][1])===query||categoryAliases7[TAX[k][1]]?.includes(query);
const reqSearch7=r=>[r.l1,TAX[r.l2]?.[1],r.topic,...(categoryAliases7[TAX[r.l2]?.[1]]||[])];
function exactReq7(r){
 const q=fold(r.topic);if(!q)return r;
 const matches=TAX.map((_,k)=>k).filter(k=>catLookup7(k,q)&&(!r.l1||r.l1===TAX[k][0])&&(r.l2==null||k===r.l2));
 if(matches.length===1)return {...r,l1:TAX[matches[0]][0],l2:matches[0],topic:''};
 const parent=TAX.find(([l1])=>fold(l1)===q);
 if(parent&&!r.l1&&r.l2==null)return {...r,l1:parent[0],topic:''};
 return r
}
function orderCommit7(o,action,details=''){
 log('order',o.id,o.name,action,details);persist();
}
function orderAct(a,k,el,approved=false){
 if(a.startsWith('ordLife'))return lifecycleAct8(a,k,el);
 if(a.startsWith('ordLive'))return builderAct8(a,k,el);
 if(a.startsWith('ordGet'))return intakeAct8(a,k,el);
 if(a.startsWith('ordReg'))return orderRegisterAction7(a,k,el);
 const o=orderById7(k);
 switch(a){
  case 'ordNew':case 'ordLaunch9':blankIntake9();return go('orders',{ordersPage:'new'});
  case 'ordAll9':return go('orders',db.orders.length?{}:{ordersPage:'all'});
  case 'ordParse9':return beginRequest9(false);
  case 'ordManual9':return beginRequest9(true);
  case 'ordRemoveFile9':return forgetFile9();
  case 'ordBrief9':if(o)go('orders',{ordersPage:'brief',orderId:o.id});return;
  case 'ordOwner9':if(view==='orders'&&o)return ownerForm9(o);return;
  case 'ordToPlan':if(view==='planning'&&o&&['review','active'].includes(o.stage))return go('planning',{orderId:o.id,...planFilters11()});return;
  case 'ordEdit':if(o&&!o.plan){
   const pending=db.drafts12?.find(d=>d.order?.id===k);
   if(pending)return restoreDraft12(pending.id);
   ordOpenForm(o)
  }return;
  case 'ordDuplicate':if(o)ordOpenForm({...clone(o),plan:undefined,sourceSlack:undefined,id:'',name:(o.name+' · копия').slice(0,120),due:'',stage:'draft'});return;
  case 'ordContracts10':if(o)go('orders',{orderId:o.id,ordersPage:'contracts'});return;
  case 'ordOpen':if(o)go('orders',{orderId:k});return;
  case 'ordExport':if(o)exportOrder7(o);return;
  case 'ordDelete':
    if(!o)return;
    if(db.runs15?.some(r=>r.orderId===k&&r.live))return toast('Остановите отправку в Telegram в сменах этого заказа.');
    if(!approved)return askInline('Удалить заказ «'+o.name+'»? '+(o.plan?'План и фактические часы по заказу тоже будут удалены. ':'')+'Локации и контракты останутся в реестрах.','Удалить заказ',()=>orderAct(a,k,el,true));
    if(db.runs15)db.runs15=db.runs15.filter(r=>r.orderId!==k);
    if(db.proposals16)db.proposals16=db.proposals16.filter(r=>r.orderId!==k);
    if(db.scenarios15)db.scenarios15=db.scenarios15.filter(r=>r.orderId!==k);
    unlinkContracts10(k);db.orders=db.orders.filter(x=>x.id!==k);
    for(const d of db.drafts12||[])if(d.order?.id===k){d.order.id='';d.base='';d.order.stage='draft'}
    orderCommit7(o,'Заказ удалён');go('orders');toast(storable?'Заказ удалён':'Изменения только в этой вкладке');return;
  case 'ordPrefer':case 'ordExclude':case 'ordUndo':
    return orderToggle7(a,k);
  case 'ordDrop':return builderAct8('ordLiveDrop',k,el);
  case 'ordAdd':return builderAct8('ordLiveManual',k,el);
 }
}
function orderToggle7(a,k){
 const o=orderById7(f.orderId);if(!o||o.plan)return;
 if(typeof approvalFor16==='function'&&approvalFor16(o))return toast('Сначала откройте план и нажмите «Изменить план».');
 const [index,key]=JSON.parse(k),r=o.requirements[index],l=findLoc(key);
 if(!r||!l)return;
 const pref=new Set(r.preferredIds),omit=new Set(r.excludedIds);
 let msg;
 if(a==='ordPrefer'){
  if(omit.has(key))return;
  if(pref.has(key)){pref.delete(key);msg='Приоритет снят'}else{pref.add(key);msg='Приоритет повышен'}
 }else if(a==='ordExclude'){pref.delete(key);omit.add(key);msg='Локация исключена'}else{omit.delete(key);msg='Локация возвращена'}
 r.preferredIds=[...pref];r.excludedIds=[...omit];
 orderCommit7(o,msg,l.name+' · '+reqName7(r));render();toast(storable?msg+' · Подбор обновлён':'Изменения только в этой вкладке')
}
// Refresh the 01 registries by stable ID; never import orders into this path.
function syncRegistry7(current,source){
 const merge=(a,b,key)=>[...new Map([...a,...b].map(row=>[key(row),row])).values()];
 const events=merge(current.events,source.events.filter(e=>e.type==='loc'||e.type==='agent'),e=>JSON.stringify([e.type,e.id,e.at,e.title,e.action,e.details]));
 return {...current,locs:merge(current.locs,source.locs,l=>l.id),agents:merge(current.agents,source.agents,a=>a.id),
   events:events.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))}
}

