/* Count the records in the register, including sites without a marker. */
function worldCounts6(rows){
 const filters=fltFields.filter(key=>fltKeySet(key));
 const filtered=!!filters.length||rows.length!==db.locs.length;
 const categories=viewedCats(rows);
 const agents=new Set(),countries=new Map();
 function area(code){
  if(!countries.has(code))countries.set(code,{code,name:countryName(code),total:0,agents:new Set()});
  return countries.get(code)
 }
 for(const site of rows){
  const item=area(site.country);
  item.total++;
  if(site.agent){item.agents.add(site.agent);agents.add(site.agent)}
 }
 // Only the full network or a country/agent selection includes agents waiting for their first site.
 if(!filtered||(filters.length&&filters.every(k=>k==='country'||k==='agent'))){
  for(const agent of db.agents){
   if(agents.has(agent.id)||(f.country&&agent.country!==f.country)||(f.agent&&agent.id!==f.agent))continue;
   area(agent.country).agents.add(agent.id);agents.add(agent.id)
  }
 }
 const byCountry=Array.from(countries.values(),c=>({...c,agents:c.agents.size}));
 byCountry.sort((a,b)=>b.total-a.total||b.agents-a.agents||a.name.localeCompare(b.name,'ru'));
 return {total:rows.length,agents:agents.size,l1:L1(categories).length,l2:categories.length,countries:byCountry,filtered}
}

/* This content belongs to the projection, so no window or map column is created. */
function globeSummary6(host,summary){
 if(!summary)return;
 const layer=document.createElement('div');
 layer.className='worldSummary6';
 layer.setAttribute('role','group');
 layer.setAttribute('aria-label',summary.filtered?'Показатели по выбранным локациям':'Показатели всей сети');
 const metric=(label,n,icon)=>'<div class="worldMetric6"><dt>'+ico(icon,14)+'<span>'+label+'</span></dt><dd>'+number(n)+'</dd></div>';
 const details=summary.countries.map(item=>'<li><strong>'+flag(item.code)+'<span>'+esc(item.name)+'</span></strong>'+
  '<div class="worldPair6"><span>'+sites(item.total)+'</span><span>'+count(item.agents,'агент','агента','агентов')+'</span></div></li>').join('');
 layer.innerHTML='<div class="worldFacts6">'+(summary.filtered?'<div class="worldScope6">По фильтрам</div>':'')+
  '<dl>'+metric('Локации',summary.total,'map-pin')+metric('Агенты',summary.agents,'users-round')+
  metric('Категории L1',summary.l1,'layers')+metric('Категории L2',summary.l2,'list-tree')+'</dl></div>'+
  '<div class="worldReach6"><div class="worldCountries6">Страны <b>'+number(summary.countries.length)+'</b></div>'+
  (details?'<ul aria-label="Локации и агенты по странам">'+details+'</ul>':'<small>Нет совпадений</small>')+'</div>';
 host.append(layer);
 const list=layer.querySelector('ul');
 if(list){
  list.addEventListener('wheel',e=>{if(list.scrollHeight>list.clientHeight||list.scrollWidth>list.clientWidth)e.stopPropagation()},{passive:true});
  list.addEventListener('dblclick',e=>e.stopPropagation())
 }
}

/* Globe for the world level. The same country polygons, marker IDs and filters
   are used for the orthographic and street projections. */
function prepareEarth6(low=false){
 const cached=createGlobe.world??=[];
 const i=low?1:0;
 if(!cached[i]){
  const src=low?SMALL_WORLD:WORLD;
  const geo=cached[i]={
   countries:topojson.feature(src,src.objects.countries).features,
   borders:topojson.mesh(src,src.objects.countries,(a,b)=>a!==b),
   land:topojson.feature(src,src.objects.land)
  };
  for(const feature of geo.countries)feature.cc=mountAtlas.geometry.lookup.get(feature.id)
 }
 return cached[i]
}
function createGlobe(el,sites,colors,labels,drawLabels,openArea,openRegion,onMove,summary) {
 const host=document.createElement('div');host.className='earthView';
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 canvas.setAttribute('aria-label','Земной шар. Вращайте мышью или стрелками. Двойное нажатие приближает выбранное место.');
 canvas.tabIndex=0;
 const pins=document.createElement('div');pins.className='earthPins';
 const stage=document.createElement('div');stage.className='worldStage6';
 stage.append(canvas,pins);host.append(stage);host.hidden=true;el.append(host);
 if(summary)globeSummary6(host,summary);
 const canMove=()=>!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let hideTimer=0,finishTimer=0,entering=false;

 const proj=Geo.geoOrthographic().precision(.4).clipAngle(90),pen=Geo.geoPath(proj,ctx);
 const sphere={type:'Sphere'},grid=Geo.geoGraticule().step([15,15])();
 prepareEarth6(true);
 let W,H,r,cx,cy,lon=50,lat=27,frame=0,timer,over=false,active=false;
 const grouped=new Map(),pointers=new Map();
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 for(const s of sites){
  if(!grouped.has(s.country))grouped.set(s.country,[]);
  grouped.get(s.country).push(s)
 }
 const bundles=[...grouped].sort((a,b)=>b[1].length-a[1].length).map(([cc,rows])=>{
  const pos=Geo.geoCentroid({type:'MultiPoint',coordinates:rows.map(l=>[l.lng,l.lat])});
  if(!pos.every(Number.isFinite))pos.splice(0,2,rows[0].lng,rows[0].lat);
  const bt=document.createElement('button');bt.type='button';bt.className='earthPin';
  const title=countryName(cc);bt.setAttribute('aria-label','Приблизить · '+title+' · '+rows.length);
  const tag=document.createElement('span'),num=document.createElement('b');tag.textContent=title;num.textContent=rows.length;
  const segs=[];let total=0;
  for(const k of ['green','yellow','red']){
   const n=rows.filter(l=>l.status===k).length;
   if(n){segs.push(colors[k]+' '+(total*100/rows.length)+'% '+((total+n)*100/rows.length)+'%');total+=n}
  }
  bt.style.setProperty('--pie','conic-gradient('+segs.join(',')+')');
  bt.title=title+' · '+rows.length+'\n'+['green','yellow','red'].map((k,i)=>['Уже снимали','Готовы к съёмке','Недоступны'][i]+' · '+rows.filter(l=>l.status===k).length).join('\n');
  bt.append(num,tag);pins.append(bt);bt.addEventListener('click',e=>{e.stopPropagation();setOrigin(pos);openArea(rows)});
  return {cc,pos,bt,tag}
 });
 const emphasis=new Set(bundles.map(b=>b.cc));
 function trace(d,fill,stroke,width=1){
  ctx.beginPath();pen(d);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 function ramp(x,y,start,x2,y2,end,stops){
  let g=ctx.createRadialGradient(x,y,start,x2,y2,end);for(const [p,c] of stops)g.addColorStop(p,c);return g
 }
 function paint(moving=false){
  if(!active||over||!W||!H)return;
  const world=prepareEarth6(moving||entering),mid=[lon,lat];
  proj.rotate([-lon,-lat,0]).scale(r).translate([cx,cy]);
  ctx.clearRect(0,0,W,H);ctx.lineJoin='round';ctx.lineCap='round';
  ctx.fillStyle=ramp(cx,cy,r*.95,cx,cy,r*1.24,[[0,'#819bff49'],[.25,'#526aba24'],[1,'#26315f00']]);ctx.fillRect(0,0,W,H);
  ctx.save();ctx.beginPath();pen(sphere);ctx.clip();
  ctx.fillStyle=ramp(cx-r*.26,cy-r*.34,0,cx,cy,r,[[0,'#1e293c'],[.72,'#141d30'],[1,'#0f1727']]);ctx.fillRect(0,0,W,H);
  trace(grid,null,'#90a6d02b',.66);
  trace(world.land,ramp(cx-r*.38,cy-r*.55,0,cx,cy,r,[[0,'#5c6980'],[.55,'#424f64'],[1,'#2a354d']]),'#8597b47a',.62);
  trace(world.borders,null,'#182336d4',.9);
  for(const feature of world.countries)if(emphasis.has(feature.cc))trace(feature,'#696fc6','#c1c6ff',1.2);
  ctx.fillStyle=ramp(cx-r*.45,cy-r*.51,0,cx-r*.33,cy-r*.26,r*1.34,[[0,'#b8d3ff0f'],[.43,'#070c1800'],[.84,'#070c1863'],[1,'#030610cd']]);ctx.fillRect(0,0,W,H);
  ctx.fillStyle=ramp(cx,cy,0,cx,cy,r,[[0,'#6676be00'],[.86,'#7288c100'],[.972,'#749cff21'],[1,'#9ab9ff66']]);ctx.fillRect(0,0,W,H);
  ctx.restore();
  trace(sphere,null,'#a9c4ff88',1.2);
  const used=[],visibleCountries=new Set();
  for(const b of bundles){
   const visible=Geo.geoDistance(b.pos,mid)<Math.PI/2-.012;
   b.bt.hidden=!visible;if(!visible)continue;
   visibleCountries.add(b.cc);
   const [px,y]=proj(b.pos),x=cx+clamp(px-cx,-Math.max(3,r-15),Math.max(3,r-15));let yy=y;
   for(let n=1;n<=32&&used.some(p=>Math.hypot(x-p.x,yy-p.y)<38);n++){
    yy=clamp(y+(n%2?-1:1)*Math.ceil(n/2)*39,30,H-30)
   }
   if(Math.abs(yy-y)>2||Math.abs(x-px)>1){ctx.strokeStyle='#c1c7efaa';ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(x,yy);ctx.stroke()}
   b.bt.style.transform='translate('+Math.round(x-18)+'px,'+Math.round(yy-18)+'px)';
   b.tag.hidden=!drawLabels||r<110||Math.abs(x-cx)+Math.min(80,10+b.tag.textContent.length*3.35)>r||used.some(p=>Math.abs(x-p.x)<109&&Math.abs(yy-p.y)<68)||yy>H-49;
   used.push({x,y:yy})
  }
  if(drawLabels&&!moving){
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='500 '+(W<491?10:11)+'px Inter, sans-serif';
   const textBoxes=[];
   for(const l of labels){
    if(emphasis.has(l.k)||l.w*r<1700||l.name.length>15)continue;
    const point=[l.center.lng,l.center.lat],angle=Geo.geoDistance(point,mid);
    if(angle>1.23)continue;
    const [x,y]=proj(point),tw=ctx.measureText(l.name).width*.5;
    if(Math.hypot(Math.abs(x-cx)+tw+3,Math.abs(y-cy)+6)>r)continue;
    if(used.some(p=>Math.abs(x-p.x)<tw+52&&Math.abs(y-p.y)<56)||textBoxes.some(p=>Math.abs(x-p.x)<tw+p.tw+16&&Math.abs(y-p.y)<19))continue;
    ctx.fillStyle='#d2dbedb8';ctx.fillText(l.name,x,y);textBoxes.push({x,y,tw});
   }
  }
  onMove({lon,lat},visibleCountries)
 }
 function schedule(){
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint(true)});
   clearTimeout(timer);timer=setTimeout(()=>{if(frame)cancelAnimationFrame(frame);frame=0;paint()},120)
 }
 function resize(){
  if(!active||over)return;
  const w=host.clientWidth,h=host.clientHeight;
  if(w===W&&h===H)return;
  W=w;H=h;const dpr=clamp(window.devicePixelRatio||1,1,2);
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  // Reserve the negative space on the map itself. No summary occupies a map column.
  const compact=W<600||H<345;
  el.classList.toggle('globeCompact6',compact);
  const gap=compact?clamp(W*.2,80,99):clamp(W*.174,122,225);
  const head=compact?50:Math.min(64,H*.15);
  const foot=compact?(H<295?77:W<396?103:88):Math.min(68,H*.15);
  const available=Math.max(0,H-head-foot);
  r=Math.max(23,Math.min(W/2-gap,available*.495));cx=W/2;cy=head+available/2;
  host.style.setProperty('--gutter6',Math.round(Math.min((W/2-r),gap+35))+'px');
  host.style.setProperty('--worldY6',cy+'px');
  host.classList.toggle('tiny6',r<110);

  paint()
 }
 const norm=v=>((v+540)%360+360)%360-180;
 function rotate(dx,dy){lon=norm(lon+dx);lat=clamp(lat+dy,-88,88);schedule()}
 function zoom(e){
  if(!active)return;
  let point=[lon,lat];
  if(e){const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*W/(rect.width||W),y=(e.clientY-rect.top)*H/(rect.height||H);
   if(Math.hypot(x-cx,y-cy)<r*.998)point=proj.invert([x,y])
  }
  setOrigin(point);openRegion(point)
 }
 function setOrigin(point){
  if(!active||entering||!point)return;
  if(Geo.geoDistance([lon,lat],point)>1.54)return;
  const xy=proj(point);
  if(xy?.every(Number.isFinite))stage.style.transformOrigin=xy[0]+'px '+xy[1]+'px'
 }
 function gap(){const [p,q]=pointers.values();return Math.hypot(p.x-q.x,p.y-q.y)}
 let dist=0;
 canvas.addEventListener('pointerdown',e=>{
  if(!active||e.button!==0)return;e.preventDefault();e.stopPropagation();
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2)dist=gap();
  host.classList.add('spinning')
 });
 canvas.addEventListener('pointermove',e=>{
  const prev=pointers.get(e.pointerId);if(!prev)return;
  const dx=e.clientX-prev.x,dy=e.clientY-prev.y;prev.x=e.clientX;prev.y=e.clientY;
  if(pointers.size===2){if(gap()>dist*1.24+4)zoom();return}
  rotate(-dx*65/r,dy*65/r)
 });
 const stop=e=>{pointers.delete(e.pointerId);if(!pointers.size){host.classList.remove('spinning');schedule()}};
 for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,stop);
 host.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();if(active&&e.deltaY<0)zoom(e)},{passive:false});
 host.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();zoom(e)});
 canvas.addEventListener('keydown',e=>{
  const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[e.key];
  if(delta)rotate(...delta);else if(e.key==='Enter'||e.key==='+'||e.key==='=')zoom();else return;
  e.preventDefault();e.stopPropagation()
 });
 L.DomEvent.disableClickPropagation(host);L.DomEvent.disableScrollPropagation(host);
 return {
  show(pos,animate=true){
   if(active){resize();return}
   clearTimeout(hideTimer);clearTimeout(finishTimer);clearTimeout(timer);
   const visible=!host.hidden;
   lon=norm(pos.lon);lat=clamp(pos.lat,-84,84);active=true;
   entering=animate&&canMove();
   host.hidden=false;host.inert=false;host.setAttribute('aria-hidden','false');
   host.classList.toggle('move6',entering);
   if(!visible)stage.style.transformOrigin='50% 50%';
   W=0;resize();
   // Reading the geometry in resize resolves the starting frame before this class changes.
   host.classList.add('show6');
   if(entering)finishTimer=setTimeout(()=>{
    if(!active||over)return;
    entering=false;stage.style.transformOrigin='50% 50%';
    if(!pointers.size)paint()
   },836);
  },
  hide(point){
   if(!active)return;
   if(point)setOrigin(point);
   clearTimeout(timer);clearTimeout(finishTimer);clearTimeout(hideTimer);
   if(frame)cancelAnimationFrame(frame);frame=0;
   active=false;entering=false;pointers.clear();
   host.inert=true;host.setAttribute('aria-hidden','true');
   host.classList.remove('spinning');host.classList.toggle('move6',canMove());
   host.classList.remove('show6');
   if(canMove())hideTimer=setTimeout(()=>{if(!active&&!over)host.hidden=true},525);
   else host.hidden=true
  },
  get active(){return active}, zoom,resize,
  destroy(){over=true;active=false;clearTimeout(hideTimer);clearTimeout(finishTimer);clearTimeout(timer);if(frame)cancelAnimationFrame(frame);host.remove()}
 }
}

