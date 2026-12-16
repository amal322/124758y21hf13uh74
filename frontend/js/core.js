const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>[...el.querySelectorAll(s)], clone=obj=>JSON.parse(JSON.stringify(obj)), esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])), uniq=a=>[...new Set(a)], id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9), fold=s=>String(s??'').toLowerCase().replaceAll('ё','е').replaceAll(/фарр?у[хҳ]/gu,'фарух').replace(/[^a-zа-я0-9\p{L}]/giu,' ').replace(/\s+/g,' ').trim(), number=n=>n.toLocaleString('ru-RU'), count=(n,a,b,c)=>number(n)+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:[2,3,4].includes(n%10)?b:c), sites=n=>count(n,'локация','локации','локаций'), cap=rows=>rows.reduce((v,l)=>v+l.cap,0), places=n=>count(n,'место','места','мест'), dt=d=>d?.split('-').reverse().join('.')||'', day=()=>new Date(Date.now()+18e6).toISOString().slice(0,10), todayLabel=d=>d===day()?'Сегодня':dt(d).slice(0,-5), pretty=d=>new Date(d).toLocaleString('ru',{timeZone:'Asia/Tashkent',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}), blankFilters=()=>({country:'',city:'',agent:'',environments:'',l1:'',l2:'',orderId:'',matchOrder:'',district:'',memo:'',permit:'',io:'',phone:'',max:'',status:'',level:'',mode:'',roomSize:'',crew:'',min:'',q:'',noIdeas:'',gps:''});
const ico=(n,z=16,extra='')=>'<svg class="ico '+extra+'" width="'+z+'" height="'+z+'" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" fill="none" aria-hidden="true">'+(ART[n]||ART['map-pin'])+'</svg>';
const attr=(a,k='')=>' data-act="'+a+'" data-key="'+esc(k)+'"', tip=t=>t?' title="'+esc(t)+'" aria-label="'+esc(t)+'"':'', btn=(a,k,inner,c='',t='',more='')=>'<button type="button" class="'+c+'"'+attr(a,k)+tip(t)+' '+more+'>'+inner+'</button>', ib=(a,k,icoName,t,c='',z=16,more='')=>btn(a,k,ico(icoName,z),'ib '+c,t,more), opts=(arr,val,empty)=> (empty!==undefined?'<option value="">'+esc(empty)+'</option>':'')+arr.map(x=>{let [k,v]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(k)+'" '+(String(k)===String(val)?'selected':'')+'>'+esc(v)+'</option>'}).join(''), sel=(name,arr,val,empty,more='')=>'<select name="'+name+'" '+more+'>'+opts(arr,val,empty)+'</select>', inp=(name,val='',pl='',more='')=>'<input name="'+name+'" value="'+esc(val)+'" placeholder="'+esc(pl)+'" '+more+'>', field=(label,control,cls='')=>'<label class="fld '+cls+'"><span>'+label+'</span>'+control+'</label>', lineTitle=(txt,sub='')=>'<div class="sectitle">'+txt+'<span>'+sub+'</span></div>';
const statusNames={green:'Уже снимали',yellow:'Готовы к съёмке',red:'Недоступна'}, screens={orderfin:['Финансы заказов','chart-pie'],finance:['Деньги','wallet'],home:['Главная','house'],list:['Локации','map-pin'],map:['Карта','map'],agents:['Агенты','users-round'],cats:['Покрытие L1 / L2','layers'],orders:['Customers and Orders','package'],people:['HR & Payroll','users-round'],contracts:['Контракты','file-pen-line'],connections:['Подключения','plug'],planning:['Планирование','calendar-range'],history:['История изменений','history'],search:['Поиск','search']};
const regionNames=new Intl.DisplayNames(['ru'],{type:'region'}), countryName=code=>/^[A-Z]{2}$/.test(code)?regionNames.of(code):code||'Без страны', allCodes='UZ PL KZ KG TJ TR AE US AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KE KI KP KR KW LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TZ TH TL TG TK TO TT TN TM TC TV UG UA GB UM UY VU VE VN VG VI WF EH YE ZM ZW AX GG XK'.split(' '), countryChoices=allCodes.map(c=>[c,countryName(c)]).sort((a,b)=>a[1].localeCompare(b[1],'ru')), flag=c=>c==='UZ'||c==='PL'?'<span class="flag '+c+'"></span>':'<span class="flag other">'+String.fromCodePoint(...[...c].map(x=>x.codePointAt(0)+127397))+'</span>';
const iconFor=l=>({soro:'hotel',assahih:'landmark',isbon:'recycle',fresco:'coffee',moyka:'spray-can',avto:'car-front',mebel:'armchair',teplica:'sprout',samsa:'croissant',phones:'smartphone',shash:'utensils',tandyr:'wheat',atelie:'scissors',ideal:'factory',textile:'shirt',shohi:'origami',kondit:'cake-slice',halal:'beef',avtonew:'wrench',cleanmach:'brush-cleaning',gulobod:'sofa'})[l.id]||'building-2';
const statusHint={green:'На локации уже проводили съёмку',yellow:'Агент подтвердил готовность. Съёмок ещё не было',red:'Сейчас площадка недоступна для съёмки'};
const dotStatus=s=>'<i class="light '+s+'"></i>', status=s=>dotStatus(s)+'<span>'+statusNames[s]+'</span>';
const money=n=>'$'+Number(n).toFixed(2).replace('.',','), priceFor=(l,i)=>l.rates?.[i]??l.rate;
const isRate=v=>Number.isFinite(v)&&v>=0&&v<=99999&&Math.abs(v*100-Math.round(v*100))<1e-6;
function readRate(s){const v=String(s??'').trim().replace(',','.');return /^\d{1,5}(?:\.\d{1,2})?$/.test(v)&&isRate(Number(v))?Number(v):null}
function matchScope(l,o){
 return !!o&&l.status!=='red'&&(!o.country||o.country===l.country)&&(!o.city||fold(o.city)===fold(l.city))&&(!o.locationIds.length||o.locationIds.includes(l.id));
}
function matchCategory(l,k,o,r,work,match){
 if(r.siteId&&r.siteId!==l.id)return false;
 if(r.excludedIds?.includes(l.id))return false;
 if(o.maxRate!==null&&priceFor(l,k)>o.maxRate)return false;
 match??=contextRequirement(l,r);
 if(!match)return false;
 // A process-only request can match one L2 of a venue spanning several.
 // Use its own rate and supervision need, as in the order constructor.
 if(r.topic&&l.processes?.length){
  work??=workRows12(l,r);
  if(work.length&&!work.some(p=>p.l2===k))return false
 }
 return !match.direct||!r.l1||TAX[k]?.[0]===r.l1&&(r.l2===null||k===r.l2)
}
function matchesCat(l,k,filter){
 if(filter.mode&&partnerClass28(l,k)!==filter.mode)return false;
 if(filter.matchOrder){
   const o=db.orders.find(x=>x.id===filter.matchOrder);
   if(!matchScope(l,o)||!o.requirements.some(r=>matchCategory(l,k,o,r)))return false
 }
 // The environment, mode, rate and any order restrictions must match the same L2.
 const selected=filter.environments?envMatch14(filter.environments,k):
  (!filter.l1||TAX[k]?.[0]===filter.l1)&&(filter.l2===''||filter.l2==null||Number(filter.l2)===k);
 return selected&&(filter.max==null||filter.max===''||priceFor(l,k)<=Number(filter.max))
}
function siteRates(l,filter=f){
 let c=l.cats.filter(k=>matchesCat(l,k,filter));
 return c.length?c.map(k=>priceFor(l,k)):[l.rate]
}
function priceLabel(l,filter=f){let a=siteRates(l,filter);return (Math.min(...a)!==Math.max(...a)?'от ':'')+money(Math.min(...a))}
function normalize(x){
 if(x&&typeof x==='object'){if(x.people===undefined)x.people=[];if(x.contracts===undefined)x.contracts=[]}
 if(x?.v===2)x.v=3;
 if(x?.v===3&&Array.isArray(x.orders)){migrateLife8(x);normalizeCustomers9(x);return x}
 if(x?.v!==1)return x;
 for(let l of x.locs){
   if(!['a','p','t','o','d'].includes(l.stage))throw Error('data');
   l.status=['o','d'].includes(l.stage)?'red':'yellow';
   l.rate=isRate(l.rate)?l.rate:3;l.rates={};
   if(l.dates&&Object.keys(l.dates).length)l.legacyDates=l.dates;
   delete l.stage;delete l.order;delete l.dates;
 }
 x.orders=[];x.customers=[];x.v=3;return x
}
let KEY='egox.network.01-17',pref=KEY+'-view';
const workspaceKey16=KEY,trainingKey16=KEY+'-training';
const root=$('#root'),menu=$('#float'),isNarrow=()=>innerWidth<1070;
let db=clone(SEED),storable=true,prefs=defaultPrefs(),readError=false;
function loadData(){
 KEY=workspaceKey16;pref=KEY+'-view';
 try{
  const raw=onCloud23?null:localStorage.getItem(KEY)||localStorage.getItem('egox.network.01-16')||localStorage.getItem('egox.network.01-15')||localStorage.getItem('egox.network.01-14')||localStorage.getItem('egox.network.01-13')||localStorage.getItem('egox.network.01-12')||localStorage.getItem('egox.network.01-11')||localStorage.getItem('egox.network.01-10')||localStorage.getItem('egox.network.01-9')||localStorage.getItem('egox.network.01-8')||localStorage.getItem('egox.network.01-7')||localStorage.getItem('egox.network.01-6')||localStorage.getItem('egox.network.01-5')||localStorage.getItem('egox.network.01-4')||localStorage.getItem('egox.network.01-3')||localStorage.getItem('egox.network.01-2')||localStorage.getItem('egox.network.01-1');
  if(raw){
   const x=normalize(JSON.parse(raw));
   if(x?.training16||!valid(x))throw Error('data');
   db=x
  }
 }catch{storable=false;readError=true}
 try{
  const pr=JSON.parse(localStorage.getItem(pref)||localStorage.getItem('egox.network.01-16-view')||localStorage.getItem('egox.network.01-15-view')||localStorage.getItem('egox.network.01-14-view')||localStorage.getItem('egox.network.01-13-view')||localStorage.getItem('egox.network.01-12-view')||localStorage.getItem('egox.network.01-11-view')||localStorage.getItem('egox.network.01-10-view')||localStorage.getItem('egox.network.01-9-view')||localStorage.getItem('egox.network.01-8-view')||localStorage.getItem('egox.network.01-7-view')||localStorage.getItem('egox.network.01-6-view')||localStorage.getItem('egox.network.01-5-view')||localStorage.getItem('egox.network.01-4-view')||localStorage.getItem('egox.network.01-3-view')||'null');
  if(pr)prefs=sanePrefs(pr)
 }catch{prefs=defaultPrefs()}
}
let globePosition=null,picker=null,view='home', f=blankFilters(), date=day(), picked=null, mapobj=null, mapFocus='', groupRows=null, compact=false, mobileNav=false, collapsed=new Set(), checked=new Set(), edit=null, fly='', forward=[], back=[],activeTab=0,tabID=1,tabs=[], searchType='all', inForm=false;
function snapshot(){return {view,f:{...f},date,picked:picked?{...picked}:null,mapFocus,searchType,globePosition:view==='map'?globePosition:null}}
function tabSave(){let tab=tabs.find(t=>t.id===activeTab);if(tab)tab.state=snapshot()}
function restore(s){if(!s)return;groupRows=null;globePosition=s.globePosition||null;({view,date,picked,mapFocus,searchType}=clone(s));f={...s.f}; if(picked&&!entity(picked.type,picked.id))picked=null;if(f.matchOrder&&!db.orders.some(o=>o.id===f.matchOrder))f.matchOrder='';if(f.orderId&&!db.orders.some(o=>o.id===f.orderId))f.orderId='';checked.clear();closeFloat();mobileNav=false;render()}
function track(){let sn=snapshot();if(JSON.stringify(back.at(-1))!==JSON.stringify(sn))back.push(sn);if(back.length>80)back.shift();forward=[]}
function go(v,patch={},keep=false){
 // Single-category shortcuts in coverage and search replace the previous set of branches.
 if(('l1' in patch||'l2' in patch)&&!('environments' in patch))patch={environments:'',l1:'',l2:'',...patch};
 track();if(v!=='map'||!keep||patch.city)globePosition=null;f={...(keep?f:blankFilters()),...patch};view=v;picked=null;mobileNav=false;mapFocus='';groupRows=null;checked.clear();searchType='all';closeFloat();render(true);if(v==='search')$('#globq')?.focus()}
function setPick(type,key){if(!entity(type,key))return;if(type==='loc'&&view==='map')return openPin5(key);track();picked={type,id:key};mobileNav=false;closeFloat();checked.clear();render()}
function findLoc(k){return db.locs.find(l=>l.id===k)}
function ag(k){return db.agents.find(a=>a.id===k)}
function entity(t,k){return t==='loc'?findLoc(k):ag(k)}
function aname(k){return ag(k)?.name||'Без агента'}
function portfolio(k){return db.locs.filter(l=>l.agent===k)}
function UZregions(){return uniq([...db.locs,...db.agents].map(l=>l.country)).sort((a,b)=>a==='UZ'?-1:b==='UZ'?1:countryName(a).localeCompare(countryName(b),'ru'))}
function byFreq(a){const m=new Map;for(let n of a)m.set(n,(m.get(n)||0)+1);return [...m.keys()].sort((a,b)=>m.get(b)-m.get(a))}
function avatar(k,big=false){let a=ag(k);if(!a)return ico('user-round',15);let n=a.name.split(/\s/).map(p=>p.charAt(0)).slice(0,2).join('').toUpperCase();return '<i class="avatar av'+(db.agents.indexOf(a)%6)+(big?' big':'')+'">'+esc(n)+'</i>'}
const aginline=k=>avatar(k)+'<span class="clip">'+esc(aname(k))+'</span>', agOpts=()=>db.agents.map(a=>[a.id,a.name+' · '+countryName(a.country)]), cats=rows=>uniq(rows.flatMap(l=>l.cats)), L1=ix=>uniq(ix.map(n=>TAX[n][0])), pairTags=l=>l.cats.map(v=>TAX[v].join(' / ')).join(', '), gpsLabel=l=>l.lat==null?'Без координат':l.exact?'Точный GPS':'Примерный GPS', sOf=l=>['none','approx','exact'][l.lat==null?0:l.exact?2:1];
function modeLeaves19(l,filter){
 const leaves=l.cats?.length?l.cats:[null];
 return filter?leaves.filter(k=>matchesCat(l,k,filter)):leaves
}
// Present just the relevant L2 badges in filtered views. Editing still opens
// the original location by id, including its hidden categories.
function modeSite19(l,filter=f){
 return l.collectionByL2?{...l,cats:l.cats.filter(k=>matchesCat(l,k,filter))}:l
}
function searchLoc(l,q,knownOnly=false,filter=null){
 const query=fold(q);
 if(!query||fold(roomText13(l)).includes(query))return true;
 const leaves=modeLeaves19(l,filter);
 if(leaves.some(k=>{
  const label=modeLabel11(l,k);
  return fold(label).includes(query)||window.EgoxUI&&fold(window.EgoxUI.label(label)).includes(query)
 }))return true;
 const site=filter&&l.cats?.length&&leaves.length<l.cats.length?
  {...l,cats:leaves,processes:l.processes?.filter(p=>leaves.includes(p.l2))}:l;
 if(site.processes?.some(p=>fold(p.name).includes(query)))return true;
 const hit=ctxRecord(site,q);return !!hit&&(!knownOnly||hit.kind!=='idea')
}
function viewedCats(r){return uniq(r.flatMap(l=>l.cats.filter(k=>matchesCat(l,k,f))))}
function filtered(filter=f){
  let r=db.locs.filter(l=>(!filter.country||filter.country===l.country)&&(!filter.city||filter.city===l.city)&&(!filter.agent||(filter.agent==='unassigned'?!l.agent:l.agent===filter.agent))&&(!filter.district||l.district===filter.district)&&
    (!filter.roomSize||(l.roomSize||'unknown')===filter.roomSize)&&(!filter.crew||String(siteCrew13(l)??'unknown')===String(filter.crew))&&
    (!filter.level||(l.level||'unrated')===filter.level)&&(!filter.io||filter.io===l.io)&&(!filter.phone||(filter.phone==='yes')===!!onsitePhones(l))&&
    (!filter.memo||filter.memo===memoState(l))&&(!filter.permit||filter.permit===permitState(l))&&(!filter.min||l.cap>=+filter.min)&&
    (l.cats.length?l.cats.some(k=>matchesCat(l,k,filter)):(matchesCat(l,null,filter)&&!filter.l1&&(filter.l2==null||filter.l2==='')&&(filter.max==null||filter.max===''||l.rate<=+filter.max)))&&
    (!filter.gps||sOf(l)===filter.gps)&&(!filter.status||l.status===filter.status)&&searchLoc(l,filter.q,filter.noIdeas,filter));
  if(prefs.sort==='crew')r.sort((a,b)=>(siteCrew13(a)??Infinity)-(siteCrew13(b)??Infinity));
  if(prefs.sort==='mode'){
   // Best matching category first. Use hours only to break ties within a mode.
   const compare=(a,b)=>a.rank-b.rank||b.hours-a.hours;
   const scores=new Map(r.map(l=>[l,modeLeaves19(l,filter).map(k=>({
    rank:partnerKeys28.indexOf(partnerClass28(l,k)),hours:collection19(l,k)?.hours??-1
   })).sort(compare)[0]]));
   r.sort((a,b)=>compare(scores.get(a),scores.get(b)))
  }
  if(prefs.sort==='level')r.sort((a,b)=>levelRank9(a)-levelRank9(b));
  if(prefs.sort==='rate')r.sort((a,b)=>Math.min(...siteRates(a,filter))-Math.min(...siteRates(b,filter)));
  if(prefs.sort==='default'||prefs.sort==='status'){const weights={green:0,yellow:1,red:2};r.sort((a,b)=>weights[a.status]-weights[b.status])}
  if(prefs.sort==='name')r.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  if(prefs.sort==='cap')r.sort((a,b)=>b.cap-a.cap);
  if(prefs.sort==='city')r.sort((a,b)=>a.city.localeCompare(b.city,'ru'));
  if(prefs.sort==='agent')r.sort((a,b)=>aname(a.agent).localeCompare(aname(b.agent),'ru'));
  if(prefs.sort==='updated'){
    const latest=new Map;db.events.forEach((e,i)=>{if(e.type==='loc'&&!latest.has(e.id))latest.set(e.id,i)});
    r.sort((a,b)=>(latest.get(a.id)??Infinity)-(latest.get(b.id)??Infinity))
  }
  if(prefs.sort==='permit')r.sort((a,b)=>Number(permitState(b)==='yes')-Number(permitState(a)==='yes'));
  if(filter.q&&(!prefs.sort||prefs.sort==='default'))r.sort((a,b)=>Number(ctxRecord(a,filter.q)?.kind==='idea')-Number(ctxRecord(b,filter.q)?.kind==='idea'));
  return r;
}
function savePrefs(){try{localStorage.setItem(pref,JSON.stringify(prefs))}catch(e){if(!onServer23)storable=false}}
function log(type,key,title,action,details=''){db.events.unshift({type,id:key,title,action,details,at:new Date().toISOString()})}
function persist(preserveDraft24=false){
 if(!preserveDraft24&&typeof opDraft15!=='undefined')opDraft15=null;
 try{
  if(readError||!!db.training16!==(KEY===trainingKey16))throw Error('Проверьте тип базы перед сохранением.');
  if(onServer23){
   if(typeof opDemoDb15!=='undefined'&&db===opDemoDb15)return;
   if(!valid(db))throw Error('Изменения не прошли проверку. Скачайте JSON для сверки.');
   serviceSave23(JSON.stringify(db),store23.reviewsRaw)
  }else localStorage.setItem(KEY,JSON.stringify(db));
  storable=true
 }catch(e){storable=false;if(onServer23)notice23(e)}
}
function commit(msg='',fromTop=false){persist();closeFloat();checked.clear();render(fromTop);toast(storable?msg:'Изменения только в этой вкладке. Скачайте копию данных.')}
let timer;
function toast(msg){if(!msg)return;let x=$('#toast');x.textContent=msg;x.title=msg;x.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>x.classList.remove('on'),3200)}
function download(name,mime,str){let u=URL.createObjectURL(new Blob([str],{type:mime})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function valid(x){
 try{
  if(!financeValid25(x)||!tasksValid25(x))return false;
  if(x?.ai24!==undefined&&!aiValid24(x.ai24))return false;
  if(x?.v!==3||![x.agents,x.locs,x.events,x.orders].every(Array.isArray))return false;
  if(![x.agents,x.locs,x.orders].every(arr=>new Set(arr.map(y=>y.id)).size===arr.length&&arr.every(y=>typeof y.id==='string'&&/^[a-z0-9_-]+$/i.test(y.id)&&typeof y.name==='string'&&y.name.trim())))return false;
  const strings=(o,fields)=>fields.every(k=>o[k]===undefined||typeof o[k]==='string');
  if(!x.agents.every(a=>allCodes.includes(a.country)&&a.id!=='unassigned'&&strings(a,['phone','note'])))return false;
  if(x.training16!==undefined&&x.training16!==true)return false;
  if(typeof validProposals16==='function'&&!validProposals16(x))return false;
  if(typeof validRuns15==='function'&&!validRuns15(x))return false;
  if(typeof validPayroll21==='function'&&!validPayroll21(x))return false;
  if(!validDrafts12(x)||!validCustomers9(x)||!validPeople10(x)||typeof validOrg20==="function"&&!validOrg20(x)||!validContracts10(x))return false;
  if(!x.orders.every(o=>orderValid(o)&&o.locationIds.every(k=>x.locs.some(l=>l.id===k))&&o.requirements.every(r=>(!r.siteId||x.locs.some(l=>l.id===r.siteId))&&[...(r.excludedIds||[]),...(r.preferredIds||[])].every(k=>x.locs.some(l=>l.id===k)))))return false;
  if(!x.events.every(e=>['loc','agent','order','customer','contract','person','hr'].includes(e.type)&&[e.id,e.title,e.action,e.details,e.at].every(s=>typeof s==='string')&&Number.isFinite(Date.parse(e.at))))return false;
  return x.locs.every(l=>allCodes.includes(l.country)&&l.id!=='all'&&typeof l.exact==='boolean'&&typeof l.fav==='boolean'&&validMemo(l)&&validContext(l)&&validLevel9(l)&&validMode11(l)&&validRoom13(l)&&validProcesses12(l)&&strings(l,extraLocFields)&&strings(l,['org','hours','address','io','task','contact','phone','note','origin'])&&l.cap<=99999&&typeof l.city==='string'&&l.city.trim()&&(l.agent===''||x.agents.some(a=>a.id===l.agent))&&Object.hasOwn(statusNames,l.status)&&Number.isInteger(l.cap)&&l.cap>=0&&Array.isArray(l.cats)&&l.cats.every(n=>Number.isInteger(n)&&TAX[n])&&new Set(l.cats).size===l.cats.length&&((l.lat===null&&l.lng===null&&!l.exact)||Number.isFinite(l.lat)&&Number.isFinite(l.lng)&&Math.abs(l.lat)<=90&&Math.abs(l.lng)<=180)&&isRate(l.rate)&&l.rates&&typeof l.rates==='object'&&!Array.isArray(l.rates)&&Object.entries(l.rates).every(([k,v])=>String(+k)===k&&l.cats.includes(+k)&&isRate(v)));
 }catch{return false}
}
tabs=[{id:0,state:snapshot()}];

