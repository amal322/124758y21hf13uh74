/* Field bot @egox_field_bot. Owners see what the bot holds per site and day:
   plan, launch, devices, hours by time, card volume and the leader's typed
   fact, next to what «Поле» WorldSense already has for that point and day.
   Card volume can be written to «Поле» as a measured fact; nothing is ever
   written to the bot. Bot names map to points automatically by name, and the
   owner can fix a mapping (kept in egox_ops_fin_settings, key bot.map). */
const bot29={state:'idle',data:null,error:'',map:{},ws:null,day:''};
const botAlias29={'ресторан фреско':'fresco','фреско':'fresco','кафе':'fresco','сервис авто тех хизмат':'avto','авто тех':'avto','автотех':'avto','авто тех хизмат':'avto',
 'телефоны трц':'phones','телефон':'phones','мойка ковров':'moyka','мойка':'moyka','ковры':'moyka','шашлык':'shash','шашлыки':'shash','пекарня':'samsa','пекарная':'samsa',
 'тандыр-пекарня':'tandyr','тандыр':'tandyr','мебельный':'mebel','мебель старый':'mebel','мебель новая':'gulobod','мебельный 2':'gulobod','гулобод':'gulobod','ателье фаррух':'atelie',
 'теплица':'teplica','парник':'teplica','мусорка (картон)':'isbon','мусорка':'isbon','макулатура':'isbon','тесто':'testo','гончар':'gonchar','гончарка':'gonchar','саг':'sag','стройка':'stroyka','тортики':'tortiki'};
const botFold29=s=>fold(s).replace(/[«»"'.,()·—-]+/g,' ').replace(/\s+/g,' ').trim();
function botGuess29(name){
 const key=botFold29(name),has=id=>db.locs.some(l=>l.id===id);
 if(botAlias29[key]&&has(botAlias29[key]))return botAlias29[key];
 // A known name inside a longer one: the place named first wins
 // («Гончарка авто тех хизмат» is the pottery, not the car service).
 let pick=null;
 for(const [k,id] of Object.entries(botAlias29)){
  const i=(' '+key+' ').indexOf(' '+k+' ');
  if(i>=0&&has(id)&&(!pick||i<pick.i||i===pick.i&&k.length>pick.k.length))pick={i,k,id}
 }
 if(pick)return pick.id;
 const words=key.split(' ').filter(w=>w.length>3);
 let best='',score=0;
 for(const l of db.locs){
  const lw=botFold29(l.name).split(' ').filter(w=>w.length>3),hit=lw.filter(w=>words.some(x=>x.startsWith(w)||w.startsWith(x))).length;
  if(hit>score){best=l.id;score=hit}
 }
 return best
}
const botLoc29=name=>Object.hasOwn(bot29.map,name)?bot29.map[name]:botGuess29(name);
const botTime29=v=>{
 if(v==null||v==='')return '';
 if(typeof v==='number'){const d=new Date(v>1e12?v:v*1000);return Number.isFinite(d.getTime())?d.toLocaleTimeString('ru-RU',{timeZone:'Asia/Tashkent',hour:'2-digit',minute:'2-digit'}):''}
 const m=String(v).match(/(\d{1,2}):(\d{2})/);return m?m[1].padStart(2,'0')+':'+m[2]:''
};
const botNum29=v=>Number.isFinite(Number(v))&&Number(v)>0?Math.round(Number(v)*10)/10:0;
function botFact29(v){
 if(v==null)return null;
 try{const x=typeof v==='string'?JSON.parse(v):v;return {devices:botNum29(x.devices??x.n??x.count),hours:botNum29(x.hours??x.h)}}
 catch{const n=String(v).match(/[\d.]+/g)||[];return {devices:botNum29(n[0]),hours:botNum29(n[1])}}
}
async function botLoad29(){
 bot29.state='loading';bot29.error='';botPaint29();
 try{
  const from=new Date(Date.now()-14*864e5).toISOString().slice(0,10);
  const [data,own,ws]=await Promise.all([cloudFn23('bot/days?from='+from),cloudRpc23('egox_ops_fin_get',{}),cloudRpc23('egox_ops_ws_get',{p_keys:['ws3:field']})]);
  bot29.data=data;bot29.map=own.settings?.['bot.map']||{};bot29.ws=ws['ws3:field'];
  const days=uniq(data.rows.map(r=>r.day)).sort();
  if(!days.includes(bot29.day))bot29.day=days.at(-1)||'';
  bot29.state='ready'
 }catch(e){bot29.state='error';bot29.error=e.message}
 botPaint29()
}
function botOpen29(){
 if(!onCloud23||cloudUser23?.role!=='owner')return toast('Бот доступен владельцам.');
 modal('bot29','Бот @egox_field_bot','<div id="bot29Body"></div>','',true);
 botLoad29()
}
function botWsDay29(day,locId){
 return (bot29.ws?.value?.days||[]).filter(d=>d.d===day&&d.id===locId)
}
function botRows29(day){
 return (bot29.data?.rows||[]).filter(r=>r.day===day).map(r=>{
  const loc=botLoc29(r.name),fact=botFact29(r.fact),volH=botNum29(r.vol_h)||(botNum29(r.cardsGb)?Math.round(r.cardsGb/22*100)/100:0);
  const ws=loc?botWsDay29(day,loc):[];
  return {...r,loc,fact,volH,ws,wsMeas:ws.some(d=>d.meas),wsHours:Math.round(ws.reduce((a,d)=>a+(Number(d.vol??d.rep)||0),0)*10)/10}
 })
}
// «План: ДД/ММ» for the bot (v3 reads the plan from the leader's message).
// Built from the chosen day: bot points and «Поле» points, then edited by hand.
function botPlanText29(day){
 const next=new Date(Date.parse(day+'T12:00:00Z')+864e5),dm=String(next.getUTCDate()).padStart(2,'0')+'/'+String(next.getUTCMonth()+1).padStart(2,'0');
 const lines=new Map(),group=new Map();
 // Several bot rows for one point (different operators) become one line:
 // most devices, earliest time, the shortest bot name.
 for(const r of botRows29(day)){
  const n=Math.max(Number(r.devices)||0,Number(r.max_devices)||0,Number(r.plan_devices)||0);if(!n)continue;
  const k=r.loc||r.name,t=botTime29(r.plan_time)||botTime29(r.started)||'08:00',g=group.get(k);
  if(!g)group.set(k,{name:r.name,n,t});
  else{g.n=Math.max(g.n,n);if(t<g.t)g.t=t;if(r.name.length<g.name.length)g.name=r.name}
 }
 // «Поле» adds points the bot did not see and corrects device counts upward.
 for(const x of (bot29.ws?.value?.days||[]).filter(x=>x.d===day&&Number(x.dev)>0)){
  const g=group.get(x.id);
  if(g){g.n=Math.max(g.n,Number(x.dev));continue}
  const l=db.locs.find(y=>y.id===x.id);
  group.set(x.id,{name:(l?.name||x.id).replace(/\s*[·(].*$/,''),n:Number(x.dev),t:x.st||'08:00'})
 }
 for(const [k,g] of group)lines.set(k,g.name+' '+g.n+' '+g.t);
 return 'План: '+dm+'\n'+[...lines.values()].join('\n')
}
function botPaint29(){
 const box=document.getElementById('bot29Body');if(!box)return;
 if(bot29.state==='loading'&&!bot29.data){box.innerHTML='<p class="bodytext">Читаю состояние бота…</p>';return}
 if(bot29.state==='error'){box.innerHTML='<p class="bodytext late7">'+esc(bot29.error)+'</p>'+btn('bot29Reload','','Повторить','btn');return}
 const d=bot29.data;if(!d)return;
 const days=uniq(d.rows.map(r=>r.day)).sort().reverse();
 const ops=d.users.filter(u=>u.role!=='admin'&&u.status!=='removed');
 const rows=botRows29(bot29.day);
 const sum=f=>Math.round(rows.reduce((a,r)=>a+(f(r)||0),0)*10)/10;
 const locOpts=v=>'<option value="">— не сопоставлена —</option>'+db.locs.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(l=>'<option value="'+esc(l.id)+'"'+(l.id===v?' selected':'')+'>'+esc(l.name)+'</option>').join('');
 box.innerHTML=
  '<p class="bodytext">Версия '+esc(d.version)+' · состояние на '+esc(new Date(d.at).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+
  ' · в боте '+ops.length+' операторов'+(ops.length?': '+ops.map(u=>esc(u.name)+(u.op_no?' № '+u.op_no:'')+(u.lang==='uz'?' (uz)':'')).join(', '):'')+'</p>'+
  '<div class="bot29Days">'+days.slice(0,14).map(x=>btn('bot29Day',x,x.split('-').reverse().slice(0,2).join('.'),'pill'+(x===bot29.day?' on':''))).join('')+'</div>'+
  (rows.length?'<div class="bot29Wrap"><table class="bot29Table"><thead><tr><th>Точка в боте</th><th>Точка EGOX</th><th>План</th><th>Устройств</th><th>Старт–конец</th><th>Часы по боту</th><th>Объём карт</th><th>Факт руководителя</th><th>В «Поле»</th><th></th></tr></thead><tbody>'+
   rows.map(r=>'<tr><td>'+esc(r.name)+(r.operator?'<small>'+esc(r.operator)+'</small>':'')+'</td>'+
    '<td><select data-bot29-map="'+esc(r.name)+'" aria-label="Точка EGOX для '+esc(r.name)+'">'+locOpts(r.loc)+'</select></td>'+
    '<td>'+(r.plan_devices?esc(r.plan_devices)+' · '+esc(r.plan_time||''):'—')+'</td>'+
    '<td>'+(r.devices||0)+(r.max_devices&&r.max_devices!==r.devices?' (макс. '+r.max_devices+')':'')+'</td>'+
    '<td>'+esc([botTime29(r.started),botTime29(r.ended)].filter(Boolean).join('–')||'—')+'</td>'+
    '<td>'+(botNum29(r.collected)?number(botNum29(r.collected))+' ч':'—')+'</td>'+
    '<td>'+(r.volH?number(r.volH)+' ч'+(r.cards?' · '+r.cards+' карт':''):'нет')+'</td>'+
    '<td>'+(r.fact?(r.fact.devices?r.fact.devices+' устр.':'')+(r.fact.hours?' · '+number(r.fact.hours)+' ч':''):'—')+'</td>'+
    '<td>'+(r.ws.length?number(r.wsHours)+' ч'+(r.wsMeas?' · замер':' · оценка'):'нет')+'</td>'+
    '<td>'+(r.volH&&r.loc&&!r.wsMeas?btn('bot29Write',r.id,'В «Поле»','btn'):'')+'</td></tr>').join('')+
   '</tbody><tfoot><tr><td colspan="5">Итого за день</td><td>'+number(sum(r=>botNum29(r.collected)))+' ч</td><td>'+number(sum(r=>r.volH))+' ч</td><td>'+number(sum(r=>r.fact?.hours))+' ч</td><td>'+
   number(Math.round((bot29.ws?.value?.days||[]).filter(x=>x.d===bot29.day).reduce((a,x)=>a+(Number(x.vol??x.rep)||0),0)*10)/10)+' ч</td><td></td></tr></tfoot></table></div>':
   '<p class="bodytext">За этот день в боте нет точек.</p>')+
  '<h3 class="bot29H">План на завтра для бота</h3><p class="bodytext">Собран по выбранному дню: точки бота и «Поле». Поправьте и отправьте боту от руководителя — тогда операторы получат маршрут, а бот будет следить за запуском.</p>'+
  '<textarea id="bot29Plan" class="bot29Plan" rows="7" aria-label="План для бота">'+esc(botPlanText29(bot29.day))+'</textarea>'+btn('bot29Copy','','Скопировать план','btn')+
  '<p class="bodytext">«Часы по боту» — по времени работы, не больше 6 ч на устройство. «Объём карт» — то, что операторы прислали в боте (занято ÷ 22 ГБ). «В «Поле»» записывает объём как замер; оценки и факт руководителя не записываются.</p>'+
  btn('bot29Reload','','Обновить','btn')
}
async function botWrite29(siteId){
 const r=botRows29(bot29.day).find(x=>String(x.id)===String(siteId));
 if(!r||!r.loc||!r.volH)return;
 const loc=db.locs.find(l=>l.id===r.loc);
 try{
  for(let attempt=0;attempt<3;attempt++){
   const ws=(await cloudRpc23('egox_ops_ws_get',{p_keys:['ws3:field']}))['ws3:field'];
   const field=clone(ws.value);
   if((field.days||[]).some(x=>x.d===r.day&&x.id===r.loc&&x.meas)){toast('В «Поле» уже есть замер за этот день.');break}
   if(!(field.locs||[]).some(l=>l.id===r.loc))throw Error('Точки «'+(loc?.name||r.loc)+'» ещё нет в WorldSense. Сначала синхронизируйте.');
   const order=(field.locs.find(l=>l.id===r.loc)?.order)||'50k';
   field.days=[...(field.days||[]),{d:r.day,id:r.loc,op:cloudUser23?.name||'бот',st:botTime29(r.started),en:botTime29(r.ended),dev:Number(r.devices)||0,hs:[],
    rep:r.volH,vol:r.volH,est:false,meas:true,eve:false,resp:false,photo:false,order}];
   try{await cloudRpc23('egox_ops_ws_put',{p_key:'ws3:field',p_hash:ws.hash,p_value:field});toast('Записано в «Поле»: '+(loc?.name||r.loc)+' · '+number(r.volH)+' ч');break}
   catch(e){if(e.status!==409||attempt===2)throw e}
  }
  await botLoad29();
  if(typeof wsSync24==='function')wsSync24({auto:true})
 }catch(e){toast(e.message)}
}
async function botAct29(a,k){
 if(a==='bot29Open')return botOpen29();
 if(a==='bot29Reload')return botLoad29();
 if(a==='bot29Day'){bot29.day=k;return botPaint29()}
 if(a==='bot29Write')return botWrite29(k);
 if(a==='bot29Copy'){
  const t=document.getElementById('bot29Plan')?.value||'';
  try{await navigator.clipboard.writeText(t);toast('План скопирован. Отправьте его боту.')}catch{document.getElementById('bot29Plan')?.select();toast('Выделите текст и скопируйте.')}
 }
}
document.addEventListener('change',async e=>{
 const name=e.target?.dataset?.bot29Map;if(name===undefined)return;
 bot29.map={...bot29.map,[name]:e.target.value};
 try{await cloudRpc23('egox_ops_fin_set',{p_key:'bot.map',p_value:bot29.map})}catch(err){toast(err.message)}
 botPaint29()
});
